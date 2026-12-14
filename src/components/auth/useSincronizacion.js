// src/components/auth/useSincronizacion.js
import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, ESPACIO_ID } from '../../firebase/config';
import { migrarEspacioSiHaceFalta, migracionConocida } from '../../firebase/migracionEspacio';

const CLAVE = 'nutriapp-ultima-sincronizacion';
const COLECCIONES = ['pacientes', 'planesPlan', 'preparaciones', 'calculos'];

/**
 * Mientras haya sesión, mantiene una copia de TODOS los datos en el dispositivo
 * (pacientes y sus controles, planes y preparaciones), aunque no se haya
 * abierto esa sección. Así la app tiene todo al abrirse sin internet.
 *
 * Devuelve { estado: 'sincronizando' | 'listo' | 'sin-conexion', ultima: Date | null }.
 */
export function useSincronizacion(usuario) {
  const [ultima, setUltima] = useState(() => leerUltima());
  const [estado, setEstado] = useState('sincronizando');

  // Copia única de los datos del espacio anterior al nuevo
  useEffect(() => {
    if (!usuario || migracionConocida()) return;
    const intentar = () => migrarEspacioSiHaceFalta().catch(error => console.error('Error al mover los datos al espacio nuevo:', error));
    intentar();
    window.addEventListener('online', intentar);
    return () => window.removeEventListener('online', intentar);
  }, [usuario?.uid]);

  useEffect(() => {
    if (!usuario) return;

    const base = ['usuarios', ESPACIO_ID];
    const pendientes = new Set(COLECCIONES);
    const cancelar = [];
    const controles = new Map(); // idPaciente -> cancelar

    const marcarListo = (nombre, snapshot) => {
      if (snapshot.metadata.fromCache) return; // todavía no llegó la respuesta del servidor
      pendientes.delete(nombre);
      if (pendientes.size === 0) {
        const ahora = new Date();
        localStorage.setItem(CLAVE, ahora.toISOString());
        setUltima(ahora);
        setEstado('listo');
      }
    };

    const alError = (error) => console.error('Error al sincronizar datos:', error);

    COLECCIONES.forEach(nombre => {
      cancelar.push(onSnapshot(
        collection(db, ...base, nombre),
        { includeMetadataChanges: true },
        (snapshot) => {
          // Los controles de cada paciente están en su propia subcolección
          if (nombre === 'pacientes') {
            const ids = new Set(snapshot.docs.map(d => d.id));
            ids.forEach(id => {
              if (controles.has(id)) return;
              pendientes.add(`controles-${id}`);
              controles.set(id, onSnapshot(
                collection(db, ...base, 'pacientes', id, 'controles'),
                { includeMetadataChanges: true },
                (snap) => marcarListo(`controles-${id}`, snap),
                alError
              ));
            });
            controles.forEach((dejar, id) => {
              if (!ids.has(id)) { dejar(); controles.delete(id); pendientes.delete(`controles-${id}`); }
            });
          }
          marcarListo(nombre, snapshot);
        },
        alError
      ));
    });

    const actualizarConexion = () => setEstado(navigator.onLine ? (pendientes.size ? 'sincronizando' : 'listo') : 'sin-conexion');
    actualizarConexion();
    window.addEventListener('online', actualizarConexion);
    window.addEventListener('offline', actualizarConexion);

    return () => {
      cancelar.forEach(fn => fn());
      controles.forEach(fn => fn());
      window.removeEventListener('online', actualizarConexion);
      window.removeEventListener('offline', actualizarConexion);
    };
  }, [usuario?.uid]);

  return { estado, ultima };
}

function leerUltima() {
  if (typeof localStorage === 'undefined') return null;
  const valor = localStorage.getItem(CLAVE);
  return valor ? new Date(valor) : null;
}
