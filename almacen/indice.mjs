// El SGX Almacén y los archivos del MCP de SGX en una sola lista en la que se busca. Sirve igual en el servidor y en la página.
// Si tu app trae sus propios modelos, pásalos en `propios` ({ id: { nombre, archivo } }) y no saldrán dos veces.

export const CASA = "https://almacen.spatialgineers.com", LISTA_MCP = "https://summit.spatialgineers.com/mcp-assets.json", MCP = "https://summit.spatialgineers.com/skills";
export const SUMMIT = "https://summit.spatialgineers.com/", PASA = "/api/almacen/archivo/";
/** De dónde lo baja la página: lo del Summit, por tu servidor; lo demás, directo. */
export const dondeBaja = (x) => (x.url.startsWith(SUMMIT) ? "." + PASA + x.id : x.url);
/** Los sistemas del almacén que tienen un GLB por pieza. Uno que todavía no esté publicado se salta, y entra solo el día que salga. */
export const SISTEMAS = { casas: "Casas y edificios", flora: "Matas y árboles", utileria: "Objetos", obras: "Obras grandes", historias: "De las historias", fauna: "Animales", cemies: "Cemíes", caretas: "Caretas", poderes: "Poderes", camino: "El Camino", claudecopter: "ClaudeCopter", navidad: "Navidad", calle: "La calle", elenco: "Personajes", taller: "Taller SGX" };
const IMAGENES = { marca: "Marca", texturas: "Texturas", materiales: "Materiales", "iconos-3d": "Íconos 3D", redes: "Redes", proyectos: "Proyectos", "previews-app": "Pantallas", prensa: "Prensa", auspicios: "Auspicios" };

export const llano = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const raiz = (p) => (p.length > 4 ? p.replace(/(ces)$/, "z").replace(/(es|s)$/, "") : p);
const huella = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36).padStart(4, "0").slice(-4); };
const corto = (t, n) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t);
/** De qué se ve por dentro al partirse. Sin nada, del color del modelo. */
const adentro = (sec, m) => { const t = (m ?? []).join(" "); return /madera|corteza/.test(t) ? "madera" : /ladrillo/.test(t) ? "ladrillo" : /hormigon|encalado|roca|muralla|piedra/.test(t) || sec === "cemies" ? "hormigon" : /hierro|zinc|metal/.test(t) || sec === "taller" ? "metal" : null; };
// Las fotos de gente no salen. Si tu app rompe, quema o deforma lo que carga, pasa también `sinPieza: /\bni[nñ][oa]s?\b/i`: los niños del elenco no van ahí.
// Tres GLB de Mangoito y Mangoita traen puntos sueltos lejísimos y salen diminutos: están sus otras versiones, que sí sirven.
const ROTOS = /mangoit[ao] vfinal (real|2)\.glb$/i;
const NO_IMAGEN = /\/(Nosotros|press\/fotos|press\/thumbs|social\/speakers|social\/guild|guild-top6|speakers-dia2)|speaker|fundador|equipo/i, SIN_NOMBRE = /^(img|photo|foto|image|dsc|screenshot)?[\s\d()_-]*$|^[0-9a-f]{8} |^(img|photo|whatsapp) /i;

// ---- El estante One Piece (de esta app): lo que Danelson sube con herramientas/sube_estante.mjs. Va aparte del Almacén, que es de Puerto Rico.
export const ESTANTE = "https://cdn.spatialgineers.com/Apps/sgxopeope/estante/", GRUPO_OP = "One Piece";
export function armaEstante(cat) {
  const L = [];
  for (const p of Array.isArray(cat?.piezas) ? cat.piezas : []) {
    if (!/^o-[a-z0-9-]{1,60}$/.test(p?.id) || typeof p.nombre !== "string" || typeof p.url !== "string" || !p.url.startsWith(ESTANTE)) continue;
    L.push({ id: p.id, nombre: p.nombre.slice(0, 60), grupo: GRUPO_OP, sub: String(p.sub ?? "").slice(0, 40), tipo: p.tipo === "imagen" ? "imagen" : "modelo", url: p.url, foto: typeof p.foto === "string" && p.foto.startsWith(ESTANTE) ? p.foto : "", nota: String(p.nota ?? "").slice(0, 160), texto: llano(["one piece", p.sub, p.nota, p.nombre].join(" ")), dentro: null, credito: String(p.credito ?? "Fan art · One Piece").slice(0, 120) });
  }
  return L;
}

/** sistemas: { casas: [...fichas], … }; assets: los de mcp-assets.json. Da [{ id, nombre, grupo, tipo, url, foto, nota, texto… }]. */
export function arma({ sistemas = {}, assets = [], propios = {}, sinPieza = /(?!)/ } = {}) {
  const L = [], puestos = new Set(), pon = (x) => { if (puestos.has(x.id)) return; puestos.add(x.id); L.push(x); }, deLaApp = new Map();
  for (const [id, m] of Object.entries(propios)) { deLaApp.set((m.archivo ?? "").split("/").pop().replace(/\.glb$/, ""), id); deLaApp.set(llano(m.nombre), id); }
  const fichas = new Map(), base = (id) => String(id).toLowerCase();
  for (const [sec, F] of Object.entries(sistemas)) for (const f of Array.isArray(F) ? F : []) if (/^[a-z0-9-]{1,36}$/.test(f?.id) && typeof f.nombre === "string") fichas.set(base(f.id), { ...f, sec });
  for (const [id, f] of fichas) {
    if (deLaApp.has(id) || sinPieza.test(f.nombre)) continue;
    pon({ id: "a-" + id, nombre: f.nombre.slice(0, 60), grupo: SISTEMAS[f.sec] ?? "Almacén", tipo: "modelo", url: `${CASA}/pieza/${id}.glb`, foto: `${CASA}/mini/${f.sec === "elenco" ? "personajes" : f.sec}/${id}.webp`, nota: corto(f.nota ?? "", 160), texto: llano([f.grupo, f.nota, f.buscar, f.de, ...(f.materiales ?? []), Array.isArray(f.epoca) ? f.epoca[0] : ""].join(" ")), dentro: adentro(f.sec, f.materiales), credito: "Spatialgineers · SGX Almacén" });
  }
  for (const a of assets) {
    if (!/^https:\/\/(cdn|summit)\.spatialgineers\.com\//.test(a?.url) || typeof a.name !== "string") continue; const archivo = decodeURIComponent(a.url.split("/").pop()).replace(/\.\w+$/, "").toLowerCase(), modelo = a.type === "model";
    if (modelo) {
      if (!/\.glb$/i.test(a.url) || fichas.has(archivo) || deLaApp.has(archivo) || deLaApp.has(llano(a.name)) || /Pilares\/(Opt\/)?(Showcase|Spark|Stage|Story|Synthesize|Systems?)( opt)?\.glb/i.test(decodeURIComponent(a.url)) || sinPieza.test(archivo) || ROTOS.test(decodeURIComponent(a.url))) continue;
      const suelta = a.category === "almacen", nombre = /^model [0-9a-f]{16}$/.test(a.name) ? "Modelo del Studio " + a.name.slice(6, 10) : a.name.trim(), id = suelta ? "a-" + archivo : `x-${llano(nombre).replace(/ /g, "-").slice(0, 32)}-${huella(a.url)}`;
      if (/^[ax]-[a-z0-9-]{1,38}$/.test(id)) pon({ id, nombre: nombre[0].toUpperCase() + nombre.slice(1, 60), grupo: suelta ? "Almacén" : a.category === "proyectos" ? "Proyectos" : "Marca en 3D", tipo: "modelo", url: a.url, foto: "", nota: corto(a.desc ?? "", 160), texto: llano([a.desc, a.words, decodeURIComponent(a.url.split(".com/")[1])].join(" ")), dentro: null, credito: "Spatialgineers" });
    } else if (a.type === "image" && IMAGENES[a.category] && !NO_IMAGEN.test(decodeURIComponent(a.url)) && !SIN_NOMBRE.test(a.name) && /\.(png|jpe?g|webp|svg)$/i.test(a.url)) {
      const id = `x-${llano(a.name).replace(/ /g, "-").slice(0, 32).replace(/-$/, "") || "imagen"}-${huella(a.url)}`;
      pon({ id, nombre: a.name[0].toUpperCase() + a.name.slice(1, 60), grupo: IMAGENES[a.category], tipo: "imagen", url: a.url, foto: /cdn\..*\.(png|jpe?g|webp)$/i.test(a.url) ? a.url + "?width=240" : a.url, nota: corto(a.desc ?? "", 160), texto: llano(["imagen lamina", a.desc, a.words, decodeURIComponent(a.url.split(".com/")[1])].join(" ")), dentro: null, credito: "Spatialgineers" });
    }
  }
  return L;
}

// Cómo más le dice la gente
const DICHO = { carro: "auto coche car", auto: "carro car", coche: "carro car", car: "carro", barco: "yola bote fragata lancha", boat: "yola barco", avion: "nave aeronave", helicoptero: "nave zumbador guaraguao", arbol: "ceiba flamboyan palma", tree: "arbol palma ceiba flamboyan", palm: "palma", house: "casa", church: "ermita basilica", iglesia: "ermita basilica", tank: "tanque", ship: "barco", rock: "piedra roca", stone: "piedra", robot: "highbot", mask: "careta", mascara: "careta vejigante", lighthouse: "faro", cannon: "canon", train: "tren locomotora", tren: "locomotora vagon", barrel: "barril", gear: "engranaje engranajes", engrane: "engranaje", drum: "bomba barril", tambor: "bomba barril", caballo: "toro", vaca: "toro", nave: "nave dron zumbador guaraguao", pirata: "canon fragata", carnaval: "careta vejigante" };
/** Lo que mejor pega con esas palabras. Si nada las tiene todas, lo que tenga alguna. */
export function busca(L, texto = "", { tipo = "", grupo = "", tope = 60 } = {}) {
  const W = llano(texto).split(" ").filter((p) => p && !/^(de|del|la|el|los|las|un|una|y|the|a|con|para)$/.test(p)).slice(0, 8), F = L.filter((x) => (!tipo || x.tipo === tipo) && (!grupo || x.grupo === grupo));
  if (!W.length) return { total: F.length, piezas: F.slice(0, tope) };
  const empieza = (T, p) => T.some((t) => t.startsWith(raiz(p))), P = F.map((x) => { const n = llano(x.nombre + " " + x.id.replace(/^[ax]-/, "")).split(" "), g = llano(x.grupo).split(" "), t = x.texto.split(" "); let s = 0, hay = 0; for (const p of W) { const v = empieza(n, p) ? (n.some((q) => raiz(q) === raiz(p)) ? 12 : 8) : empieza(g, p) ? 5 : empieza(t, p) ? 3 : (DICHO[p] ?? "").split(" ").some((d) => d && n.some((q) => raiz(q) === raiz(d))) ? 4 : 0; if (v) hay++; s += v; } return { x, s: s + (x.tipo === "modelo" ? 1 : 0), hay }; }).filter((q) => q.hay), todas = P.filter((q) => q.hay === W.length), R = (todas.length ? todas : P).sort((a, b) => b.hay - a.hay || b.s - a.s || a.x.nombre.length - b.x.nombre.length);
  return { total: R.length, piezas: R.slice(0, tope).map((q) => q.x) };
}
