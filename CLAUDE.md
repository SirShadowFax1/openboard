# Open Board

A chess site with original 3D medieval pieces. Built from scratch. Do not reuse code, style or assets from any older Open Board.

Read docs/PROGRESS.md at the start of every session.

## Stack

- Vite, TypeScript, Three.js, chess.js
- Supabase: auth (Google only), Postgres, Realtime, Edge Functions
- Vercel for hosting
- Blender 5.2.2 LTS for all 3D models

## Layout

- `src/` site code
- `blender/` piece scripts, plus `blender/common.py` for shared helpers
- `public/pieces/` exported GLB files
- `supabase/migrations/` schema changes, one SQL file per change
- `supabase/functions/` Edge Functions
- `docs/` PROGRESS.md and other docs
- `docs/renders/` final turntable images

## Commands

- `npm run dev` start the dev server on port 5173
- `npm run build` type check and build to `dist/`
- Run a Blender script:
  `"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b -P blender/<piece>.py`

Blender 5.2 has a different Python API from older versions. Check calls against the 5.2 API docs, not older tutorials.

## Rules

### 3D assets
- All 3D assets are original designs made in Blender through scripts in `/blender`. Never copy existing products, films or games.
- Medieval roles only: king, queen, archbishop, knight, tower, footman.
- Blender scripts are rerunnable. One script per piece. Shared helpers in one file (`blender/common.py`).
- Export GLB to `/public/pieces`. Each GLB under 1 MB.
- After every piece, render a turntable image, look at it, and improve it before moving on.

### Game logic and server
- Use chess.js for move rules.
- Validate every move on the server. Never trust the client.
- Elo and tier changes are computed in a Postgres function, not in the browser.

### Database
- Schema changes go in `/supabase/migrations` as files.
- Row level security on every table.

### Secrets
- Secrets go in `.env.local`, which is in `.gitignore`. Never commit keys.
- Never ask the user for the service_role key or the secret key.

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
