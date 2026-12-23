# Estado de la implementación del documento «COMO DEBE SER GLOB CARE»

Última pausa: 23/12/2026, quinta sesión. La copia de seguridad del código anterior está en `src.backup-antes-txt/`. Se puede borrar cuando todo funcione.

El último commit subido es `c898c90`. **Los cambios de la tercera, la cuarta y la quinta sesión todavía no están en un commit.**

## Hecho

### Archivos nuevos
- `src/world-data.js`: datos del mundo.
  - 5 niveles de competición (Novato, Aprendiz, Veterano, Maestro y Campeonato) con sus premios.
  - 6 competiciones: frisbee, pelota, carrera limpia, carrera de obstáculos, carrera acuática (en pruebas) y combate.
  - 12 cuidadores bot, al menos uno por familia. Sus Globs siempre están bien cuidados y evolucionan con el progreso del jugador. Saludan, dan consejos y comentan si tu Glob tiene hambre, sed, está sucio o está bien cuidado.
  - Compatibilidad entre familias cuando los Globs se cruzan en los paseos.
  - Movimientos de combate: 3 genéricos y 5 propios de cada familia, 8 por Glob. Se desbloquean con nivel, amistad y forma, y algunos son exclusivos de evoluciones.
  - 16 accesorios: sombrero, gafas o collar, traje y de mano. Las reglas de compatibilidad dependen del diseño de cada Glob.
  - Basura (categoría «Etc.», vendible) y 5 objetos exclusivos de las tiendas de gangas.
  - 3 canciones para la Cuerda Rítmica.
- `src/ui-kit.js`: panel a pantalla completa, canvas, bucle de animación, dibujo del Glob y accesorios encima.
- `src/competitions.js`: competiciones jugables, con Bombot de presentador y valoración final.
  - Frisbee y pelota: lanzamiento tipo tirachinas; la pelota falla al tercer bote.
  - Carrera limpia: en los tramos dorados se acaricia al Glob para que esprinte.
  - Carrera de obstáculos en 2D: vallas, túneles y, desde Veterano, agua (hace falta saber nadar).
  - Combate por turnos sin tipos, con 4 movimientos equipados.
- `src/rhythm.js`: Cuerda Rítmica con canciones del juego, MP3 o URL, con detección automática de BPM. Da monedas y no tiene competición propia.
- `src/walk.js`: paseos.
  - Se elige el Glob y se dibuja la ruta, limitada por su rendimiento.
  - El mapa tiene casa, edificios grises, fuentes, parques, piscinas (aparecen unos días y desaparecen otros), 2 o 3 tiendas de gangas y bloques verdes con «?».
  - Acontecimientos:
    - Regalos: basura, objetos útiles o accesorios.
    - Encuentros con otros Globs.
    - Natación en la piscina.
    - Frisbee y bots en el parque.
    - Basura o regalos en el suelo, que dependen de la amistad.

### Archivos modificados
- `game-state.js`: rendimiento (stamina) con límite por evolución, natación, accesorios, movimientos equipados y migración de partidas antiguas.
- `game-data.js`: las 8 familias, la categoría «Etc.» y los objetos de los paseos.
- `product-catalog.js`: los desbloqueos por concurso usan los nuevos niveles.
- `main.js`:
  - Pestaña «Actividades» con competiciones, minijuegos y cuidadores.
  - Ficha del Glob con movimientos, accesorios, natación y rendimiento.
  - Accesorios visibles en la habitación.
- `styles.css`: estilos nuevos al final. Las animaciones del Glob en la habitación se aplican a `.glob-body`.

### Arreglos de la segunda sesión
- Pelota y frisbee: ya no se «atrapan» nada más salir.
- Combate: los rivales son de nivel 1, 4, 8, 12 y 16, y su forma crece con el nivel. Novato está equilibrado para un Glob de nivel 1.
- Cuerda Rítmica:
  - La cuerda toca el suelo en cada pulso.
  - Las URL suenan aunque no se puedan analizar.
  - El reloj sigue al audio.
  - Si la música no carga, aparece un aviso.

### Tercera sesión (sin commit)
- **Glob desplazado en la pantalla de bienvenida:** la imagen usaba la animación de la habitación, que incluye un desplazamiento horizontal del 50 %. Ahora usa `glob-float`. Comprobado con una captura: está centrado.
- **Rewamps que faltaban:** Glob Azul, Glob Blanco, Glob Gris y Glob Rosa ya son adoptables, con sus 3 formas cada uno. Cada familia nueva tiene:
  - Color, zona de la cara y precio de adopción.
  - Crecimiento al evolucionar y frases de humor.
  - Reacciones al tocarle la cara.
  - 5 movimientos de combate propios.
  - Un cuidador bot.
  - Afinidad con las otras familias.
  - Bonificaciones en ciertas actividades.
  - Reglas de sombreros:
    - Azul (jabón), Blanco (globos) y Rosa (cascos) no admiten sombreros que cubren la cabeza.
    - Gris (tira de película) no admite sombreros altos.

### Cuarta sesión (sin commit)
- **Sombreros y gafas:** cada familia tiene sus propios puntos de apoyo (`ART_ANCHORS` en `ui-kit.js`), medidos en las ilustraciones. Comprobado con capturas de las 8 familias: los sombreros se apoyan en la cabeza y las gafas caen sobre los ojos.
  - Ducky: los adornos pequeños se apoyan encima de su chistera.
  - Azul: encima de la pastilla de jabón.
  - Rosa: sobre la diadema de los cascos.
  - Blanco: sobre el cuerpo, junto al palo de los globos.
- **Zonas de la cara** corregidas en Azul, Blanco y Rosa. Las de Gris ya estaban bien.
- **Cuidadores definitivos** (sustituyen a los provisionales):
  - Genéricos, siempre amables: Mash, Brik, Pyce, Mika, Moonlight, Cred, Juser y Vicapel. Mika, Moonlight, Cred, Juser y Vicapel son referencias a usuarios de Discord y Roblox.
  - **NOelia** («la demonia»): inspirada en NOeye, un personaje masculino. El «NO» va siempre en mayúsculas porque es su proverbio. Si cuidas mal a tu Glob, te lo dice sin rodeos y empezando por «NO.»; si lo cuidas bien, como mucho te concede un «Que no se te suba a la cabeza». En otros idiomas se llama NOelle (inglés) y NOëlle (francés).
  - Mika, Moonlight y NOelia son mujeres: el juego dice «Cuidadora» en lugar de «Cuidador».
  - **Bombot** solo consuela y nunca critica. Su valoración tras las competiciones también se ha suavizado. Compite con su Glob (en su última forma) en el nivel Campeonato de cada competición. En los paseos solo puede aparecer si tu Glob destaca en algo (300 XP o más en una actividad, o 80 de natación) o si ya has llegado a algún Campeonato.

### Quinta sesión (sin commit)
- **Familias de los cuidadores**, según tu reparto:
  - Mash: Verde.
  - Brik: Rosa.
  - Pyce: Azul.
  - Mika: Ducky.
  - Moonlight: Blanco.
  - Cred: Negro.
  - Juser: Gris.
  - Vicapel: Verde.
  - Bombot: Verde, Azul o Negro, elegido al azar cada vez que aparece.
- **Residencia de Bombot** (Compras → 05):
  - En casa caben 3 Globs y en la residencia 7 más.
  - Mientras están en la residencia, sus necesidades no bajan. Al recogerlos vuelven comidos y limpios, porque Bombot los cuida.
  - Siempre tiene que quedar al menos un Glob en casa.
  - Si adoptas con la casa llena, el nuevo Glob va a la residencia.
  - Las partidas antiguas con más de 3 Globs en casa pasan los que sobran a la residencia, conservando al Glob activo y sin perder ninguno.
- **Sustituir y abandonar:**
  - Si no cabe ningún Glob más, el juego pregunta si quieres sustituir a uno y deja elegir cuál.
  - Tanto sustituir como abandonar (botón «Abandonar» en la residencia) pasan por **3 advertencias**:
    1. Aviso de que se irá para siempre.
    2. Lista de lo que se pierde (nivel, XP, amistad, natación, movimientos, nombre y rasgo) y de lo que se guarda.
    3. Confirmación final escribiendo su nombre.
  - Al sustituir, no se pierde nada hasta confirmar la adopción del nuevo Glob. Si cancelas en cualquier paso, no pasa nada.
  - **Las evoluciones se guardan:** las formas evolucionadas que alcanzó quedan en el Criadero para poder adoptarlas de nuevo.

- **Muerte por descuido:**
  - Cada Glob guarda la fecha de su último cuidado: darle de comer, de beber, limpiarlo o hacerle un mimo. Jugar o pasear no cuenta como cuidado.
  - Si pasan demasiados días, muere. Cada familia aguanta distinto (`neglectDays` en `game-data.js`):
    - Vida larga, 21 días: Negro, Gris y Azul.
    - Verde: 16.
    - Ducky y Rosa: 15.
    - Rojo y Blanco: 14.
  - Tu regla era «el Negro, el Gris y uno entre el Azul y el Ducky». He elegido el Azul; si prefieres el Ducky, basta con cambiar `neglectDays` de `blue` a 15 y de `yellow` a 21.
  - No se usan las barras de necesidades porque solo bajan como mucho 8 horas por sesión; con la fecha se cuentan los días reales.
  - Los Globs de la residencia no mueren porque los cuida Bombot.
  - En partidas antiguas, el contador empieza el día que se actualiza el juego.
  - A partir de 7 días sin cuidados, Bombot avisa al abrir el juego de cuántos días le quedan. Este aviso lo añadí yo para que la muerte no llegue sin ninguna pista.
  - Al morir:
    - Aparece una ventana con su retrato en gris, la causa y unas palabras de consuelo de Bombot.
    - Sus formas evolucionadas quedan en el Criadero, igual que al abandonarlo.
    - Queda en un registro de recuerdo (`memorial` en el guardado), que de momento no se muestra en ninguna pantalla.
  - Si la casa se queda vacía:
    - Si hay alguien en la residencia, vuelve a casa.
    - Si no queda nadie, aparece la pantalla «No queda ningún Glob». Con PyCoins suficientes para alguno, hay que comprar el nuevo (castigo); si no llegan, Bombot regala uno a elegir entre el Verde y el Ducky.

### Verificación
- `vite build` compila sin errores. Se ejecuta con `node node_modules\vite\bin\vite.js build`, porque `npx` está bloqueado por la política de PowerShell.
- Capturas de la ventana de muerte y de la pantalla de casa vacía (modo regalo): se ven bien.
- El script de prueba (fuera del proyecto) pasa sus 109 comprobaciones. Además de las de abajo, prueba:
  - Límites de días de cada familia.
  - Quién muere y quién recibe aviso, y que la residencia protege.
  - Que se guardan las formas y que cuidar reinicia el contador.
  - Que vuelve un Glob de la residencia.
  - Comprar o recibir el regalo según las PyCoins.
  - Que las partidas antiguas no matan a nadie.

  Las comprobaciones anteriores cubren:
  - Lógica general.
  - Las 8 familias.
  - Los bots: nombres, género, familias, tonos y condiciones de Bombot.
  - La residencia: límites de 3 y 7, que no se repite familia y que con todo lleno no se adopta ni se cobra.
  - El abandono: guarda las formas, no deja la casa vacía y la migración de partidas antiguas no pierde ningún Glob.
- Capturas con Chrome en modo invisible:
  - Pantalla de bienvenida: Glob centrado y las 8 familias en el selector.
  - Habitación con las 8 familias, cada una con sombrero y gafas.
  - La pantalla de la residencia y las advertencias **no se han visto todavía en pantalla**.

## Falta por hacer

### Pendiente de ti
- **Muerte por descuido:** confirmar si el de vida larga es el Azul o el Ducky, si quieres el aviso a los 7 días y si las formas de un Glob muerto deben guardarse en el Criadero.
- **Familia del Glob de NOelia:** no venía en tu reparto. Sigue con el Gris de forma provisional.
- **Nombre de los Globs de los cuidadores:** ahora se llaman «Glob de Mash», «Glob de NOelia», etc.
- **Personalidad de los genéricos:** tienen frases neutras. Si quieres que alguno tenga un estilo propio (por ejemplo, Brik competitivo), hay que definirlo.

### Pruebas pendientes en el navegador (`npm run dev`)
- Residencia: dejar y recoger Globs, abandonar, y sustituir con todo lleno (las 3 advertencias).
- Cada competición en los 5 niveles: equilibrio, desbloqueo del siguiente nivel y productos.
- Paseo completo: dibujo de la ruta con ratón y en móvil, diálogos, tienda de gangas y regreso a casa.
- Cuerda Rítmica con canción del juego, MP3 y URL.
- Accesorios en cada familia y forma.
- Vista en móvil del panel de actividades.

### Pendiente de diseño (el documento lo deja abierto)
- Carrera acuática: es una «modalidad en pruebas» que reutiliza la carrera limpia en el agua.
- Objetos exclusivos de las tiendas de gangas: hay 5 provisionales y el documento pide reinventarlos.
- Old Glob: la regla de sombreros está preparada, pero el Glob no existe.
- Ilustraciones definitivas de accesorios, basura y exclusivos. Ahora son SVG provisionales.
- Movimientos de las familias nuevas: los he propuesto yo a partir de su descripción. Conviene revisarlos con el lore:
  - Azul: jabón y algodón.
  - Blanco: viento y cohete.
  - Gris: pasado y futuro.
  - Rosa: videojuegos.
