// src/components/auth/BotonSesion.jsx
import { useEffect, useState } from 'react';
import { LogOut, WifiOff } from 'lucide-react';
import { useSesion, cerrarSesion } from './useSesion';
import './auth.css';

/**
 * Muestra en el menú quién inició sesión, un botón para salir
 * y un aviso cuando no hay conexión.
 */
export default function BotonSesion() {
  const { usuario } = useSesion();
  const [enLinea, setEnLinea] = useState(true);

  useEffect(() => {
    const actualizar = () => setEnLinea(navigator.onLine);
    actualizar();
    window.addEventListener('online', actualizar);
    window.addEventListener('offline', actualizar);
    return () => {
      window.removeEventListener('online', actualizar);
      window.removeEventListener('offline', actualizar);
    };
  }, []);

  const salir = async () => {
    if (!confirm('¿Cerrar sesión?')) return;
    await cerrarSesion();
    window.location.href = '/';
  };

  return (
    <>
      {!enLinea && (
        <div className="aviso-sin-conexion" role="status">
          <WifiOff size={16} />
          Sin conexión: los cambios se guardan en este dispositivo y se subirán al reconectar.
        </div>
      )}
      {usuario && (
        <div className="sesion-usuario">
          {usuario.photoURL
            ? <img src={usuario.photoURL} alt="" className="sesion-avatar" referrerPolicy="no-referrer" />
            : <span className="sesion-avatar sesion-avatar-inicial">{(usuario.displayName || usuario.email || '?')[0].toUpperCase()}</span>}
          <span className="sesion-nombre">{(usuario.displayName || usuario.email).split(' ')[0]}</span>
          <button className="sesion-salir" onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={16} />
          </button>
        </div>
      )}
    </>
  );
}
