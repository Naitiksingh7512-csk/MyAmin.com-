-- Amin Administration: owner-scoped profile editing and realtime notification center.
-- Applied to project cxchbvygydfrtkdmkmpa on 2026-12-13.

drop policy if exists amin_owner_profile_manage on public.amin_profiles;
create policy amin_owner_profile_manage
  on public.amin_profiles
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and account_status = 'active'
    and approval_status in ('pending','approved')
  )
  with check (
    user_id = (select auth.uid())
    and account_status = 'active'
    and approval_status in ('pending','approved')
  );

revoke update on table public.amin_profiles from authenticated;
grant update (
  display_name, phone, whatsapp, state, district, place,
  business_reference, experience, services, photo_path,
  upi_id, upi_qr_path, location_lat, location_lng,
  location_shared_at, instagram_url, facebook_url, youtube_url, updated_at
) on table public.amin_profiles to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
