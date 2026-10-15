# Spec

This brief replaces the first one. Received 2026-10-15.

## Changes from the earlier plan

1. Do not model pieces from scratch in Blender. Piece models arrive from the user as GLB files named like `light_footman.glb` and `dark_king.glb`, placed in `/public/pieces`. Blender is for cleanup only: reduce each piece to about 15,000 triangles, unify materials, set the origin at the base center, scale all pieces to one height system, bake textures to 1024 px, export under 1 MB each with Draco, and cut a pre-fractured version of each piece for death effects.
2. Until the models arrive, use simple placeholder pieces (lathe shapes) behind one loader, so a GLB replaces a placeholder with no other code change.
3. The old Open Board is gone. Copy no look from it or from other chess sites.
4. The logo is at `/public/logo.png`, black on transparent. Use an inverted copy on dark backgrounds.

## The look

The board is the interface.

- Home is a full-screen 3D scene: a stone table in a dim hall, one warm light from the side, slow camera drift, a few dust specks. The board sits in the middle with the logo carved into the frame. One Play button and a time control picker. Nothing else above the fold.
- Leaderboard, friends and profile are panels that slide over the scene. The scene stays alive behind them.
- Palette: near-black, bone, bronze. One red, used only for check and resign. Light pieces are bone-white limestone with pewter inlay. Dark pieces are black basalt with dark bronze inlay.
- Type: one heavy condensed display face and one readable text face. Not Inter, Roboto, Arial or system fonts.
- Banned: gradient washes, glass effects, cards with colored left borders, three-column feature rows, a centered hero over three boxes, emoji, stock icon packs, stock photos.
- Motion: pieces lift and set down with weight, a small camera shake on captures, stone-on-wood sounds, reduced-motion respected.
- Design every screen at 1440 and 390 px wide. After building each one, screenshot both widths, critique it honestly against this list, and do three improvement passes before showing the user.

## Gameplay

- Rules with chess.js, drag and click moves, legal move dots, last move and check highlights, promotion picker, move list, flip board, camera presets, sound toggle.
- Modes: online, local two-player, and a 2D mode that is suggested automatically when frame rate drops.
- Clocks 3+0, 5+0, 10+0, 15+10. Resign, draw offer, rematch, reconnect after a dropped connection.
- Google sign-in through Supabase Auth, then a unique username on first login. No passwords.
- Rating starts at 1000. Standard Elo, K 40 for a player's first 30 games, 20 after that, 10 above 2000. Show "+X / -Y" before each rated game. Compute it in a Postgres function called by the server when a game ends.
- Tiers, with badge and profile frame, shown on the leaderboard, in games and on profiles, with a tier-up screen: Peasant under 900, Squire 900-1099, Knight 1100-1299, Baron 1300-1499, Earl 1500-1699, Duke 1700-1899, Prince 1900-2099, King 2100 and up. Keep names and ranges in one config file.
- Friends: add by username, accept or decline, online status, challenge a friend. Leaderboard: top 100, filter by tier, show my own rank. Profile: rating, tier, win/loss/draw, recent games.
- Auto-expose of new tables is off on the Supabase project. Every migration needs explicit GRANT statements and RLS policies. Players must never be able to write their own rating, tier or results.

## Capture animations

Models are rigid, so animate with transforms, the pre-fractured shards and particles. The capturing piece attacks and the captured piece dies in a way that fits.

- Knight: charges and cuts down.
- Tower: slams down and crushes.
- Archbishop: strikes with the censer.
- Queen: sweeps with the banner pole.
- King: one execution blow.
- Footman: stabs with the pike.

The captured piece falls, shatters or crumbles to dust. Each animation takes 1 to 1.5 seconds, is skippable, and can be turned off in settings.

## Phases

1. Scene, board, placeholder pieces, local play, 2D mode, home screen. CHECKPOINT 1: show screenshots at both widths and stop.
2. Google sign-in (with exact setup steps for the user), username, schema, online play with server-side move validation, clocks, matchmaking, reconnect.
3. Elo, tiers, leaderboard, friends, challenges, profile. Tests for the rating function and perft tests for the rules. CHECKPOINT 2: give the user a two-device test plan and stop.
4. When the GLB files arrive: Blender cleanup, replace placeholders, render a check image per piece.
5. Capture animations, tested against every piece type.
6. Polish: phone performance, About, Terms and Privacy pages, then the exact steps to connect the user's domain.

Decide small things without asking and note them in docs/PROGRESS.md.
