# Ashville

Portfolio cities you can walk around. See [Ashville.md](Ashville.md) for the product brief and phases.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000/demo
npm test           # collision, reachability, config validation and RLS tests
npm run typecheck
```

`/demo` works with no setup. Accounts, the editor (`/app`) and public cities (`/[handle]`) need Supabase; see below. In development, `/dev/editor` opens the editor with the seed city and no account (saving needs Supabase).

## Set up Supabase (accounts and saving)

1. Create a project at https://supabase.com/dashboard (Mumbai region is closest for India).
2. **SQL Editor → New query**: run each file in `supabase/migrations/` in date order (`20261128…_profiles_and_cities.sql`, then `20261129…_theatre_photos_and_resume_imports.sql`).
3. **Project Settings → API keys**: copy the project URL and the publishable key into `.env.local` (copy `.env.example`), and add the same two to Vercel → Settings → Environment Variables.
4. **Authentication → URL Configuration**: Site URL `http://localhost:3000` for now (your real domain later). Add redirect URLs `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback`.
5. **Google sign-in**: in Google Cloud Console create an OAuth client (type "Web application") with the authorised redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`, then paste its client ID and secret into Supabase → Authentication → Sign In / Providers → Google.

6. **Résumé import** ("Fill from résumé" in the editor) uses the Claude API: add `ANTHROPIC_API_KEY` to `.env.local` and to Vercel (server-only; never `NEXT_PUBLIC_`). Each user can import 5 times a day; the PDF is sent to Claude and not stored.

Restart `npm run dev` after changing `.env.local`.

## Layout

- `src/engine/` — the three.js city, ported from `ashville-prototype.html`. `mountCity(el, config)` renders everything from a `CityConfig` (`types.ts`) and returns `{ destroy, stats }`.
  - `layout.ts` fixed town plan (building slots, roads, recommender spots) · `core.ts` seeded rand, materials, signs · `world.ts` static town · `buildings.ts` the six landmarks · `bake.ts` merges static meshes (115 draw groups, same as the prototype) · `collision.ts` pure collision + anti-stuck rules · `cinema.ts` Theatre interior · `ui.ts` HUD built with `textContent` only · `city.ts` runtime.
  - `lighting.ts` keeps the r128 look on current three.js (no colour management, legacy light intensities and point-light falloff).
- `src/engine/schema.ts` — Zod validation for `CityConfig`; every save and every public render goes through it.
- `seed/aswath.json` — Aswath's city. `src/lib/starter.ts` — the placeholder city new users start with.
- `supabase/migrations/` — `profiles` and `cities` with Row Level Security. The public only reads published cities through `get_published_city(handle)`; publishing goes through `publish_city()`.
- `src/app/login`, `src/app/auth/*` — email + password, magic link and Google sign-in. `src/proxy.ts` refreshes the session and guards `/app`.
- `src/app/app` — the editor: a tab per building, live preview, save, publish, unpublish. `src/app/[handle]` — public cities.
- `tests/` — Vitest. `collision.test.ts` builds the real town in Node and flood-fills it; `rls.test.ts` runs the real migration in PGlite (Postgres in WASM) and proves users can't read or edit each other's cities; `schema.test.ts` covers config validation.

## Changes from the prototype

- Phone fast travel to Skills Forge, Hall of Records and the Theatre no longer blacks out the screen (the prototype passed a number where a point was expected and the camera went to NaN).
- The "Enter / Talk" button comes back after closing a drawer while still at the door.
- Links in content must be `https://` (plus a `mailto:` to the owner's own email). Media may be `https://` or a same-site path.
