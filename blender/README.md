# Blender scripts

Piece models come from the user as GLB files in `public/pieces/`. Scripts in this folder clean them up. Generated .blend files are not committed.

- `common.py` shared helpers.
- Every script is rerunnable. It starts from the source GLB each time.

Cleanup targets per piece:

- About 15,000 triangles.
- Unified materials.
- Origin at the base center.
- One height system for all pieces.
- Textures baked to 1024 px.
- Draco compression, under 1 MB.
- A pre-fractured version for death effects.

Run a script:

```
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b -P blender/<script>.py
```

Scratch renders go to `blender/out/` (not committed). Check images go to `docs/renders/`.

Blender 5.2 has a different Python API from older versions. Check calls against the 5.2 API docs.
