// src/firebase/config.js
import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache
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
 * Se conserva el identificador original para no perder los datos ya guardados.
 */
export const ESPACIO_ID = 'usuario-temporal';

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
