# Ope Ope ROOM

Visualizador web de la **Ope Ope no Mi** (One Piece): abre tu ROOM y usa Amputate, Mes, Shambles y Takt con las manos frente a la webcam. Corre 100% en el navegador (React Three Fiber + MediaPipe Hand Landmarker). El video nunca sale del dispositivo.

## Gestos

| Mano | Gesto | Poder |
|---|---|---|
| Izquierda | Palma abierta **hacia abajo**, sostener (~0.5 s) | **ROOM**: abre el dominio. Todo lo demás requiere ROOM |
| Izquierda | Pinza pulgar + índice | **Amputate**: corta los targets; el corte sigue la dirección de tus dedos en pantalla (dedos hacia la cámara: el plano de la palma). Hasta 3 cortes por pieza |
| Izquierda | Pinza pulgar + meñique | **Mes**: saca el corazón de la fruta (un corazón por fruta, aunque esté cortada). Repetir lo devuelve |
| Izquierda | Dos dedos ✌️ | **Shambles**: rota las posiciones de los targets; con un solo target, lo trae a tu mano derecha |
| Izquierda | Puño sostenido (~1.2 s) | Cierra el ROOM |
| Derecha | Apuntar + pinza pulgar + meñique | Fija/suelta target. En el vacío: suelta todos |
| Derecha | Apuntar + pinza pulgar + índice | **Takt**: telequinesis; suelta en movimiento para lanzar |

Teclado: `R` restaurar · `G` guía de poderes · `M` sonido. El mouse orbita la cámara.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173 (la cámara requiere localhost o HTTPS)
npm test         # pruebas del motor de gestos y de los poderes
npm run build    # genera dist/index.html: UN solo archivo autocontenido
```

`dist/index.html` es lo que se publica (GitHub Pages, Wix, cualquier hosting estático). Sigue cargando de internet el wasm de MediaPipe (jsDelivr), el modelo de manos (Google), los modelos GLB de las frutas (Wix) y las fuentes (Google Fonts).

### Modo debug (sin cámara)

Abre `?debug` (por ejemplo `http://localhost:5173/?debug`) y entra sin cámara. En la consola, `__ope` inyecta manos sintéticas:

```js
__ope.pose([{ hand: 'left', pose: 'open', orient: 'down' }])        // abre ROOM
__ope.pose([__ope.aimAt({ hand: 'right', pose: 'pinch-pinky' }, __ope.world.entities[1].id)]) // fija target
__ope.pose([{ hand: 'left', pose: 'pinch-index', orient: 'side' }]) // corte vertical
__ope.release()
```

Poses: `open`, `fist`, `victory`, `pinch-index`, `pinch-pinky`, `relaxed`. Orientaciones: `facing`, `down`, `down-side`, `up`, `side`.

## Ajustes

Todo lo que se calibra a ojo está en [`src/config.js`](src/config.js):

- `FRUITS`: modelos GLB, color, tamaño y posición. Los modelos se centran y escalan solos, así que el corte siempre pasa por el centro.
- `GESTURE`: umbrales de pinza (con histéresis), dedos extendidos/cerrados, "palma abajo" y anti-rebote. Son relativos al tamaño de la mano.
- `TIMING`: cuánto sostener para abrir y cerrar el ROOM.

## Estructura

```
src/
  config.js            colores, frutas y umbrales
  core/gestures.js     clasificación de poses (puro, testeado)
  core/world.js        estado del mundo + poderes + física (puro, testeado)
  core/handTracker.js  cámara + MediaPipe, errores de permisos
  core/audio.js        efectos de sonido sintetizados (WebAudio)
  scene/               escena 3D: Controller (manos → poderes), RoomDome, Entities, Effects
  ui/                  inicio, HUD, vista de cámara, guía, tutorial, textos estilo anime
  debug/               manos sintéticas y ganchos de ?debug
tests/                 vitest
```

---

Proyecto de fans inspirado en *One Piece* © Eiichiro Oda / Shueisha / Toei Animation. Un experimento de Spatialgineers.
