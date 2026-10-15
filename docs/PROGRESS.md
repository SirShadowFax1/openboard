# Progress

Read this and docs/SPEC.md at the start of every session. Update it after every phase.

## Phases

The brief was replaced on 2026-10-15. Phases follow docs/SPEC.md.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Setup: rules, folders, Vite app, Blender check, push | Done |
| 1 | Scene, board, placeholder pieces, local play, 2D mode, home | In progress |
| 2 | Google sign-in, username, schema, online play, server validation, clocks, matchmaking, reconnect | Not started |
| 3 | Elo, tiers, leaderboard, friends, challenges, profile, tests | Not started |
| 4 | Blender cleanup of the user's GLB files, replace placeholders | Waiting for models |
| 5 | Capture animations | Not started |
| 6 | Polish, About, Terms, Privacy, custom domain | Not started |

Checkpoints: 1 after Phase 1 (screenshots at 1440 and 390), 2 after Phase 3 (two-device test plan). Stop at each and wait for approval.

## Done

### Phase 0 (2026-10-14)
- CLAUDE.md with project rules.
- Folders: `src/`, `blender/`, `supabase/migrations/`, `docs/`, `docs/renders/`, `public/pieces/`.
- Vite 8.3.4 + TypeScript 7.0.2 app with a placeholder page. `npm run build` passes.
- Installed: three 0.186.1, chess.js 1.4.0, @supabase/supabase-js 2.117.3, @types/three 0.186.0.
- `.env.example` with the two public Supabase values. `.env.local` is in `.gitignore`.
- `.gitattributes` keeps the repo on LF line endings and marks binary assets.
- Blender check: `blender -b --version` reports Blender 5.2.2 LTS, hash d13f752e3b9c, built 2026-09-15.
- Toolchain: Node 24.19.0, npm 11.17.0.
- Commits use SirShadowFax1 with the GitHub noreply address, set for this repo only.

### New brief (2026-10-15)
- Saved to docs/SPEC.md. CLAUDE.md updated to match: pieces come as GLB, Blender for cleanup only, explicit GRANT in migrations, design check at 1440 and 390.

## Next
- Phase 1, in this order: fonts and theme, scene and hall, board, placeholders and loader, game controller, HUD, 2D board, home and menu, then three critique passes per screen.

## Decisions
- No UI framework. Plain TypeScript and DOM modules with a small router. Keeps the bundle small and matches the stated stack.
- npm is the package manager.
- Supabase env var names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. The legacy anon key also works in the second slot.
- Vite project written by hand, not from the `create-vite` template, so there are no demo files.
- TypeScript 7 defaults `types` to an empty list, so `tsconfig.json` lists `vite/client` explicitly.
- Generated `.blend` files are not committed. The scripts are the source.
- Scratch renders go in `blender/out/` (ignored). Check images go in `docs/renders/` (committed, small JPG).
- Shared Blender helpers live in `blender/common.py`.
- Replaced on 2026-10-15: the plan to model pieces from scratch in Blender with turntable passes. Pieces now come from the user.
- Home menu: one small "Menu" word in the top-right corner opens the panel list. Chosen by the user.

## Open problems
- `/public/logo.png` is not in the repo yet. The board frame and the DOM use a fallback word mark until it is added.
- `.env.local` does not exist yet. The Supabase URL and publishable key are needed before Phase 2.
- Tier names must live in one config file, but tiers are also needed in Postgres for tier-change results. Decide in Phase 3 whether the database reads tiers from a seeded table generated from that config, or returns ratings only and the client maps them.
- Supabase Edge Functions run on Deno. Confirm chess.js loads there through an `npm:` import before Phase 2.
