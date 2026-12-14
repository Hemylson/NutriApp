// src/components/pacientes/utilidades.js

/** Fecha de hoy en formato AAAA-MM-DD (hora local) */
export function hoyISO() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Edad en años cumplidos a partir de una fecha AAAA-MM-DD */
export function calcularEdad(fechaNacimiento, referencia = hoyISO()) {
  if (!fechaNacimiento) return null;
  const [an, mn, dn] = fechaNacimiento.split('-').map(Number);
  const [ar, mr, dr] = referencia.split('-').map(Number);
  let edad = ar - an;
  if (mr < mn || (mr === mn && dr < dn)) edad -= 1;
  return edad >= 0 ? edad : null;
}

/** IMC con un decimal, o null si faltan datos */
export function calcularIMC(pesoKg, tallaCm) {
  const peso = parseFloat(pesoKg);
  const talla = parseFloat(tallaCm);
  if (!(peso > 0) || !(talla > 0)) return null;
  const metros = talla / 100;
  return Math.round((peso / (metros * metros)) * 10) / 10;
}

/** Clasificación del IMC en adultos (OMS) */
export function clasificarIMC(imc) {
  if (imc == null) return '';
  if (imc < 18.5) return 'Bajo peso';
  if (imc < 25) return 'Peso normal';
  if (imc < 30) return 'Sobrepeso';
  if (imc < 35) return 'Obesidad grado I';
  if (imc < 40) return 'Obesidad grado II';
  return 'Obesidad grado III';
}

/** 2026-03-05 -> 5 mar 2026 */
export function formatearFecha(fechaISO) {
  if (!fechaISO) return '';
  const [a, m, d] = fechaISO.split('-').map(Number);
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d} ${meses[m - 1]} ${a}`;
}

/** Control más reciente de una lista (por fecha y luego por momento de registro) */
export function controlMasReciente(controles) {
  if (!controles.length) return null;
  return [...controles].sort(compararControles).at(-1);
}

/** Orden ascendente de controles */
export function compararControles(a, b) {
  if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
  return (a.creadoEn?.toMillis?.() || 0) - (b.creadoEn?.toMillis?.() || 0);
}

/** Resumen del control que se guarda en la ficha del paciente para la lista */
export function resumenControl(control) {
  if (!control) return null;
  return {
    fecha: control.fecha,
    peso: control.peso ?? null,
    talla: control.talla ?? null,
    imc: control.imc ?? null
  };
}

/** Días entre hoy y una fecha AAAA-MM-DD (negativo si ya pasó). */
export function diasHasta(fechaISO, desde = hoyISO()) {
  if (!fechaISO) return null;
  const a = new Date(`${desde}T00:00:00`);
  const b = new Date(`${fechaISO}T00:00:00`);
  return Math.round((b - a) / 86400000);
}

/** Texto corto de una cita: "Hoy · 10:30", "Mañana", "En 5 días", "Pasó hace 2 días". */
export function describirCita(fechaISO, hora = '') {
  const dias = diasHasta(fechaISO);
  if (dias == null) return '';
  const cuando = dias === 0 ? 'Hoy'
    : dias === 1 ? 'Mañana'
    : dias > 1 ? `En ${dias} días`
    : dias === -1 ? 'Fue ayer'
    : `Fue hace ${-dias} días`;
  return `${cuando} · ${formatearFecha(fechaISO)}${hora ? ` · ${hora}` : ''}`;
}
