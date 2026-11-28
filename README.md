# Ashville

Portfolio cities you can walk around. See [Ashville.md](Ashville.md) for the product brief and phases.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000/demo
npm test           # collision, anti-stuck and reachability tests
npm run typecheck
```

## Layout

- `src/engine/` — the three.js city, ported from `ashville-prototype.html`. `mountCity(el, config)` renders everything from a `CityConfig` (`types.ts`) and returns `{ destroy, stats }`.
  - `layout.ts` fixed town plan (building slots, roads, recommender spots) · `core.ts` seeded rand, materials, signs · `world.ts` static town · `buildings.ts` the six landmarks · `bake.ts` merges static meshes (115 draw groups, same as the prototype) · `collision.ts` pure collision + anti-stuck rules · `cinema.ts` Theatre interior · `ui.ts` HUD built with `textContent` only · `city.ts` runtime.
  - `lighting.ts` keeps the r128 look on current three.js (no colour management, legacy light intensities and point-light falloff).
- `seed/aswath.json` — Aswath's city.
- `src/app/demo` — renders the seed city.
- `tests/` — Vitest. Builds the real town in Node with a stub canvas and flood-fills it for reachability.

## Changes from the prototype

- Phone fast travel to Skills Forge, Hall of Records and the Theatre no longer blacks out the screen (the prototype passed a number where a point was expected and the camera went to NaN).
- The "Enter / Talk" button comes back after closing a drawer while still at the door.
- Links in content must be `https://` (plus a `mailto:` to the owner's own email). Media may be `https://` or a same-site path.
