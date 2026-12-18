# Take a Glob Care

Prototipo web jugable del segundo spin-off de **Glob Defenders VS. Pyces**, inspirado en los juegos de crianza y cuidado de mascotas.

## Estado actual

- Adopción inicial gratuita entre Glob Verde, Rojo, Amarillo y Negro.
- Las siguientes adopciones cuestan PyCoins.
- Necesidades de comida, agua, limpieza, diversión y amistad.
- Acciones de comida, agua, baño y mimos.
- Juego de pelota con experiencia y recompensas.
- Personalidad fija por especie y rasgo secundario individual.
- Perfil con bienestar, experiencia y progreso de evolución.
- Bombot presenta las adopciones y prepara los concursos.
- Guardado automático en el navegador mediante `localStorage`.
- Interfaz adaptable para ordenador y móvil.

El diseño del Glob Amarillo es provisional y usa una variación de color del Glob Verde hasta disponer de su ilustración definitiva.

## Familias y personalidad

La familia establece una tendencia general, pero cada Glob recibe además un rasgo individual. Dos Globs de la misma familia no tienen por qué comportarse exactamente igual.

- **Verde — Equilibrados:** originales, tranquilos, sociables y adaptables.
- **Roja — Enérgicos:** impulsivos, competitivos y relacionados con el fuego.
- **Azul — Relajados:** calmados y basados en productos de limpieza.
- **Amarilla — Despreocupados:** tranquilos y vinculados con patos y dinero.
- **Gris — Serios:** reservados y representantes del pasado, presente y futuro.
- **Negra — Inestables:** impredecibles y más difíciles de entrenar.
- **Blanca — Aventureros:** muy activos y relacionados con el aire y el vuelo.
- **Rosa — Gamers:** dinámicos, entusiastas y relacionados con los videojuegos.

En la versión actual estas diferencias ya afectan al desgaste de diversión, la velocidad de aprendizaje, la creación de amistad y la probabilidad de responder a una indicación. La amistad mejora la respuesta del Glob, pero no sustituye a la experiencia.

## Monedas

- **PyCoins:** progreso normal y adopción de nuevos Globs.
- **Globets:** reservados para contenido especial futuro.
- **Pyckets:** función futura por definir.
- **DuckPass:** función futura por definir.

## Ejecutar el juego

Requiere Node.js 22 o posterior.

```powershell
npm install
npm run dev
```

Vite mostrará en la terminal la dirección local que debe abrirse en el navegador.

## Crear una versión publicable

```powershell
npm run build
```

La versión final se genera en `dist/`.

## Archivos principales

- `src/game-data.js`: especies, personalidades, recursos, necesidades y acciones.
- `src/game-state.js`: adopción, progreso, paso del tiempo y guardado.
- `src/main.js`: vistas e interacciones del juego.
- `src/styles.css`: presentación, animaciones y diseño adaptable.
- `Recursos/`: ilustraciones originales proporcionadas para el proyecto.
