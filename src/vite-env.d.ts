interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'virtual:piece-manifest' {
  // File names in public/pieces, for example "light_footman.glb".
  const files: string[];
  export default files;
}
