// src/utils/planes.js
// Utilidades compartidas para los planes de menú.

/**
 * Cada celda del plan (tiempo de comida + opción) guarda una LISTA de
 * preparaciones. Los planes antiguos guardaban una sola preparación (o null):
 * esta función los lee de las dos formas.
 */
export const prepsDeCelda = (valor) => {
  if (!valor) return [];
  return Array.isArray(valor) ? valor.filter(Boolean) : [valor];
};

/** Todas las preparaciones del plan, en orden. */
export const todasLasPreparaciones = (gridPlan = {}) =>
  Object.values(gridPlan || {}).flatMap(tiempo =>
    Object.values(tiempo || {}).flatMap(prepsDeCelda)
  );

export const contarPreparaciones = (gridPlan) => todasLasPreparaciones(gridPlan).length;

/** Cantidad de celdas (tiempo + opción) que tienen al menos una preparación. */
export const celdasConPreparacion = (plan) =>
  (plan.tiemposComida || []).reduce((total, tiempo) => {
    let llenas = 0;
    for (let i = 1; i <= (plan.numOpciones || 0); i++) {
      if (prepsDeCelda(plan.gridPlan?.[tiempo]?.[i]).length) llenas++;
    }
    return total + llenas;
  }, 0);

/** Quita los valores undefined (Firestore no los acepta). */
export const limpiarParaFirestore = (valor) =>
  valor == null ? null : JSON.parse(JSON.stringify(valor));

/** Descarga el PDF de un plan guardado, sin abrirlo en el planificador. */
export const exportarPlanGuardado = async (plan) => {
  const { generarPDFProfesional } = await import('./pdfGenerator');
  generarPDFProfesional({
    nombrePaciente: plan.nombrePaciente || 'Paciente',
    nombreNutricionista: 'Lesly Carolina Ayala Chicas',
    logo: null,
    gridPlan: plan.gridPlan || {},
    tiemposComida: plan.tiemposComida || [],
    numOpciones: plan.numOpciones || 1,
    datosNutricionales: plan.datosNutricionales || null,
    recomendaciones: []
  });
};

/**
 * Intercambios que la distribución de la calculadora (paso 4) asigna a cada
 * tiempo de comida del plan, para guiar la elección de preparaciones.
 */
const TIEMPO_A_DISTRIBUCION = {
  'Desayuno': 'desayuno',
  'Refrigerio AM': 'merienda1',
  'Almuerzo': 'almuerzo',
  'Refrigerio PM': 'merienda2',
  'Cena': 'cena'
};

// Grupo de la calculadora -> clave de los intercambios de las preparaciones
export const GRUPOS_DISTRIBUCION = [
  { id: 'descremados', clave: 'lecheDescremada', sigla: 'LD', nombre: 'Leche descremada' },
  { id: 'semidescremados', clave: 'lecheSemidescremada', sigla: 'LS', nombre: 'Leche semidescremada' },
  { id: 'enteros', clave: 'lecheEntera', sigla: 'LE', nombre: 'Leche entera' },
  { id: 'verduras', clave: 'vegetales', sigla: 'V', nombre: 'Vegetales' },
  { id: 'frutas', clave: 'frutas', sigla: 'F', nombre: 'Frutas' },
  { id: 'panesCereales', clave: 'panesCereales', sigla: 'PC', nombre: 'Panes y cereales' },
  { id: 'conGrasa', clave: 'cerealesConGrasa', sigla: 'CG', nombre: 'Cereales con grasa' },
  { id: 'sinGrasa', clave: 'cerealesSinGrasa', sigla: 'CSG', nombre: 'Cereales sin grasa' },
  { id: 'magra', clave: 'proteinasMagras', sigla: 'PM', nombre: 'Proteína magra' },
  { id: 'mediana', clave: 'proteinasSemimagras', sigla: 'PS', nombre: 'Proteína semimagra' },
  { id: 'alta', clave: 'proteinasAltas', sigla: 'PA', nombre: 'Proteína alta en grasa' },
  { id: 'grasas', clave: 'grasas', sigla: 'G', nombre: 'Grasas' }
];

/** Lista [{ ...grupo, cantidad }] de lo que debe llevar ese tiempo de comida. */
export const intercambiosDelTiempo = (distribucion, tiempo) => {
  const clave = TIEMPO_A_DISTRIBUCION[tiempo];
  if (!distribucion || !clave) return [];
  return GRUPOS_DISTRIBUCION
    .map(g => ({ ...g, cantidad: parseFloat(distribucion[g.id]?.[clave]) || 0 }))
    .filter(g => g.cantidad > 0);
};

/** Compara lo que llevan las preparaciones de una celda con lo indicado. */
export const compararCelda = (objetivo, preps) => {
  const lleva = {};
  preps.forEach(p => Object.entries(p?.intercambios || {}).forEach(([k, v]) => {
    lleva[k] = (lleva[k] || 0) + (parseFloat(v) || 0);
  }));
  const faltan = [];
  const sobran = [];
  objetivo.forEach(g => {
    const d = Math.round(((lleva[g.clave] || 0) - g.cantidad) * 100) / 100;
    if (d < 0) faltan.push({ ...g, cantidad: -d });
    if (d > 0) sobran.push({ ...g, cantidad: d });
  });
  // Grupos que la distribución no pide en ese tiempo
  GRUPOS_DISTRIBUCION.forEach(g => {
    if (!objetivo.some(o => o.id === g.id) && lleva[g.clave] > 0) sobran.push({ ...g, cantidad: lleva[g.clave] });
  });
  return { faltan, sobran };
};
