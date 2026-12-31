// node herramientas/copia_almacen.mjs   trae la lista de hoy del almacén y del MCP a copia.json: con ella arranca la app si las dos fuentes están caídas.
import fs from "node:fs";
import { CASA, LISTA_MCP, SISTEMAS, arma } from "../almacen/indice.mjs";
const json = async (u) => { const r = await fetch(u); if (!r.ok) throw Error(r.status + " " + u); return r.json(); }, sistemas = {};
for (const s of Object.keys(SISTEMAS)) try { sistemas[s] = (await json(`${CASA}/piezas/${s}.json`)).map(({ id, nombre, grupo, nota, buscar, de, materiales, epoca }) => ({ id, nombre, grupo, nota: nota?.slice(0, 260), buscar, de, materiales, epoca })); } catch (e) { console.log("falta", s, e.message); }
const assets = (await json(LISTA_MCP)).assets.filter((a) => /model|image/.test(a.type)).map(({ name, url, type, category, desc, words }) => ({ name, url, type, category, desc: desc?.slice(0, 200), words }));
fs.writeFileSync("almacen/copia.json", JSON.stringify({ cuando: new Date().toISOString(), sistemas, assets }) + "\n");
const L = arma({ sistemas, assets }); console.log(L.length, "cosas:", L.filter((x) => x.tipo === "modelo").length, "modelos y", L.filter((x) => x.tipo === "imagen").length, "imágenes ·", (fs.statSync("almacen/copia.json").size / 1024 | 0) + " KB");
