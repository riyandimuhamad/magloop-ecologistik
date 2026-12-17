import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Berkas publik yang ikut disimpan untuk dipakai tanpa sinyal.
const PUBLIC_FILES = ['/index.html', '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

/**
 * Buat dist/sw.js dari templat: daftar berkas build (JS, CSS, font latin) disisipkan agar aplikasi
 * bisa dibuka tanpa sinyal. Versi cache = sidik daftar berkas, jadi build baru = cache baru.
 */
function serviceWorker() {
  return {
    name: 'magloop-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle)
        .filter((f) => /\.(js|css)$/.test(f) || /-latin(-ext)?-wght-normal-.*\.woff2$/.test(f))
        .map((f) => `/${f}`)
        .sort();
      const list = [...PUBLIC_FILES, ...files];
      const version = createHash('sha256').update(list.join('\n')).digest('hex').slice(0, 12);
      const source = readFileSync(new URL('./src/pwa/sw.template.js', import.meta.url), 'utf8')
        .replace("const VERSION = '__VERSION__';", `const VERSION = '${version}';`)
        .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(list)};`);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
});
