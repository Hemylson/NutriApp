// src/components/auth/RequiereSesion.jsx
import { useState } from 'react';
import { useSesion, iniciarSesion } from './useSesion';
import './auth.css';

/**
 * Muestra el contenido solo si hay una sesión autorizada.
 * Si no, muestra la pantalla para entrar con Google.
 */
export default function RequiereSesion({ children }) {
  const { usuario, cargando, error } = useSesion();
  const [errorLogin, setErrorLogin] = useState('');
  const [entrando, setEntrando] = useState(false);

  if (cargando) {
    return (
      <div className="sesion-pantalla">
        <div className="sesion-cargando" aria-label="Cargando" />
      </div>
    );
  }

  if (usuario) return children;

  const entrar = async () => {
    setErrorLogin('');
    if (!navigator.onLine) {
      setErrorLogin('Necesitas internet para iniciar sesión la primera vez. Después podrás usar la app sin conexión.');
      return;
    }
    setEntrando(true);
    try {
      await iniciarSesion();
    } catch (e) {
      console.error('Error al iniciar sesión:', e);
      setErrorLogin('No se pudo iniciar sesión. Intenta de nuevo.');
    } finally {
      setEntrando(false);
    }
  };

  const mensaje = errorLogin || error;

  return (
    <div className="sesion-pantalla">
      <div className="sesion-tarjeta">
        <img src="/nutriapp.svg" alt="NutriApp" className="sesion-logo" />
        <h2>Inicia sesión</h2>
        <p>Esta sección guarda datos de pacientes, por eso solo pueden entrar las cuentas autorizadas.</p>
        <button className="sesion-boton-google" onClick={entrar} disabled={entrando}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          {entrando ? 'Entrando...' : 'Entrar con Google'}
        </button>
        {mensaje && <p className="sesion-error">{mensaje}</p>}
      </div>
    </div>
  );
}

/**
 * Envuelve un componente para que solo se muestre con sesión iniciada.
 */
export function conSesion(Componente) {
  function ComponenteConSesion(props) {
    return (
      <RequiereSesion>
        <Componente {...props} />
      </RequiereSesion>
    );
  }
  ComponenteConSesion.displayName = `ConSesion(${Componente.displayName || Componente.name || 'Componente'})`;
  return ComponenteConSesion;
}
