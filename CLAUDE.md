# Mar Revuelto

(El repo, la app del Pass y los ids siguen siendo `opeope`.) App de SGX.Spark: abrir un Remolino con las manos y cortar piezas del SGX Almacén. Con Danelson, en español y corto. El `README.md` dice cómo está hecha.

## Publicar
Pipeline del estudio (skill `sgx-aistudio-pipeline`): GitHub `main` → AI Studio jala → Publish. `server.js` se sube; `package-lock.json` no. Subir no es publicar.

## Falta para que el SGX Pass pague
Mientras tanto el XP ganado espera en cada equipo y no se pierde.
La regla (`opeope_quest`, 80 XP, 10 por cuenta) y el sello están en `main` de `summitxr`. Le falta a Danelson, en este orden:
1. Publicar `firestore.rules` del Summit en la consola de Firebase, en la base del Summit, no en `(default)`.
2. Publicar esta app desde AI Studio y añadir su dirección en Firebase → Authentication → Authorized domains.
3. Con esa dirección, ponerla como `url` de `opeope` en `APPS` (`summitxr`, `scripts/sello/sello.src.js`, luego `node scripts/sello/arma.cjs`) y publicar el Summit, que trae el sello.

Si se añade una misión, sube también `n` en `APPS`.

## Reglas que no se rompen
- Un id de misión (`src/pase/misiones.js`) no se cambia ni se reusa: pagaría otra vez.
- `consola.css`, `pase-sgx.mjs` y `public/brand/` son del estudio: se copian, no se editan. `pase-sgx.mjs` sale de `skills/sgx-pass-otra-app/references/` en `summitxr`: compáralo antes de publicar, que allá se arregla.
- One Piece es la inspiración, no el material: nombres, símbolos y modelos nuevos son nuestros. Nada de copiar personajes, logos, barcos ni arte. Es un homenaje de The Highgineer sin fines de lucro: el aviso (`src/ui/aviso.js`) no se quita de la portada, y nada aquí se cobra.
- Todo lo 3D pasa por `toonifica` / `aToon`: look anime, con la receta de Look pintado. `src/look/comic.js` se copia de ahí, no se edita.
- Los modos se inspiran en poderes conocidos, pero nombre, forma y colores son nuestros: así se añade cualquier otro.
- Al unir versiones no se quita nada: lo que tenía la de AI Studio (modos, ángulo y profundidad de la hoja, cámaras, looks, pilares, Highbot, gestos de dedos) se queda.
- Las tres frutas de Danelson y sus nombres se quedan como él las trajo.
- `cuerpo_lector.js`, `comic.js` y `universos.js` son del estudio: se copian, no se editan.
- Lo de One Piece que traiga Danelson va en su estante, nunca en el Almacén ni en piezas de clientes.
- Los niños del elenco no salen en una app de cortar.
- **Nada de `<Sparkles>` de drei con Bloom:** da infinito y la pantalla parpadea en negro. En un shader propio, nada de dividir entre algo que pueda ser cero ni `pow` de un negativo.
- «Doble cara» no quiere decir hueco: Blender exporta así hasta una bola maciza. Qué pieza lleva relleno al cortarla lo dice `cerrada()` (`src/piezas/cerrada.js`).
- Un `.glb` puede traer focos adentro y lavar la escena entera: todo modelo que entra pasa por `sinLuces` (`toon.js`).
- Amarillo es la acción, cian son los datos. Sin esquinas redondas ni emojis.

## Antes de decir «listo»
`npm test`, `npm run build`, y el barrido de tamaños contra `/?prueba` (`sgx.va('mesa')` abre cada panel).
