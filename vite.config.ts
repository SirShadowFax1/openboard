import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PIECES_DIR = resolve(ROOT, 'public/pieces');

// Lists the GLB files in public/pieces as `virtual:piece-manifest`, so the
// loader knows which pieces have a model without probing for 404s.
function pieceManifest(): Plugin {
  const id = 'virtual:piece-manifest';
  const resolvedId = '\0' + id;
  const list = () =>
    existsSync(PIECES_DIR) ? readdirSync(PIECES_DIR).filter((f) => f.endsWith('.glb')).sort() : [];

  return {
    name: 'piece-manifest',
    resolveId(source) {
      return source === id ? resolvedId : undefined;
    },
    load(loadId) {
      return loadId === resolvedId ? `export default ${JSON.stringify(list())};` : undefined;
    },
    configureServer(server: ViteDevServer) {
      server.watcher.add(PIECES_DIR);
      const onChange = (file: string) => {
        if (!resolve(file).startsWith(PIECES_DIR) || !file.endsWith('.glb')) return;
        const mod = server.moduleGraph.getModuleById(resolvedId);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
}

// Dev only: POST /__shot?name=x with PNG bytes saves .shots/x.png. Used to
// check renders at full resolution.
function devShots(): Plugin {
  return {
    name: 'dev-shots',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/__shot', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        const name = (new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? 'shot').replace(/[^a-z0-9_-]/gi, '');
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const dir = resolve(ROOT, '.shots');
          mkdirSync(dir, { recursive: true });
          writeFileSync(resolve(dir, `${name}.png`), Buffer.concat(chunks));
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [pieceManifest(), devShots()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    // three.js alone is about 600 kB minified. The app chunk is expected to pass 500 kB.
    chunkSizeWarningLimit: 800,
  },
});
