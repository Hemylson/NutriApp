// src/firebase/migracionEspacio.js
// Copia, una sola vez, todos los datos del espacio anterior ('usuario-temporal')
// al espacio nuevo. Conserva los mismos identificadores, así los enlaces entre
// pacientes, planes y cálculos siguen funcionando. El espacio anterior NO se borra.
import {
  collection, doc, getDocFromServer, getDocsFromServer, runTransaction, writeBatch, serverTimestamp
} from 'firebase/firestore';
import { db, ESPACIO_ID, ESPACIO_ANTERIOR } from './config';

const COLECCIONES = ['pacientes', 'planesPlan', 'preparaciones', 'calculos'];
const SUBCOLECCIONES = { pacientes: ['controles'] };
const MINUTOS_BLOQUEO = 10; // si otra pantalla empezó y no terminó en este tiempo, se reintenta

const refEstado = () => doc(db, 'usuarios', ESPACIO_ID, 'meta', 'migracion');

let enCurso = null;

/** Ejecuta la migración si hace falta. Devuelve 'completa', 'en-otro-equipo' o 'sin-conexion'. */
export function migrarEspacioSiHaceFalta() {
  if (ESPACIO_ID === ESPACIO_ANTERIOR) return Promise.resolve('completa');
  if (!enCurso) {
    enCurso = migrar().finally(() => { enCurso = null; });
  }
  return enCurso;
}

async function migrar() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'sin-conexion';

  // Consulta rápida: si ya está hecha, no se hace nada más
  try {
    const estado = await getDocFromServer(refEstado());
    if (estado.exists() && estado.data().estado === 'completa') {
      localStorage.setItem(claveLocal(), 'completa');
      return 'completa';
    }
  } catch {
    return 'sin-conexion';
  }

  // Reservar la migración para esta pantalla (evita que dos equipos la hagan a la vez)
  const reservada = await runTransaction(db, async (tx) => {
    const actual = await tx.get(refEstado());
    const datos = actual.exists() ? actual.data() : null;
    if (datos?.estado === 'completa') return false;
    if (datos?.estado === 'en-curso') {
      const inicio = datos.inicio?.toMillis?.() || 0;
      if (Date.now() - inicio < MINUTOS_BLOQUEO * 60000) return false;
    }
    tx.set(refEstado(), { estado: 'en-curso', inicio: serverTimestamp(), desde: ESPACIO_ANTERIOR });
    return true;
  });
  if (!reservada) return 'en-otro-equipo';

  let copiados = 0;
  const escrituras = [];
  for (const nombre of COLECCIONES) {
    const snap = await getDocsFromServer(collection(db, 'usuarios', ESPACIO_ANTERIOR, nombre));
    for (const d of snap.docs) {
      escrituras.push([doc(db, 'usuarios', ESPACIO_ID, nombre, d.id), d.data()]);
      for (const sub of SUBCOLECCIONES[nombre] || []) {
        const subSnap = await getDocsFromServer(collection(db, 'usuarios', ESPACIO_ANTERIOR, nombre, d.id, sub));
        subSnap.docs.forEach(s => escrituras.push([doc(db, 'usuarios', ESPACIO_ID, nombre, d.id, sub, s.id), s.data()]));
      }
    }
  }

  // Lotes de hasta 400 escrituras. merge: true para no pisar cambios hechos ya en el espacio nuevo.
  for (let i = 0; i < escrituras.length; i += 400) {
    const lote = writeBatch(db);
    escrituras.slice(i, i + 400).forEach(([ref, datos]) => lote.set(ref, datos, { merge: true }));
    await lote.commit();
    copiados += Math.min(400, escrituras.length - i);
  }

  await runTransaction(db, async (tx) => {
    tx.set(refEstado(), {
      estado: 'completa',
      fin: serverTimestamp(),
      desde: ESPACIO_ANTERIOR,
      documentosCopiados: copiados
    }, { merge: true });
  });
  localStorage.setItem(claveLocal(), 'completa');
  return 'completa';
}

const claveLocal = () => `nutriapp-migracion-${ESPACIO_ID}`;

/** true si este dispositivo ya sabe que la migración terminó (para no consultar cada vez). */
export const migracionConocida = () => {
  try { return localStorage.getItem(claveLocal()) === 'completa'; } catch { return false; }
};
