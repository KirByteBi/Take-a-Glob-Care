import { defineConfig } from 'vite';

export default defineConfig({
  // Las rutas relativas funcionan tanto en dominios propios como en
  // repositorios publicados bajo https://usuario.github.io/repositorio/.
  base: './',
});
