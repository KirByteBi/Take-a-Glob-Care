-- Ejecutar una vez en el mismo proyecto Supabase de Glob Defenders.
-- Guarda únicamente el espacio de Take a Glob Care dentro de player_progress,
-- sin reemplazar de forma no atómica el progreso de los otros juegos.

create or replace function public.tagc_save_progress(p_state jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_entry jsonb := pg_catalog.jsonb_build_object(
    'schema', 1,
    'savedAt', pg_catalog.now(),
    'state', coalesce(p_state, '{}'::jsonb)
  );
  v_progress jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.player_progress (user_id, progress, updated_at)
  values (
    v_user_id,
    pg_catalog.jsonb_build_object('take_a_glob_care', v_entry),
    pg_catalog.now()
  )
  on conflict (user_id) do update
    set progress = pg_catalog.jsonb_set(
      coalesce(player_progress.progress, '{}'::jsonb),
      array['take_a_glob_care'],
      v_entry,
      true
    ),
    updated_at = pg_catalog.now()
  returning progress into v_progress;

  return v_progress -> 'take_a_glob_care';
end;
$$;

revoke all on function public.tagc_save_progress(jsonb) from public, anon;
grant execute on function public.tagc_save_progress(jsonb) to authenticated;
