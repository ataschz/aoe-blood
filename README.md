# Dominios

Juego original de estrategia histórica en tiempo real para un jugador. Dirige una de cinco civilizaciones y destruye la ciudadela rival antes de perder la tuya.

**[Jugar en ataschz.me/dominios](https://ataschz.me/dominios)** · La partida comienza al abrir el enlace. Pulsa el escudo para elegir civilización y mapa.

**[Descargar Dominios.html](https://github.com/ataschz/aoe-blood/raw/refs/heads/main/Dominios.html)** · Abre el archivo en un navegador de escritorio con WebGL 2 y WebAssembly. Incluye la simulación, los modelos, las texturas, las tipografías y los efectos de sonido. Funciona sin conexión. Se recomienda aceleración gráfica.

![Partida con los persas a orillas del Río de Ámbar](docs/partida.png)

## Primera partida

Al abrir el archivo ya estás jugando con los persas. Pulsa el escudo superior izquierdo para elegir tu civilización, el mapa y el rival. El selector detiene la partida mientras decides. Pulsa **Comenzar** para reemplazar la partida en curso.

Cuatro aldeanos ya están recogiendo alimento, madera, oro y piedra. Pulsa **I** para localizar al quinto y construye un segundo cuartel en terreno libre. Cuando termine, selecciónalo y haz clic derecho en la granja para que también produzca alimento.

Desde la ciudadela puedes entrenar aldeanos y avanzar a la segunda edad. El avance mejora el ataque un 20 % y desbloquea los jinetes. En el cuartel puedes poner hasta cinco soldados en cola. Los lanceros son especialmente efectivos contra los jinetes. Cuando tengas suficientes tropas, pulsa **G** y elige **Asaltar**. Vigila los puntos rojos en el minimapa.

| Acción | Control |
|---|---|
| Seleccionar | Clic izquierdo o arrastrar un rectángulo |
| Añadir o quitar unidades | Mayús y clic |
| Seleccionar todas las unidades del mismo tipo | Doble clic |
| Mover, atacar, recoger, terminar una obra o reparar | Clic derecho sobre el destino |
| Desplazar la cámara | WASD, flechas, arrastrar con el botón central o clic en el minimapa |
| Acercar y alejar | Rueda del ratón |
| Ciudadela, cuartel, ejército, aldeano inactivo | H, B, G, I |
| Acciones de la selección | Q, E, R, T, Y |
| Pausa, ayuda y menú | Espacio, F1 y Esc |

El menú permite guardar y cargar una partida en el almacenamiento local del navegador. Se conserva una sola partida. Mover el HTML, cambiar de navegador o borrar los datos locales puede impedir recuperarla.

## Cuenta y partida en la nube

En [la versión web](https://ataschz.me/dominios) puedes seguir jugando como invitado o pulsar **Cuenta → Crear cuenta**. Elige un nombre de 3 a 20 caracteres y una contraseña de 15 a 128 caracteres. No necesitas correo electrónico.

Guarda el código de recuperación en un gestor de contraseñas. Solo se muestra una vez. Si olvidas tu contraseña, pulsa **Olvidé mi contraseña** e introduce el nombre y el código. Al recuperar el acceso se cierran las sesiones anteriores y recibes un código nuevo.

Desde tu perfil, pulsa **Guardar en la nube** antes de cerrar sesión. Para continuar en otro dispositivo, inicia sesión y pulsa **Cargar partida**. Cada cuenta tiene una partida en la nube y el guardado es manual. La copia local del navegador se conserva por separado. Al eliminar la cuenta se borra también la partida en la nube.

## Civilizaciones y mapas

| Civilización | Ventaja |
|---|---|
| Persas | Los jinetes infligen un 35 % más de daño |
| Turcos | Los arqueros infligen un 35 % más de daño |
| Chinos | Recolección un 25 % más rápida |
| Bizantinos | Ciudadelas, casas, cuarteles y torres con un 35 % más de resistencia |
| Godos | Cada lancero cuesta 20 alimentos menos |

**Río de Ámbar** tiene dos puentes. **Llanuras de Jade** deja espacio para rodear al rival. **Paso del Norte** concentra el combate en dos desfiladeros. **Lagos Gemelos** ofrece oro en un corredor central.

Esta primera versión se centra en escaramuzas 1 contra 1 frente a la IA. Hay dos edades, cuatro tipos de unidad, cinco tipos de edificio y un máximo de 60 habitantes por bando. El mapa es visible desde el comienzo. La física modela aceleración, separación de unidades e impactos de proyectiles. Los escombros son visuales. Los bosques explotables llevan troncos apilados y los árboles sueltos son decorativos.

## Desarrollo

Se ha probado con Node.js 22 y [Blood 0.0.22](https://github.com/anomalyco/blood). El módulo WebAssembly está en el repositorio. Solo necesitas el compilador de Blood para modificar la simulación.

```sh
npm ci
npm test
npm run dev
```

Para regenerar el módulo, instala Blood y añade su directorio bin a PATH. La compilación se ha probado en Linux x86-64 con Clang 18 y wasm-ld 18.

```sh
(cd simulation && blood test && blood check && blood lint)
npm run blood
npm test
npm run package
```

`npm run build` produce el HTML autónomo en `dist/index.html`. La orden `npm run package` también actualiza la copia descargable en la raíz.

Cloudflare Workers sirve el HTML en la cuenta personal `ataschz`. Para actualizarlo, copia el nuevo `Dominios.html` a `public/dominios.html` en [ataschz/me](https://github.com/ataschz/me). Ese repositorio contiene la [API de cuentas](https://github.com/ataschz/me/blob/main/src/dominios.ts) con Better Auth y las migraciones de D1. Al publicar en `main`, el flujo de despliegue comprueba la cuenta y el subdominio de Workers antes de aplicar migraciones o desplegar. El HTML descargado funciona sin conexión y solo usa el guardado local.

- [simulation/game.blood](simulation/game.blood) implementa la economía, construcción, producción, movimiento, colisiones y combate. La función exportada opera sobre un búfer compartido con el navegador a 20 pasos por segundo.
- [src/game.js](src/game.js) prepara el mapa, calcula rutas y dirige al rival. [src/main.js](src/main.js) conecta la interfaz, el guardado y las órdenes.
- [src/models.js](src/models.js) y [src/world.js](src/world.js) generan las geometrías y texturas del terreno con Three.js. Los efectos de selección, construcción y combate se produjeron con Sound. Las ilustraciones se crearon con el generador de imágenes integrado y se conservan con sus [instrucciones](art/prompts.txt).
- [tests/game.test.js](tests/game.test.js) ejecuta el módulo real, incluidas partidas completas que terminan en victoria y derrota en los cuatro mapas.
- [Avisos de terceros](THIRD_PARTY_NOTICES.txt).
