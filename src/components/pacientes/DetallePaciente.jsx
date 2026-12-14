// src/components/pacientes/DetallePaciente.jsx
import { useEffect, useMemo, useState } from 'react';
import {
  collection, doc, onSnapshot, query, orderBy, where, setDoc, updateDoc, deleteDoc, Timestamp
} from 'firebase/firestore';
import { Edit, Trash2, Calculator, ClipboardList, Plus, Eye, Download, History, CalendarDays, FileText } from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { db, esperarEscritura } from '../../firebase/config';
import {
  hoyISO, calcularEdad, calcularIMC, formatearFecha,
  controlMasReciente, compararControles, resumenControl, describirCita, diasHasta
} from './utilidades';
import { exportarPlanGuardado, contarPreparaciones } from '../../utils/planes';
import { clasificarIMCPorEdad, nombreGrupo } from '../../utils/criteriosClinicos';
import { edadEnMeses } from '../../utils/crecimiento';
import EvaluacionGrupos from './EvaluacionGrupos';
import { rutaCalculos, describirCalculo, fechaCalculo } from '../../utils/calculos';

const COLOR_PESO = '#C2536C';
const COLOR_IMC = '#3E8E78';

/**
 * Ficha de un paciente: datos, nuevo control, evolución y planes vinculados.
 */
export default function DetallePaciente({ idUsuario, paciente, onEditar, onEliminar }) {
  const refPaciente = doc(db, 'usuarios', idUsuario, 'pacientes', paciente.id);
  const [controles, setControles] = useState([]);
  const [planes, setPlanes] = useState([]);

  // Controles en tiempo real
  useEffect(() => {
    const q = query(collection(refPaciente, 'controles'), orderBy('fecha', 'asc'));
    return onSnapshot(q,
      (snap) => setControles(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort(compararControles)),
      (error) => console.error('Error al cargar controles:', error)
    );
  }, [idUsuario, paciente.id]);

  // Planes de menú vinculados a este paciente
  useEffect(() => {
    const q = query(collection(db, 'usuarios', idUsuario, 'planesPlan'), where('idPaciente', '==', paciente.id));
    return onSnapshot(q,
      (snap) => setPlanes(
        snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0))
      ),
      (error) => console.error('Error al cargar planes del paciente:', error)
    );
  }, [idUsuario, paciente.id]);

  // Cálculos nutricionales guardados de este paciente
  const [calculos, setCalculos] = useState([]);
  useEffect(() => {
    const q = query(rutaCalculos(idUsuario), where('idPaciente', '==', paciente.id));
    return onSnapshot(q,
      (snap) => setCalculos(
        snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0))
      ),
      (error) => console.error('Error al cargar cálculos del paciente:', error)
    );
  }, [idUsuario, paciente.id]);

  const [exportandoId, setExportandoId] = useState(null);
  const exportarPlan = async (plan) => {
    setExportandoId(plan.id);
    try {
      await exportarPlanGuardado(plan);
    } catch (error) {
      console.error('Error al exportar:', error);
      alert('Error al exportar el plan a PDF');
    } finally {
      setExportandoId(null);
    }
  };

  // Clasificación del IMC según la edad en la fecha del control
  // (en menores de 19 años se usa el IMC para la edad del panel de crecimiento)
  const textoIMC = (imc, fecha = hoyISO()) => {
    if (imc == null) return '';
    const meses = edadEnMeses(paciente.fechaNacimiento, fecha);
    if (meses != null && meses < 229) return 'ver IMC para la edad';
    if (paciente.grupos?.includes('gestante')) return 'embarazo: ver ganancia de peso';
    const c = clasificarIMCPorEdad(imc, calcularEdad(paciente.fechaNacimiento, fecha));
    return c ? (c.referencia === 'adulto mayor' ? `${c.texto} (adulto mayor)` : c.texto) : '';
  };

  const [generandoInforme, setGenerandoInforme] = useState(false);
  const descargarInforme = async () => {
    setGenerandoInforme(true);
    try {
      const { generarInformePaciente } = await import('../../utils/informePaciente');
      await generarInformePaciente({ paciente, controles, planes, calculos });
    } catch (error) {
      console.error('Error al generar el informe:', error);
      alert('No se pudo generar el informe en PDF.');
    } finally {
      setGenerandoInforme(false);
    }
  };

  const ultimo = controles.at(-1) || null;
  const primero = controles[0] || null;
  const edad = calcularEdad(paciente.fechaNacimiento);
  const cambioPeso = primero && ultimo && primero !== ultimo && primero.peso != null && ultimo.peso != null
    ? Math.round((ultimo.peso - primero.peso) * 10) / 10
    : null;

  const actualizarResumen = (lista) =>
    esperarEscritura(updateDoc(refPaciente, {
      ultimoControl: resumenControl(controlMasReciente(lista)),
      actualizadoEn: Timestamp.now()
    }));

  const agregarControl = async (datos) => {
    const ref = doc(collection(refPaciente, 'controles'));
    const nuevo = { ...datos, creadoEn: Timestamp.now() };
    await esperarEscritura(setDoc(ref, nuevo));
    await actualizarResumen([...controles, { id: ref.id, ...nuevo }]);
  };

  const eliminarControl = async (control) => {
    if (!confirm(`¿Eliminar el control del ${formatearFecha(control.fecha)}?`)) return;
    try {
      await esperarEscritura(deleteDoc(doc(refPaciente, 'controles', control.id)));
      await actualizarResumen(controles.filter(c => c.id !== control.id));
    } catch (error) {
      console.error('Error al eliminar control:', error);
      alert('No se pudo eliminar el control.');
    }
  };

  const datosGrafica = useMemo(() => controles.map(c => ({
    fecha: formatearFecha(c.fecha),
    peso: c.peso ?? null,
    imc: c.imc ?? null
  })), [controles]);

  return (
    <div className="pac-detalle">
      {/* Datos del paciente */}
      <section className="pac-panel">
        <div className="pac-detalle-cabecera">
          <div>
            <h1 className="pac-detalle-nombre">{paciente.nombre}</h1>
            <p className="pac-detalle-datos">
              {[edad != null ? `${edad} años` : null,
                paciente.sexo === 'masculino' ? 'Masculino' : paciente.sexo === 'femenino' ? 'Femenino' : null,
                paciente.documento ? `Doc. ${paciente.documento}` : null,
                paciente.telefono ? `Tel. ${paciente.telefono}` : null]
                .filter(Boolean).join(' · ') || 'Sin datos personales'}
            </p>
            {paciente.grupos?.length > 0 && (
              <div className="pac-etiquetas">
                {paciente.grupos.map(g => <span key={g} className="pac-etiqueta">{nombreGrupo(g)}</span>)}
              </div>
            )}
            {paciente.diagnostico && <p className="pac-detalle-diagnostico">{paciente.diagnostico}</p>}
            {paciente.notas && <p className="pac-detalle-notas">{paciente.notas}</p>}
          </div>
          <div className="pac-detalle-botones">
            <a className="pac-btn-principal" href={`/calculadora?paciente=${paciente.id}`}>
              <Calculator size={18} /> Nuevo cálculo
            </a>
            <button className="pac-btn-secundario" onClick={descargarInforme} disabled={generandoInforme}>
              <FileText size={16} /> {generandoInforme ? 'Generando...' : 'Informe PDF'}
            </button>
            <button className="pac-btn-secundario" onClick={onEditar}><Edit size={16} /> Editar</button>
            <button className="pac-btn-peligro" onClick={onEliminar}><Trash2 size={16} /> Eliminar</button>
          </div>
        </div>

        <ProximaCita paciente={paciente} refPaciente={refPaciente} />

        <div className="pac-indicadores">
          <Indicador titulo="Peso actual" valor={ultimo?.peso != null ? `${ultimo.peso} kg` : '—'} />
          <Indicador titulo="Talla" valor={ultimo?.talla != null ? `${ultimo.talla} cm` : '—'} />
          <Indicador titulo="IMC" valor={ultimo?.imc != null ? ultimo.imc : '—'} detalle={ultimo?.imc != null ? textoIMC(ultimo.imc, ultimo.fecha) : ''} />
          <Indicador
            titulo="Cambio de peso"
            valor={cambioPeso != null ? `${cambioPeso > 0 ? '+' : ''}${cambioPeso} kg` : '—'}
            detalle={cambioPeso != null ? `desde el ${formatearFecha(primero.fecha)}` : 'se necesitan 2 controles'}
          />
        </div>
      </section>

      {/* Nuevo control */}
      <FormularioControl ultimo={ultimo} onGuardar={agregarControl} textoIMC={textoIMC} />

      {/* Evaluación según el grupo (crecimiento, embarazo, renal) */}
      <EvaluacionGrupos paciente={paciente} controles={controles} />

      {/* Evolución */}
      <section className="pac-panel">
        <h2 className="pac-panel-titulo">Evolución</h2>
        {controles.length < 2 ? (
          <p className="pac-nota">Registra al menos 2 controles para ver las gráficas de evolución.</p>
        ) : (
          <div className="pac-graficas">
            <Grafica titulo="Peso (kg)" datos={datosGrafica} campo="peso" color={COLOR_PESO} unidad="kg" />
            <Grafica titulo="IMC" datos={datosGrafica} campo="imc" color={COLOR_IMC} unidad="" />
          </div>
        )}
      </section>

      {/* Historial */}
      <section className="pac-panel">
        <h2 className="pac-panel-titulo">Controles ({controles.length})</h2>
        {controles.length === 0 ? (
          <p className="pac-nota">Todavía no hay controles registrados.</p>
        ) : (
          <div className="pac-tabla-envoltura">
            <table className="pac-tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Peso (kg)</th>
                  <th>Talla (cm)</th>
                  <th>IMC</th>
                  <th>Cintura (cm)</th>
                  <th>Notas</th>
                  <th aria-label="Acciones"></th>
                </tr>
              </thead>
              <tbody>
                {[...controles].reverse().map(c => (
                  <tr key={c.id}>
                    <td>{formatearFecha(c.fecha)}</td>
                    <td>{c.peso ?? '—'}</td>
                    <td>{c.talla ?? '—'}</td>
                    <td>{c.imc != null ? <>{c.imc} <small>{textoIMC(c.imc, c.fecha)}</small></> : '—'}</td>
                    <td>{c.cintura ?? '—'}</td>
                    <td className="pac-tabla-notas">{c.notas || ''}</td>
                    <td>
                      <button className="pac-btn-icono" onClick={() => eliminarControl(c)} title="Eliminar control" aria-label="Eliminar control">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Planes vinculados */}
      <section className="pac-panel">
        <h2 className="pac-panel-titulo"><ClipboardList size={20} /> Planes de menú ({planes.length})</h2>
        {planes.length === 0 ? (
          <p className="pac-nota">
            No hay planes vinculados. Usa "Nuevo cálculo" o elige este paciente en "Vincular a paciente" al crear un plan.
          </p>
        ) : (
          <ul className="pac-planes">
            {planes.map(plan => (
              <li key={plan.id} className="pac-item-con-acciones">
                <div className="pac-item-textos">
                  <span>{plan.nombrePaciente}</span>
                  <small>
                    {plan.creadoEn?.toDate ? plan.creadoEn.toDate().toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                    {plan.tiemposComida?.length ? ` · ${plan.tiemposComida.length} tiempos de comida` : ''}
                    {` · ${contarPreparaciones(plan.gridPlan)} preparaciones`}
                  </small>
                </div>
                <div className="pac-item-acciones">
                  <a className="pac-accion" href={`/gestionar-planes/?plan=${plan.id}&accion=ver`}><Eye size={15} /> Ver</a>
                  <a className="pac-accion" href={`/gestionar-planes/?plan=${plan.id}&accion=editar`}><Edit size={15} /> Editar</a>
                  <button className="pac-accion pac-accion-pdf" onClick={() => exportarPlan(plan)} disabled={exportandoId === plan.id}>
                    <Download size={15} /> {exportandoId === plan.id ? '...' : 'PDF'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <a className="pac-enlace" href="/gestionar-planes">Ir a Mis Planes →</a>
      </section>

      {/* Cálculos nutricionales guardados */}
      <section className="pac-panel">
        <h2 className="pac-panel-titulo"><History size={20} /> Cálculos nutricionales ({calculos.length})</h2>
        {calculos.length === 0 ? (
          <p className="pac-nota">
            Aún no hay cálculos guardados. En la calculadora, usa "Guardar en historial" o "Crear Plan de Alimentación".
          </p>
        ) : (
          <ul className="pac-planes">
            {calculos.map(calculo => (
              <li key={calculo.id} className="pac-item-con-acciones">
                <div className="pac-item-textos">
                  <span>{fechaCalculo(calculo)}</span>
                  <small>{describirCalculo(calculo) || 'Sin resultados'}</small>
                </div>
                <div className="pac-item-acciones">
                  <a className="pac-accion" href={`/calculadora/?calculo=${calculo.id}`}><Eye size={15} /> Abrir</a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ProximaCita({ paciente, refPaciente }) {
  const [editando, setEditando] = useState(false);
  const [fecha, setFecha] = useState(paciente.proximaCita || '');
  const [hora, setHora] = useState(paciente.horaCita || '');
  const [guardando, setGuardando] = useState(false);

  const abrir = () => {
    setFecha(paciente.proximaCita || '');
    setHora(paciente.horaCita || '');
    setEditando(true);
  };

  const guardar = async (nuevaFecha, nuevaHora) => {
    setGuardando(true);
    try {
      await esperarEscritura(updateDoc(refPaciente, {
        proximaCita: nuevaFecha || null,
        horaCita: nuevaFecha ? (nuevaHora || '') : '',
        actualizadoEn: Timestamp.now()
      }));
      setEditando(false);
    } catch (error) {
      console.error('Error al guardar la cita:', error);
      alert('No se pudo guardar la cita.');
    } finally {
      setGuardando(false);
    }
  };

  const dias = diasHasta(paciente.proximaCita);

  if (editando) {
    return (
      <form className="pac-cita pac-cita-editando" onSubmit={(e) => { e.preventDefault(); guardar(fecha, hora); }}>
        <CalendarDays size={18} />
        <label>
          <span>Fecha</span>
          <input type="date" value={fecha} min={hoyISO()} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label>
          <span>Hora (opcional)</span>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </label>
        <div className="pac-cita-botones">
          <button type="button" className="pac-btn-secundario" onClick={() => setEditando(false)}>Cancelar</button>
          <button type="submit" className="pac-btn-principal" disabled={guardando || !fecha}>{guardando ? 'Guardando...' : 'Guardar cita'}</button>
        </div>
      </form>
    );
  }

  return (
    <div className={`pac-cita ${dias != null && dias < 0 ? 'pac-cita-pasada' : dias != null && dias <= 1 ? 'pac-cita-pronto' : ''}`}>
      <CalendarDays size={18} />
      <div className="pac-cita-texto">
        <span>Próxima cita</span>
        <strong>{paciente.proximaCita ? describirCita(paciente.proximaCita, paciente.horaCita) : 'Sin cita programada'}</strong>
      </div>
      <div className="pac-cita-botones">
        <button type="button" className="pac-btn-secundario" onClick={abrir}>
          {paciente.proximaCita ? 'Cambiar' : 'Programar'}
        </button>
        {paciente.proximaCita && (
          <button type="button" className="pac-btn-secundario" onClick={() => guardar('', '')} disabled={guardando}>Quitar</button>
        )}
      </div>
    </div>
  );
}

function Indicador({ titulo, valor, detalle }) {
  return (
    <div className="pac-indicador">
      <span className="pac-indicador-titulo">{titulo}</span>
      <span className="pac-indicador-valor">{valor}</span>
      {detalle && <span className="pac-indicador-detalle">{detalle}</span>}
    </div>
  );
}

function Grafica({ titulo, datos, campo, color, unidad }) {
  return (
    <figure className="pac-grafica">
      <figcaption>{titulo}</figcaption>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={datos} margin={{ top: 10, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#eee" vertical={false} />
          <XAxis dataKey="fecha" tick={{ fontSize: 12, fill: '#6D6562' }} tickLine={false} axisLine={{ stroke: '#ddd' }} />
          <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#6D6562' }} tickLine={false} axisLine={false} width={48} />
          <Tooltip
            formatter={(v) => [`${v}${unidad ? ` ${unidad}` : ''}`, titulo.replace(/ \(.*\)/, '')]}
            contentStyle={{ borderRadius: 10, border: '1px solid #eee', fontSize: 13 }}
            labelStyle={{ color: '#6D6562', fontWeight: 600 }}
          />
          <Line
            type="monotone"
            dataKey={campo}
            stroke={color}
            strokeWidth={2}
            dot={{ r: 4, fill: color, stroke: '#fff', strokeWidth: 2 }}
            activeDot={{ r: 6 }}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

function FormularioControl({ ultimo, onGuardar, textoIMC }) {
  const [fecha, setFecha] = useState(hoyISO());
  const [peso, setPeso] = useState('');
  const [talla, setTalla] = useState('');
  const [cintura, setCintura] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // La talla suele repetirse: se propone la del último control
  useEffect(() => {
    if (!talla && ultimo?.talla != null) setTalla(String(ultimo.talla));
  }, [ultimo?.talla]);

  const imc = calcularIMC(peso, talla);
  const numero = (v) => (v === '' ? null : Math.round(parseFloat(v) * 10) / 10);

  const enviar = async (e) => {
    e.preventDefault();
    if (!fecha) return setError('Indica la fecha del control.');
    if (peso === '' && cintura === '' && !notas.trim()) return setError('Registra al menos el peso, la cintura o una nota.');
    setError('');
    setGuardando(true);
    try {
      await onGuardar({
        fecha,
        peso: numero(peso),
        talla: numero(talla),
        cintura: numero(cintura),
        imc,
        notas: notas.trim()
      });
      setPeso('');
      setCintura('');
      setNotas('');
      setFecha(hoyISO());
    } catch (err) {
      console.error('Error al guardar control:', err);
      setError('No se pudo guardar el control.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="pac-panel" onSubmit={enviar}>
      <h2 className="pac-panel-titulo"><Plus size={20} /> Registrar control</h2>
      <div className="pac-campos pac-campos-control">
        <label className="pac-campo">
          <span>Fecha</span>
          <input type="date" value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label className="pac-campo">
          <span>Peso (kg)</span>
          <input type="number" step="0.1" min="0" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="70.5" />
        </label>
        <label className="pac-campo">
          <span>Talla (cm)</span>
          <input type="number" step="0.1" min="0" inputMode="decimal" value={talla} onChange={(e) => setTalla(e.target.value)} placeholder="165" />
        </label>
        <label className="pac-campo">
          <span>Cintura (cm)</span>
          <input type="number" step="0.1" min="0" inputMode="decimal" value={cintura} onChange={(e) => setCintura(e.target.value)} placeholder="Opcional" />
        </label>
        <div className="pac-campo">
          <span>IMC</span>
          <div className="pac-imc-calculado">{imc != null ? <>{imc} <small>{textoIMC(imc, fecha)}</small></> : '—'}</div>
        </div>
        <label className="pac-campo pac-campo-ancho">
          <span>Notas</span>
          <input type="text" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Observaciones del control (opcional)" />
        </label>
      </div>
      {error && <p className="pac-error">{error}</p>}
      <div className="pac-acciones">
        <button type="submit" className="pac-btn-principal" disabled={guardando}>
          {guardando ? 'Guardando...' : 'Guardar control'}
        </button>
      </div>
    </form>
  );
}
