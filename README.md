# Caudillos · Alpha

Juego original de estrategia en tiempo real para un jugador, inspirado en las guerras civiles del Río de la Plata entre 1828 y 1831. Dirigí una de cinco facciones y destruí la comandancia rival antes de perder la tuya.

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

Cuatro peones ya están recogiendo alimento, madera, oro y piedra. Pulsa **I** para localizar al quinto y construye un segundo cuartel en terreno libre. Cuando termine, selecciónalo y haz clic derecho en la granja para que también produzca alimento.

Desde la comandancia puedes entrenar peones y ordenar la movilización. La movilización mejora el ataque un 20 % y desbloquea los jinetes. En el cuartel puedes poner hasta cinco soldados en cola. Los lanceros son especialmente efectivos contra los jinetes. Cuando tengas suficientes tropas, pulsa **G** y elige **Asaltar**. Vigila los puntos rojos en el minimapa.

| Acción | Control |
|---|---|
| Seleccionar | Clic izquierdo o arrastrar un rectángulo |
| Añadir o quitar unidades | Mayús y clic |
| Elegir un tipo dentro del grupo | Clic en su retrato encima del panel de selección |
| Seleccionar las unidades visibles del mismo tipo | Doble clic |
| Mover, atacar, recoger, terminar una obra o reparar | Clic derecho sobre el destino |
| Desplazar la cámara | Llevar el ratón al borde, arrastrar con el botón central, usar el minimapa, WASD o flechas |
| Acercar y alejar | Rueda del ratón |
| Cambiar el tamaño de los paneles | − y + para ajustar, 0 para volver al 80 % |
| Caudillo, comandancia, cuartel, ejército, peón inactivo | C, H, B, G, I |
| Acciones de la selección | Q, E, R, T, Y |
| Pausa, ayuda y menú | Espacio, F1 y Esc |

En **Esc → Tamaño de interfaz** puedes ajustar los paneles del 70 % al 100 % sin cambiar el zoom del mapa. La preferencia queda guardada en este navegador.

## Producción y destinos

Selecciona la **comandancia** o el **cuartel**. Cada clic en el retrato de una unidad la añade a la cola. **Mayús + clic** añade hasta cinco si tienes recursos y población disponibles. El primer puesto está en producción. Haz clic sobre cualquier puesto ocupado para cancelarlo y recuperar su coste.

Con el edificio seleccionado, haz **clic derecho** en el campo o en el minimapa. La bandera y la línea indican el destino de las próximas unidades. Puedes cambiarlo mientras se entrenan o quitarlo con la cruz junto al destino.

- En terreno libre, las unidades se reúnen en ese punto.
- En una granja o un recurso, los nuevos peones empiezan a recolectar.
- En una obra o un edificio propio dañado, los peones construyen o reparan.
- En una unidad o edificio rival, las nuevas unidades atacan.

El destino es independiente para cada edificio. Las unidades que ya salieron conservan sus órdenes. El guardado incluye las colas y sus destinos.

## Cuenta y partida en la nube

En [la versión web](https://ataschz.me/dominios) pulsa **Crear cuenta** o inicia sesión. Elige un nombre de 3 a 20 caracteres y una contraseña de 15 a 128 caracteres. No necesitas correo electrónico.

Guarda el código de recuperación en un gestor de contraseñas. Solo se muestra una vez. Si olvidas tu contraseña, pulsa **Olvidé mi contraseña** e introduce el nombre y el código. Al recuperar el acceso se cierran las sesiones anteriores y recibes un código nuevo.

Desde tu perfil, pulsa **Guardar en la nube** antes de cerrar sesión. Para continuar en otro dispositivo, inicia sesión y pulsa **Cargar partida**. Cada cuenta tiene una partida en la nube y el guardado es manual. El menú de pausa permite guardar otra copia local en este navegador para el usuario actual. Al eliminar la cuenta se borra también la partida en la nube.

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

La Alpha tiene escaramuzas 1 contra 1 frente a la IA. Hay cuatro tipos de unidad, cinco tipos de edificio y un máximo de 60 habitantes por bando. El mapa es visible desde el comienzo. La física modela aceleración, separación de unidades e impactos de proyectiles. Los escombros son visuales. Los bosques explotables llevan troncos apilados y los árboles sueltos son decorativos.

## Desarrollo

Se ha probado con Node.js 22 y [Blood 0.0.22](https://github.com/anomalyco/blood). El módulo WebAssembly está en el repositorio. Solo necesitas el compilador de Blood para modificar la simulación.

```sh
npm ci
npm test
npm run package
```

Para regenerar el módulo, instala Blood y añade su directorio bin a PATH. La compilación se ha probado en Linux x86-64 con Clang 18 y wasm-ld 18.

```sh
(cd simulation && blood test && blood check && blood lint)
npm run blood
npm test
npm run package
```

`npm run build` produce la interfaz en `dist/index.html`. La orden `npm run package` también actualiza `Dominios.html` en la raíz. Al abrir el archivo directamente se ofrece un enlace al sitio. La aplicación requiere una sesión válida para obtener el motor de Blood. Vite por sí solo sirve la interfaz y requiere la API para jugar.

Cloudflare Workers sirve el juego en la cuenta personal `ataschz`. Para actualizarlo en [ataschz/me](https://github.com/ataschz/me), copia `Dominios.html` a `public/dominios.html` y `src/engine.wasm` a `src/dominios.wasm`. Ese repositorio contiene la [API de cuentas](https://github.com/ataschz/me/blob/main/src/dominios.ts) con Better Auth y las migraciones de D1. Al publicar en `main`, el flujo comprueba la cuenta y el subdominio de Workers antes de aplicar migraciones o desplegar.

- [simulation/game.blood](simulation/game.blood) implementa la economía, construcción, producción, movimiento, colisiones y combate. La función exportada opera sobre un búfer compartido con el navegador a 20 pasos por segundo.
- [src/game.js](src/game.js) prepara el mapa, calcula rutas y dirige al rival. [src/main.js](src/main.js) conecta la interfaz, el guardado y las órdenes.
- [src/orders.js](src/orders.js) presenta las colas y los destinos. [src/software.js](src/software.js) reutiliza vistas de los modelos y del terreno en equipos que ejecutan WebGL por software.
- [src/models.js](src/models.js) y [src/world.js](src/world.js) generan las geometrías y texturas del terreno con Three.js. Los efectos de selección, construcción y combate se produjeron con Sound. Las ilustraciones se crearon con el generador de imágenes integrado y se conservan con sus [instrucciones](art/prompts.txt).
- [tests/game.test.js](tests/game.test.js) ejecuta el módulo real, incluidas partidas completas que terminan en victoria y derrota en los cuatro mapas.
- [Avisos de terceros](THIRD_PARTY_NOTICES.txt).
