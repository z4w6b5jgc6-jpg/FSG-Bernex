-- 5 · Sources importées : fichiers d'origine (Word, Excel) conservés et retéléchargeables
-- À appliquer après le script 4. Rejouable sans risque. Aucune donnée existante modifiée.
begin;

-- Historique des imports : fichier d'origine conservé et type d'import
alter table public.import_history add column if not exists file_path text;
alter table public.import_history add column if not exists file_type text not null default '';
alter table public.import_history add column if not exists file_size integer;
alter table public.import_history add column if not exists kind text not null default 'seances';

-- Espace de stockage privé « imports » : un dossier par club, lisible et modifiable par ses seuls entraîneurs.
-- (Ignoré quand le stockage Supabase n'existe pas, par exemple sur une copie locale de test.)
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit)
  values ('imports', 'imports', false, 10485760)
  on conflict (id) do update set public = false, file_size_limit = 10485760;

  execute 'drop policy if exists imports_coach_read on storage.objects';
  execute 'drop policy if exists imports_coach_insert on storage.objects';
  execute 'drop policy if exists imports_coach_delete on storage.objects';
  execute $p$create policy imports_coach_read on storage.objects for select to authenticated
    using (bucket_id = 'imports' and (storage.foldername(name))[1] = public.my_club()::text)$p$;
  execute $p$create policy imports_coach_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'imports' and (storage.foldername(name))[1] = public.my_club()::text)$p$;
  execute $p$create policy imports_coach_delete on storage.objects for delete to authenticated
    using (bucket_id = 'imports' and (storage.foldername(name))[1] = public.my_club()::text)$p$;
end $$;

notify pgrst, 'reload schema';
commit;
