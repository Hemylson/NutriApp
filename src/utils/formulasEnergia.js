// src/utils/formulasEnergia.js
// Fórmulas de peso ideal y gasto energético de la guía de consulta rápida
// (MINSAL El Salvador). Peso en kg, talla en cm, edad en años.

// ================= Peso ideal =================
export const METODOS_PESO_IDEAL = [
  { id: 'imc', nombre: 'Por IMC deseado', detalle: 'IMC deseado × talla² (m). La más recomendada en clínica.' },
  { id: 'perrault', nombre: 'Perrault Dry', detalle: 'Talla (cm) − 100 + (edad / 10 × 0.9)' },
  { id: 'ada', nombre: 'ADA', detalle: 'H: ((cm − 152) / 2.5 × 6) + 106 lb · M: ((cm − 152) / 2.5 × 5) + 100 lb' },
  { id: 'pin', nombre: 'PIN', detalle: 'H: cm − 100 + 3 · M: cm − 100 − 3' },
  { id: 'broca', nombre: 'Broca modificada', detalle: 'H: (cm − 100) × 0.9 · M: (cm − 100) × 0.85' }
];

/** IMC deseado por defecto: 21.5 mujeres, 22.5 hombres (rango 20 a 24). */
export const imcDeseadoPorDefecto = (genero) => (genero === 'masculino' ? 22.5 : 21.5);

export function pesoIdeal({ metodo, genero, talla, edad, imcDeseado }) {
  const cm = parseFloat(talla);
  const anios = parseFloat(edad) || 0;
  if (!(cm > 0) || !genero) return null;
  const hombre = genero === 'masculino';
  switch (metodo) {
    case 'imc': {
      const imc = parseFloat(imcDeseado) || imcDeseadoPorDefecto(genero);
      return imc * Math.pow(cm / 100, 2);
    }
    case 'perrault':
      return cm - 100 + (anios / 10) * 0.9;
    case 'ada': {
      const libras = hombre ? ((cm - 152) / 2.5) * 6 + 106 : ((cm - 152) / 2.5) * 5 + 100;
      return libras / 2.20462;
    }
    case 'pin':
      return cm - 100 + (hombre ? 3 : -3);
    case 'broca':
    default:
      return (cm - 100) * (hombre ? 0.9 : 0.85);
  }
}

/** Peso ajustado: ideal + (actual − ideal) × constante (0.25 mujeres, 0.30 hombres). */
export function pesoAjustado({ peso, pesoIdeal: ideal, genero }) {
  const p = parseFloat(peso);
  const pi = parseFloat(ideal);
  if (!(p > 0) || !(pi > 0)) return null;
  return pi + (p - pi) * (genero === 'masculino' ? 0.30 : 0.25);
}

// ================= Gasto energético =================
export const METODOS_ENERGIA = [
  { id: 'harris', nombre: 'Harris-Benedict', detalle: 'Ecuación clásica. Puede sobreestimar en sobrepeso u obesidad.' },
  { id: 'mifflin', nombre: 'Mifflin-St Jeor', detalle: 'La más precisa en adultos con peso normal, sobrepeso u obesidad.' },
  { id: 'schofield', nombre: 'Schofield', detalle: 'Recomendada por FAO/OMS para niños y adolescentes.' },
  { id: 'kcalKg', nombre: 'Factor rápido (kcal/kg)', detalle: 'GET directo: peso × kcal/kg según el objetivo.' },
  { id: 'harrisRevisada', nombre: 'Harris-Benedict revisada', detalle: 'Roza y Shizgal, 1984 (la que usaba la app antes).' }
];

export const OBJETIVOS_KCAL_KG = [
  { id: 'perdida', nombre: 'Pérdida de peso', rango: [20, 25] },
  { id: 'mantenimiento', nombre: 'Mantenimiento', rango: [25, 30] },
  { id: 'ganancia', nombre: 'Ganancia de peso', rango: [30, 35] }
];

/**
 * Schofield con peso y talla (FAO/OMS/UNU 1985).
 * De 0 a 18 años, tal como en la guía. Para adultos la guía trae un solo renglón con
 * errores de transcripción en la talla; se usan las ecuaciones originales por edad
 * (solo peso), que son las de FAO/OMS/UNU 1985.
 */
function schofield(hombre, kg, cm, edad) {
  if (edad < 3) return hombre ? 0.167 * kg + 15.174 * cm - 617.6 : 16.252 * kg + 10.232 * cm - 413.5;
  if (edad < 10) return hombre ? 19.59 * kg + 1.303 * cm + 414.9 : 16.969 * kg + 1.618 * cm + 371.2;
  if (edad < 18) return hombre ? 16.25 * kg + 1.372 * cm + 515.5 : 8.365 * kg + 4.65 * cm + 200;
  if (edad < 30) return hombre ? 15.3 * kg + 679 : 14.7 * kg + 496;
  if (edad < 60) return hombre ? 11.6 * kg + 879 : 8.7 * kg + 829;
  return hombre ? 13.5 * kg + 487 : 10.5 * kg + 596;
}

/** Gasto energético en reposo (kcal/día) con el método elegido. */
export function gastoEnergeticoReposo({ metodo, genero, peso, talla, edad }) {
  const kg = parseFloat(peso);
  const cm = parseFloat(talla);
  const anios = parseFloat(edad);
  if (!(kg > 0) || !(cm > 0) || !(anios >= 0) || !genero) return null;
  const hombre = genero === 'masculino';
  switch (metodo) {
    case 'mifflin':
      return 10 * kg + 6.25 * cm - 5 * anios + (hombre ? 5 : -161);
    case 'schofield':
      return schofield(hombre, kg, cm, anios);
    case 'harrisRevisada':
      return hombre
        ? 88.362 + 13.397 * kg + 4.799 * cm - 5.677 * anios
        : 447.593 + 9.247 * kg + 3.098 * cm - 4.330 * anios;
    case 'harris':
    default:
      return hombre
        ? 66.473 + 13.7516 * kg + 5.0033 * cm - 6.775 * anios
        : 665.0955 + 9.5634 * kg + 1.8496 * cm - 4.6756 * anios;
  }
}

// ================= Preferencias =================
// La última elección se recuerda en este dispositivo para los cálculos nuevos.
const CLAVE_PREFERENCIAS = 'nutriapp-preferencias-formulas';

export const PREFERENCIAS_INICIALES = {
  metodoPesoIdeal: 'imc',
  metodoEnergia: 'harris',
  pesoParaEnergia: 'actual',
  kcalPorKg: '27'
};

export function leerPreferencias() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS) || '{}');
    return { ...PREFERENCIAS_INICIALES, ...guardado };
  } catch {
    return { ...PREFERENCIAS_INICIALES };
  }
}

export function guardarPreferencias(datos) {
  try {
    const { metodoPesoIdeal, metodoEnergia, pesoParaEnergia, kcalPorKg } = datos;
    localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify({ metodoPesoIdeal, metodoEnergia, pesoParaEnergia, kcalPorKg }));
  } catch {
    // sin almacenamiento disponible: no pasa nada
  }
}
