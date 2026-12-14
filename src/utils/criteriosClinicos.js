// src/utils/criteriosClinicos.js
// Criterios clínicos por grupo de paciente, en un solo lugar para poder revisarlos
// y corregirlos fácilmente. Fuentes: documentos entregados por la nutricionista
// (guía de consulta rápida MINSAL, documento de paciente renal) y CLAP/SMR.
// Donde la fuente da un rango, la app deja elegir el valor dentro del rango.

// ================= Grupos =================
export const GRUPOS = [
  { id: 'nino', nombre: 'Niño/a o adolescente', corto: 'Pediátrico' },
  { id: 'gestante', nombre: 'Gestante', corto: 'Gestante' },
  { id: 'lactante', nombre: 'Madre lactante', corto: 'Lactante' },
  { id: 'renal', nombre: 'Renal', corto: 'Renal' },
  { id: 'diabetes', nombre: 'Diabetes', corto: 'Diabetes' },
  { id: 'hipertension', nombre: 'Hipertensión / cardiovascular', corto: 'Hipertensión' },
  { id: 'adultoMayor', nombre: 'Adulto mayor (60 años o más)', corto: 'Adulto mayor' }
];

export const nombreGrupo = (id) => GRUPOS.find(g => g.id === id)?.corto || id;

// ================= IMC =================
// Adulto (18 a 59 años) y adulto mayor (60 años o más), guía de consulta rápida.
export function clasificarIMCPorEdad(imc, edadAnios) {
  if (imc == null || isNaN(imc)) return null;
  if (edadAnios != null && edadAnios >= 60) {
    if (imc <= 23) return { texto: 'Desnutrido/a', nivel: 'bajo1', referencia: 'adulto mayor' };
    if (imc < 28) return { texto: 'Normal', nivel: 'normal', referencia: 'adulto mayor' };
    if (imc < 32) return { texto: 'Sobrepeso', nivel: 'alto1', referencia: 'adulto mayor' };
    return { texto: 'Obesidad', nivel: 'alto2', referencia: 'adulto mayor' };
  }
  if (imc < 18.5) return { texto: 'Bajo peso', nivel: 'bajo1', referencia: 'adulto' };
  if (imc < 25) return { texto: 'Peso normal', nivel: 'normal', referencia: 'adulto' };
  if (imc < 30) return { texto: 'Sobrepeso', nivel: 'alto1', referencia: 'adulto' };
  if (imc < 35) return { texto: 'Obesidad I', nivel: 'alto2', referencia: 'adulto' };
  if (imc < 40) return { texto: 'Obesidad II', nivel: 'alto2', referencia: 'adulto' };
  return { texto: 'Obesidad III', nivel: 'alto2', referencia: 'adulto' };
}

// ================= Embarazo =================
// Ganancia de peso según IMC pregestacional (CLAP/SMR).
// En obesidad la guía dice 6 kg; se usa el rango 5 a 9 kg del IOM (pendiente confirmar).
export const GANANCIA_EMBARAZO = [
  { categoria: 'Bajo peso', imcMax: 18.5, total: [12.5, 18], semanal: 0.51, mensual: [1.8, 2.3] },
  { categoria: 'Peso normal', imcMax: 25, total: [11.5, 16], semanal: 0.42, mensual: [1.4, 2.0] },
  { categoria: 'Sobrepeso', imcMax: 30, total: [7, 11.5], semanal: 0.28, mensual: [0.9, 1.3] },
  { categoria: 'Obesidad', imcMax: Infinity, total: [5, 9], semanal: 0.22, mensual: [0.7, 1.1] }
];

export const categoriaGestante = (imcPregestacional) =>
  imcPregestacional ? GANANCIA_EMBARAZO.find(c => imcPregestacional < c.imcMax) : null;

// Ganancia del primer trimestre (semanas 1 a 13), referencia IOM: 0.5 a 2 kg.
const GANANCIA_PRIMER_TRIMESTRE = [0.5, 2];

/** Rango de ganancia esperada (kg) a una semana de gestación dada. */
export function gananciaEsperada(categoria, semanas) {
  if (!categoria || semanas == null) return null;
  if (semanas <= 13) {
    const f = Math.max(0, semanas) / 13;
    return [GANANCIA_PRIMER_TRIMESTRE[0] * f, GANANCIA_PRIMER_TRIMESTRE[1] * f];
  }
  const semanasExtra = Math.min(semanas, 40) - 13;
  const porSemana = categoria.mensual.map(m => m / 4.345);
  return [
    GANANCIA_PRIMER_TRIMESTRE[0] + semanasExtra * porSemana[0],
    GANANCIA_PRIMER_TRIMESTRE[1] + semanasExtra * porSemana[1]
  ];
}

export const trimestre = (semanas) => (semanas == null ? null : semanas <= 13 ? 1 : semanas <= 26 ? 2 : 3);

// Calorías adicionales por trimestre (kcal/día), con rango para elegir.
export const KCAL_EXTRA_EMBARAZO = {
  1: { rango: [0, 0], nota: 'Sin aumento (en bajo peso, Butte 2004 sugiere +150 kcal)', bajoPeso: [150, 150] },
  2: { rango: [340, 360], nota: 'IOM 2002 / FNB 2005; AND 2014: +350' },
  3: { rango: [450, 470], nota: 'IOM 2002 / FNB 2005; AND 2014: +450 (Butte, obesidad: +350)' }
};

/** Semanas de gestación a una fecha, desde la fecha de última menstruación. */
export function semanasGestacion(fum, fecha = new Date()) {
  if (!fum) return null;
  const inicio = new Date(`${String(fum).slice(0, 10)}T00:00:00`);
  const ref = fecha instanceof Date ? fecha : new Date(`${String(fecha).slice(0, 10)}T00:00:00`);
  const dias = Math.floor((ref - inicio) / 86400000);
  if (isNaN(dias) || dias < 0) return null;
  return Math.round((dias / 7) * 10) / 10;
}

// ================= Renal =================
// Estadios KDIGO por tasa de filtración glomerular (ml/min/1.73 m²).
export const ESTADIOS_RENALES = [
  { id: 'G1', tfg: '90 o más', descripcion: 'Daño renal con TFG normal' },
  { id: 'G2', tfg: '60 a 89', descripcion: 'Ligero descenso' },
  { id: 'G3a', tfg: '45 a 59', descripcion: 'Descenso ligero a moderado' },
  { id: 'G3b', tfg: '30 a 44', descripcion: 'Descenso moderado' },
  { id: 'G4', tfg: '15 a 29', descripcion: 'Pre-diálisis' },
  { id: 'G5', tfg: 'menos de 15', descripcion: 'Falla renal' }
];

// Exceso de líquido por edema (kg) para el peso corregido (Palafox y Ledesma, 2012).
export const EDEMA = [
  { id: '', nombre: 'Sin edema', kg: [0, 0] },
  { id: 'tobillo', nombre: 'Tobillo', kg: [1, 1] },
  { id: 'rodilla', nombre: 'Rodilla', kg: [3, 4] },
  { id: 'raiz', nombre: 'Raíz de la pierna', kg: [5, 6] },
  { id: 'anasarca', nombre: 'Anasarca', kg: [10, 12] }
];

/**
 * Recomendaciones para el paciente renal según su situación.
 * Cada rango es [mínimo, máximo] por kg de peso (o total si se indica).
 */
export function recomendacionesRenales({ estadio, dialisis, diuresis }) {
  const enDialisis = dialisis === 'hemodialisis' || dialisis === 'peritoneal';
  if (enDialisis) {
    return {
      titulo: dialisis === 'hemodialisis' ? 'Hemodiálisis' : 'Diálisis peritoneal',
      energiaKcalKg: [25, 35],
      proteinaGKg: [1.0, 1.2],
      notaProteina: 'Aproximadamente el 50 % de alto valor biológico (la tabla de hemodiálisis indica mínimo 1.1 y promedio 1.2 g/kg).',
      sodioG: diuresis === 'mayor1L' ? [2, 4] : [2, 2],
      potasioMgKg: [40, 40],
      fosforoMg: [800, 1000],
      calcioMaxMg: 2000,
      liquidos: diuresis === 'anuria' ? 'Anúrico: 1 L al día' : diuresis === 'mayor1L' ? '2 L al día (1000 ml + diuresis)' : '1 a 1.5 L al día (1000 ml + diuresis)',
      macros: 'Carbohidratos 50 a 60 %, grasas 25 a 35 %'
    };
  }
  if (estadio === 'G1' || estadio === 'G2') {
    return {
      titulo: `Estadio ${estadio}`,
      energiaKcalKg: [25, 35],
      proteinaGKg: [0.8, 1.0],
      sodioG: [0, 2.3],
      notas: ['Promover pérdida de peso si aplica', 'Controlar presión arterial y glucosa']
    };
  }
  if (['G3a', 'G3b', 'G4', 'G5'].includes(estadio)) {
    return {
      titulo: `Estadio ${estadio}`,
      energiaKcalKg: [25, 35],
      proteinaGKg: [0.6, 0.8],
      notaProteina: 'Con alfacetoanálogos de aminoácidos: dieta muy baja en proteína, 0.28 a 0.43 g/kg.',
      sodioG: [0, 2.3],
      fosforoMg: [800, 1000],
      calcioMaxMg: 2000,
      notas: ['Potasio: restringir solo si hay hiperkalemia', 'Promover frutas, verduras, leguminosas y oleaginosas según control de potasio']
    };
  }
  return null;
}

/** Peso corregido por edema: [mínimo, máximo] en kg. */
export function pesoCorregidoEdema(peso, edemaId) {
  const p = parseFloat(peso);
  const e = EDEMA.find(x => x.id === (edemaId || ''));
  if (!(p > 0) || !e) return null;
  return [Math.round((p - e.kg[1]) * 10) / 10, Math.round((p - e.kg[0]) * 10) / 10];
}
