// src/components/pacientes/FormularioPaciente.jsx
import { useState } from 'react';
import { hoyISO } from './utilidades';

const VACIO = {
  nombre: '',
  documento: '',
  sexo: '',
  fechaNacimiento: '',
  telefono: '',
  diagnostico: '',
  notas: ''
};

/**
 * Formulario para crear o editar los datos de un paciente.
 */
export default function FormularioPaciente({ paciente = null, onGuardar, onCancelar }) {
  const [datos, setDatos] = useState(() => ({ ...VACIO, ...(paciente ? pick(paciente) : {}) }));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const cambiar = (campo) => (e) => setDatos(prev => ({ ...prev, [campo]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    if (!datos.nombre.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    setError('');
    setGuardando(true);
    try {
      const limpio = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
      await onGuardar(limpio);
    } catch (err) {
      console.error('Error al guardar paciente:', err);
      setError('No se pudo guardar. Intenta de nuevo.');
      setGuardando(false);
    }
  };

  return (
    <form className="pac-panel pac-formulario" onSubmit={enviar}>
      <h2 className="pac-panel-titulo">{paciente ? 'Editar paciente' : 'Nuevo paciente'}</h2>

      <div className="pac-campos">
        <label className="pac-campo pac-campo-ancho">
          <span>Nombre completo *</span>
          <input type="text" value={datos.nombre} onChange={cambiar('nombre')} placeholder="Ej: María González" autoFocus />
        </label>

        <label className="pac-campo">
          <span>Documento</span>
          <input type="text" value={datos.documento} onChange={cambiar('documento')} placeholder="Opcional" />
        </label>

        <label className="pac-campo">
          <span>Teléfono</span>
          <input type="tel" value={datos.telefono} onChange={cambiar('telefono')} placeholder="Opcional" />
        </label>

        <div className="pac-campo">
          <span>Sexo</span>
          <div className="pac-opciones">
            {[['femenino', '👩 Femenino'], ['masculino', '👨 Masculino']].map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                className={`pac-opcion ${datos.sexo === valor ? 'activa' : ''}`}
                onClick={() => setDatos(prev => ({ ...prev, sexo: prev.sexo === valor ? '' : valor }))}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>

        <label className="pac-campo">
          <span>Fecha de nacimiento</span>
          <input type="date" value={datos.fechaNacimiento} max={hoyISO()} onChange={cambiar('fechaNacimiento')} />
        </label>

        <label className="pac-campo pac-campo-ancho">
          <span>Diagnóstico o motivo de consulta</span>
          <input type="text" value={datos.diagnostico} onChange={cambiar('diagnostico')} placeholder="Ej: Diabetes tipo 2, sobrepeso" />
        </label>

        <label className="pac-campo pac-campo-ancho">
          <span>Notas</span>
          <textarea rows={3} value={datos.notas} onChange={cambiar('notas')} placeholder="Antecedentes, alergias, hábitos..." />
        </label>
      </div>

      {error && <p className="pac-error">{error}</p>}

      <div className="pac-acciones">
        <button type="button" className="pac-btn-secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="pac-btn-principal" disabled={guardando}>
          {guardando ? 'Guardando...' : 'Guardar paciente'}
        </button>
      </div>
    </form>
  );
}

function pick(p) {
  return Object.fromEntries(Object.keys(VACIO).map(k => [k, p[k] ?? '']));
}
