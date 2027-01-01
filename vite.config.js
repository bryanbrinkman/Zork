import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `npm run build:single` writes one self-contained HTML file to dist-single/
export default defineConfig(({ mode }) => ({ plugins: mode === 'single' ? [viteSingleFile()] : [], base: './', build: { target: 'es2020', chunkSizeWarningLimit: 900 }, server: { host: true } }));
