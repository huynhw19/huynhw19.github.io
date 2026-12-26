revoke all on table public.configkit_flappy_bird_levels from anon, authenticated;
grant select on table public.configkit_flappy_bird_levels to anon;
grant select, insert, update, delete on table public.configkit_flappy_bird_levels to authenticated;
revoke all on table public.configkit_flappy_bird_profiles from anon, authenticated;
grant select, insert, update on table public.configkit_flappy_bird_profiles to authenticated;