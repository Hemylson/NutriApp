// src/utils/respaldo.js
// Descarga de todos los datos: en Excel (para leer) y en JSON (copia completa).
import { collection, getDocs } from 'firebase/firestore';
import { db, ESPACIO_ID } from '../firebase/config';
import { prepsDeCelda, todasLasPreparaciones } from './planes';
import { nombreGrupo } from './criteriosClinicos';
import { calcularEdad, hoyISO } from '../components/pacientes/utilidades';

/** Lee todo el espacio (del servidor si hay internet; si no, lo guardado en el dispositivo). */
export async function leerTodo() {
  const leer = async (...ruta) => (await getDocs(collection(db, 'usuarios', ESPACIO_ID, ...ruta)))
    .docs.map(d => ({ id: d.id, ...d.data() }));
  const [pacientes, planes, preparaciones, calculos] = await Promise.all([
    leer('pacientes'), leer('planesPlan'), leer('preparaciones'), leer('calculos')
  ]);
  const controles = (await Promise.all(pacientes.map(async p =>
    (await leer('pacientes', p.id, 'controles')).map(c => ({ ...c, idPaciente: p.id }))
  ))).flat();
  return { pacientes, controles, planes, preparaciones, calculos };
}

// Convierte Timestamps de Firestore a texto ISO (para JSON y Excel)
const plano = (valor) => {
  if (valor == null) return valor;
  if (typeof valor.toDate === 'function') return valor.toDate().toISOString();
  if (Array.isArray(valor)) return valor.map(plano);
  if (typeof valor === 'object') return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, plano(v)]));
  return valor;
};

const fechaTexto = (ts) => (ts?.toDate ? ts.toDate().toISOString().slice(0, 10) : '');

function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Copia completa en JSON, con todos los campos tal como están guardados. */
export async function descargarJSON() {
  const datos = await leerTodo();
  const contenido = {
    app: 'NutriApp',
    version: 1,
    espacio: ESPACIO_ID,
    fecha: new Date().toISOString(),
    ...plano(datos)
  };
  descargar(new Blob([JSON.stringify(contenido, null, 1)], { type: 'application/json' }), `nutriapp-respaldo-${hoyISO()}.json`);
  return resumen(datos);
}

/** Libro de Excel con una hoja por tipo de dato. */
export async function descargarExcel() {
  const datos = await leerTodo();
  const { default: writeExcelFile, mapObjectsToDataRows } = await import('write-excel-file/universal-single-thread');
  const nombrePorId = Object.fromEntries(datos.pacientes.map(p => [p.id, p.nombre]));
  const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const txt = (v) => (v == null ? '' : String(v));
  const negrita = (h) => ({ value: h, fontWeight: 'bold' });
  const col = (header, value, width = 14) => ({ header: negrita(header), value, width });

  const hojas = [
    {
      sheet: 'Pacientes',
      objects: [...datos.pacientes].sort((a, b) => txt(a.nombre).localeCompare(txt(b.nombre))),
      columns: [
        col('Nombre', p => txt(p.nombre), 28),
        col('Documento', p => txt(p.documento)),
        col('Sexo', p => txt(p.sexo)),
        col('Fecha de nacimiento', p => txt(p.fechaNacimiento)),
        col('Edad', p => calcularEdad(p.fechaNacimiento), 7),
        col('Teléfono', p => txt(p.telefono)),
        col('Grupos', p => (p.grupos || []).map(nombreGrupo).join(', '), 24),
        col('Diagnóstico', p => txt(p.diagnostico), 30),
        col('Próxima cita', p => txt(p.proximaCita)),
        col('Hora de la cita', p => txt(p.horaCita), 9),
        col('Semanas al nacer', p => num(p.semanasNacimiento), 9),
        col('Peso al nacer (g)', p => num(p.pesoNacer), 9),
        col('FUM', p => txt(p.fum)),
        col('Peso pregestacional (kg)', p => num(p.pesoPregestacional), 10),
        col('Estadio renal', p => txt(p.estadioRenal), 9),
        col('Diálisis', p => txt(p.dialisis)),
        col('Diuresis', p => txt(p.diuresis)),
        col('Edema', p => txt(p.edema)),
        col('Notas', p => txt(p.notas), 40),
        col('Creado', p => fechaTexto(p.creadoEn))
      ]
    },
    {
      sheet: 'Controles',
      objects: [...datos.controles].sort((a, b) =>
        txt(nombrePorId[a.idPaciente]).localeCompare(txt(nombrePorId[b.idPaciente])) || txt(a.fecha).localeCompare(txt(b.fecha))),
      columns: [
        col('Paciente', c => txt(nombrePorId[c.idPaciente]), 28),
        col('Fecha', c => txt(c.fecha)),
        col('Peso (kg)', c => num(c.peso), 10),
        col('Talla (cm)', c => num(c.talla), 10),
        col('IMC', c => num(c.imc), 8),
        col('Cintura (cm)', c => num(c.cintura), 10),
        col('Notas', c => txt(c.notas), 40)
      ]
    },
    {
      sheet: 'Cálculos',
      objects: [...datos.calculos].sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0)),
      columns: [
        col('Paciente', c => txt(c.nombrePaciente || nombrePorId[c.idPaciente]), 28),
        col('Fecha', c => fechaTexto(c.creadoEn)),
        col('Sexo', c => txt(c.resumen?.genero)),
        col('Edad', c => num(c.resumen?.edad), 7),
        col('Peso (kg)', c => num(c.resumen?.peso), 10),
        col('Talla (cm)', c => num(c.resumen?.talla), 10),
        col('IMC', c => num(c.resumen?.imc), 8),
        col('GET (kcal)', c => num(c.resumen?.get), 10),
        col('Kcal del plan', c => num(c.resumen?.kcal), 10),
        col('CHO (g)', c => num(c.resumen?.cho), 9),
        col('CHON (g)', c => num(c.resumen?.chon), 9),
        col('COOH (g)', c => num(c.resumen?.cooh), 9)
      ]
    },
    {
      sheet: 'Planes',
      objects: [...datos.planes].sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0)),
      columns: [
        col('Paciente', p => txt(p.nombrePaciente || nombrePorId[p.idPaciente]), 28),
        col('Fecha', p => fechaTexto(p.creadoEn)),
        col('Tiempos de comida', p => (p.tiemposComida || []).join(', '), 30),
        col('Opciones', p => num(p.numOpciones), 9),
        col('Kcal', p => num(p.datosNutricionales?.get ?? p.datosNutricionales?.kcal), 9),
        col('Preparaciones', p => (p.tiemposComida || []).map(t => {
          const nombres = [];
          for (let i = 1; i <= (p.numOpciones || 0); i++) {
            prepsDeCelda(p.gridPlan?.[t]?.[i]).forEach(prep => nombres.push(prep.nombre));
          }
          return nombres.length ? `${t}: ${nombres.join(', ')}` : '';
        }).filter(Boolean).join(' | '), 80),
        col('Total de preparaciones', p => todasLasPreparaciones(p.gridPlan).length, 10)
      ]
    },
    {
      sheet: 'Preparaciones',
      objects: [...datos.preparaciones].sort((a, b) => txt(a.nombre).localeCompare(txt(b.nombre))),
      columns: [
        col('Nombre', p => txt(p.nombre), 30),
        col('Ingredientes', p => (p.ingredientes || []).map(i => `${i.cantidad ?? ''} ${i.unidad || ''} ${i.alimento || ''}`.trim()).join('; '), 60),
        col('Método de cocción', p => txt(p.metodoCoccion), 16),
        col('Acompañamiento', p => txt(p.acompanamiento), 20),
        col('Intercambios', p => Object.entries(p.intercambios || {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(', '), 40),
        col('Notas', p => txt(p.notas), 30)
      ]
    }
  ];

  // Se pasan las filas ya armadas (data): la librería exige "data" aunque se usen objetos
  const blob = await writeExcelFile(hojas.map(({ sheet, objects, columns }) => ({
    sheet,
    data: mapObjectsToDataRows(objects, columns),
    columns: columns.map(c => ({ width: c.width }))
  }))).toBlob();
  descargar(blob, `nutriapp-respaldo-${hoyISO()}.xlsx`);
  return resumen(datos);
}

const resumen = (d) => ({
  pacientes: d.pacientes.length,
  controles: d.controles.length,
  planes: d.planes.length,
  preparaciones: d.preparaciones.length,
  calculos: d.calculos.length
});

// Recordatorio: fecha del último respaldo en este dispositivo
const CLAVE = 'nutriapp-ultimo-respaldo';
export const registrarRespaldo = () => { try { localStorage.setItem(CLAVE, new Date().toISOString()); } catch { /* sin almacenamiento */ } };
export const ultimoRespaldo = () => { try { const v = localStorage.getItem(CLAVE); return v ? new Date(v) : null; } catch { return null; } };
