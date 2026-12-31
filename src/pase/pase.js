// ==========================================
// SGX PASS: la misma cuenta, el mismo pase y el mismo XP que el Summit, La Plaza, el BATEY y Brawlrikua.
// Conector oficial: pase-sgx.mjs (skill sgx-pass-otra-app). Se juega igual sin cuenta.
// Firebase baja solo si la persona ya entró antes o toca el sello.
// ==========================================
import { creaPase, BASE_SUMMIT } from './pase-sgx.mjs';
import { APP, MISIONES, miraMisiones } from './misiones.js';
import { bus } from '../core/store.js';

const LLAVE = `sgx.pase.${APP}`;
const leeCaja = () => { try { return JSON.parse(localStorage.getItem(LLAVE)) || {}; } catch { return {}; } };
let estado = { cual: 'fuera', hechas: leeCaja().hechas ?? [], pagadas: [] };
let pase = null, fb = null, baja = null, pendientes = [];
const subs = new Set();
const avisa = (extra = {}) => subs.forEach((f) => f({ ...estado, misiones: MISIONES }, { pagado: 0, ...extra }));

export function alCambiarPase(f) { subs.add(f); f({ ...estado, misiones: MISIONES }, { pagado: 0 }); return () => subs.delete(f); }

/** Baja Firebase y escucha la cuenta. Se puede llamar mil veces. */
export function conecta() {
  baja ??= (async () => {
    const r = await fetch('./api/firebase-config');
    if (!r.ok) throw new Error('sin configuración');
    const cfg = await r.json();
    const [{ initializeApp }, A, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const app = initializeApp(cfg);
    fb = { A, auth: A.getAuth(app) };
    pase = creaPase({
      fs, db: fs.getFirestore(app, BASE_SUMMIT), app: APP, misiones: MISIONES,
      alCambiar: (s, x) => { estado = s; avisa(x); },
    });
    pendientes.forEach((id) => pase.logra(id));
    pendientes = [];
    A.onAuthStateChanged(fb.auth, (u) => pase.de(u));
  })().catch((e) => { baja = null; throw e; });
  return baja;
}

export async function entra() {
  try {
    await conecta();
    await fb.A.signInWithPopup(fb.auth, new fb.A.GoogleAuthProvider());
  } catch (e) {
    if (/popup-closed|cancelled-popup/.test(e?.code || '')) return;
    const falla = e?.code === 'auth/unauthorized-domain'
      ? 'Falta autorizar este dominio en Firebase. El XP que ganes aquí te espera.'
      : 'No se pudo abrir Google. Lo que ganes aquí te espera.';
    subs.forEach((f) => f({ ...estado, misiones: MISIONES, falla }, { pagado: 0 }));
  }
}
export const sale = () => fb?.A.signOut(fb.auth);

function logra(id) {
  if (pase) { pase.logra(id); return; }
  if (estado.hechas.includes(id)) return;
  estado = { ...estado, hechas: [...estado.hechas, id] };
  pendientes.push(id);
  // sin Firebase todavía: queda guardado con el mismo formato del conector y se cobra al entrar
  try { const g = leeCaja(); localStorage.setItem(LLAVE, JSON.stringify({ de: g.de ?? null, pagadas: g.pagadas ?? [], hechas: estado.hechas })); } catch { /* ventana privada */ }
  avisa({ nueva: id });
}
bus.on(miraMisiones(logra));
if (leeCaja().de) setTimeout(() => conecta().catch(() => {}), 2500); // ya había entrado: se busca su pase sin estorbar la carga
