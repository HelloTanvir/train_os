-- Revoke the `authenticated` UPDATE grant on "User".
--
-- `GRANT SELECT, UPDATE ON "User"` is a table-level grant, so it covered role, status, email
-- and id. The policy guarding it constrained `id = auth.uid()` in both USING and WITH CHECK
-- and said nothing about *which columns* may change — so any signed-in member could take the
-- publishable key out of the JS bundle and their own token out of the cookie and
-- `PATCH /rest/v1/User?id=eq.<their own uid>` with {"role":"ADMIN"}, or lift a block they had
-- just been given with {"status":"ACTIVE"}.
--
-- Nothing in the application writes User through the Supabase client — every write goes
-- through a server action and Prisma — so the grant bought nothing and gave away everything.
-- Reads stay: the client needs them for Realtime and for its own row.
--
-- If a client-side preference write is ever wanted, it needs a column-level
-- `GRANT UPDATE ("unitPreference", "displayName")`, never the table.
REVOKE UPDATE ON "User" FROM authenticated;
DROP POLICY IF EXISTS "user_updates_own_row" ON "User";
