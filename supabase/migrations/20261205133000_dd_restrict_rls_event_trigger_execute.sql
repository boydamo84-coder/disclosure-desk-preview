-- The automatic RLS event trigger is owned by postgres and runs on DDL.
-- Ordinary API roles do not need permission to execute its trigger function.
-- Preserve the trigger itself and its owner privileges.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
