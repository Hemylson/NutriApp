// src/components/auth/useSesion.js
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { auth, proveedorGoogle, correoPermitido } from '../../firebase/config';

const mensajeSinAcceso = (correo) =>
  `El correo ${correo || '(sin correo)'} no tiene acceso a NutriApp. Entra con una de las cuentas autorizadas.`;

/**
 * Estado de la sesión: { usuario, cargando, error }.
 * Si alguien entra con un correo que no está autorizado, se cierra su sesión.
 */
export function useSesion() {
  const [estado, setEstado] = useState({ usuario: null, cargando: true, error: '' });

  useEffect(() => {
    return onAuthStateChanged(auth, async (usuario) => {
      if (usuario && !correoPermitido(usuario.email)) {
        const correo = usuario.email;
        await signOut(auth);
        setEstado({ usuario: null, cargando: false, error: mensajeSinAcceso(correo) });
        return;
      }
      setEstado(prev => ({ usuario, cargando: false, error: usuario ? '' : prev.error }));
    });
  }, []);

  return estado;
}

export async function iniciarSesion() {
  try {
    await signInWithPopup(auth, proveedorGoogle);
  } catch (error) {
    // Si el navegador bloquea la ventana emergente, se usa redirección
    if (error.code === 'auth/popup-blocked' || error.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, proveedorGoogle);
      return;
    }
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') return;
    throw error;
  }
}

export async function cerrarSesion() {
  await signOut(auth);
}
