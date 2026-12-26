# Renders

Blender 4.5 LTS, Cycles por CPU. La cámara ortográfica y el sol coinciden con los del juego, por eso los sprites encajan sin 3D en tiempo real.

1. `node fetch.mjs <texturas> <modelos>` baja de Poly Haven (CC0) los recursos a `ph/tex` y `ph/mod`. Corré todo desde el directorio que contiene `work/` (estos archivos) y `ph/`. La portada usa además el cielo `wasteland_clouds_puresky` en `ph/sky.hdr`.
2. `blender -b -P work/bake.py -- s jinete 0 1 2` renderiza cuadros de una tropa, 16 direcciones por cuadro. `-- b comandancia casa` renderiza construcciones y vegetación, incluidas las de `pueblo.py`. `blender -b -P work/bakev.py -- vaca` renderiza a los vecinos y animales de `vida.py`.
3. `blender -b -P work/icons.py -- peon oro` renderiza íconos. `blender -b -P work/scene.py -- 1760 990 44 portada.png 238` renderiza la portada.
4. Desde la raíz del repositorio: `node tools/atlas.mjs <out>` para el campo de batalla, `node tools/atlas.mjs <out> pueblo` para los pueblos, `node tools/iconos.mjs <out>` y `node tools/suelo.mjs <ph/tex>`.
