# Self-hosting Ledger

Runs Ledger and its own Supabase on one machine, reachable only from your own devices. It
replaces everything in [setup.md](setup.md): no Supabase account, public address, domain or mail server is needed.

## What you need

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

## Install

```bash
git clone https://github.com/HelloTanvir/ledger.git ~/self-host/ledger && cd ~/self-host/ledger
deploy/ledger.sh setup
```

It asks for the machine's address (`tailscale status` shows the name, and it ends in `.ts.net`),
your email and a password, then downloads Supabase, writes the secrets, builds, migrates, seeds and
starts everything. At the end it prints two `tailscale serve` commands. Run them once; they survive
a restart. Then open the address on your phone and sign in.

If it stops part way, run `deploy/ledger.sh deploy` and then `deploy/ledger.sh password`.

Settings, data and backups live in `~/ledger`, outside the checkout. Set `LEDGER_HOME` to put them
somewhere else, and keep it set for every command.

## Rest alerts on a locked phone

Optional, and turned on for each phone in Ledger under **Settings**. On an iPhone, add Ledger to the
home screen first (Safari → Share → Add to Home Screen) and turn it on from there.

The machine needs to reach the internet for this, because the notification travels through Apple's
or Google's push service. It carries no training data, only that it was sent and by which Ledger
address. Each machine signs with its own keys, which `deploy` creates once and backups include.

## Everyday commands

| Command                        | What it does                                                       |
| ------------------------------ | ------------------------------------------------------------------ |
| `deploy/ledger.sh update`      | Pulls the latest code, builds, backs up, migrates, seeds, restarts |
| `deploy/ledger.sh password`    | Sets an account's password, or creates an account                  |
| `deploy/ledger.sh backup`      | Backs up now. Ledger is down for under half a minute               |
| `deploy/ledger.sh restore DIR` | Puts a backup back, after backing up what is there                 |
| `deploy/ledger.sh compose …`   | Any docker compose command, such as `ps` or `logs -f ledger`       |

Sign-ups are closed and no mail is sent, so `password` is also how you recover a forgotten one.

## Backups

Schedule one every night with `crontab -e`, using the full path to your checkout:

```
PATH=/usr/local/bin:/usr/bin:/bin
0 3 * * * /home/you/self-host/ledger/deploy/ledger.sh backup >> /home/you/ledger/backup.log 2>&1
```

The `PATH` line is what lets cron find `docker` on a Mac. A machine that is asleep at that hour skips
the backup, so pick a time when it is awake.

The newest 14 are kept in `~/ledger/backups`. **They are on the same disk as the database, so copy
that folder somewhere else as well**, with whatever you already use. Each one holds your secrets,
so treat the copies as private.

To keep them in another folder, write its full path in `~/ledger/backup-dir`:

```bash
echo /home/you/self-host-backups/ledger > ~/ledger/backup-dir
```

Every command uses it from then on, the scheduled backup included. Move the existing backups there
too, or nothing cleans them up. Give Ledger a folder of its own, because it deletes old backups in it.

To move to a new machine, give it the old one's Tailscale name, run `setup` there, then `restore`
with a copied backup. Both machines need the same Supabase version and the same kind of processor
(Intel or AMD, or ARM), because a backup is an exact copy of the database files.

## Updating Supabase

Ledger's `update` leaves Supabase alone. Every few months, and when a release mentions security
fixes, back up and then use Supabase's own updater:

```bash
deploy/ledger.sh backup
cd ~/ledger/supabase && sh update.sh
cd - && deploy/ledger.sh deploy
```

## A guest demo

A second copy of Ledger that anyone can open with one tap, with its own database, secrets and
containers. It needs the same checkout and Docker, but not Tailscale or `setup`.

```bash
deploy/ledger.sh demo start     # build, start, then open http://localhost:3200
deploy/ledger.sh demo stop
```

The first start takes a few minutes. After an update, `demo start` builds the demo again from the
new code. Only this machine can open it: the address is `localhost`.

**Try the demo** makes an account with nine weeks of made-up training. Every visitor gets their own,
and it is deleted when someone opens the demo a day or more later.

Its data lives in `~/ledger-demo` (or `LEDGER_DEMO_HOME`), never in `~/ledger`, and is not backed up.
To remove it, run `deploy/ledger.sh demo compose down --volumes`, then delete `~/ledger-demo`.

Before putting a demo on a public address, limit how many guests can be made: each one is an account
and about 800 rows.

## Google sign-in

Not set up here. Email and password is enough for one person.
