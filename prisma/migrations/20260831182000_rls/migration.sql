-- ─────────────────────────────────────────────────────────────────────────────
-- Row level security.
--
-- Defence in depth, not the primary control. Prisma connects as the database
-- owner and bypasses RLS entirely, so every server action still has to scope its
-- own queries by the authenticated user id. What these policies protect is the
-- other door: anything reaching Postgres through the Supabase client — Realtime
-- subscriptions above all, which respect RLS and would otherwise stream one
-- user's sets to another's browser.
--
-- The guards below let this migration apply to a plain local Postgres as well as
-- to Supabase, so migrations can be developed and tested without a project.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS auth;

-- Supabase already provides auth.uid(). Only define a stand-in when it is absent,
-- and never CREATE OR REPLACE, which would overwrite the real one.
DO $outer$
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    EXECUTE $fn$
      CREATE FUNCTION auth.uid() RETURNS uuid
        LANGUAGE sql STABLE
        AS $body$
          SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
        $body$
    $fn$;
  END IF;
END
$outer$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- ── Identity ────────────────────────────────────────────────────────────────

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON "User" TO authenticated;

CREATE POLICY "user_reads_own_row" ON "User"
  FOR SELECT TO authenticated USING ("id" = auth.uid()::text);

CREATE POLICY "user_updates_own_row" ON "User"
  FOR UPDATE TO authenticated
  USING ("id" = auth.uid()::text)
  WITH CHECK ("id" = auth.uid()::text);

-- The audit log has RLS on and no policies at all: nothing reaches it except the
-- server, which bypasses RLS. That is the intent, not an omission.
ALTER TABLE "AdminAction" ENABLE ROW LEVEL SECURITY;

-- ── Library (shared, read-only to clients) ──────────────────────────────────

ALTER TABLE "Exercise" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExerciseGuide" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExerciseMedia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MuscleGroup" ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON "Exercise", "ExerciseGuide", "ExerciseMedia", "MuscleGroup" TO authenticated;

CREATE POLICY "published_exercises_are_readable" ON "Exercise"
  FOR SELECT TO authenticated USING ("status" = 'PUBLISHED');

CREATE POLICY "guides_follow_their_exercise" ON "ExerciseGuide"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "Exercise" e
      WHERE e."id" = "ExerciseGuide"."exerciseId" AND e."status" = 'PUBLISHED'
    )
  );

CREATE POLICY "media_follows_its_exercise" ON "ExerciseMedia"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "Exercise" e
      WHERE e."id" = "ExerciseMedia"."exerciseId" AND e."status" = 'PUBLISHED'
    )
  );

CREATE POLICY "muscle_groups_are_readable" ON "MuscleGroup"
  FOR SELECT TO authenticated USING (true);

-- ── Programs (owner reads; only the server writes) ──────────────────────────

ALTER TABLE "Program" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProgramDay" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProgramSlot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VolumeAdjustment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SkippedDay" ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON "Program", "ProgramDay", "ProgramSlot", "VolumeAdjustment", "SkippedDay"
  TO authenticated;

CREATE POLICY "owner_reads_program" ON "Program"
  FOR SELECT TO authenticated USING ("userId" = auth.uid()::text);

CREATE POLICY "owner_reads_program_day" ON "ProgramDay"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "Program" p
      WHERE p."id" = "ProgramDay"."programId" AND p."userId" = auth.uid()::text
    )
  );

CREATE POLICY "owner_reads_program_slot" ON "ProgramSlot"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "ProgramDay" d
      JOIN "Program" p ON p."id" = d."programId"
      WHERE d."id" = "ProgramSlot"."programDayId" AND p."userId" = auth.uid()::text
    )
  );

CREATE POLICY "owner_reads_volume_adjustment" ON "VolumeAdjustment"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "Program" p
      WHERE p."id" = "VolumeAdjustment"."programId" AND p."userId" = auth.uid()::text
    )
  );

CREATE POLICY "owner_reads_skipped_day" ON "SkippedDay"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "ProgramDay" d
      JOIN "Program" p ON p."id" = d."programId"
      WHERE d."id" = "SkippedDay"."programDayId" AND p."userId" = auth.uid()::text
    )
  );

-- ── Training log (owner reads; Realtime rides on these) ─────────────────────

ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SetLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SessionFeedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BodyMetric" ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON "Session", "SetLog", "SessionFeedback" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "BodyMetric" TO authenticated;

CREATE POLICY "owner_reads_session" ON "Session"
  FOR SELECT TO authenticated USING ("userId" = auth.uid()::text);

CREATE POLICY "owner_reads_set_log" ON "SetLog"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "Session" s
      WHERE s."id" = "SetLog"."sessionId" AND s."userId" = auth.uid()::text
    )
  );

CREATE POLICY "owner_reads_session_feedback" ON "SessionFeedback"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "Session" s
      WHERE s."id" = "SessionFeedback"."sessionId" AND s."userId" = auth.uid()::text
    )
  );

CREATE POLICY "owner_manages_body_metric" ON "BodyMetric"
  FOR ALL TO authenticated
  USING ("userId" = auth.uid()::text)
  WITH CHECK ("userId" = auth.uid()::text);

-- ── Realtime ────────────────────────────────────────────────────────────────
-- Only the two tables where cross-device state genuinely matters. Publishing
-- everything would stream changes nobody is listening for.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Session";
    ALTER PUBLICATION supabase_realtime ADD TABLE "SetLog";
  END IF;
END
$$;
