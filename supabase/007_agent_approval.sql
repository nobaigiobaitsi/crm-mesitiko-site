-- Leaf CRM • Μετά το 006_private_properties.sql
-- Βάλε το δικό σου User UID από Authentication → Users στη γραμμή reviewer_id.
-- Εκτέλεσε όλο το αρχείο μαζί. Ο έλεγχος του UID προηγείται των αλλαγών.
begin;

do $setup$
declare
  reviewer_id uuid := 'YOUR_USER_UID';
begin
  if not exists (
    select 1 from public.crm_members
    where id = reviewer_id and active and role in ('owner','technical')
  ) then
    raise exception 'Το UID πρέπει να ανήκει σε ενεργό owner ή technical του CRM.';
  end if;
  alter table public.crm_members add column if not exists listing_approver boolean not null default false;
  create unique index if not exists crm_one_listing_approver
    on public.crm_members (listing_approver) where listing_approver;
  update public.crm_members set listing_approver = false where listing_approver and id <> reviewer_id;
  update public.crm_members set listing_approver = true where id = reviewer_id;
end $setup$;

-- Only the SQL administrator can select the approver. Membership is read-only in the app.
revoke insert, update, delete on public.crm_members from anon, authenticated;
create or replace function public.crm_is_listing_approver() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_members
    where id = auth.uid() and active and listing_approver and role in ('owner','technical')
  )
$$;
revoke all on function public.crm_is_listing_approver() from public, anon;
grant execute on function public.crm_is_listing_approver() to authenticated;

-- Only include public display fields from the saved website JSON. Some older
-- drafts contain incomplete JSON, so fall back to the basic listing details.
create or replace function public.crm_listing_summary(d jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare
  summary jsonb;
  website jsonb;
  locales jsonb;
begin
  select jsonb_object_agg(f.key, f.value) into summary from jsonb_each(d) f
    where f.key in ('title','code','type','transaction','status','publication',
                     'area','municipalityId','sqm','price','beds','photo');
  begin
    website := (d->>'website_json')::jsonb;
  exception when invalid_text_representation then
    return summary;
  end;
  if website is null then return summary; end if;
  select jsonb_object_agg(lang, jsonb_build_object(
    'title', website #>> array['locales',lang,'title'],
    'description', website #>> array['locales',lang,'description'],
    'features', case when jsonb_typeof(website #> array['locales',lang,'features'])='array'
      then website #> array['locales',lang,'features'] else '[]'::jsonb end
  )) into locales from unnest(array['el','en']) as langs(lang);
  return summary || jsonb_build_object('website_json', jsonb_build_object(
    'year',website->>'year','bathrooms',website->>'bathrooms','locales',locales
  )::text);
end $$;
revoke all on function public.crm_listing_summary(jsonb) from public, anon, authenticated;

-- Keep the existing assignment policies. A separate read-only list omits other
-- agents' contact IDs, internal notes, exact addresses and legacy import data.
create or replace function public.crm_other_listings()
returns table (id uuid, kind text, data jsonb, assigned_to uuid, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.kind, public.crm_listing_summary(r.data),
    r.assigned_to, r.created_at, r.updated_at
  from public.crm_records r
  where (select public.crm_role()) = 'agent' and r.kind = 'property'
    and r.assigned_to is distinct from (select auth.uid())
$$;
revoke all on function public.crm_other_listings() from public, anon;
grant execute on function public.crm_other_listings() to authenticated;

-- Reading another listing's photos must not grant upload, deletion or reordering.
create or replace function public.crm_can_view_property(property_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.crm_role() in ('owner','technical','agent') and exists (
    select 1 from public.crm_records r where r.kind='property' and r.id::text=property_key
  )
$$;
revoke all on function public.crm_can_view_property(text) from public, anon;
grant execute on function public.crm_can_view_property(text) to authenticated;
alter policy photo_read on public.crm_photos using (public.crm_can_view_property(property_id::text));
alter policy leaf_photo_read on storage.objects using (
  bucket_id='property-photos' and public.crm_can_view_property(split_part(name,'/',1))
);

create or replace function public.crm_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  ref_key text;
  ref_kind text;
  ref_id text;
  member_role text := public.crm_role();
begin
  if tg_op='DELETE' then
    if exists (select 1 from public.crm_records r where r.id<>old.id
      and (r.data->>'contact'=old.id::text or r.data->>'property'=old.id::text)) then
      raise exception 'Η εγγραφή χρησιμοποιείται αλλού. Αφαίρεσε πρώτα τις συνδέσεις.';
    end if;
    return old;
  end if;
  perform public.crm_validate_data(new.kind,new.data);
  if tg_op='UPDATE' and (new.id<>old.id or new.kind<>old.kind or new.created_at<>old.created_at) then
    raise exception 'Μη επιτρεπτή αλλαγή.';
  end if;
  if new.assigned_to is null or not exists (
    select 1 from public.crm_members where id=new.assigned_to and active
  ) then
    raise exception 'Απαιτείται ενεργός υπεύθυνος.';
  end if;
  if new.kind='property' then
    new.data=jsonb_set(new.data,'{code}',to_jsonb(trim(new.data->>'code')));
    if not public.crm_is_listing_approver() then
      if tg_op='UPDATE' and old.data->>'publication'='Εγκεκριμένο' then
        new.data=jsonb_set(new.data,'{publication}','"Προς έγκριση"');
      elsif new.data->>'publication'='Εγκεκριμένο' then
        raise exception 'Η έγκριση απαιτεί τον εξουσιοδοτημένο χρήστη.';
      end if;
    end if;
  end if;
  foreach ref_key in array array['contact','property'] loop
    ref_id=new.data->>ref_key;
    if coalesce(ref_id,'')='' then continue; end if;
    -- Owners may assign a property while retaining their own linked contact.
    if tg_op='UPDATE' and ref_id=old.data->>ref_key then continue; end if;
    ref_kind=case when ref_key='contact' then 'contact' else 'property' end;
    if not exists (
      select 1 from public.crm_records r where r.id::text=ref_id and r.kind=ref_kind
        and (member_role in ('owner','technical') or r.assigned_to=auth.uid()
          or (member_role='agent' and ref_kind='property' and new.kind in ('task','appointment')))
    ) then raise exception 'Μη έγκυρη ή μη προσβάσιμη σύνδεση.'; end if;
  end loop;
  new.updated_at=clock_timestamp();
  return new;
end $$;

-- Invalidate a stale review when the gallery changes. Reordering can update
-- many photos, so touch each affected listing just once per SQL statement.
create or replace function public.crm_review_gallery() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  listing_id uuid;
begin
  for listing_id in select distinct property_id from changed_photos order by property_id loop
    perform 1 from public.crm_records where id=listing_id and kind='property' for update;
    if public.crm_role()='agent' and not public.crm_can_access_property(listing_id::text) then
      raise exception 'Το ακίνητο έχει ανατεθεί σε άλλο μέλος.';
    end if;
    update public.crm_records set data=data where id=listing_id and kind='property';
  end loop;
  return null;
end $$;
revoke all on function public.crm_review_gallery() from public, anon, authenticated;
drop trigger if exists crm_review_uploaded on public.crm_photos;
drop trigger if exists crm_review_reordered on public.crm_photos;
drop trigger if exists crm_review_removed on public.crm_photos;
create trigger crm_review_uploaded after insert on public.crm_photos
  referencing new table as changed_photos for each statement execute function public.crm_review_gallery();
create trigger crm_review_reordered after update on public.crm_photos
  referencing new table as changed_photos for each statement execute function public.crm_review_gallery();
create trigger crm_review_removed after delete on public.crm_photos
  referencing old table as changed_photos for each statement execute function public.crm_review_gallery();

-- Only the authenticated publish-site function passes the verified actor.
-- Replace the old two-argument RPC so an old deployment cannot bypass this check.
drop function if exists public.leaf_website_commit(uuid,jsonb);
create or replace function public.leaf_website_commit(
  p_property_id uuid, p_payload jsonb, p_actor_id uuid, p_expected_updated_at timestamptz
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  revision_id uuid := gen_random_uuid();
begin
  perform 1 from public.crm_members where id=p_actor_id and active and listing_approver
    and role in ('owner','technical') for share;
  if not found then raise exception 'Δεν επιτρέπεται η δημοσίευση.'; end if;
  perform 1 from public.website_publications where id=true for update;
  if p_payload is null then
    delete from public.website_listings where property_id=p_property_id;
  else
    perform 1 from public.crm_records r where r.id=p_property_id and r.kind='property'
      and r.data->>'publication'='Εγκεκριμένο' and r.updated_at=p_expected_updated_at for update;
    if not found then
      raise exception 'Η αγγελία άλλαξε ή εκκρεμεί έγκριση. Ανανεώστε και ελέγξτε την ξανά.';
    end if;
    insert into public.website_listings(property_id,payload,revision) values(p_property_id,p_payload,revision_id)
      on conflict(property_id) do update set payload=excluded.payload,revision=excluded.revision,updated_at=now();
  end if;
  update public.website_publications set revision=revision_id,requested_at=now(),dispatch_error=null where id=true;
  return revision_id;
end $$;
revoke all on function public.leaf_website_commit(uuid,jsonb,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.leaf_website_commit(uuid,jsonb,uuid,timestamptz) to service_role;

select id, name, role, listing_approver from public.crm_members where listing_approver;
commit;
