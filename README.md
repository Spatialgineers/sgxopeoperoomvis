# Ope Ope Room, edición jíbara

Abre un **Room** con las manos y corta lo que sea: caretas, cemíes, casas criollas, un toro, un pilón y las frutas del diablo. Un proyecto de fans de Spatialgineers, inspirado en la Ope Ope no Mi de *One Piece* y armado con las piezas del **SGX Almacén**.

```bash
npm install
npm run dev      # compila y abre en http://localhost:3000 (lo mismo que corre AI Studio)
npm run vite     # para desarrollar, con recarga al guardar
npm test
```

## Cómo se juega

| Poder | Con las manos | Con ratón o dedo | Tecla |
|---|---|---|---|
| **Room** | Izquierda, palma hacia abajo, y aguanta | Botón Room | espacio |
| **Amputate** | Izquierda, pulgar con índice. El corte sigue tus dedos | Arrastra en lo vacío por encima de las piezas: corta todo lo que cruza | `C` |
| **Mes** | Izquierda, pulgar con meñique | Botón | `E` |
| **Shambles** | Izquierda, dos dedos | Botón | `S` |
| **Target** | Derecha, apunta, y pulgar con meñique | Toca la pieza | |
| **Takt** | Derecha, apunta, y pulgar con índice | Arrastra la pieza | |
| Cerrar | Izquierda, puño, y aguanta | Botón Room | espacio |

`R` restaura, `M` calla, `1` a `4` abren los paneles. Con los botones, si no hay targets fijados, el poder va a toda la mesa.

## La mesa y el Almacén

En **Almacén** se busca entre todo lo del estudio en 3D (y las imágenes, que se vuelven placas) y lo que se toca cae en la mesa, hasta seis. La lista es en vivo: una pieza que se publique hoy en el Almacén sale aquí sin tocar esta app. También se puede traer un `.glb` o una imagen propia; esa no se sube a ningún sitio.

`almacen/copia.json` es el respaldo si las fuentes están caídas (`node herramientas/copia_almacen.mjs` lo pone al día).

### El estante One Piece

Va aparte del Almacén, que es de Puerto Rico. Vive en Bunny, en `Apps/sgxopeope/estante/`, y lo lee la app sola cada diez minutos.

```bash
# mis-assets/Personajes/luffy.glb, mis-assets/Wanted/zoro.png …  la carpeta es el grupo
node herramientas/fotos.mjs mis-assets                 # le saca la foto a cada .glb (pide Playwright)
node herramientas/sube_estante.mjs mis-assets --prueba # dice qué subiría, sin llave y sin tocar nada
BUNNY_API_KEY=… node herramientas/sube_estante.mjs mis-assets
```

Solo `.glb`, `.png`, `.jpg` y `.webp`, hasta 30 MB cada uno. Un `.fbx` se convierte antes.

## SGX Pass

`src/pase/` usa el conector oficial (`pase-sgx.mjs`, skill `sgx-pass-otra-app`) y el sello que sirve el Summit. Son seis misiones, 220 XP en total, en `misiones.js`. Se juega igual sin cuenta, y lo ganado espera hasta que la persona entre. Lo que falta para que pague está en `CLAUDE.md`.

## Cómo está hecho

| Dónde | Qué |
|---|---|
| `src/core/gestures.js` | Clasifica las manos (MediaPipe). Puro |
| `src/core/world.js` | La mesa, los poderes y la física. Puro |
| `src/scene/` | La escena: `Lugar` (campo, barrio, costa), `Entities` (piezas y cortes), `Puntero` (ratón y dedo), `Effects` (el machete) |
| `src/consola.css` | El aparato SGX, copiado tal cual de `sgxtype`. No se edita aquí; lo propio va en `estilo.css` |
| `almacen/` | El catálogo en vivo, para el servidor y la página |
| `server.js` | El servidor, sin dependencias |

Los umbrales de los gestos están en `src/config.js`. `?debug` deja probar con manos de mentira desde la consola (`__ope`) y `?prueba` deja el 3D quieto para medir tamaños de ventana con `barrido.mjs` del skill `sgx-estilo-device`.

---

*One Piece* © Eiichiro Oda / Shueisha, Toei Animation. Modelos y marca: Spatialgineers LLC.
