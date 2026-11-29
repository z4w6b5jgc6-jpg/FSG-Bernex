-- 6 · Lisibilité côté athlète (audit d'usage du 29 novembre 2026)
-- À appliquer après le script 5. Rejouable sans risque. Aucune donnée existante modifiée.
begin;

-- Aperçu des séances à venir : titre, type et durée visibles par l'athlète avant l'ouverture du contenu
-- (le détail des exercices et la note restent soumis à la règle d'ouverture du groupe)
create or replace function public.my_session_previews()
returns table (assignment_id uuid, title text, focus text, duration_min int)
language sql stable security definer set search_path = public as $$
  select a.id, s.title, s.focus, s.duration_min
  from assignments a join sessions s on s.id = a.session_id
  where my_athlete_id() is not null and targets_me(a.coach_id, a.group_id, a.athlete_ids)
$$;
revoke all on function public.my_session_previews() from public;
grant execute on function public.my_session_previews() to authenticated;

-- Messages : le prénom choisi par le coach (Réglages) remplace le début de son adresse email
create or replace function messages_protect() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if coalesce(current_setting('app.linking', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.from_coach := is_my_athlete(new.athlete_id);
    if new.from_coach then
      select coalesce(nullif(trim(u.raw_user_meta_data->>'first_name'), ''),
                      nullif(initcap(split_part(split_part(u.email, '@', 1), '.', 1)), ''), 'Coach')
        into v_name from auth.users u where u.id = auth.uid();
    end if;
    new.author := case when new.from_coach then left(coalesce(v_name, 'Coach'), 40) else '' end;
    new.read_at := null;
    new.notified_at := null;
    new.created_at := now();
  else
    new.body := old.body; new.from_coach := old.from_coach; new.author := old.author;
    new.created_at := old.created_at; new.assignment_id := old.assignment_id; new.athlete_id := old.athlete_id;
    if old.from_coach = is_my_athlete(old.athlete_id) then new.read_at := old.read_at; end if;
    if coalesce(current_setting('app.push', true), '') <> '1' then new.notified_at := old.notified_at; end if;
  end if;
  return new;
end $$;

notify pgrst, 'reload schema';
commit;
