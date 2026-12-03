import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'encode-chevrotain-int32-bounds-as-hex',
        renderChunk: {
          order: 'post',
          handler(code) {
            if (!code.includes('chevrotain/chevrotain/issues/564')) return null;

            // PII scanners can mistake these standard integer bounds for phone numbers.
            return code
              .replaceAll('-2147483648', '-0x80000000')
              .replaceAll('2147483647', '0x7fffffff');
          },
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
