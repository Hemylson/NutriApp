// src/components/pacientes/EvaluacionGrupos.jsx
// Evaluación según el grupo del paciente: curvas de crecimiento (niños),
// ganancia de peso (gestantes) y requerimientos sugeridos (renales).
import { useMemo, useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, Line, Scatter, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { Baby, HeartPulse, Droplets } from 'lucide-react';
import {
  edadEnMeses, evaluarCrecimiento, tablaReferencia, curvasDE, edadCorregida
} from '../../utils/crecimiento';
import {
  categoriaGestante, gananciaEsperada, trimestre, semanasGestacion, KCAL_EXTRA_EMBARAZO,
  recomendacionesRenales, pesoCorregidoEdema, ESTADIOS_RENALES, EDEMA
} from '../../utils/criteriosClinicos';
import { calcularIMC, formatearFecha, hoyISO } from './utilidades';

const COLOR_PACIENTE = '#C2536C';
const COLORES_DE = {
  'z-3': '#B23A48', 'z-2': '#E07A5F', 'z-1': '#C9C1BF', z0: '#3E8E78', z1: '#C9C1BF', z2: '#E07A5F', z3: '#B23A48'
};
const ETIQUETA_DE = { 'z-3': '-3', 'z-2': '-2', 'z-1': '-1', z0: 'Mediana', z1: '+1', z2: '+2', z3: '+3' };

const redondear = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export default function EvaluacionGrupos({ paciente, controles }) {
  const grupos = paciente.grupos || [];
  const mesesHoy = edadEnMeses(paciente.fechaNacimiento);
  const esNino = grupos.includes('nino') || (mesesHoy != null && mesesHoy < 229);

  return (
    <>
      {esNino && <PanelCrecimiento paciente={paciente} controles={controles} />}
      {grupos.includes('gestante') && <PanelGestante paciente={paciente} controles={controles} />}
      {grupos.includes('renal') && <PanelRenal paciente={paciente} controles={controles} />}
    </>
  );
}

// =================== Niños y adolescentes ===================

function PanelCrecimiento({ paciente, controles }) {
  const sexo = paciente.sexo;
  const semanas = paciente.semanasNacimiento;

  const evaluados = useMemo(() => controles
    .filter(c => c.peso != null || c.talla != null)
    .map(c => {
      const meses = edadEnMeses(paciente.fechaNacimiento, c.fecha);
      return { control: c, meses, resultados: evaluarCrecimiento({ sexo, meses, peso: c.peso, talla: c.talla, semanasGestacion: semanas }) };
    })
    .filter(e => e.meses != null && e.meses < 229), [controles, paciente.fechaNacimiento, sexo, semanas]);

  const ultimo = evaluados.at(-1) || null;
  const disponibles = ultimo?.resultados || [];
  const [indicador, setIndicador] = useState(null);
  const actual = disponibles.find(r => r.clave === indicador) || disponibles[0] || null;

  if (!paciente.fechaNacimiento || !sexo) {
    return (
      <section className="pac-panel">
        <h2 className="pac-panel-titulo"><Baby size={20} /> Crecimiento</h2>
        <p className="pac-nota">Para ver las curvas de crecimiento, agregue el sexo y la fecha de nacimiento en "Editar".</p>
      </section>
    );
  }

  const prematuro = parseFloat(semanas) < 37;
  const mesesUltimo = ultimo?.meses;

  return (
    <section className="pac-panel">
      <h2 className="pac-panel-titulo"><Baby size={20} /> Crecimiento (OMS)</h2>
      {!ultimo ? (
        <p className="pac-nota">Registre un control con peso y talla para evaluar el crecimiento.</p>
      ) : (
        <>
          <p className="pac-nota">
            Control del {formatearFecha(ultimo.control.fecha)} · edad {describirEdad(mesesUltimo)}
            {prematuro && mesesUltimo < 24 ? ` · edad corregida ${describirEdad(edadCorregida(mesesUltimo, semanas))} (nació con ${semanas} semanas)` : ''}
          </p>
          <div className="pac-eval-indicadores">
            {disponibles.map(r => (
              <div key={r.clave} className="pac-eval-indicador">
                <h4>{r.nombre}</h4>
                <div>
                  <span className="pac-eval-valor">{r.valor} {r.unidad}</span>
                  <span className="pac-eval-z">Z {r.z > 0 ? '+' : ''}{r.z}</span>
                </div>
                {r.clasificacion && (
                  <span className={`pac-eval-clasif nivel-${r.clasificacion.nivel}`}>{r.clasificacion.texto}</span>
                )}
              </div>
            ))}
          </div>

          {actual && (
            <>
              <div className="pac-eval-pestanas" role="tablist" aria-label="Gráfica">
                {disponibles.map(r => (
                  <button
                    key={r.clave}
                    type="button"
                    role="tab"
                    aria-selected={actual.clave === r.clave}
                    className={`pac-eval-pestana ${actual.clave === r.clave ? 'activa' : ''}`}
                    onClick={() => setIndicador(r.clave)}
                  >
                    {r.nombre}
                  </button>
                ))}
              </div>
              <GraficaCrecimiento
                clave={actual.clave}
                nombre={actual.nombre}
                unidad={actual.unidad}
                sexo={sexo}
                mesesReferencia={mesesUltimo}
                evaluados={evaluados}
                semanas={semanas}
              />
            </>
          )}
          <p className="pac-grafica-nota">
            Fuente: patrones de crecimiento OMS 2006 (0 a 5 años) y referencia OMS 2007 (5 a 19 años), los mismos de las gráficas del MINSAL.
          </p>
        </>
      )}
    </section>
  );
}

function GraficaCrecimiento({ clave, nombre, unidad, sexo, mesesReferencia, evaluados, semanas }) {
  const porTalla = clave === 'pesoTalla';
  const tabla = tablaReferencia(clave, sexo, mesesReferencia);
  const enAnios = !porTalla && mesesReferencia >= 60;

  const datos = useMemo(() => {
    const curvas = curvasDE(tabla).map(f => ({ ...f, x: enAnios ? redondear(f.x / 12, 2) : f.x }));
    // Puntos del paciente en la misma escala de la tabla
    const menor5 = mesesReferencia < 60;
    const puntos = evaluados.map(e => {
      if (menor5 !== (e.meses < 60)) return null;
      if (porTalla && (e.meses < 24) !== (mesesReferencia < 24)) return null;
      const r = e.resultados.find(x => x.clave === clave);
      if (!r) return null;
      const edad = e.meses < 24 ? edadCorregida(e.meses, semanas) : e.meses;
      const x = porTalla ? parseFloat(e.control.talla) : enAnios ? redondear(edad / 12, 2) : redondear(edad, 2);
      return { x, paciente: r.valor, fecha: formatearFecha(e.control.fecha), z: r.z };
    }).filter(Boolean);
    return { curvas, puntos };
  }, [tabla, evaluados, clave, enAnios, porTalla, mesesReferencia, semanas]);

  if (!tabla) return null;
  const xs = datos.curvas.map(f => f.x);
  const etiquetaX = porTalla ? (mesesReferencia < 24 ? 'Longitud (cm)' : 'Talla (cm)') : enAnios ? 'Edad (años)' : 'Edad (meses)';

  return (
    <div className="pac-grafica" style={{ width: '100%', height: 340 }}>
      <ResponsiveContainer>
        <ComposedChart margin={{ top: 10, right: 34, left: 0, bottom: 18 }}>
          <CartesianGrid stroke="#f3eced" />
          <XAxis
            type="number"
            dataKey="x"
            domain={[Math.min(...xs), Math.max(...xs)]}
            tick={{ fontSize: 11, fill: '#8a8280' }}
            label={{ value: etiquetaX, position: 'insideBottom', offset: -10, fontSize: 11, fill: '#8a8280' }}
            allowDuplicatedCategory={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#8a8280' }}
            domain={['auto', 'auto']}
            width={44}
            label={{ value: unidad, angle: -90, position: 'insideLeft', offset: 12, fontSize: 11, fill: '#8a8280' }}
          />
          <Tooltip content={<TooltipCrecimiento nombre={nombre} unidad={unidad} etiquetaX={etiquetaX} />} />
          {Object.keys(COLORES_DE).map(k => (
            <Line
              key={k}
              data={datos.curvas}
              dataKey={k}
              type="monotone"
              stroke={COLORES_DE[k]}
              strokeWidth={k === 'z0' ? 2 : 1.25}
              strokeDasharray={k === 'z-1' || k === 'z1' ? '4 4' : undefined}
              dot={false}
              activeDot={false}
              isAnimationActive={false}
              name={ETIQUETA_DE[k]}
              label={<EtiquetaFinal total={datos.curvas.length} texto={ETIQUETA_DE[k]} color={COLORES_DE[k]} />}
            />
          ))}
          <Scatter
            data={datos.puntos}
            dataKey="paciente"
            fill={COLOR_PACIENTE}
            stroke="#fff"
            strokeWidth={2}
            line={{ stroke: COLOR_PACIENTE, strokeWidth: 2 }}
            name="Paciente"
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function EtiquetaFinal({ x, y, index, total, texto, color }) {
  if (index !== total - 1) return null;
  return <text x={x + 4} y={y + 3} fontSize={10} fill={color}>{texto}</text>;
}

function TooltipCrecimiento({ active, payload, nombre, unidad, etiquetaX }) {
  if (!active || !payload?.length) return null;
  const punto = payload.find(p => p.dataKey === 'paciente');
  if (!punto) return null;
  const d = punto.payload;
  return (
    <div className="pac-tooltip">
      <strong>{d.fecha}</strong>
      <div>{nombre}: {d.paciente} {unidad}</div>
      <div>{etiquetaX}: {d.x}</div>
      <div>Puntaje Z: {d.z > 0 ? '+' : ''}{d.z}</div>
    </div>
  );
}

function describirEdad(meses) {
  if (meses == null) return '';
  const total = Math.floor(meses);
  const anios = Math.floor(total / 12);
  const m = total % 12;
  if (anios === 0) return `${total} ${total === 1 ? 'mes' : 'meses'}`;
  return `${anios} ${anios === 1 ? 'año' : 'años'}${m ? ` ${m} ${m === 1 ? 'mes' : 'meses'}` : ''}`;
}

// =================== Gestantes ===================

function PanelGestante({ paciente, controles }) {
  const ultimo = controles.at(-1) || null;
  const fechaRef = ultimo?.fecha || hoyISO();
  const semanas = semanasGestacion(paciente.fum, fechaRef);
  const semanasHoy = semanasGestacion(paciente.fum);
  const talla = paciente.tallaGestante || ultimo?.talla;
  const imcPre = calcularIMC(paciente.pesoPregestacional, talla);
  const categoria = categoriaGestante(imcPre);
  const t = trimestre(semanasHoy);
  const ganancia = ultimo?.peso != null && paciente.pesoPregestacional
    ? redondear(parseFloat(ultimo.peso) - parseFloat(paciente.pesoPregestacional))
    : null;
  const esperada = gananciaEsperada(categoria, semanas);
  const extra = t ? KCAL_EXTRA_EMBARAZO[t] : null;
  const rangoExtra = extra ? (t === 1 && categoria?.categoria === 'Bajo peso' ? [0, 150] : extra.rango) : null;
  const [kcalExtra, setKcalExtra] = useState(null);
  const valorExtra = kcalExtra ?? (rangoExtra ? Math.round((rangoExtra[0] + rangoExtra[1]) / 2) : 0);

  let estadoGanancia = null;
  if (ganancia != null && esperada) {
    if (ganancia < esperada[0]) estadoGanancia = { texto: 'Por debajo de lo esperado', nivel: 'bajo1' };
    else if (ganancia > esperada[1]) estadoGanancia = { texto: 'Por encima de lo esperado', nivel: 'alto1' };
    else estadoGanancia = { texto: 'Dentro de lo esperado', nivel: 'normal' };
  }

  return (
    <section className="pac-panel">
      <h2 className="pac-panel-titulo"><HeartPulse size={20} /> Embarazo</h2>
      {!paciente.fum || !paciente.pesoPregestacional || !talla ? (
        <p className="pac-nota">Para evaluar el embarazo, agregue en "Editar" la FUM, el peso antes del embarazo y la talla.</p>
      ) : (
        <>
          <div className="pac-eval-indicadores">
            <Dato titulo="Semanas de gestación (hoy)" valor={semanasHoy != null ? `${Math.floor(semanasHoy)} semanas` : '—'} detalle={t ? `${t}.º trimestre` : ''} />
            <Dato titulo="IMC pregestacional" valor={imcPre ?? '—'} clasif={categoria ? { texto: categoria.categoria, nivel: categoria.categoria === 'Peso normal' ? 'normal' : 'alto1' } : null} />
            <Dato titulo="Ganancia total recomendada" valor={categoria ? `${categoria.total[0]} a ${categoria.total[1]} kg` : '—'} detalle={categoria ? `2.º y 3.º trimestre: ${categoria.semanal} kg por semana (${categoria.mensual[0]} a ${categoria.mensual[1]} kg al mes)` : ''} />
            <Dato
              titulo={ultimo ? `Ganancia al ${formatearFecha(ultimo.fecha)}` : 'Ganancia actual'}
              valor={ganancia != null ? `${ganancia > 0 ? '+' : ''}${ganancia} kg` : 'Sin controles'}
              detalle={esperada && semanas != null ? `Esperado a las ${Math.floor(semanas)} semanas: ${redondear(esperada[0])} a ${redondear(esperada[1])} kg (aprox.)` : ''}
              clasif={estadoGanancia}
            />
          </div>
          {rangoExtra && (
            <div className="pac-rangos">
              <RangoAjustable
                titulo={`Calorías adicionales (${t}.º trimestre)`}
                unidad="kcal/día"
                min={rangoExtra[0]}
                max={rangoExtra[1]}
                paso={10}
                valor={valorExtra}
                onCambiar={setKcalExtra}
                nota={extra.nota}
              />
            </div>
          )}
          <p className="pac-grafica-nota">Ganancia de peso según CLAP/SMR. Lo esperado a cada semana es una aproximación: primer trimestre 0.5 a 2 kg y luego el ritmo mensual de su categoría.</p>
        </>
      )}
    </section>
  );
}

// =================== Renales ===================

function PanelRenal({ paciente, controles }) {
  const ultimo = controles.at(-1) || null;
  const rec = recomendacionesRenales({ estadio: paciente.estadioRenal, dialisis: paciente.dialisis, diuresis: paciente.diuresis });
  const corregido = pesoCorregidoEdema(ultimo?.peso, paciente.edema);
  const pesoSugerido = corregido ? redondear((corregido[0] + corregido[1]) / 2) : '';
  const [pesoBase, setPesoBase] = useState('');
  const peso = parseFloat(pesoBase || pesoSugerido) || 0;

  const [energia, setEnergia] = useState(null);
  const [proteina, setProteina] = useState(null);
  const [sodio, setSodio] = useState(null);
  const [fosforo, setFosforo] = useState(null);
  const medio = (r) => redondear((r[0] + r[1]) / 2, 2);

  const estadio = ESTADIOS_RENALES.find(e => e.id === paciente.estadioRenal);
  const edema = EDEMA.find(e => e.id === (paciente.edema || ''));

  return (
    <section className="pac-panel">
      <h2 className="pac-panel-titulo"><Droplets size={20} /> Paciente renal</h2>
      {!rec ? (
        <p className="pac-nota">Indique en "Editar" el estadio (G1 a G5) o si está en diálisis para ver los requerimientos sugeridos.</p>
      ) : (
        <>
          <p className="pac-nota">
            {rec.titulo}{estadio ? ` · TFG ${estadio.tfg} ml/min/1.73 m² · ${estadio.descripcion}` : ''}
          </p>
          <div className="pac-eval-indicadores">
            <Dato titulo="Peso del último control" valor={ultimo?.peso != null ? `${ultimo.peso} kg` : '—'} detalle={edema?.id ? `Edema: ${edema.nombre}` : 'Sin edema registrado'} />
            {corregido && edema?.id && (
              <Dato titulo="Peso corregido por edema" valor={corregido[0] === corregido[1] ? `${corregido[0]} kg` : `${corregido[0]} a ${corregido[1]} kg`} detalle={`Se resta el exceso de líquido (${edema.kg[0] === edema.kg[1] ? edema.kg[0] : `${edema.kg[0]} a ${edema.kg[1]}`} kg)`} />
            )}
            <div className="pac-eval-indicador">
              <h4>Peso para los cálculos (kg)</h4>
              <input
                className="pac-input-peso"
                type="number"
                step="0.1"
                min="1"
                value={pesoBase}
                placeholder={pesoSugerido ? String(pesoSugerido) : 'Ej: 60'}
                onChange={(e) => setPesoBase(e.target.value)}
                aria-label="Peso para los cálculos"
              />
              <small className="pac-sugerencia">Puede usar el peso seco, el corregido o el ideal.</small>
            </div>
          </div>

          <div className="pac-rangos">
            <RangoAjustable titulo="Energía" unidad="kcal/kg" min={rec.energiaKcalKg[0]} max={rec.energiaKcalKg[1]} paso={1}
              valor={energia ?? medio(rec.energiaKcalKg)} onCambiar={setEnergia} total={peso ? `${Math.round((energia ?? medio(rec.energiaKcalKg)) * peso)} kcal/día` : null} />
            <RangoAjustable titulo="Proteína" unidad="g/kg" min={rec.proteinaGKg[0]} max={rec.proteinaGKg[1]} paso={0.05}
              valor={proteina ?? medio(rec.proteinaGKg)} onCambiar={setProteina} total={peso ? `${redondear((proteina ?? medio(rec.proteinaGKg)) * peso)} g/día` : null} nota={rec.notaProteina} />
            {rec.sodioG && rec.sodioG[1] > rec.sodioG[0] && (
              <RangoAjustable titulo="Sodio" unidad="g/día" min={rec.sodioG[0] || 1} max={rec.sodioG[1]} paso={0.1}
                valor={sodio ?? rec.sodioG[1]} onCambiar={setSodio} nota={rec.sodioG[0] ? 'Según diuresis' : 'Restricción: menos de 2.3 g/día'} />
            )}
            {rec.fosforoMg && (
              <RangoAjustable titulo="Fósforo" unidad="mg/día" min={rec.fosforoMg[0]} max={rec.fosforoMg[1]} paso={50}
                valor={fosforo ?? medio(rec.fosforoMg)} onCambiar={setFosforo} />
            )}
          </div>

          <ul className="pac-lista-simple">
            {rec.sodioG && rec.sodioG[0] === rec.sodioG[1] && <li>Sodio: {rec.sodioG[0]} g/día</li>}
            {rec.potasioMgKg && <li>Potasio: {rec.potasioMgKg[0]} mg/kg{peso ? ` = ${Math.round(rec.potasioMgKg[0] * peso)} mg/día` : ''}</li>}
            {rec.calcioMaxMg && <li>Calcio: menos de {rec.calcioMaxMg} mg/día</li>}
            {rec.liquidos && <li>Líquidos: {rec.liquidos}</li>}
            {rec.macros && <li>{rec.macros}</li>}
            {(rec.notas || []).map(n => <li key={n}>{n}</li>)}
          </ul>
          <p className="pac-grafica-nota">Sugerencias según los documentos de la nutricionista (Osuna Padilla 2023, KDIGO). La decisión final es clínica.</p>
        </>
      )}
    </section>
  );
}

// =================== Piezas comunes ===================

function Dato({ titulo, valor, detalle, clasif }) {
  return (
    <div className="pac-eval-indicador">
      <h4>{titulo}</h4>
      <div className="pac-eval-valor">{valor}</div>
      {clasif && <span className={`pac-eval-clasif nivel-${clasif.nivel}`}>{clasif.texto}</span>}
      {detalle && <small className="pac-sugerencia" style={{ display: 'block', marginTop: '0.3rem' }}>{detalle}</small>}
    </div>
  );
}

function RangoAjustable({ titulo, unidad, min, max, paso, valor, onCambiar, total, nota }) {
  const fijo = min === max;
  return (
    <div className="pac-rango">
      <div className="pac-rango-cabecera">
        <span><strong>{titulo}:</strong> {valor} {unidad}</span>
        {total && <span className="pac-rango-total">{total}</span>}
      </div>
      {!fijo && (
        <>
          <input
            type="range"
            min={min}
            max={max}
            step={paso}
            value={valor}
            onChange={(e) => onCambiar(parseFloat(e.target.value))}
            aria-label={`${titulo} (${unidad})`}
          />
          <div className="pac-rango-limites"><span>{min}</span><span>{max}</span></div>
        </>
      )}
      {nota && <small>{nota}</small>}
    </div>
  );
}
