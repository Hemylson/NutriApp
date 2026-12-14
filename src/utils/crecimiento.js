// src/utils/crecimiento.js
// Evaluación del crecimiento infantil con los patrones de la OMS
// (los mismos de las gráficas del MINSAL de El Salvador).
// El cálculo replica el de los programas oficiales de la OMS (anthro / anthroplus).
import { OMS_0A5, OMS_5A19 } from './curvasOMS';

const DIAS_POR_MES = 30.4375;

/** Edad en meses (con decimales) entre la fecha de nacimiento y la fecha del control. */
export function edadEnMeses(fechaNacimiento, fechaControl = new Date()) {
  if (!fechaNacimiento) return null;
  const nacimiento = new Date(`${String(fechaNacimiento).slice(0, 10)}T00:00:00`);
  const control = fechaControl instanceof Date
    ? fechaControl
    : new Date(`${String(fechaControl).slice(0, 10)}T00:00:00`);
  if (isNaN(nacimiento) || isNaN(control)) return null;
  const dias = Math.round((control - nacimiento) / 86400000);
  return dias < 0 ? null : dias / DIAS_POR_MES;
}

/**
 * Edad corregida para prematuros (nacidos antes de las 37 semanas):
 * se restan las semanas que faltaron para llegar a 40. Se usa hasta los 24 meses.
 */
export function edadCorregida(meses, semanasGestacion) {
  const semanas = parseFloat(semanasGestacion);
  if (meses == null || !semanas || semanas >= 37) return meses;
  const corregida = meses - ((40 - semanas) * 7) / DIAS_POR_MES;
  if (meses >= 24) return meses;
  return Math.max(0, corregida);
}

/** Interpola L, M y S de una tabla [x, L, M, S] ordenada por x. */
function lmsEn(tabla, x) {
  if (!tabla?.length || x == null) return null;
  if (x < tabla[0][0] || x > tabla[tabla.length - 1][0]) return null;
  let i = 0;
  while (i < tabla.length - 1 && tabla[i + 1][0] <= x) i++;
  const a = tabla[i];
  const b = tabla[Math.min(i + 1, tabla.length - 1)];
  const t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t);
}

/** Valor de la medida que corresponde a un puntaje Z dado. */
export const valorParaZ = ([L, M, S], z) =>
  L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);

/**
 * Puntaje Z con el método LMS. Si "ajustado", aplica la corrección de la OMS
 * para valores más allá de ±3 (peso, peso/talla e IMC; no se usa en talla).
 */
export function puntajeZ(y, lms, ajustado = true) {
  if (!lms || !(y > 0)) return null;
  const [L, M, S] = lms;
  let z = L === 0 ? Math.log(y / M) / S : (Math.pow(y / M, L) - 1) / (S * L);
  if (ajustado && Math.abs(z) > 3) {
    if (z > 3) {
      const sd3 = valorParaZ(lms, 3);
      z = 3 + (y - sd3) / (sd3 - valorParaZ(lms, 2));
    } else {
      const sd3 = valorParaZ(lms, -3);
      z = -3 + (y - sd3) / (valorParaZ(lms, -2) - sd3);
    }
  }
  return Math.round(z * 100) / 100;
}

// ============ Clasificaciones ============
// 5 a 19 años: tablas de las gráficas del MINSAL (OMS 2007).
// 0 a 5 años: clasificación de la OMS (pendiente confirmar con las gráficas MINSAL de 0 a 5 años).

const entre = (z, cortes) => cortes.find(c => c.desde == null || z > c.desde || (c.incluye && z >= c.desde));

export const CLASIFICACIONES = {
  imc5a19: [
    { desde: 2, texto: 'Obesidad', nivel: 'alto2' },
    { desde: 1, texto: 'Sobrepeso', nivel: 'alto1' },
    { desde: -2, incluye: true, texto: 'Normal', nivel: 'normal' },
    { desde: -3, incluye: true, texto: 'Desnutrición o delgadez', nivel: 'bajo1' },
    { desde: null, texto: 'Desnutrición severa o delgadez severa', nivel: 'bajo2' }
  ],
  talla5a19: [
    { desde: 3, texto: 'Talla alta', nivel: 'alto1' },
    { desde: -2, incluye: true, texto: 'Talla normal', nivel: 'normal' },
    { desde: -3, incluye: true, texto: 'Retardo en talla', nivel: 'bajo1' },
    { desde: null, texto: 'Retardo severo en talla', nivel: 'bajo2' }
  ],
  pesoEdad5a10: [
    { desde: 1, texto: 'Revisar con IMC para la edad', nivel: 'alto1' },
    { desde: -2, incluye: true, texto: 'Peso normal para la edad', nivel: 'normal' },
    { desde: -3, incluye: true, texto: 'Bajo peso', nivel: 'bajo1' },
    { desde: null, texto: 'Bajo peso severo', nivel: 'bajo2' }
  ],
  pesoTalla0a5: [
    { desde: 3, texto: 'Obesidad', nivel: 'alto2' },
    { desde: 2, texto: 'Sobrepeso', nivel: 'alto1' },
    { desde: 1, texto: 'Posible riesgo de sobrepeso', nivel: 'alerta' },
    { desde: -2, incluye: true, texto: 'Normal', nivel: 'normal' },
    { desde: -3, incluye: true, texto: 'Desnutrición aguda moderada', nivel: 'bajo1' },
    { desde: null, texto: 'Desnutrición aguda severa', nivel: 'bajo2' }
  ],
  talla0a5: [
    { desde: 3, texto: 'Talla alta', nivel: 'alto1' },
    { desde: -2, incluye: true, texto: 'Talla normal', nivel: 'normal' },
    { desde: -3, incluye: true, texto: 'Talla baja', nivel: 'bajo1' },
    { desde: null, texto: 'Talla baja severa', nivel: 'bajo2' }
  ],
  pesoEdad0a5: [
    { desde: 1, texto: 'Revisar con peso para la talla', nivel: 'alerta' },
    { desde: -2, incluye: true, texto: 'Peso normal para la edad', nivel: 'normal' },
    { desde: -3, incluye: true, texto: 'Bajo peso', nivel: 'bajo1' },
    { desde: null, texto: 'Bajo peso severo', nivel: 'bajo2' }
  ]
};

export const clasificar = (z, tipo) => (z == null ? null : entre(z, CLASIFICACIONES[tipo]));

// ============ Evaluación completa ============

/**
 * Evalúa un control de un niño o adolescente (0 a 19 años).
 * @param {object} p { sexo, meses, peso, talla, semanasGestacion }
 * Devuelve la lista de indicadores que aplican a la edad, con z y clasificación.
 */
export function evaluarCrecimiento({ sexo, meses, peso, talla, semanasGestacion }) {
  if (!sexo || meses == null || meses >= 229) return [];
  const edad = meses < 24 ? edadCorregida(meses, semanasGestacion) : meses;
  const kg = parseFloat(peso);
  const cm = parseFloat(talla);
  const imc = kg > 0 && cm > 0 ? kg / Math.pow(cm / 100, 2) : null;
  const res = [];
  const agregar = (clave, nombre, valor, unidad, tabla, x, ajustado, tipo) => {
    const lms = lmsEn(tabla, x);
    const z = puntajeZ(valor, lms, ajustado);
    if (z == null) return;
    res.push({ clave, nombre, valor: Math.round(valor * 10) / 10, unidad, z, clasificacion: clasificar(z, tipo) });
  };

  if (edad < 60) {
    const tablaPT = edad < 24 ? OMS_0A5.pesoLongitud[sexo] : OMS_0A5.pesoTalla[sexo];
    agregar('pesoTalla', edad < 24 ? 'Peso para la longitud' : 'Peso para la talla', kg, 'kg', tablaPT, cm, true, 'pesoTalla0a5');
    agregar('tallaEdad', edad < 24 ? 'Longitud para la edad' : 'Talla para la edad', cm, 'cm', OMS_0A5.tallaEdad[sexo], edad, false, 'talla0a5');
    agregar('pesoEdad', 'Peso para la edad', kg, 'kg', OMS_0A5.pesoEdad[sexo], edad, true, 'pesoEdad0a5');
    if (imc) agregar('imcEdad', 'IMC para la edad', imc, 'kg/m²', OMS_0A5.imcEdad[sexo], edad, true, 'pesoTalla0a5');
  } else {
    if (imc) agregar('imcEdad', 'IMC para la edad', imc, 'kg/m²', OMS_5A19.imcEdad[sexo], edad, true, 'imc5a19');
    agregar('tallaEdad', 'Talla para la edad', cm, 'cm', OMS_5A19.tallaEdad[sexo], edad, false, 'talla5a19');
    if (edad < 121) agregar('pesoEdad', 'Peso para la edad', kg, 'kg', OMS_5A19.pesoEdad[sexo], edad, true, 'pesoEdad5a10');
  }
  return res;
}

/** Tabla de referencia del indicador para dibujar la gráfica (según la edad del paciente). */
export function tablaReferencia(clave, sexo, meses) {
  const menor5 = meses < 60;
  if (clave === 'pesoTalla') return meses < 24 ? OMS_0A5.pesoLongitud[sexo] : OMS_0A5.pesoTalla[sexo];
  const fuente = menor5 ? OMS_0A5 : OMS_5A19;
  return fuente[clave]?.[sexo] || null;
}

/** Curvas -3, -2, -1, 0, +1, +2, +3 para una tabla [x, L, M, S]. */
export function curvasDE(tabla) {
  return (tabla || []).map(([x, L, M, S]) => {
    const fila = { x };
    [-3, -2, -1, 0, 1, 2, 3].forEach(z => { fila[`z${z}`] = Math.round(valorParaZ([L, M, S], z) * 100) / 100; });
    return fila;
  });
}

/** ¿El paciente es menor de 19 años en la fecha indicada? */
export const esPediatrico = (fechaNacimiento, fecha = new Date()) => {
  const m = edadEnMeses(fechaNacimiento, fecha);
  return m != null && m < 229;
};
