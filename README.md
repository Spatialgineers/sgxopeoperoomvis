# Mar Revuelto

Abre un **Remolino** con las manos y corta el botín: cofres, cañones, barcos enteros y lo que traigas.

> **Obra de arte de The Highgineer, en homenaje a *One Piece*. Sin fines de lucro: no genera ingresos.** No es oficial ni está afiliada a Eiichiro Oda, Shueisha o Toei Animation, dueños de *One Piece*. El mundo, los modos y las piezas piratas son originales de Spatialgineers; las tres frutas del estante de homenaje son de *One Piece*.

El aviso sale en la portada y en Lugar, y se cambia en `src/ui/aviso.js`. El repo y la llave del SGX Pass se siguen llamando `opeope`: cambiarlos perdería lo que la gente ya ganó.

```bash
npm install
npm run dev      # compila y abre en http://localhost:3000 (lo mismo que corre AI Studio)
npm run vite     # para desarrollar, con recarga al guardar
npm test
```

## Cómo se juega

| Poder | Con las manos | Con ratón o dedo | Tecla |
|---|---|---|---|
| **Remolino** | Izquierda, palma hacia abajo, y aguanta | Botón Remolino | espacio |
| **Tajo** | Izquierda, pulgar con índice. El corte sigue tus dedos | Arrastra en lo vacío por encima de las piezas: corta todo lo que cruza | `C` |
| **Corazonada** | Izquierda, pulgar con meñique | Botón | `E` |
| **Revolú** | Izquierda, dos dedos | Botón | `S` |
| **Echar el ojo** | Derecha, apunta, y pulgar con meñique | Toca la pieza | |
| **Resaca** | Derecha, apunta, y pulgar con índice | Arrastra la pieza | |
| **Marea Alta** | Izquierda, con el Remolino abierto, palma hacia arriba, y aguanta. La derecha se vuelve la espada: muévela rápido y corta | Botón | `K` |
| **Catalejo** | Derecha, dos dedos. Enseña lo de adentro y qué pieza esconde tesoro | Botón | `V` |
| **Brasa** | Derecha, con una pieza marcada, puño, y aguanta. Quema por dentro y deja la pieza entera | Botón | `G` |
| **Oleada** | Salta el botín 40 segundos: córtalo en el aire | Botón | `O` |
| Cerrar | Izquierda, puño, y aguanta | Botón Cerrar | espacio |

`R` restaura, `M` calla, `1` a `4` abren los paneles. Con los botones, si no hay piezas marcadas, el poder va a todo lo que hay en cubierta.

Cada corte sube tu **recompensa** en doblones: más piezas de un tajo, tajos seguidos (combo hasta x12), tesoro y Marea Alta pagan más. Son puntos del juego; el XP del SGX Pass va aparte. En **Lugar** se escoge mar abierto, el puerto, la cueva o costa adentro, y con cámara se puede poner **tu cuarto de fondo**.

## Los modos

`Q` cambia de modo; `src/core/modos.js` dice qué hace cada uno, sus ataques y qué gesto del cuerpo los dispara. Añadir un modo es añadir una entrada ahí, su motor en `src/core/poderes.js` y su pinta en `src/scene/Modos.jsx`.

| Modo | Qué es | Ataques |
|---|---|---|
| **Corte** | La espada en la mano, dentro del Remolino | Tajo, Corazonada, Revolú, Rebanada, Cruz, Brasa, Calambre, Levante, Catalejo, Marea Alta |
| **Mover** | Arrastrar piezas y girar la cámara | Los mismos |
| **Goma** | El brazo se estira hasta la pieza, que se aplasta y rebota | Cantazo, Aguacero, Gancho, Cantazo Mayor |
| **Hilo** | Nailon de pesca | Enredo, Trasmallo, Títere, Apretón. Arrastrar corta |
| **Candela** | Prende, se riega a lo que está cerca y deja carbón | Fogonazo, Llamarada, Columna, Aguacero de mayo |
| **Trinca** | Tres hojas encadenadas que se siguen una a la otra | Tranque, Molino, Ciclón. Arrastrar pasa las tres |
| **Honda** | Halar hacia atrás y soltar: bomba, cohete o pique | Tirar, Cambiar, Racimo |
| **Temporal** | El mal tiempo | Truenazo, Escarcha, Temblor, Huracán |

Los poderes se cruzan: la candela quema el hilo y derrite el hielo, y a lo congelado cualquier golpe lo rompe.

### Con tu cuerpo

«Pelear con el cuerpo» en la portada, o `B`. Usa el lector de gestos de Brawlrikua (`src/core/cuerpo_lector.js`, copiado del Almacén, `motor/cuerpo`: no se edita aquí) con los puntos de MediaPipe Pose y la misma cámara. En Modo Goma, el brazo que se estira es el de la persona: `Brazo.jsx` recorta la mano y el antebrazo del video y los estira. La imagen no sale del equipo.

### Mundo

En **Mundo** se escoge el lugar, el **universo** de las piezas y el del mundo por separado (los estilos del Multiverso de Brawlrikua, `src/look/universos.js`), si el mundo empieza a lápiz y se pinta a golpes, el look de las piezas, la cámara, el ángulo y la profundidad de la hoja, y el modo ligero. En **Códice**, el rango por doblones, las misiones y los seis pilares.

## Lo que viene de las versiones anteriores

Esta app une tres: la de AI Studio (diciembre 2026), la edición jíbara y la pirata. Antes de quitar algo, mira esta lista.

| De la de AI Studio | Aquí |
|---|---|
| Room, Kroom, Amputate, Shambles, Mes | Remolino, Marea Alta, Tajo, Revolú, Corazonada |
| Takt (levitar en grupo), Gamma Knife, Scan, Blitz | Levante, Brasa, Catalejo (marca todo lo que ve), Oleada |
| Modos cortar, mover y orbitar | Corte y Mover |
| Ángulo y profundidad de la hoja, láser, a quién alcanza | Mundo → La hoja. Con la profundidad fija, la rueda o el pellizco la empujan |
| Cuatro cámaras, looks, modo ligero, esconder botones | Mundo, y la tecla `H` |
| Espada en la mano con su estela y su luz | Corte, con las manos |
| Gestos de uno, dos y tres dedos | Iguales; la lista está en Poderes |
| Tu cuarto de fondo, prender la cámara a mitad de juego | Mundo, y el botón de la barra de arriba |
| Seis pilares, Highbot, drone, bola, llave | Botines y Almacén, y El Gremio en Lugar |
| Códice, rangos, misiones, combos e *impact frames* | Códice y el SGX Pass |

De la jíbara siguen las mesas criollas, El barrio, Costa adentro, los cucubanos y el coquí de noche.

## El estilo y las piezas piratas

El look es **anime** y sale de [Look pintado](https://claude.ai/artifact/4rmBo3zqEzyiYLCawZx7hT), el estudio de Spatialgineers. `src/scene/toon.js` lleva la luz de su receta Anime (tres pasos, sombra violeta, brillo recortado, contorno) y sus paletas, dentro de un material de three para no perder los cortes. `src/scene/Impacto.jsx` usa su `comic.js`, copiado tal cual en `src/look/`, para los *impact frames*: 16 cuadros a 12 por segundo en los golpes grandes, nunca más de uno cada 1.6 s, y sin destellos si la persona pidió menos movimiento. `src/scene/Tinta.jsx` pone la línea. Vale para lo nuestro, lo del Almacén y lo que traiga la persona, así todo se ve del mismo mundo.

La calavera, el puño, la espada y la honda están esculpidas en Blender por código (`herramientas/blender/esculpe.py`; arriba dice cómo correrlo). Las demás piezas piratas se hacen en `src/piezas/piratas.js`. Para llevarlas al Almacén o a una historia del BATEY:

```bash
node herramientas/piratas.mjs   # saca piezas-piratas/<id>.glb y la foto de cada una (pide Playwright)
```

## El botín y el Almacén

En **Almacén** se busca entre todo lo del estudio en 3D (y las imágenes, que se vuelven placas) y lo que se toca cae en cubierta, hasta seis. La lista es en vivo: una pieza que se publique hoy en el Almacén sale aquí sin tocar esta app. También se puede traer un `.glb` o una imagen propia; esa no se sube a ningún sitio.

`almacen/copia.json` es el respaldo si las fuentes están caídas (`node herramientas/copia_almacen.mjs` lo pone al día).

### El estante de homenaje

Va aparte del Almacén, que es de Puerto Rico. Vive en Bunny, en `Apps/sgxopeope/estante/`, y lo lee la app sola cada diez minutos.

```bash
# mis-assets/Personajes/luffy.glb, mis-assets/Wanted/zoro.png …  la carpeta es el grupo
node herramientas/fotos.mjs mis-assets                 # le saca la foto a cada .glb (pide Playwright)
node herramientas/sube_estante.mjs mis-assets --prueba # dice qué subiría, sin llave y sin tocar nada
BUNNY_API_KEY=… node herramientas/sube_estante.mjs mis-assets
```

Solo `.glb`, `.png`, `.jpg` y `.webp`, hasta 30 MB cada uno. Un `.fbx` se convierte antes.

## SGX Pass

`src/pase/` usa el conector oficial (`pase-sgx.mjs`, skill `sgx-pass-otra-app`) y el sello que sirve el Summit. Son ocho misiones, 320 XP en total, en `misiones.js`. Se juega igual sin cuenta, y lo ganado espera hasta que la persona entre. Lo que falta para que pague está en `CLAUDE.md`.

## Cómo está hecho

| Dónde | Qué |
|---|---|
| `src/core/gestures.js` | Clasifica las manos (MediaPipe). Puro |
| `src/core/world.js` | La mesa, los poderes y la física. Puro |
| `src/scene/` | La escena: `Lugar` (el mar y los cuatro lugares), `Entities` (piezas y cortes), `Hoja` (la espada), `Puntero` (ratón y dedo), `Effects` |
| `src/consola.css` | El aparato SGX, copiado tal cual de `sgxtype`. No se edita aquí; lo propio va en `estilo.css` |
| `almacen/` | El catálogo en vivo, para el servidor y la página |
| `server.js` | El servidor, sin dependencias |

Los umbrales de los gestos están en `src/config.js`. `?debug` deja probar con manos de mentira desde la consola (`__ope`) y `?prueba` deja el 3D quieto para medir tamaños de ventana con `barrido.mjs` del skill `sgx-estilo-device`.

---

Mundo, piezas piratas y marca: Spatialgineers LLC. *One Piece* © Eiichiro Oda / Shueisha, Toei Animation.

`CONTEXTO.md` es de la versión anterior, hecha en AI Studio. Sus poderes viven aquí y su código sigue en la historia de git.
