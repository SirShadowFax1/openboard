# Blender scripts

Every 3D piece is built by a script in this folder. The scripts are the source. Generated .blend files are not committed.

- `common.py` shared helpers: materials, mesh tools, turntable render, GLB export.
- One script per piece, for example `footman.py`.
- Every script is rerunnable. It clears the scene and builds the piece from nothing.

Run a script:

```
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b -P blender/footman.py
```

Output:

- GLB files go to `public/pieces/`. Each must be under 1 MB.
- Scratch renders go to `blender/out/` (not committed).
- Final turntable images go to `docs/renders/`.

Blender 5.2 has a different Python API from older versions. Check calls against the 5.2 API docs.
