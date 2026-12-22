# Estado de la implementación del documento «COMO DEBE SER GLOB CARE»

Pausa del 22/12/2026. Copia de seguridad del código anterior: `src.backup-antes-txt/` (se puede borrar cuando todo funcione).

## Hecho

### Archivos nuevos
- `src/world-data.js`: datos del mundo.
  - 5 niveles de competición (Novato, Aprendiz, Veterano, Maestro, Campeonato) con premios.
  - 6 competiciones: frisbee, pelota, carrera limpia, carrera de obstáculos, carrera acuática (en pruebas) y combate.
  - 8 cuidadores bot con su Glob (siempre bien cuidado, evoluciona con el progreso del jugador), saludos, consejos y observaciones sobre hambre, sed, suciedad o buen estado.
  - Compatibilidad entre Globs al cruzarse en los paseos.
  - Movimientos de combate: 3 genéricos y 5 por familia (8 por Glob), con desbloqueo por nivel, amistad y forma. Algunos exclusivos de evoluciones.
  - 16 accesorios (sombrero, gafas/collar, traje, de mano) y reglas de compatibilidad: Glob Rojo forma 1 puede llevar objetos de mano; Ducky Glob no admite sombreros que cubren la cabeza; regla de Old Glob preparada.
  - Basura (categoría «Etc.», vendible) y 5 objetos exclusivos de las tiendas de gangas.
  - 3 canciones para la Cuerda Rítmica.
- `src/ui-kit.js`: panel a pantalla completa, canvas, bucle de animación, dibujo del Glob y accesorios sobre el Glob.
- `src/competitions.js`: las competiciones jugables, con Bombot de presentador y valoración.
  - Frisbee y pelota: lanzamiento arrastrando; la pelota falla al tercer bote.
  - Carrera limpia: en los tramos dorados se acaricia al Glob para que esprinte.
  - Carrera de obstáculos 2D: vallas, túneles y, desde Veterano, agua (hace falta saber nadar).
  - Combate por turnos sin tipos, con 4 movimientos equipados.
- `src/rhythm.js`: Cuerda Rítmica con canciones del juego, MP3 o URL (detección automática de BPM). Da monedas y no tiene competición.
- `src/walk.js`: paseos.
  - Se elige el Glob y se dibuja la ruta, limitada por su rendimiento.
  - El mapa tiene casa, edificios grises, fuentes, parques, piscinas (aparecen unos días y desaparecen otros), 2 o 3 tiendas de gangas y bloques verdes con «?».
  - Acontecimientos: regalos (basura, objetos útiles o accesorios), encuentros con otros Globs, natación en la piscina, frisbee y bots en el parque, y basura o regalos en el suelo que dependen de la amistad.

### Archivos modificados
- `game-state.js`: rendimiento (stamina) con límite por evolución, natación, accesorios, movimientos equipados y migración de partidas antiguas (`ensureGlobDefaults`). `completeContest` acepta victoria y categorías desbloqueadas.
- `game-data.js`: categoría «Etc.» en la mochila; basura y exclusivos añadidos al catálogo.
- `product-catalog.js`: los desbloqueos por concurso usan los nuevos niveles.
- `main.js`: pestaña «Actividades» (antes «Concursos») con competiciones, minijuegos y cuidadores. La ficha incluye movimientos, accesorios, natación y rendimiento. Los accesorios se ven sobre el Glob en casa. La basura se vende en Segunda mano.
- `styles.css`: estilos nuevos al final del archivo. Las animaciones del Glob se aplican ahora a `.glob-body` en lugar de a `img`.

### Arreglos de la segunda sesión
- Pelota y frisbee: ya no se «atrapan» nada más salir, y el lanzamiento funciona como un tirachinas desde donde se pulsa.
- Accesorio de mano recolocado.
- Combate: los rivales son de nivel 1, 4, 8, 12 y 16 según la competición, y su forma crece con el nivel. En Novato, un Glob de nivel 1 necesita los mismos golpes para ganar que el rival.
- Cuerda Rítmica:
  - La cuerda toca el suelo en cada pulso y hay una cuenta atrás.
  - Las URL suenan aunque el servidor no permita analizarlas.
  - El reloj sigue al propio audio para no desincronizarse.
  - Sobran pulsos si la canción es más corta: se recortan.
  - Si la música no carga, aparece un aviso con la opción de elegir otra canción.
  - La precisión se calcula sobre los pulsos jugados.

### Verificación
- `vite build` compila sin errores. Se ejecuta con `node node_modules\vite\bin\vite.js build`, porque `npx` está bloqueado por la política de PowerShell.
- Un script de prueba (fuera del proyecto) comprobó 34 puntos de la lógica y pasaron todos:
  - Migración de partidas antiguas y rendimiento limitado por evolución.
  - 8 movimientos por Glob, 3 genéricos y máximo 4 equipados.
  - Reglas de accesorios de Ducky y del Glob Rojo.
  - Niveles que se abren al ganar y premios solo con victoria.
  - Bots bien cuidados que evolucionan y comentan el estado del Glob.
  - Basura vendible y equilibrio del combate en Novato.

## Falta por hacer

### Pruebas pendientes en el navegador (`npm run dev`)
Nada de lo siguiente se ha visto todavía en pantalla:
- Partida nueva y partida guardada antigua (migración).
- Cada competición en los 5 niveles: equilibrio, desbloqueo del siguiente nivel y productos desbloqueados.
- Paseo completo: dibujo de la ruta en ratón y móvil, diálogos, tienda de gangas y regreso a casa.
- Cuerda Rítmica con canción del juego, MP3 y URL.
- Posición de los accesorios en cada Glob y forma. Puede hacer falta ajustar a mano los anclajes de `getAnchors` en `ui-kit.js`.
- Vista en móvil del panel de actividades.

### Pendiente de diseño (el documento lo deja abierto)
- Carrera acuática: está como «modalidad en pruebas» y reutiliza la carrera limpia en el agua.
- Objetos exclusivos de las tiendas de gangas: hay 5 provisionales y el documento dice que hay que reinventarlos.
- Old Glob: la regla de sombreros está preparada, pero el Glob no existe todavía.
- Ilustraciones definitivas de accesorios, basura y exclusivos (ahora son SVG provisionales).
