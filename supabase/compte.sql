-- En route : comptes facultatifs. À coller une seule fois dans Supabase, SQL Editor, puis « Run ».
-- Une ligne par personne, avec la liste de ses trajets enregistrés. Chacun ne voit et ne modifie que la sienne (RLS).

create table if not exists public.trajets_utilisateurs (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  trajets jsonb not null default '[]'::jsonb check (pg_column_size(trajets) < 200000),
  modifie timestamptz not null default now()
);

alter table public.trajets_utilisateurs enable row level security;

-- Les projets récents ne donnent plus de droits par défaut : seules les personnes connectées en reçoivent, et les règles ci-dessous les limitent à leur propre ligne.
revoke all on table public.trajets_utilisateurs from anon;
grant select, insert, update, delete on table public.trajets_utilisateurs to authenticated;

drop policy if exists "lire ses trajets" on public.trajets_utilisateurs;
drop policy if exists "ajouter ses trajets" on public.trajets_utilisateurs;
drop policy if exists "modifier ses trajets" on public.trajets_utilisateurs;
drop policy if exists "supprimer ses trajets" on public.trajets_utilisateurs;
create policy "lire ses trajets" on public.trajets_utilisateurs for select to authenticated using ((select auth.uid()) = user_id);
create policy "ajouter ses trajets" on public.trajets_utilisateurs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifier ses trajets" on public.trajets_utilisateurs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "supprimer ses trajets" on public.trajets_utilisateurs for delete to authenticated using ((select auth.uid()) = user_id);

-- « Supprimer mon compte » : efface la personne connectée, et ses trajets avec elle.
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
