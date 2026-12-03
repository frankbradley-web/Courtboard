# Courtboard

Phone-friendly roster and practice-plan organizer for club volleyball coaches.

## What it does

- Set your team name and a staff PIN
- Keep the roster (number, position, status)
- Build practice plans with a drill list and timing
- Share one link: anyone can view; staff PIN unlocks editing

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

Local data uses in-memory PGlite (resets when the server restarts). Published apps use Postgres when `cursor-app.json` requests a database.

## Staff PIN

Choose a 4–8 digit PIN at setup. Use **Staff PIN** in the header anytime you need to add or edit players and practices.
