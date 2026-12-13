// src/components/auth/BotonSesion.jsx
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, WifiOff, Wifi, X } from 'lucide-react';
import { useSesion, cerrarSesion } from './useSesion';
import './auth.css';

/**
 * Muestra en el menú quién inició sesión, un botón para salir
 * y un aviso cuando no hay conexión.
 */
export default function BotonSesion() {
  const { usuario } = useSesion();
  const [enLinea, setEnLinea] = useState(true);
  const [aviso, setAviso] = useState(null); // 'sin-conexion' | 'conectado' | null

  // Aviso breve solo cuando cambia la conexión (o al abrir sin conexión)
  useEffect(() => {
    let temporizador;
    const mostrar = (tipo) => {
      setAviso(tipo);
      clearTimeout(temporizador);
      temporizador = setTimeout(() => setAviso(null), tipo === 'conectado' ? 2500 : 4000);
    };
    const alDesconectar = () => { setEnLinea(false); mostrar('sin-conexion'); };
    const alConectar = () => { setEnLinea(true); mostrar('conectado'); };
    if (!navigator.onLine) alDesconectar();
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    return () => {
      clearTimeout(temporizador);
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
    };
  }, []);

  const salir = async () => {
    if (!confirm('¿Cerrar sesión?')) return;
    await cerrarSesion();
    window.location.href = '/';
  };

  return (
    <>
      {aviso && createPortal(
        <div className={`aviso-conexion ${aviso === 'conectado' ? 'aviso-conectado' : ''}`} role="status">
          {aviso === 'conectado'
            ? <><Wifi size={14} /> Conectado de nuevo</>
            : <><WifiOff size={14} /> Sin conexión: se guarda en el dispositivo</>}
          <button onClick={() => setAviso(null)} aria-label="Cerrar aviso"><X size={14} /></button>
        </div>,
        document.body
      )}
      {usuario && (
        <div className="sesion-usuario">
          {usuario.photoURL
            ? <img src={usuario.photoURL} alt="" className="sesion-avatar" referrerPolicy="no-referrer" />
            : <span className="sesion-avatar sesion-avatar-inicial">{(usuario.displayName || usuario.email || '?')[0].toUpperCase()}</span>}
          {!enLinea && (
            <span className="sesion-offline" title="Sin conexión: los cambios se subirán al reconectar">
              <WifiOff size={14} />
            </span>
          )}
          <span className="sesion-nombre">{(usuario.displayName || usuario.email).split(' ')[0]}</span>
          <button className="sesion-salir" onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={16} />
          </button>
        </div>
      )}
    </>
  );
}
