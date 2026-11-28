# Ashville — portfolio cities

Ashville turns a portfolio into a small 3D city that visitors walk around. Each building is one section of a person's work (career, projects, education, skills, certifications, a theatre for photos and videos). Townspeople ("locals") give recommendations, and a mailbox collects contact requests.

We are turning a single-file prototype into a product. People sign up, fill in their city from an admin portal, and publish it at a public URL. Paid plans come later, through Razorpay.

Owner: Aswath Subramanian (product manager, India). The first city is his own.

## Where we are

`ashville-prototype.html` is the working prototype: one self-contained page, about 1,400 lines, using three.js r128 from cdnjs. It runs as-is in a browser. Treat it as the reference for how the world looks and behaves. Don't keep extending it; port it.

What's inside the prototype, in order:

- **Data:** `ABOUT`, `SECTIONS` (6 buildings: career, projects, education, skills, certs, theatre), `MAIL`, `PEOPLE` (7 recommender slots with placeholder lines), `PLOTS`. This is Aswath's real résumé content. Move it into a seed data file.
- **Look:** a sunset sky shader, ACES tone mapping, warm low sun with shadows, fog, pastel Art Deco buildings with a shared window texture, neon signs drawn on canvas (Pacifico font), glow sprites as two `THREE.Points` draws.
- **World:** roads and sidewalks on a ring and grid, a roundabout with a fountain, a beach with ocean waves, palms, filler buildings and a skyline. Building builders live in `BUILD.{tower, workshop, academy, forge, hall, theatre}`.
- **`bake()`:** merges every static mesh into one draw call per material (about 115 draws in total). Anything that animates is tagged with `dyn()` and skipped. Keep this, or an equivalent, because it's why the page runs well on phones.
- **Dynamic:** player (blocky person built by `makePerson`), recommender NPCs that wave, face you and have speech bubbles, strolling walkers, 8 cars on two loops that stop for the player, mission-style door markers.
- **Controls:** chase camera behind the player. W/S move, A/D turn, Shift runs, drag looks around and springs back, scroll zooms. A touch joystick on phones. The camera pulls in when a building blocks the view (`camGoal`, `camExtra`).
- **Collision:** boxes and circles in `cols`. Anti-stuck rules: if the player is already overlapping something, movement is free until clear; the player slides around round obstacles; `freeSpot()` makes sure fast travel never lands inside a collider. Keep all three; we've had a bug report about getting stuck.
- **UI:** intro card (with "Skip the game and read my résumé"), building drawer panel, RPG dialogue box for locals, a phone menu (P key) for fast travel, a rotating round minimap, area-name toasts, a contact form at the mailbox. Right now the form only opens a `mailto:` link, because the prototype has no backend.
- **Theatre interior:** a separate scene, built lazily on first entry: a raked auditorium with instanced seats, a curved screen and a slideshow (photos 6 s, videos play to the end, letterboxed onto a canvas texture). Media come from `TH.media`.
- **Performance fallback:** on low-end or touch devices, lower pixel ratio and fewer props. If the first 90 frames average under 38 fps, the page drops pixel ratio and then shadows.

## Target stack

- **App:** Next.js (App Router) with TypeScript, deployed on Vercel.
- **3D:** keep plain three.js (latest), ported into ES modules under `src/engine/`. It should mount on a `<canvas>` and render entirely from a `CityConfig` object. No React Three Fiber unless there's a strong reason.
- **Backend:** Supabase. Use it for Postgres, Auth (email magic link or password, plus Google OAuth), Storage for photos and videos, and Row Level Security on every table.
- **Email:** Resend, for contact-message notifications and recommendation invites.
- **Payments (phase 5):** Razorpay Subscriptions. Verify webhook signatures on the server and store subscription status in our own database.
- **Secrets:** only in `.env.local` and in Vercel environment variables. Never commit them.

## Data model (first draft)

- `profiles`: id (matches the auth user), display_name, handle (unique, used in the URL), created_at.
- `cities`: id, owner_id, slug, status (draft or published), theme, `config jsonb` (about, sections, entries, skills, certs and so on, following the `CityConfig` type), published_config jsonb, updated_at.
- `media`: id, city_id, type (photo or video), storage_path, poster_path, caption, sort_order, bytes.
- `recommendations`: id, city_id, author_name, author_role, relationship, lines text[], link, status (pending, approved or hidden), invite_token.
- `contact_messages`: id, city_id, name, email, message, created_at, read_at. Visitors can insert; only the owner can read.
- `subscriptions`: user_id, razorpay_subscription_id, plan, status, current_period_end. Only server webhooks write to it.

The public city page reads `published_config`. The editor writes `config`, and Publish copies it across.

## Phases

1. **Engine and config.** Port the prototype into `src/engine/` modules, driven by a typed `CityConfig`. Put Aswath's data in `seed/aswath.json`. `/demo` must render a city that looks and behaves like the prototype, with the same draw count, controls, anti-stuck rules and theatre. Done when the two look and play the same side by side.
2. **Accounts and editor.** Sign up and log in with email and Google. An `/app` editor with a tab per building, a live preview, save and publish. Public cities at `/[handle]`. RLS tests prove one user can't read or edit another user's city.
3. **Media, locals, mailbox.**
   - Theatre uploads to Supabase Storage, with size and type limits and a video poster frame.
   - Recommendation invite links: recommenders write their own text, and the owner approves it before it appears.
   - The mailbox saves messages to `contact_messages`, emails the owner and adds rate limiting.
4. **Onboarding.** Import a résumé PDF and pre-fill the city using the Claude API (the user reviews every field before publishing). Add starter themes.
5. **Subscriptions.** Razorpay plans and checkout. A webhook route handles activated, charged, halted, cancelled and completed. Plan limits are enforced on the server (storage, video, custom domain, branding). Billing settings page.
6. **Polish.** Visitor analytics for owners, custom domains, a plain-text and SEO version of each city at `/[handle]/text`, moderation tools, a privacy policy and terms (including India's DPDP Act).

## Rules for this codebase

- **Load speed is a feature.** All scenery stays procedural, with no 3D model downloads. A city's first load should stay under about 1 MB before media, and media loads only inside the Theatre.
- **Don't trust user content.** All user-supplied text gets escaped or set with `textContent`, never inserted as HTML. Only accept `https://` links.
- **Résumé first.** Every city must stay readable without playing: keep the "Skip the game" path and the About panel's links to every section.
- **Test the hard parts:** the RLS policies, webhook signature checks, and the engine's collision and anti-stuck logic (try the reachability flood-fill the prototype was checked with).
- **Run it before calling it done.** Run the app and check changes in a real browser before reporting a phase complete.

## Open decisions

- Product name and domain: is "Ashville" the product or only Aswath's city?
- What's free and what's paid.
- Whether users can rename buildings and pick which ones appear, or the set is fixed.
- Razorpay business account and KYC, and whether GST invoicing is needed (check with an accountant).
