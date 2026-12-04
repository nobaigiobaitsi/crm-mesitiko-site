-- Run once after 005_contact_details.sql. All property data and photos below
-- belong to the private portfolio, outside crm_records and website_listings.
begin;

create table public.crm_private_properties (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'private_property' check (kind = 'private_property'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  contact_id uuid generated always as (nullif(data->>'contact','')::uuid) stored
    references public.crm_records(id) on delete restrict,
  assigned_to uuid not null references public.crm_members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index crm_private_property_code on public.crm_private_properties (lower(trim(data->>'code')));
create index crm_private_property_assignee on public.crm_private_properties (assigned_to);
create index crm_private_property_contact on public.crm_private_properties (contact_id);
alter table public.crm_private_properties enable row level security;
revoke all on public.crm_private_properties from public, anon, authenticated;
grant select, delete on public.crm_private_properties to authenticated;
grant insert (id,kind,data,assigned_to), update (kind,data,assigned_to)
  on public.crm_private_properties to authenticated;

create policy private_property_access on public.crm_private_properties for all to authenticated
  using (public.crm_role() in ('owner','technical') or (public.crm_role()='agent' and assigned_to=(select auth.uid())))
  with check (public.crm_role() in ('owner','technical') or (public.crm_role()='agent' and assigned_to=(select auth.uid())));
create policy private_property_manager_delete on public.crm_private_properties
  as restrictive for delete to authenticated using (public.crm_role() in ('owner','technical'));

create function public.crm_private_property_guard() returns trigger
language plpgsql set search_path='' as $$
declare
  field text;
  source_id text := nullif(new.data->>'contact','');
begin
  if exists (select 1 from jsonb_each(new.data) v where jsonb_typeof(v.value) <> 'string') or
     (new.data - array['title','code','area','address','price','sqm','beds','floor','type','transaction','status','contact','proposal','notes']) <> '{}'::jsonb then
    raise exception 'Μη έγκυρα πεδία ιδιωτικού ακινήτου.';
  end if;
  foreach field in array array['title','code','area','type','transaction','status'] loop
    if coalesce(length(trim(new.data->>field)),0) not between 1 and 500 then
      raise exception 'Συμπληρώστε το πεδίο: %',field;
    end if;
  end loop;
  if new.data->>'transaction' not in ('Πώληση','Ενοικίαση') or
     new.data->>'type' not in ('Διαμέρισμα','Μονοκατοικία','Μεζονέτα','Οικόπεδο','Επαγγελματικός χώρος') or
     new.data->>'status' not in ('Διαθέσιμο','Υπό διαπραγμάτευση','Πουλήθηκε','Ενοικιάστηκε','Ανενεργό') then
    raise exception 'Μη έγκυρη κατηγορία, συναλλαγή ή κατάσταση.';
  end if;
  foreach field in array array['price','sqm','beds'] loop
    if coalesce(new.data->>field,'') <> '' and
       ((new.data->>field) !~ '^\d+(\.\d{1,2})?$' or length(new.data->>field)>15) then
      raise exception 'Μη έγκυρος αριθμός: %',field;
    end if;
  end loop;
  if length(new.data->>'proposal')>20000 or length(new.data->>'notes')>5000 then
    raise exception 'Το κείμενο είναι πολύ μεγάλο.';
  end if;
  if not exists (select 1 from public.crm_members where id=new.assigned_to and active) then
    raise exception 'Απαιτείται ενεργός υπεύθυνος.';
  end if;
  -- The invoker's usual CRM policies also apply when choosing a source contact.
  if source_id is not null and (tg_op='INSERT' or source_id is distinct from old.data->>'contact') then
    if not exists (select 1 from public.crm_records where id=source_id::uuid and kind='contact') then
      raise exception 'Μη διαθέσιμη επαφή προέλευσης.';
    end if;
  end if;
  new.updated_at=clock_timestamp();
  return new;
end $$;
revoke all on function public.crm_private_property_guard() from public,anon,authenticated;
create trigger crm_guard_private_property before insert or update on public.crm_private_properties
  for each row execute function public.crm_private_property_guard();

create table public.crm_private_photos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.crm_private_properties(id) on delete restrict,
  path text not null unique check (path=property_id::text || '/' || id::text || '.jpg'),
  caption text not null default '' check (length(caption)<=200),
  sort_order integer not null default 100000,
  created_at timestamptz not null default now()
);
create index crm_private_photo_property on public.crm_private_photos(property_id);
alter table public.crm_private_photos enable row level security;
revoke all on public.crm_private_photos from public, anon, authenticated;
grant select,insert,delete on public.crm_private_photos to authenticated;

-- Check the member explicitly, including when called by the reorder function.
create function public.crm_can_access_private_property(property_key text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (select 1 from public.crm_private_properties p where p.id::text=property_key
    and (public.crm_role() in ('owner','technical') or (public.crm_role()='agent' and p.assigned_to=auth.uid())))
$$;
revoke all on function public.crm_can_access_private_property(text) from public,anon;
grant execute on function public.crm_can_access_private_property(text) to authenticated;

create policy private_photo_read on public.crm_private_photos for select to authenticated
  using (public.crm_can_access_private_property(property_id::text));
create policy private_photo_insert on public.crm_private_photos for insert to authenticated
  with check (public.crm_can_access_private_property(property_id::text));
create policy private_photo_delete on public.crm_private_photos for delete to authenticated
  using (public.crm_role() in ('owner','technical') and public.crm_can_access_private_property(property_id::text));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('private-property-photos','private-property-photos',false,2097152,array['image/jpeg']);
create policy private_photo_object_read on storage.objects for select to authenticated
  using (bucket_id='private-property-photos' and public.crm_can_access_private_property(split_part(name,'/',1)));
create policy private_photo_object_insert on storage.objects for insert to authenticated
  with check (bucket_id='private-property-photos' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and public.crm_can_access_private_property(split_part(name,'/',1)));
create policy private_photo_object_delete on storage.objects for delete to authenticated
  using (bucket_id='private-property-photos' and public.crm_can_access_private_property(split_part(name,'/',1))
    and (public.crm_role() in ('owner','technical') or not exists(select 1 from public.crm_private_photos p where p.path=name)));

create function public.leaf_reorder_private_photos(property_id uuid, photo_ids uuid[]) returns void
language plpgsql security definer set search_path='' as $$
declare
  expected_count integer;
begin
  perform 1 from public.crm_private_properties p where p.id=property_id
    and public.crm_can_access_private_property(p.id::text) for update;
  if not found then
    raise exception 'Δεν επιτρέπεται η αλλαγή.';
  end if;
  select count(*) into expected_count from public.crm_private_photos p where p.property_id=leaf_reorder_private_photos.property_id;
  if cardinality(photo_ids) is distinct from expected_count or
     (select count(distinct id) from unnest(photo_ids) ids(id))<>expected_count or
     exists (select 1 from unnest(photo_ids) ids(id) where not exists (
       select 1 from public.crm_private_photos p where p.id=ids.id and p.property_id=leaf_reorder_private_photos.property_id
     )) then
    raise exception 'Οι φωτογραφίες άλλαξαν. Ανανεώστε και δοκιμάστε ξανά.';
  end if;
  update public.crm_private_photos p set sort_order=ids.ord::integer
    from unnest(photo_ids) with ordinality ids(id,ord)
    where p.id=ids.id and p.property_id=leaf_reorder_private_photos.property_id;
end $$;
revoke all on function public.leaf_reorder_private_photos(uuid,uuid[]) from public,anon;
grant execute on function public.leaf_reorder_private_photos(uuid,uuid[]) to authenticated;

commit;
