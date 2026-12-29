-- ============================================================================
-- 007 · Durcissement (audit du 29/12/2026)
-- Idempotent. Ne touche que custom_itineraries, profiles et les policies `guide_*` du Storage :
-- aucune donnée modifiée, aucune table du site vitrine concernée.
-- ============================================================================

-- 1. Limites de taille : l'API Supabase est publique, un compte pourrait sinon y stocker des volumes arbitraires.
--    `not valid` : s'applique aux nouvelles écritures sans refuser les lignes déjà présentes.
do $$ begin
  alter table public.custom_itineraries
    add constraint guide_itineraries_title_len check (char_length(title) between 1 and 120) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.custom_itineraries
    add constraint guide_itineraries_places_max check (cardinality(place_ids) <= 200) not valid;
exception when duplicate_object then null; end $$;

-- Écritures par l'utilisateur seulement : l'inscription (trigger) tronque, voir plus bas.
do $$ begin
  alter table public.profiles
    add constraint guide_profiles_text_len
    check (char_length(coalesce(full_name, '')) <= 200 and char_length(coalesce(avatar_url, '')) <= 2000) not valid;
exception when duplicate_object then null; end $$;

create or replace function public.guide_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    left(new.raw_user_meta_data ->> 'full_name', 200),
    left(new.raw_user_meta_data ->> 'avatar_url', 2000)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. Storage : les photos restent publiques par leur URL (buckets publics, sans policy), mais seul l'admin peut
--    LISTER le contenu des buckets. Avant, n'importe qui pouvait énumérer les fichiers, archives comprises.
drop policy if exists "guide_assets_public_read" on storage.objects;
drop policy if exists "guide_assets_admin_read" on storage.objects;
create policy "guide_assets_admin_read" on storage.objects
  for select to authenticated
  using (bucket_id in ('places-images', 'gpx-tracks') and public.guide_is_admin());

notify pgrst, 'reload schema';
