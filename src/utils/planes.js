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
