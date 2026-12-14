// src/components/pacientes/GestionPacientes.jsx
import { useEffect, useMemo, useState } from 'react';
import {
  collection, doc, onSnapshot, query, orderBy, setDoc, updateDoc,
  writeBatch, getDocs, Timestamp
} from 'firebase/firestore';
import { ArrowLeft, Plus, Search, Users } from 'lucide-react';
import { db, escucharEnVivo, esperarEscritura, ESPACIO_ID } from '../../firebase/config';
import FormularioPaciente from './FormularioPaciente.jsx';
import DetallePaciente from './DetallePaciente.jsx';
import { calcularEdad, formatearFecha, describirCita, diasHasta } from './utilidades';
import './Pacientes.css';

const rutaPacientes = (espacio) => collection(db, 'usuarios', espacio, 'pacientes');

/**
 * Página de pacientes: lista, ficha, controles y evolución.
 * Los datos se actualizan en tiempo real y funcionan sin conexión.
 */
export default function GestionPacientes({ idUsuario = ESPACIO_ID }) {
  const [pacientes, setPacientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [vista, setVista] = useState('lista'); // 'lista' | 'nuevo' | 'editar' | 'detalle'
  const [idSeleccionado, setIdSeleccionado] = useState(null);

  // Lista de pacientes en tiempo real
  useEffect(() => {
    const q = query(rutaPacientes(idUsuario), orderBy('nombre', 'asc'));
    return escucharEnVivo(q, (snapshot) => {
      setPacientes(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setCargando(false);
    }, (error) => {
      setErrorCarga(error);
      if (error) setCargando(false);
    });
  }, [idUsuario]);

  // Abrir un paciente desde la dirección (?id=...)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) {
      setIdSeleccionado(id);
      setVista('detalle');
    }
  }, []);

  const irA = (nuevaVista, id = null) => {
    setVista(nuevaVista);
    setIdSeleccionado(id);
    const url = new URL(window.location.href);
    if (id && nuevaVista === 'detalle') url.searchParams.set('id', id);
    else url.searchParams.delete('id');
    window.history.replaceState(null, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const seleccionado = pacientes.find(p => p.id === idSeleccionado) || null;

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return pacientes;
    return pacientes.filter(p =>
      p.nombre?.toLowerCase().includes(texto) ||
      p.documento?.toLowerCase().includes(texto) ||
      p.diagnostico?.toLowerCase().includes(texto)
    );
  }, [pacientes, busqueda]);

  const guardarPaciente = async (datos) => {
    const ahora = Timestamp.now();
    if (vista === 'editar' && seleccionado) {
      await esperarEscritura(updateDoc(doc(rutaPacientes(idUsuario), seleccionado.id), { ...datos, actualizadoEn: ahora }));
      irA('detalle', seleccionado.id);
    } else {
      const ref = doc(rutaPacientes(idUsuario));
      await esperarEscritura(setDoc(ref, { ...datos, ultimoControl: null, creadoEn: ahora, actualizadoEn: ahora }));
      irA('detalle', ref.id);
    }
  };

  const eliminarPaciente = async (paciente) => {
    if (!confirm(`¿Eliminar a "${paciente.nombre}" y todos sus controles? Sus planes de menú no se borran.`)) return;
    try {
      const refPaciente = doc(rutaPacientes(idUsuario), paciente.id);
      const controles = await getDocs(collection(refPaciente, 'controles'));
      const lote = writeBatch(db);
      controles.forEach(c => lote.delete(c.ref));
      lote.delete(refPaciente);
      await esperarEscritura(lote.commit());
      irA('lista');
    } catch (error) {
      console.error('Error al eliminar paciente:', error);
      alert('No se pudo eliminar el paciente.');
    }
  };

  // --- Vistas ---

  if (vista === 'nuevo' || (vista === 'editar' && seleccionado)) {
    return (
      <div className="pacientes-contenedor">
        <button className="pac-btn-volver" onClick={() => vista === 'editar' ? irA('detalle', seleccionado.id) : irA('lista')}>
          <ArrowLeft size={18} /> Volver
        </button>
        <FormularioPaciente
          paciente={vista === 'editar' ? seleccionado : null}
          onGuardar={guardarPaciente}
          onCancelar={() => vista === 'editar' ? irA('detalle', seleccionado.id) : irA('lista')}
        />
      </div>
    );
  }

  if (vista === 'detalle') {
    if (!seleccionado) {
      return (
        <div className="pacientes-contenedor">
          <button className="pac-btn-volver" onClick={() => irA('lista')}><ArrowLeft size={18} /> Volver a la lista</button>
          <div className="pac-vacio">{cargando ? 'Cargando paciente...' : 'Este paciente no existe o fue eliminado.'}</div>
        </div>
      );
    }
    return (
      <div className="pacientes-contenedor">
        <button className="pac-btn-volver" onClick={() => irA('lista')}><ArrowLeft size={18} /> Volver a la lista</button>
        <DetallePaciente
          idUsuario={idUsuario}
          paciente={seleccionado}
          onEditar={() => irA('editar', seleccionado.id)}
          onEliminar={() => eliminarPaciente(seleccionado)}
        />
      </div>
    );
  }

  return (
    <div className="pacientes-contenedor">
      <div className="pac-encabezado">
        <div>
          <h1 className="pac-titulo"><Users size={28} /> Mis Pacientes</h1>
          <p className="pac-subtitulo">Registra a tus pacientes y haz seguimiento de su evolución.</p>
        </div>
        <button className="pac-btn-principal" onClick={() => irA('nuevo')}>
          <Plus size={18} /> Nuevo paciente
        </button>
      </div>

      <div className="pac-busqueda">
        <Search size={18} />
        <input
          type="text"
          placeholder="Buscar por nombre, documento o diagnóstico..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {errorCarga && (
        <div className="aviso-copia-local" role="status">
          No se pudo conectar con la base de datos ({errorCarga.code || 'error'}). Se muestra lo guardado en este dispositivo y se reintentará solo.
        </div>
      )}
      {cargando ? (
        <div className="pac-vacio">Cargando pacientes...</div>
      ) : filtrados.length === 0 ? (
        <div className="pac-vacio">
          {pacientes.length === 0
            ? 'Aún no tienes pacientes. Crea el primero con "Nuevo paciente".'
            : 'Ningún paciente coincide con la búsqueda.'}
        </div>
      ) : (
        <div className="pac-grid">
          {filtrados.map(p => {
            const edad = calcularEdad(p.fechaNacimiento);
            const u = p.ultimoControl;
            return (
              <button key={p.id} className="pac-tarjeta" onClick={() => irA('detalle', p.id)}>
                <div className="pac-tarjeta-nombre">{p.nombre}</div>
                <div className="pac-tarjeta-datos">
                  {[edad != null ? `${edad} años` : null, p.sexo === 'masculino' ? 'Masculino' : p.sexo === 'femenino' ? 'Femenino' : null, p.documento]
                    .filter(Boolean).join(' · ') || 'Sin datos personales'}
                </div>
                {p.diagnostico && <div className="pac-tarjeta-diagnostico">{p.diagnostico}</div>}
                {p.proximaCita && diasHasta(p.proximaCita) >= 0 && (
                  <div className={`pac-tarjeta-cita ${diasHasta(p.proximaCita) <= 1 ? 'pronto' : ''}`}>
                    Próxima cita: <strong>{describirCita(p.proximaCita, p.horaCita)}</strong>
                  </div>
                )}
                <div className="pac-tarjeta-control">
                  {u
                    ? <>Último control: <strong>{formatearFecha(u.fecha)}</strong>{u.peso != null && <> · {u.peso} kg</>}{u.imc != null && <> · IMC {u.imc}</>}</>
                    : 'Sin controles registrados'}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
