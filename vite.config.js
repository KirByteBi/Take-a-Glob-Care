import { defineConfig } from 'vite';

const buildId = process.env.GITHUB_SHA?.slice(0, 12) ?? Date.now().toString(36);

export default defineConfig({
  // Las rutas relativas funcionan tanto en dominios propios como en
  // repositorios publicados bajo https://usuario.github.io/repositorio/.
  base: './',
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
  },
  plugins: [
    {
      name: 'take-a-glob-care-version',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ buildId }),
        });
      },
    },
  ],
});
