# Open Board

A chess site with 3D medieval pieces. Built from scratch. Do not reuse code, style or assets from any older Open Board, and copy no look from other chess sites.

The product spec is docs/SPEC.md. Read it and docs/PROGRESS.md at the start of every session.

## Stack

- Vite, TypeScript, Three.js, chess.js
- Supabase: auth (Google only), Postgres, Realtime, Edge Functions
- Vercel for hosting
- Blender 5.2.2 LTS for cleanup of piece models

## Layout

- `src/` site code
- `blender/` cleanup scripts, plus `blender/common.py` for shared helpers
- `public/pieces/` piece GLB files (`light_footman.glb`, `dark_king.glb`, ...)
- `supabase/migrations/` schema changes, one SQL file per change
- `supabase/functions/` Edge Functions
- `docs/` SPEC.md, PROGRESS.md and other docs
- `docs/renders/` check images per piece

## Commands

- `npm run dev` start the dev server on port 5173
- `npm run build` type check and build to `dist/`
- Run a Blender script:
  `"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b -P blender/<script>.py`

Blender 5.2 has a different Python API from older versions. Check calls against the 5.2 API docs, not older tutorials.

## Rules

### 3D assets
- Piece models come from the user as GLB files. Do not model pieces from scratch.
- Medieval roles only: footman with pike, tower with guard, mounted knight, archbishop with censer, queen with banner pole, king with sword.
- Blender is for cleanup only, through rerunnable scripts in `/blender`. Shared helpers in one file (`blender/common.py`).
- Cleanup targets: about 15,000 triangles, unified materials, origin at the base center, one height system for all pieces, textures baked to 1024 px, Draco compression, each GLB under 1 MB, and a pre-fractured version of each piece for death effects.
- Until a GLB exists, the game uses a lathe placeholder through the same loader. Adding a GLB must need no code change.
- After cleanup, render a check image per piece, look at it, and fix problems before moving on.

### Game logic and server
- Use chess.js for move rules.
- Validate every move on the server. Never trust the client.
- Elo and tier changes are computed in a Postgres function, not in the browser.
- Players must never be able to write their own rating, tier or results.

### Database
- Schema changes go in `/supabase/migrations` as files.
- Auto-expose of new tables is off. Every migration needs explicit GRANT statements.
- Row level security and policies on every table.

### Secrets
- Secrets go in `.env.local`, which is in `.gitignore`. Never commit keys.
- Never ask the user for the service_role key or the secret key.

### Design
- Follow the look in docs/SPEC.md, including its banned list.
- Design every screen at 1440 and 390 px wide. After building a screen, screenshot both widths, critique it against the spec, and do three improvement passes before showing the user.
- Respect `prefers-reduced-motion`.

### Writing style
Applies to UI text, comments, commit messages and docs.
- Plain, short, direct.
- No italics.
- No filler or marketing words: seamless, elevate, unleash, robust, crafted, journey, realm and similar.
- No emojis.

### Working
- Ask before adding paid services or large dependencies.
- After each visual change, run the site, screenshot it, and check it before saying it is done.
- Keep docs/PROGRESS.md updated after every phase: what is done, what is next, open problems.
- If a choice can be made without the user, make it and note it in docs/PROGRESS.md. Ask only when it cannot be decided.
