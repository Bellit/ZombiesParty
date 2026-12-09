import { defineConfig } from 'vite';

import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  base: './',
  server: { port: 5180 },
  build: { chunkSizeWarningLimit: 1600 },
  plugins: [cloudflare()]
});
