-- Contact websites are optional strings in crm_records.data.
-- Extend the list of accepted contact types for both inserts and updates.
begin;

create or replace function public.crm_validate_data(k text, d jsonb) returns void language plpgsql set search_path='' as $$
declare field text; value text; required_fields text[]; allowed text[];
begin
 if exists(select 1 from jsonb_each(d) item where jsonb_typeof(item.value)<>'string') then raise exception 'Τα πεδία πρέπει να είναι κείμενο.'; end if;
 if coalesce(length(trim(d->>'title')),0) not between 1 and 500 or coalesce(length(d->>'notes'),0)>5000 then raise exception 'Μη έγκυρος τίτλος ή σημειώσεις.'; end if;
 required_fields=case k
  when 'property' then array['code','area','price','sqm','type','transaction','status','publication']
  when 'contact' then array['type']
  when 'request' then array['contact','budget','transaction','status']
  when 'appointment' then array['contact','property','date','time','status']
  when 'task' then array['date','priority','status'] end;
 foreach field in array required_fields loop
  if coalesce(trim(d->>field),'')='' then raise exception 'Λείπει υποχρεωτικό πεδίο: %',field; end if;
 end loop;
 foreach field in array array['price','sqm','beds','budget','minsqm','minbeds'] loop
  value=d->>field;
  if coalesce(value,'')<>'' and (value !~ '^\d+(\.\d{1,2})?$' or length(value)>15) then raise exception 'Μη έγκυρος αριθμός: %',field; end if;
 end loop;
 if coalesce(d->>'photo','')<>'' and d->>'photo' !~ '^https://[^[:space:]]+$' then raise exception 'Η φωτογραφία χρειάζεται HTTPS URL.'; end if;
 if k in ('property','request') and d->>'transaction' not in ('Πώληση','Ενοικίαση') then raise exception 'Μη έγκυρη συναλλαγή.'; end if;
 if k='property' and (d->>'publication' not in ('Πρόχειρο','Προς έγκριση','Εγκεκριμένο') or d->>'type' not in ('Διαμέρισμα','Μονοκατοικία','Μεζονέτα','Οικόπεδο','Επαγγελματικός χώρος')) then raise exception 'Μη έγκυρος τύπος ή έγκριση.'; end if;
 if k='contact' and d->>'type' not in ('Ιδιοκτήτης','Αγοραστής','Ενοικιαστής','Συνεργάτης','Κατασκευαστική') then raise exception 'Μη έγκυρη ιδιότητα.'; end if;
 if k='task' and d->>'priority' not in ('Κανονική','Υψηλή','Χαμηλή') then raise exception 'Μη έγκυρη προτεραιότητα.'; end if;
 allowed=case k
  when 'property' then array['Διαθέσιμο','Υπό διαπραγμάτευση','Πουλήθηκε','Ενοικιάστηκε','Ανενεργό']
  when 'request' then array['Ενεργή','Ολοκληρωμένη','Σε αναμονή']
  when 'appointment' then array['Προγραμματισμένο','Ολοκληρώθηκε','Ακυρώθηκε']
  when 'task' then array['Ανοιχτή','Σε εξέλιξη','Ολοκληρώθηκε'] end;
 if allowed is not null and not (d->>'status'=any(allowed)) then raise exception 'Μη έγκυρη κατάσταση.'; end if;
 if k in ('task','appointment') then
  if d->>'date' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Μη έγκυρη ημερομηνία.'; end if;
  perform (d->>'date')::date;
 end if;
 if k='appointment' then
  if d->>'time' !~ '^\d{2}:\d{2}$' then raise exception 'Μη έγκυρη ώρα.'; end if;
  perform (d->>'time')::time;
 end if;
end $$;
revoke all on function public.crm_validate_data(text,jsonb) from public;

commit;
