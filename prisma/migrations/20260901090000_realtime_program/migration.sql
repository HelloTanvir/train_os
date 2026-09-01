-- §11 names two places where cross-device state actually matters: the active session and
-- program changes. Session and SetLog joined the publication with the RLS migration; this
-- adds Program, so a block rebuilt on a laptop reaches the phone that has the old one open.
--
-- Still deliberately only three tables. Publishing everything would stream changes nothing
-- subscribes to, and every row on the wire is a row RLS has to be evaluated against.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'Program'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE "Program";
    END IF;
  END IF;
END
$$;
