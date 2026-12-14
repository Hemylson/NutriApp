// src/components/pacientes/FormularioPaciente.jsx
import { useState } from 'react';
import { hoyISO, calcularEdad } from './utilidades';
import { GRUPOS, ESTADIOS_RENALES, EDEMA } from '../../utils/criteriosClinicos';

const VACIO = {
  nombre: '',
  documento: '',
  sexo: '',
  fechaNacimiento: '',
  telefono: '',
  diagnostico: '',
  notas: '',
  // Grupos o condiciones y sus datos propios
  grupos: [],
  semanasNacimiento: '',   // niños: semanas de gestación al nacer (prematuros)
  pesoNacer: '',           // niños: peso al nacer (g)
  fum: '',                 // gestante: fecha de última menstruación
  pesoPregestacional: '',  // gestante (kg)
  tallaGestante: '',       // gestante (cm)
  estadioRenal: '',        // renal: G1 a G5
  dialisis: '',            // renal: '' | hemodialisis | peritoneal
  diuresis: '',            // renal: mayor1L | menor1L | anuria
  edema: ''                // renal: localización del edema
};

/**
 * Formulario para crear o editar los datos de un paciente.
 */
export default function FormularioPaciente({ paciente = null, onGuardar, onCancelar }) {
  const [datos, setDatos] = useState(() => ({ ...VACIO, ...(paciente ? pick(paciente) : {}) }));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const cambiar = (campo) => (e) => setDatos(prev => ({ ...prev, [campo]: e.target.value }));
  const tieneGrupo = (id) => datos.grupos.includes(id);
  const alternarGrupo = (id) => setDatos(prev => ({
    ...prev,
    grupos: prev.grupos.includes(id) ? prev.grupos.filter(g => g !== id) : [...prev.grupos, id]
  }));
  const edad = calcularEdad(datos.fechaNacimiento);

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
      // Solo se guardan los datos de los grupos marcados
      if (!limpio.grupos.includes('nino')) { limpio.semanasNacimiento = ''; limpio.pesoNacer = ''; }
      if (!limpio.grupos.includes('gestante')) { limpio.fum = ''; limpio.pesoPregestacional = ''; limpio.tallaGestante = ''; }
      if (!limpio.grupos.includes('renal')) { limpio.estadioRenal = ''; limpio.dialisis = ''; limpio.diuresis = ''; limpio.edema = ''; }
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

        <div className="pac-campo pac-campo-ancho">
          <span>Grupo o condición (puede marcar varios)</span>
          <div className="pac-opciones pac-grupos">
            {GRUPOS.map(g => (
              <button
                key={g.id}
                type="button"
                className={`pac-opcion ${tieneGrupo(g.id) ? 'activa' : ''}`}
                onClick={() => alternarGrupo(g.id)}
                aria-pressed={tieneGrupo(g.id)}
              >
                {g.nombre}
              </button>
            ))}
          </div>
          {edad != null && edad < 19 && !tieneGrupo('nino') && (
            <small className="pac-sugerencia">Tiene {edad} años: se mostrarán sus curvas de crecimiento aunque no marque "Niño/a o adolescente".</small>
          )}
          {edad != null && edad >= 60 && !tieneGrupo('adultoMayor') && (
            <small className="pac-sugerencia">Tiene {edad} años: el IMC se clasifica con los rangos de adulto mayor.</small>
          )}
        </div>

        {tieneGrupo('nino') && (
          <fieldset className="pac-grupo-datos pac-campo-ancho">
            <legend>Niño/a o adolescente</legend>
            <p className="pac-nota">Para las curvas de crecimiento se usan el sexo y la fecha de nacimiento. Si nació prematuro, indique las semanas para usar la edad corregida hasta los 2 años.</p>
            <div className="pac-campos">
              <label className="pac-campo">
                <span>Semanas de gestación al nacer</span>
                <input type="number" min="22" max="44" step="1" value={datos.semanasNacimiento} onChange={cambiar('semanasNacimiento')} placeholder="Ej: 34 (vacío si nació a término)" />
              </label>
              <label className="pac-campo">
                <span>Peso al nacer (g)</span>
                <input type="number" min="300" max="6000" step="10" value={datos.pesoNacer} onChange={cambiar('pesoNacer')} placeholder="Opcional" />
              </label>
            </div>
          </fieldset>
        )}

        {tieneGrupo('gestante') && (
          <fieldset className="pac-grupo-datos pac-campo-ancho">
            <legend>Gestante</legend>
            <div className="pac-campos">
              <label className="pac-campo">
                <span>Fecha de última menstruación (FUM)</span>
                <input type="date" value={datos.fum} max={hoyISO()} onChange={cambiar('fum')} />
              </label>
              <label className="pac-campo">
                <span>Peso antes del embarazo (kg)</span>
                <input type="number" min="25" max="250" step="0.1" value={datos.pesoPregestacional} onChange={cambiar('pesoPregestacional')} />
              </label>
              <label className="pac-campo">
                <span>Talla (cm)</span>
                <input type="number" min="100" max="220" step="0.1" value={datos.tallaGestante} onChange={cambiar('tallaGestante')} placeholder="Para el IMC pregestacional" />
              </label>
            </div>
          </fieldset>
        )}

        {tieneGrupo('renal') && (
          <fieldset className="pac-grupo-datos pac-campo-ancho">
            <legend>Paciente renal</legend>
            <div className="pac-campos">
              <label className="pac-campo">
                <span>Estadio (KDIGO)</span>
                <select value={datos.estadioRenal} onChange={cambiar('estadioRenal')}>
                  <option value="">Sin definir</option>
                  {ESTADIOS_RENALES.map(e => <option key={e.id} value={e.id}>{e.id} · TFG {e.tfg} · {e.descripcion}</option>)}
                </select>
              </label>
              <label className="pac-campo">
                <span>Diálisis</span>
                <select value={datos.dialisis} onChange={cambiar('dialisis')}>
                  <option value="">No</option>
                  <option value="hemodialisis">Hemodiálisis</option>
                  <option value="peritoneal">Diálisis peritoneal</option>
                </select>
              </label>
              <label className="pac-campo">
                <span>Orina al día (diuresis)</span>
                <select value={datos.diuresis} onChange={cambiar('diuresis')}>
                  <option value="">Sin definir</option>
                  <option value="mayor1L">Más de 1 L</option>
                  <option value="menor1L">Menos de 1 L</option>
                  <option value="anuria">No orina (anuria)</option>
                </select>
              </label>
              <label className="pac-campo">
                <span>Edema</span>
                <select value={datos.edema} onChange={cambiar('edema')}>
                  {EDEMA.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                </select>
              </label>
            </div>
          </fieldset>
        )}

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
  return Object.fromEntries(Object.keys(VACIO).map(k => [k, k === 'grupos' ? (Array.isArray(p.grupos) ? p.grupos : []) : (p[k] ?? '')]));
}
