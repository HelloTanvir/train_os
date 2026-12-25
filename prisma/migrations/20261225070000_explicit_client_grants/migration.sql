-- Clients get what is granted here and nothing else.
--
-- Supabase's default privileges hand `anon` and `authenticated` every privilege on every table
-- created in `public`, so the GRANTs in the RLS migration never narrowed anything there. Row
-- level security still kept clients out of the application's own tables, but Prisma's
-- `_prisma_migrations` has none: anyone holding the publishable key, which ships in the browser
-- bundle, could read it, rewrite it or empty it.
--
-- A plain Postgres has no such defaults, which is why this only shows against Supabase.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Tables added by later migrations have to be granted deliberately.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

-- What the RLS migration meant to grant, less the UPDATE on "User" withdrawn since.
GRANT SELECT ON
  "User",
  "Exercise", "ExerciseGuide", "ExerciseMedia", "MuscleGroup",
  "Program", "ProgramDay", "ProgramSlot", "VolumeAdjustment", "SkippedDay",
  "Session", "SetLog", "SessionFeedback"
  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "BodyMetric" TO authenticated;
