// src/firebase/config.js
import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  onSnapshot,
  getDocsFromCache
} from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// Firebase configuration using environment variables
const firebaseConfig = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY,
  authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.PUBLIC_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

const enNavegador = typeof window !== 'undefined';

// Firestore con copia local en el dispositivo (IndexedDB): permite trabajar
// sin internet y sincroniza solo al volver la conexión. Varias pestañas
// abiertas comparten la misma copia.
export const db = initializeFirestore(app, {
  localCache: enNavegador
    ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    : memoryLocalCache()
});

// Autenticación con Google
export const auth = getAuth(app);
export const proveedorGoogle = new GoogleAuthProvider();
proveedorGoogle.setCustomParameters({ prompt: 'select_account' });

/**
 * Espacio de datos compartido por las cuentas autorizadas.
 * Los datos se copian una sola vez desde el espacio anterior (ver migracionEspacio.js);
 * el espacio anterior queda intacto como respaldo.
 */
export const ESPACIO_ID = 'consultorio';
export const ESPACIO_ANTERIOR = 'usuario-temporal';

/**
 * Correos que pueden usar la app (variable PUBLIC_CORREOS_PERMITIDOS del .env,
 * separados por coma). La protección real está en las reglas de Firestore.
 */
export const CORREOS_PERMITIDOS = (import.meta.env.PUBLIC_CORREOS_PERMITIDOS || '')
  .split(',')
  .map(c => c.trim().toLowerCase())
  .filter(Boolean);

export const correoPermitido = (correo) =>
  !!correo && CORREOS_PERMITIDOS.includes(correo.toLowerCase());

/**
 * Sin conexión, las escrituras de Firestore quedan guardadas en el dispositivo
 * pero su promesa no se resuelve hasta que vuelve el internet. Esta función
 * evita que la pantalla se quede "guardando..." en ese caso.
 */
export const esperarEscritura = (promesa) => {
  if (enNavegador && navigator.onLine === false) {
    promesa.catch(error => console.error('Error al sincronizar un cambio guardado sin conexión:', error));
    return Promise.resolve();
  }
  return promesa;
};


/**
 * Escucha una consulta en tiempo real sin dejar la pantalla vacía si falla:
 * si la escucha da error, muestra la copia guardada en el dispositivo y
 * vuelve a intentarlo sola (al volver el internet o cada pocos segundos).
 *
 * alRecibir(snapshot) recibe los datos; alFallar(error | null) avisa del
 * error (null cuando se recupera). Devuelve la función para dejar de escuchar.
 */
export function escucharEnVivo(consulta, alRecibir, alFallar = () => {}) {
  let activo = true;
  let cancelar = () => {};
  let espera = 3000;
  let temporizador = null;

  const suscribir = () => {
    cancelar = onSnapshot(
      consulta,
      (snapshot) => { espera = 3000; alFallar(null); alRecibir(snapshot); },
      async (error) => {
        console.error(`Error al escuchar datos (${error.code}):`, error);
        alFallar(error);
        try {
          const copia = await getDocsFromCache(consulta);
          if (activo) alRecibir(copia);
        } catch (e) {
          console.error('Tampoco se pudo leer la copia del dispositivo:', e);
        }
        reintentar();
      }
    );
  };

  const reintentar = () => {
    if (!activo) return;
    clearTimeout(temporizador);
    if (!navigator.onLine) {
      window.addEventListener('online', reintentarYa, { once: true });
      return;
    }
    temporizador = setTimeout(reintentarYa, espera);
    espera = Math.min(espera * 2, 60000);
  };

  const reintentarYa = () => {
    if (!activo) return;
    cancelar();
    suscribir();
  };

  suscribir();
  return () => {
    activo = false;
    clearTimeout(temporizador);
    window.removeEventListener('online', reintentarYa);
    cancelar();
  };
}
