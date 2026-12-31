# Setting up Ledger against a live Supabase project

Everything in Ledger runs against a local Docker Postgres out of the box. Three things do
not, because they are not database features: **Google sign-in, Storage uploads and
Realtime**. This document takes you from a fresh Supabase account to all three working,
locally and then in production.

Allow about twenty minutes, most of it waiting on project provisioning and Google's consent
screen form.

- [Part 1 — Create the Supabase project](#part-1--create-the-supabase-project)
- [Part 2 — Copy the connection strings](#part-2--copy-the-connection-strings)
- [Part 3 — Copy the API keys](#part-3--copy-the-api-keys)
- [Part 4 — Push the schema](#part-4--push-the-schema)
- [Part 5 — Seed the exercise library](#part-5--seed-the-exercise-library)
- [Part 6 — Create the Storage bucket](#part-6--create-the-storage-bucket)
- [Part 7 — Google sign-in](#part-7--google-sign-in)
- [Part 8 — Start it and verify](#part-8--start-it-and-verify-the-three-untested-paths)
- [Part 9 — Deploy](#part-9--deploy)
- [Self-hosting](#self-hosting): everything on your own machine, instead of Parts 1 to 9
- [Troubleshooting](#troubleshooting)

---

## Before you start

A fresh clone's `.env` points at the Docker container and carries placeholder Supabase
values:

| Variable                        | Out of the box                    | Becomes             |
| ------------------------------- | --------------------------------- | ------------------- |
| `DATABASE_URL`                  | `postgresql://…@127.0.0.1:54329/` | Supabase pooled     |
| `DIRECT_URL`                    | the same local URL                | Supabase direct     |
| `NEXT_PUBLIC_SUPABASE_URL`      | `https://placeholder.supabase.co` | your project URL    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | placeholder                       | real key            |
| `SUPABASE_SERVICE_ROLE_KEY`     | placeholder                       | real key            |
| `SUPER_ADMIN_EMAIL`             | placeholder                       | the address you use |
| `NEXT_PUBLIC_SITE_URL`          | `http://localhost:3000`           | unchanged           |

That is the whole reason the three paths above are unexercised: a Docker Postgres has no
auth server, no bucket and no realtime.

The file is `.env` — not `.env.local` — and it is gitignored. Never commit it.

---

## Part 1 — Create the Supabase project

1. Go to <https://supabase.com/dashboard> and sign in.
2. Click **New project**.
3. Fill in:
   - **Name** — `ledger`
   - **Database Password** — click _Generate a password_ and **copy it somewhere now**.
     Supabase will not show it again and you need it in step 6.
   - **Region** — the one physically closest to you. This is the single biggest factor in
     how fast the app feels.
   - **Plan** — Free is enough.
4. Click **Create new project** and wait roughly two minutes for provisioning.

> **If the generated password contains `@`, `:`, `/`, `?`, `#`, `[`, `]` or `%`** you must
> percent-encode it inside the connection string later, or the URL parser reads your
> password as a hostname. `@` → `%40`, `#` → `%23`, `/` → `%2F`. The easier path is to
> reset it to something alphanumeric under Settings → Database → Reset database password.

---

## Part 2 — Copy the connection strings

5. With the project open, click **Connect** in the top bar.
6. Take two of the connection modes offered:

   | Mode in the dialog                 | Port | Goes into      |
   | ---------------------------------- | ---- | -------------- |
   | **Transaction pooler**             | 6543 | `DATABASE_URL` |
   | **Direct connection** (or Session) | 5432 | `DIRECT_URL`   |

   Copy each string verbatim. The `aws-0-` / `aws-1-` prefix and the region differ per
   project, so hand-typing the host is a reliable way to waste ten minutes. Replace the
   literal `[YOUR-PASSWORD]` placeholder in each with the password from step 3.

7. Put both in `.env`. `DATABASE_URL` **must keep** its query parameters:

   ```bash
   DATABASE_URL="postgresql://postgres.abcdefgh:PASSWORD@aws-1-eu-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
   DIRECT_URL="postgresql://postgres.abcdefgh:PASSWORD@aws-1-eu-west-2.pooler.supabase.com:5432/postgres"
   ```

`?pgbouncer=true&connection_limit=1` is not decoration. Without it Prisma reaches for
prepared statements and named cursors that a transaction pooler cannot honour, and you get
intermittent `prepared statement "s0" already exists` under load.

Why two connections at all: the app runs serverless and would exhaust Postgres backends
without the pooler, while `prisma migrate` needs a real session because DDL and advisory
locks do not survive a transaction pooler.

---

## Part 3 — Copy the API keys

8. Go to **Project Settings → API Keys** (older projects: Settings → API).
9. Copy three values into `.env`:

   | Dashboard label                                         | Env variable                    |
   | ------------------------------------------------------- | ------------------------------- |
   | Project URL (`https://<ref>.supabase.co`)               | `NEXT_PUBLIC_SUPABASE_URL`      |
   | `anon` `public` — or `publishable` (`sb_publishable_…`) | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
   | `service_role` `secret` — or `secret` (`sb_secret_…`)   | `SUPABASE_SERVICE_ROLE_KEY`     |

10. Set `SUPER_ADMIN_EMAIL` to the address you will sign in with. If you intend to test
    Google sign-in, this must be your Google account's email, character for character.
11. Leave `NEXT_PUBLIC_SITE_URL="http://localhost:3000"`. No trailing slash — one produces
    a redirect to `http://localhost:3000//callback`, which Google rejects.
12. Save, then check that Prisma can reach the database:

    ```bash
    npx prisma db execute --stdin <<< "select current_database();"
    ```

    Silence means success. An error means Part 2 is wrong; fix it before going on.

---

## Part 4 — Push the schema

13. Apply every migration:

    ```bash
    npm run db:deploy
    ```

    You should see each one applied in order, ending with `20260831182000_rls` and
    `20260901090000_realtime_program`.

    This creates the tables, the CHECK constraints and partial unique indexes, enables RLS
    on every table, and adds `Session`, `SetLog` and `Program` to the `supabase_realtime`
    publication.

    The RLS migration runs against plain Postgres as well as Supabase: it creates the
    `anon` / `authenticated` roles and an `auth.uid()` stand-in only when they are absent,
    and never overwrites Supabase's real ones.

14. Confirm RLS landed. In the dashboard, **Database → Tables** should show a green _RLS
    enabled_ badge against every table. Or assert it:

    ```bash
    npx vitest run prisma/migrations/rls.test.ts
    ```

    Against Supabase this also verifies the realtime publication, which is a no-op locally.

---

## Part 5 — Seed the exercise library

15. Run the seed through the **direct** connection — bulk inserts and a transaction pooler
    are a poor pairing, and this is a one-off:

    ```bash
    DATABASE_URL="$(grep '^DIRECT_URL' .env | cut -d'"' -f2)" npm run db:seed
    ```

    Expect a summary ending in roughly `911 exercises, 322 programmable`. Against a remote
    database it takes thirty to ninety seconds.

The seed is idempotent by construction: every write upserts by slug and passes through the
provenance rules first, so re-running it refreshes what nobody has touched and leaves an
admin's edits exactly where they are. Run it as often as you like.

---

## Part 6 — Create the Storage bucket

16. Dashboard → **Storage** → **New bucket**.
17. Name it exactly `exercise-media`. Lowercase, one hyphen. The name is a constant in
    `src/lib/admin/media.ts`; any other name and every upload 404s.
18. Toggle **Public bucket** on. The app serves clips through `getPublicUrl()` without
    signing, so a private bucket renders broken images.
19. **Save.**

No bucket policies are needed: uploads go through the service-role key server-side, and
reads are public.

Accepted formats, enforced before anything reaches Supabase: PNG, JPEG, WebP, GIF, MP4,
WebM, up to 8 MB.

---

## Part 7 — Google sign-in

This is the step that goes wrong most often, because **there are two different callback
URLs and they are not interchangeable**:

| URL                                          | Configured in            | Meaning                      |
| -------------------------------------------- | ------------------------ | ---------------------------- |
| `https://<ref>.supabase.co/auth/v1/callback` | **Google Cloud Console** | Google returns to Supabase   |
| `http://localhost:3000/callback`             | **Supabase**             | Supabase returns to your app |

Swapping them produces `redirect_uri_mismatch`, the error you are most likely to meet.

### 7a — Google Cloud Console

20. Go to <https://console.cloud.google.com> and create or select a project.
21. **APIs & Services → OAuth consent screen.** Choose **External**. Fill in the app name,
    your email as support contact and your email as developer contact. Save.
22. On the **Audience** page, under _Test users_, **Add users** and add the address in
    `SUPER_ADMIN_EMAIL`. While the app is in Testing mode only listed users can sign in.
23. **APIs & Services → Credentials → Create Credentials → OAuth client ID.**
    - Application type: **Web application**
    - Name: `Ledger`
    - **Authorised redirect URIs → Add URI:**
      `https://<your-ref>.supabase.co/auth/v1/callback`

    Use your real project ref — it is the subdomain in `NEXT_PUBLIC_SUPABASE_URL`.

24. **Create**, then copy the **Client ID** and **Client Secret**.

### 7b — Supabase

25. Dashboard → **Authentication → Sign In / Providers → Google**.
26. Enable **Sign in with Google**, paste the Client ID and Client Secret, **Save**.
27. Dashboard → **Authentication → URL Configuration**:
    - **Site URL:** `http://localhost:3000`
    - **Redirect URLs → Add URL:** `http://localhost:3000/callback`

    That second one is what `signInWithGoogleAction` sends as `redirectTo`. Supabase
    refuses any redirect target not on this list.

### 7c — Email and password

The app also offers email plus password. Supabase requires email confirmation by default,
and the sign-up action says so honestly: _"Check your email to confirm the address, then
sign in."_

28. For local testing either use the confirmation email, or turn confirmation off under
    **Authentication → Sign In / Providers → Email → Confirm email**. Turn it back on
    before anyone else uses the app.

---

## Part 8 — Start it and verify the three untested paths

29. Restart the dev server so it picks up the new `.env`:

    ```bash
    npm run dev
    ```

30. Open <http://localhost:3000>.

Now walk the three paths that have never executed, in this order — each depends on the one
before it.

### Check 1 — the OAuth round-trip

31. Click **Continue with Google** on the sign-in screen.
32. Expected: Google's consent screen, then back to `/callback`, then `/today`.
33. Because your address matches `SUPER_ADMIN_EMAIL`, the callback route provisions you and
    promotes you to `SUPER_ADMIN` on this first sign-in. Confirm at
    <http://localhost:3000/admin> — it should load rather than redirect.
34. If you had already signed in with that address _before_ setting the variable:

    ```bash
    npm run bootstrap:super-admin
    ```

    It refuses to act when someone else already holds the seat, by design. There is exactly
    one owner.

### Check 2 — a Storage upload

35. **Admin → Library**, open any exercise, upload an image or a short clip.
36. Expected: the file renders in the detail view and appears in Supabase → Storage →
    `exercise-media` under a path like `barbell-back-squat/0-<random id>.png`.
37. Upload a second file to the same slot. Expected: it replaces rather than duplicates —
    one file, one row, and the new clip shows straight away.

### Check 3 — Realtime

38. Complete onboarding to generate a program, then start today's session.
39. Open the same session URL in a second tab.
40. Log a set in the first tab. Expected: the second updates within a second or two, with
    no refresh.
41. If it does not: **Database → Publications → `supabase_realtime`** should list `Session`,
    `SetLog` and `Program`. The migration adds them, but only if the publication existed
    when it ran.

Realtime failing is deliberately silent in the UI — the session works offline and the queue
retries regardless — so check the publication rather than the screen.

---

## Part 9 — Deploy

42. Push to GitHub, then import the repo at <https://vercel.com/new>. Framework detection
    handles the build; no overrides.
43. Add all seven variables under **Settings → Environment Variables**, identical to `.env`
    except:

    ```bash
    NEXT_PUBLIC_SITE_URL="https://your-app.vercel.app"
    ```

    Your real domain, no trailing slash.

44. In Supabase → **Authentication → URL Configuration**, add the production callback
    alongside the local one:

    ```
    https://your-app.vercel.app/callback
    ```

    Keep `http://localhost:3000/callback` on the list so local development keeps working.

45. In Google Cloud Console, change nothing. Its redirect URI points at Supabase, which is
    the same in both environments — the payoff for the two-callback design.
46. Deploy. The database already carries schema and seed data from Parts 4 and 5, so there
    is nothing to run afterwards.
47. Before letting anyone else in: turn **Confirm email** back on, and publish the Google
    consent screen out of Testing mode, or only your listed test users can sign in.

---

## Self-hosting

Runs Ledger and its own Supabase on one machine, reachable only from your own devices. It
replaces Parts 1 to 9: no Supabase account, public address, domain or mail server is needed.

### What you need

- A machine that stays on, with Docker, git and openssl. Linux suits it best; a laptop that sleeps
  does not. 8 GB of memory is comfortable, because Ledger is also built there. Running, the whole
  stack uses well under 1 GB for one person.
- [Tailscale](https://tailscale.com) on that machine and on your phone, signed in to the same
  account. In its admin console, turn on MagicDNS and HTTPS certificates.

On a Mac, install Tailscale's Standalone version, and turn on **Start Docker Desktop when you sign
in** so Ledger comes back after a restart. While the Mac sleeps, phones cannot reach it: a phone that
has opened Ledger before can still log a workout, and sends it later.

Ledger needs a real HTTPS address, because browsers refuse the service worker behind offline
opening without one. Tailscale provides it without opening the machine to the internet.

Pick the machine's name in Tailscale before you start. The address is compiled into the app and
saved with every uploaded clip, so changing it later is work.

### Install

```bash
git clone https://github.com/HelloTanvir/train_os.git && cd train_os
deploy/ledger.sh setup
```

It asks for the machine's address (`tailscale status` shows the name, and it ends in `.ts.net`),
your email and a password, then downloads Supabase, writes the secrets, builds, migrates, seeds and
starts everything. At the end it prints two `tailscale serve` commands. Run them once; they survive
a restart. Then open the address on your phone and sign in.

If it stops part way, run `deploy/ledger.sh deploy` and then `deploy/ledger.sh password`.

Settings, data and backups live in `~/ledger`, outside the checkout. Set `LEDGER_HOME` to put them
somewhere else, and keep it set for every command.

### Rest alerts on a locked phone

Optional, and turned on for each phone in Ledger under **Settings**. On an iPhone, add Ledger to the
home screen first (Safari → Share → Add to Home Screen) and turn it on from there.

The machine needs to reach the internet for this, because the notification travels through Apple's
or Google's push service. It carries no training data, only that it was sent and by which Ledger
address. Each machine signs with its own keys, which `deploy` creates once and backups include.

### Everyday commands

| Command                        | What it does                                                       |
| ------------------------------ | ------------------------------------------------------------------ |
| `deploy/ledger.sh update`      | Pulls the latest code, builds, backs up, migrates, seeds, restarts |
| `deploy/ledger.sh password`    | Sets an account's password, or creates an account                  |
| `deploy/ledger.sh backup`      | Backs up now. Ledger is down for under half a minute               |
| `deploy/ledger.sh restore DIR` | Puts a backup back, after backing up what is there                 |
| `deploy/ledger.sh compose …`   | Any docker compose command, such as `ps` or `logs -f ledger`       |

Sign-ups are closed and no mail is sent, so `password` is also how you recover a forgotten one.

### Backups

Schedule one every night with `crontab -e`, using the full path to your checkout:

```
PATH=/usr/local/bin:/usr/bin:/bin
0 3 * * * /home/you/train_os/deploy/ledger.sh backup >> /home/you/ledger/backup.log 2>&1
```

The `PATH` line is what lets cron find `docker` on a Mac. A machine that is asleep at that hour skips
the backup, so pick a time when it is awake.

The newest 14 are kept in `~/ledger/backups`. **They are on the same disk as the database, so copy
that folder somewhere else as well**, with whatever you already use. Each one holds your secrets,
so treat the copies as private.

To move to a new machine, give it the old one's Tailscale name, run `setup` there, then `restore`
with a copied backup. Both machines need the same Supabase version and the same kind of processor
(Intel or AMD, or ARM), because a backup is an exact copy of the database files.

### Updating Supabase

Ledger's `update` leaves Supabase alone. Every few months, and when a release mentions security
fixes, back up and then use Supabase's own updater:

```bash
deploy/ledger.sh backup
cd ~/ledger/supabase && sh update.sh
cd - && deploy/ledger.sh deploy
```

### Google sign-in

Not set up here. Email and password is enough for one person.

---

## Troubleshooting

| Symptom                                  | Cause                                                | Fix                                                                                            |
| ---------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Server environment is not configured`   | A variable missing or malformed                      | The error names the failing key. `SUPER_ADMIN_EMAIL` must parse as an email; both URLs as URLs |
| `Can't reach database server`            | Wrong host, port or password                         | Re-copy from the Connect dialog; check the password for characters needing encoding            |
| `prepared statement "s0" already exists` | `?pgbouncer=true` missing from `DATABASE_URL`        | Add it and restart                                                                             |
| `redirect_uri_mismatch` from Google      | Google holds the app URL instead of the Supabase one | Google's URI is `https://<ref>.supabase.co/auth/v1/callback`                                   |
| Bounced to `/sign-in?reason=callback`    | `http://localhost:3000/callback` not allow-listed    | Add it under URL Configuration                                                                 |
| Bounced to `/sign-in?reason=blocked`     | The account's status is `BLOCKED`                    | Unblock from `/admin/people`                                                                   |
| `/admin` redirects away                  | Your email is not `SUPER_ADMIN_EMAIL`                | Fix the variable, then `npm run bootstrap:super-admin`                                         |
| Uploads fail                             | Bucket missing or misnamed                           | It must be exactly `exercise-media`                                                            |
| Images broken after upload               | Bucket is private                                    | Storage → bucket → Settings → make public                                                      |
| The second tab never updates             | Tables not in the publication                        | Database → Publications → `supabase_realtime`                                                  |
| Empty library                            | The seed never ran against this database             | Re-run step 15                                                                                 |
