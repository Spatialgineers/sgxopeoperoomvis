// La lista en vivo. GET /api/almacen da todo lo que hay; se vuelve a pedir cada diez minutos y, mientras tanto, contesta con la que hay.
// Si una fuente no contesta, se queda lo último que se supo de ella; si acaba de prender, la copia que tú le des (copia.mjs la hace).
import zlib from "node:zlib";
import { CASA, LISTA_MCP, MCP, SISTEMAS, PASA, SUMMIT, ESTANTE, arma, armaEstante, busca } from "./indice.mjs";

const CADA = 10 * 60 * 1000;
export function montaAlmacen({ trae = (u, o) => fetch(u, { ...o, signal: AbortSignal.timeout(9000) }), copia = { cuando: "", sistemas: {}, assets: [] }, propios = {}, sinPieza, ahora = Date.now } = {}) {
  let crudo = { sistemas: { ...copia.sistemas }, assets: copia.assets }, OP = [], L = arma({ ...crudo, propios, sinPieza }), vivo = false, cuando = copia.cuando, pedido = -1e15, va = null, cuerpo = null;
  const json = async (u) => { const r = await trae(u); if (!r.ok) throw Error(r.status + " " + u); return r.json(); };
  async function refresca() {
    pedido = ahora(); const S = Object.keys(SISTEMAS), [E, A, ...F] = await Promise.allSettled([json(`${ESTANTE}catalogo.json?v=${Math.floor(ahora() / CADA)}`), json(LISTA_MCP), ...S.map((s) => json(`${CASA}/piezas/${s}.json`))]); let bien = 0;
    // sin estante todavía (404) la app sigue igual
    if (E.status === "fulfilled") OP = armaEstante(E.value);
    if (A.status === "fulfilled" && Array.isArray(A.value?.assets) && A.value.assets.length) { crudo.assets = A.value.assets; bien++; }
    F.forEach((f, i) => { if (f.status === "fulfilled" && Array.isArray(f.value) && f.value.length) { crudo.sistemas[S[i]] = f.value; bien++; } });
    if (bien) { L = [...OP, ...arma({ ...crudo, propios, sinPieza })]; vivo = true; cuando = new Date(ahora()).toISOString(); cuerpo = null; } else { vivo = false; pedido = ahora() - CADA + 60000; console.warn("[almacén] no contestó; sigo con la lista de", cuando); }
  }
  /** La lista de ahora. La primera vez espera por la de verdad, hasta tres segundos. */
  async function lista() { if (ahora() - pedido > CADA) va ??= refresca().catch((e) => console.warn("[almacén]", e.message)).finally(() => { va = null; }); if (!vivo && va) await Promise.race([va, new Promise((o) => setTimeout(o, 3000))]); return L; }

  /** Una pregunta al MCP público de SGX Skills. Solo lee. */
  async function mcp(name, args) {
    const r = await trae(MCP, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
    if (!r.ok) throw Error("el MCP respondió " + r.status); const j = await r.json(); if (j.error) throw Error(String(j.error.message).slice(0, 200));
    return (j.result?.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
  }
  /** Los archivos del Summit no se dejan leer desde otra app: esos, y solo los que están en la lista, pasan por aquí. */
  async function archivo(id, res) {
    const x = (await lista()).find((q) => q.id === id), mal = (n) => { res.writeHead(n, { "Content-Type": "text/plain; charset=utf-8" }); res.end("No está"); return true; }; if (!x?.url?.startsWith(SUMMIT)) return mal(404);
    try { const r = await trae(x.url, { redirect: "error" }), tipo = r.headers.get("content-type") || "", pesa = Number(r.headers.get("content-length")); if (!r.ok || pesa > 30e6 || !/^(image\/|model\/|application\/octet-stream)/.test(tipo)) return mal(502); const b = Buffer.from(await r.arrayBuffer()); if (b.length > 30e6) return mal(502); res.writeHead(200, { "Content-Type": tipo, "Content-Length": b.length, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" }); res.end(b); return true; } catch { return mal(502); }
  }
  async function ruta(req, res, camino) {
    if (camino.startsWith(PASA)) return archivo(camino.slice(PASA.length), res); if (camino !== "/api/almacen") return false; await lista();
    cuerpo ??= zlib.gzipSync(JSON.stringify({ vivo, cuando, piezas: L })); const zip = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300", Vary: "Accept-Encoding", ...(zip ? { "Content-Encoding": "gzip" } : {}) }); res.end(req.method === "HEAD" ? undefined : zip ? cuerpo : zlib.gunzipSync(cuerpo)); return true;
  }
  return { lista, mcp, ruta, busca: async (t, o) => busca(await lista(), t, o) };
}
