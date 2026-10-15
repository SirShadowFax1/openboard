# Progress

Read this and docs/SPEC.md at the start of every session. Update it after every phase.

## Phases

The brief was replaced on 2026-10-15. Phases follow docs/SPEC.md.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Setup: rules, folders, Vite app, Blender check, push | Done |
| 1 | Scene, board, placeholder pieces, local play, 2D mode, home | Done, at CHECKPOINT 1 |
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
- Vite 8.3.4 + TypeScript 7.0.2 app. Installed three 0.186.1, chess.js 1.4.0, @supabase/supabase-js 2.117.3.
- `.env.example` with the two public Supabase values. `.env.local` is in `.gitignore`.
- Blender check: `blender -b --version` reports Blender 5.2.2 LTS, hash d13f752e3b9c, built 2026-09-15.
- Toolchain: Node 24.19.0, npm 11.17.0.

### New brief (2026-10-15)
- Saved to docs/SPEC.md. CLAUDE.md updated to match.

### Phase 1 (2026-10-15)
- Hall scene: stone table, back wall and pillars in the dark, one warm spot light from White's left, low fill, about 160 dust specks, slow camera drift on home.
- Board: dark stone frame with bronze coordinates on all four sides, a bronze line around the squares, and "OPEN BOARD" carved at both ends (stand-in for the logo). Squares are separate stones with joints. All textures are generated at startup from seeded noise.
- Placeholder pieces for all six roles in both sets: lathe bodies plus pike, crenels and guard, horse head, mitre and censer, crown and banner pole, crown and sword. Limestone with pewter, basalt with dark bronze.
- One loader (`src/scene/pieces/PieceLibrary.ts`) uses `public/pieces/<side>_<role>.glb` when the file exists, else the placeholder. Tested with a Draco GLB exported from Blender: it replaced the light towers with no code change, scaled to the shared height with the base at y = 0, and removing the file brought the placeholder back.
- Local two-player game on chess.js: click and drag moves, legal move dots and capture rings, selected square, last move, check ring, promotion picker, move list, clocks for 3+0, 5+0, 10+0, 15+10, resign with confirm, draw offer with accept or decline, rematch, flip, three camera views (Behind, Above, Low), sound toggle, turn-the-board-each-move setting.
- Piece motion: lift, travel with a lean, drop and a small settle. Knights hop. Captured pieces tip over and fade, with a small camera shake. A click or key skips motion.
- 2D board with the same controller and input. Switching mid-game keeps the position, the selection and the move list. Own SVG silhouettes of the six roles.
- Low frame rate check: after 3 s, if the average stays under 30 fps for 5 s, the pixel ratio drops to 1 and a toast offers the 2D board. "Keep 3D" stops it asking again.
- Reduced motion: no drift, no shake, piece motion at 0.15 speed, CSS transitions off.
- Home: the scene, the time picker and Play. Play offers Online (not open yet) or This device. Menu in the top-right corner opens Settings; Sign in, Leaderboard, Friends and Profile are listed and disabled.
- Panels slide over the scene: from the right on wide screens (the board moves left to stay visible), as a bottom sheet on phones (the board moves above it).
- Sound: stone-on-wood knocks made with Web Audio, no audio files.

Checked in the browser: scholar's mate and fool's mate end as checkmate with the check ring; castling both sides moves the rooks; en passant removes the right footman; promotion to all four roles, with and without capture; stalemate; threefold repetition; draws by insufficient material; flag at 3+0 is a loss; a flag against a lone knight is a draw; 15+10 adds 10 s after the move; resign, draw offer, rematch, flip, view presets, sound, turn-the-board, 2D switch mid-game. No horizontal overflow on any screen at 1440 or 390. No console errors in the production build.

Page weight (production build, gzip): JS 187 KB (three.js is most of it), CSS 4 KB, fonts 81 KB (Germania One 400, Alegreya Sans 400/500/700, Latin only), HTML 0.5 KB. About 275 KB on first load. GLTFLoader (13 KB) and the Draco decoder (64 KB) load only when a GLB exists.

### Design critique notes, Phase 1
- Home 1440. Pass 1: scene far too dark, table and hall invisible, squares looked like wood, coordinates glowed orange, carved name invisible. Fixed light angle and power, fill, exposure, fog, stone colors, inlay color, carving filled with pale stone dust. Pass 2: blotchy stains on the table, light pieces grey not bone, dark seam on the frame edge. Fixed. Pass 3: time picker too small and faint. Enlarged.
- Home 390. Pass 1: canvas black, camera pushed past the fog in portrait. Fixed with a wider field of view for narrow screens and fog that follows camera distance. Pass 2: board small. More frontal, higher view. Pass 3: slightly more frontal again.
- Game 1440. Pass 1: fine layout, but last move and selection tints too faint. Pass 2: knights read as planks from behind, pewter rendered black, "View Player" label. Turned knights to show their profile, adjusted pewter, renamed views. Pass 3: legal move dots invisible in shadows and on dark squares. Made them unlit bronze, a little larger.
- Game 390. Pass 1: empty bands above and below the board, dark pieces read as blobs from above. Lower camera angle, slot sized to the board, group centered. Pass 2: board still loose in its slot. Tightened slot and fit margin. Pass 3: clocks covered by the board when a bottom sheet opens. Clocks hide while a sheet is open.
- 2D. Pass 1: Draw stayed disabled after moves. Fixed. Pass 2: selection lost when switching from 3D. Fixed. Pass 3: dark dots did not match the 3D board. Bronze now.
- Panels and dialogs. Menu notes were repetitive and wrong for Sign in. "Leave game" was red, which is reserved for check and resign. Promotion picker covered the clock on phones. Low frame rate toast covered Play. All fixed.

## Next
- Wait for approval at CHECKPOINT 1.
- Then Phase 2: Google sign-in with setup steps, username on first login, schema with GRANT and RLS, Edge Function that validates moves and runs clocks, matchmaking, reconnect.

## Decisions
- No UI framework. Plain TypeScript and DOM modules with a small history router (`/` and `/local`). `vercel.json` rewrites every path to `index.html`.
- npm is the package manager.
- Supabase env var names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. The legacy anon key also works in the second slot.
- TypeScript 7 defaults `types` to an empty list, so `tsconfig.json` lists `vite/client`. `vite.config.ts` is checked separately with `tsconfig.node.json`.
- Generated `.blend` files are not committed. Scratch renders in `blender/out/`, check images in `docs/renders/`. Shared Blender helpers in `blender/common.py`.
- Home menu: one small "Menu" word in the top-right corner. Chosen by the user.
- Fonts: Germania One for display, Alegreya Sans for text. Picked from screenshots against Grenze, League Gothic and Vollkorn. Self-hosted through @fontsource.
- Palette tokens live in `src/config/theme.ts` and `src/styles/base.css`. Red only for check and resign.
- Piece models face +z, base center at the origin, y up. Light pieces turn to face the dark side. Overall height per role, weapons included, is in `src/config/pieces.ts` (king 1.52, footman 0.82, a square is 1). Knights get an extra turn of 0.95 rad to show their profile.
- The loader keeps the GLB's x/z origin (cleanup puts it at the base center) and only fixes the base height and scale.
- A Vite plugin lists `public/pieces/*.glb` as `virtual:piece-manifest`, so there are no 404 probes. It reloads the page in dev when a GLB is added or removed.
- Draco: three r186 bundles its own decoder. The loader uses three's smaller glTF build of it (`DRACO_GLTF_CONFIG`).
- three r186 removed PCFSoftShadowMap; using PCFShadowMap with a shadow radius. THREE.Clock is deprecated; using THREE.Timer.
- Clocks: nothing runs until White's first move, then Black's clock starts. Fischer increment is added after every move. The tick runs on a 100 ms interval, so a flag falls even when the page is not drawing.
- A flag is a draw when the side with time left has only a king, or a king and one knight or one bishop. Threefold repetition and the fifty-move rule end the game at once, with no claim needed.
- Local resign is by the side to move. Local draw offers come from the side to move and the other side accepts on the same screen.
- In 2D mode the 3D render loop stops. On home in 2D mode the scene is drawn once as a still backdrop.
- Notation in the move list stays standard SAN (N, B, R, Q, K), which players already read.
- Dev-only URL params, ignored in production: `?fen=` start position, `?clockScale=` faster clocks, `?fakeFps=` fake frame rate, `?reduceMotion` simulate the system setting. `window.__ob` test helpers and the `/__shot` capture endpoint exist only in dev.

## Open problems
- `/public/logo.png` is not in the repo yet. The frame and the game header use the "OPEN BOARD" word mark until it is added. No code change is needed when it arrives.
- `.env.local` does not exist yet. The Supabase URL and publishable key are needed before Phase 2.
- In 3D, a tall piece in front can catch a click meant for the square behind it. Clicking the piece itself works. Revisit with the real models.
- Main JS chunk is 187 KB gzip, mostly three.js. Fine for now. Revisit in Phase 6 for phone load time.
- Tier names must live in one config file, but tiers are also needed in Postgres. Decide in Phase 3 whether the database reads a seeded tier table generated from that config, or returns ratings only and the client maps them.
- Supabase Edge Functions run on Deno. Confirm chess.js loads there through an `npm:` import at the start of Phase 2.
