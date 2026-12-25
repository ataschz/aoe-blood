# Caudillos · Alpha

Juego original de estrategia en tiempo real para uno o dos jugadores, inspirado en las guerras civiles del Río de la Plata entre 1828 y 1831. Dirigí una de cinco facciones y destruí la comandancia rival antes de perder la tuya.

**[Jugar en ataschz.me/dominios](https://ataschz.me/dominios)** · Conservás la cuenta de Dominios. Se recomienda un navegador de escritorio con WebGL 2, WebAssembly y aceleración gráfica.

![Creación del caudillo](docs/caudillo.png)

## Tu caudillo

Al entrar por primera vez, elegí facción, nombre y apellido, uno de ocho retratos, un escudo y una habilidad. Podés escribir una historia de hasta 280 caracteres. El perfil se guarda en la cuenta y se puede modificar desde **Editar caudillo** antes de empezar otra escaramuza.

- **Logística** suma 100 de madera al inicio.
- **Veteranía** aumenta un 15 % la vida de tus soldados, incluido el caudillo.
- **Baqueano** acelera el desplazamiento de tus unidades un 10 %.

En cada escaramuza nueva, ambos bandos empiezan con un líder montado. Pulsá **C** o hacé clic en tu escudo sobre el jinete para seleccionarlo. Si cae, no se puede volver a reclutar en esa partida. Tu habilidad sigue activa y el personaje vuelve en la siguiente escaramuza.

La facción y la habilidad se conservan al cargar una partida. El nombre, el escudo y el retrato corresponden al perfil actual. Las partidas de la primera Alpha se pueden retomar con sus posiciones, colas y recursos, usando las facciones y reglas nuevas. Esas partidas no incorporan un caudillo a mitad del combate.

## Primera partida

Elegí el campo de batalla y el rival de IA. Pulsá **Comenzar**. Durante la partida, el escudo superior izquierdo te permite configurar una nueva escaramuza.

![Escaramuza en la Llanura del Litoral](docs/partida.png)

Cuatro peones ya están recogiendo alimento, madera, oro y piedra. Con **I** encontrás al quinto. Usalo para construir un segundo cuartel en terreno libre y, cuando termine, mandalo a la granja con clic derecho.

Desde la comandancia podés entrenar peones y ordenar la movilización. La movilización mejora el ataque un 20 % y desbloquea los jinetes. En el cuartel podés poner hasta cinco soldados en cola. Los lanceros son especialmente efectivos contra los jinetes. Cuando tengas suficientes tropas, usá **G** y elegí **Asaltar**. En el minimapa, los tuyos tienen borde claro y los rivales borde oscuro.

| Acción | Control |
|---|---|
| Seleccionar | Clic izquierdo o arrastrar un rectángulo |
| Añadir o quitar unidades | Mayús y clic |
| Elegir un tipo dentro del grupo | Clic en su retrato encima del panel de selección |
| Seleccionar las unidades visibles del mismo tipo | Doble clic |
| Mover, atacar, recoger, terminar una obra o reparar | Clic derecho sobre el destino |
| Desplazar la cámara | Llevar el mouse al borde, arrastrar con el botón central, usar el minimapa, WASD o flechas |
| Acercar y alejar | Rueda del mouse |
| Cambiar el tamaño de los paneles | − y + para ajustar, 0 para volver al 100 % |
| Caudillo, comandancia, cuartel, ejército, peón inactivo | C, H, B, G, I |
| Acciones de la selección | Q, E, R, T, Y |
| Pausa, ayuda y menú | Espacio, F1 y Esc |

En **Esc → Tamaño de interfaz** ajustás los paneles del 70 % al 130 % sin cambiar el zoom del mapa. **Ahorro de recursos** baja a 30 cuadros por segundo y a menor resolución, útil para notebooks con batería. Las dos preferencias quedan guardadas en este navegador.

## Producción y destinos

Seleccioná la **comandancia** o el **cuartel**. Cada clic en el retrato de una unidad la añade a la cola. **Mayús + clic** añade hasta cinco si tenés recursos y población disponibles. El primer puesto está en producción. Hacé clic sobre cualquier puesto ocupado para cancelarlo y recuperar su coste.

Con el edificio seleccionado, hacé **clic derecho** en el campo o en el minimapa. La bandera y la línea indican el destino de las próximas unidades. Podés cambiarlo mientras se entrenan o quitarlo con la cruz junto al destino.

- En terreno libre, las unidades se reúnen en ese punto.
- En una granja o un recurso, los nuevos peones empiezan a recolectar.
- En una obra o un edificio propio dañado, los peones construyen o reparan.
- En una unidad o edificio rival, las nuevas unidades atacan.

El destino es independiente para cada edificio. Las unidades que ya salieron conservan sus órdenes. El guardado incluye las colas y sus destinos.

## Cuenta y partida en la nube

En [la versión web](https://ataschz.me/dominios) elegí **Crear cuenta** o iniciá sesión. Usá un nombre de 3 a 20 caracteres y una contraseña de 15 a 128 caracteres. No hace falta correo electrónico.

Guardá el código de recuperación en un gestor de contraseñas. Se muestra una sola vez. Si te olvidás la contraseña, elegí **Olvidé mi contraseña** e ingresá el nombre y el código. Al recuperar el acceso se cierran las sesiones anteriores y recibís un código nuevo.

Desde tu perfil, usá **Guardar en la nube** antes de cerrar sesión. Para continuar en otro dispositivo, iniciá sesión y elegí **Cargar partida**. Cada cuenta tiene una partida en la nube y el guardado es manual. El menú de pausa permite guardar otra copia local en este navegador para el usuario actual. Al eliminar la cuenta se borra también la partida en la nube.

## Facciones y mapas

Los referentes, las especialidades y las ventajas se usan para diferenciar estilos de juego. Las unidades y los edificios de facción comparten las funciones de su tipo base.

| Facción | Referente | Ventaja |
|---|---|---|
| Federales bonaerenses | Juan Manuel de Rosas | Producción de alimentos +50 % |
| Federales del Litoral | Estanislao López | Velocidad +15 %, madera +20 %, resistencia de comandancia, casas, cuarteles y mangrullos +35 % |
| Federales del Interior | Facundo Quiroga | Cada lancero cuesta 20 alimentos menos y la extracción de oro aumenta un 20 % |
| Unitarios porteños | Juan Lavalle | Ataque de caballería +35 % |
| Liga del Interior | José María Paz | Ataque de fusileros +35 % |

**Paso del Salado** tiene dos puentes. **Llanura del Litoral** deja espacio para rodear al rival. **Sierras de Córdoba** concentra el combate en dos desfiladeros. **Lagunas del Sur** ofrece oro en un corredor central.

La Alpha tiene partidas 1 contra 1 frente a la IA o contra otra persona. Hay cuatro tipos de unidad, cinco tipos de edificio y un máximo de 60 habitantes por bando. El mapa es visible desde el comienzo. La física modela aceleración, separación de unidades e impactos de proyectiles. Los escombros son visuales. Los montes explotables llevan troncos apilados y los árboles sueltos son decorativos.

## Jugar contra otra persona

En la pantalla de preparación elegí el mapa, tocá **Jugar contra otra persona** y después **Crear sala**. Pasale el enlace o el código de cinco letras a tu rival, que necesita su propia cuenta y su caudillo. La partida empieza sola cuando entra.

- No hay pausa ni cambio de velocidad, y abrir el menú no detiene la partida. Los duelos no se guardan.
- Si se corta la conexión o recargás la página, volvés a la misma partida. Cada jugador tiene 90 segundos de ausencia en total. Si se terminan, gana el otro.
- Si los dos eligieron la misma facción, cada uno ve a su rival de otro color.

## Desarrollo

Se ha probado con Node.js 22 y [Blood 0.0.22](https://github.com/anomalyco/blood). El módulo WebAssembly está en el repositorio. Solo necesitás el compilador de Blood para modificar la simulación.

```sh
npm ci
npm test
npm run package
```

Para regenerar el módulo, instalá Blood y agregá su directorio bin a PATH. La compilación se ha probado en Linux x86-64 con Clang 18 y wasm-ld 18.

```sh
(cd simulation && blood test && blood check && blood lint)
npm run blood
npm test
npm run package
```

`npm run build` produce la interfaz en `dist/index.html`. La orden `npm run package` también actualiza `Dominios.html` en la raíz. Al abrir el archivo directamente se ofrece un enlace al sitio. La aplicación requiere una sesión válida para obtener el motor de Blood. Vite por sí solo sirve la interfaz y requiere la API para jugar.

Cloudflare Workers sirve el juego en la cuenta personal `ataschz`. Para actualizarlo en [ataschz/me](https://github.com/ataschz/me), copiá `Dominios.html` a `public/dominios.html` y `src/engine.wasm` a `src/dominios.wasm`. Ese repositorio contiene la [API de cuentas](https://github.com/ataschz/me/blob/main/src/dominios.ts) con Better Auth y las migraciones de D1. Al publicar en `main`, el flujo comprueba la cuenta y el subdominio de Workers antes de aplicar migraciones o desplegar.

- Todas las reglas están en Blood y corren en WebAssembly a 20 pasos por segundo, sobre memoria compartida con el navegador:
  - [simulation/game.blood](simulation/game.blood): economía, construcción, producción, movimiento, colisiones, combate y el paso completo de la partida.
  - [simulation/terrain.blood](simulation/terrain.blood): ríos, sierras y lagunas, terreno transitable, dónde se puede construir y la preparación de cada mapa.
  - [simulation/routes.blood](simulation/routes.blood): rutas con campos de distancia que comparte todo un grupo.
  - [simulation/rival.blood](simulation/rival.blood): decisiones del rival y órdenes en formación.
  - [simulation/orders.blood](simulation/orders.blood): comprueba que cada orden sea legítima antes de aplicarla. Es la única entrada para las órdenes de una persona.
- En un duelo, los dos navegadores ejecutan el mismo motor con las mismas órdenes en los mismos turnos de 100 ms. [src/duel.js](src/duel.js) recibe los turnos. La sala es un Durable Object de Cloudflare que [ordena, guarda y reenvía las órdenes](https://github.com/ataschz/me/blob/main/src/sala.ts), y cada cinco segundos compara las huellas de ambos motores.
- La interfaz es JavaScript. [src/game.js](src/game.js) guarda los nombres y conecta la memoria del motor. [src/main.js](src/main.js) maneja los paneles, el guardado y las órdenes. [src/shore.js](src/shore.js) repite la forma de la orilla solo para dibujar los mapas antes de cargar el motor, y una prueba comprueba que coincida.
- [src/orders.js](src/orders.js) presenta las colas y los destinos. [src/icons.js](src/icons.js) tiñe retratos e íconos con el color de cada facción.
- [src/world.js](src/world.js) dibuja el campo con WebGL 2 y sin bibliotecas: un plano para el terreno y una sola llamada para todos los sprites. [src/terrain.js](src/terrain.js) genera el suelo, los caminos, el agua y la vegetación de cada mapa.
- [art/blender](art/blender) contiene los modelos y las escenas de Blender 4.5 con los que se renderizaron tropas, edificios, íconos y portada. [tools/atlas.mjs](tools/atlas.mjs), [tools/iconos.mjs](tools/iconos.mjs) y [tools/suelo.mjs](tools/suelo.mjs) los empaquetan. Las texturas y plantas de base son de Poly Haven (CC0).
- Los retratos parten de ilustraciones creadas con un generador de imágenes, conservadas con sus [instrucciones](art/prompts.txt), y [tools/lito.mjs](tools/lito.mjs) los convierte en litografías. Los efectos de selección, construcción y combate se produjeron con Sound.
- [tests/game.test.js](tests/game.test.js) ejecuta el módulo real, incluidas partidas completas que terminan en victoria y derrota en los cuatro mapas.
- [Avisos de terceros](THIRD_PARTY_NOTICES.txt).
