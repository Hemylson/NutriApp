// src/utils/calculos.js
// Historial de la calculadora nutricional (colección "calculos").
import { collection, doc, setDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { db, ESPACIO_ID, esperarEscritura } from '../firebase/config';
import { limpiarParaFirestore } from './planes';

export const rutaCalculos = (idUsuario = ESPACIO_ID) => collection(db, 'usuarios', idUsuario, 'calculos');

/**
 * Guarda (o actualiza, si se pasa idExistente) un cálculo en el historial.
 * Devuelve el id del cálculo.
 */
export async function guardarCalculo({ formData, nombrePaciente, totales, idExistente = null, idUsuario = ESPACIO_ID }) {
  const ref = idExistente ? doc(rutaCalculos(idUsuario), idExistente) : doc(rutaCalculos(idUsuario));
  const { idCalculo, ...datos } = formData || {};
  const registro = {
    idPaciente: formData?.idPaciente || null,
    nombrePaciente: (nombrePaciente || formData?.nombrePaciente || '').trim() || null,
    resumen: limpiarParaFirestore({
      genero: formData?.genero || '',
      edad: formData?.edad || '',
      peso: formData?.peso || '',
      talla: formData?.talla || '',
      imc: formData?.imc || '',
      get: formData?.get || '',
      kcal: totales ? Math.round(totales.totalKcal || 0) : null,
      cho: totales ? Math.round(totales.totalCho || 0) : null,
      chon: totales ? Math.round(totales.totalChon || 0) : null,
      cooh: totales ? Math.round(totales.totalCooh || 0) : null
    }),
    formData: limpiarParaFirestore({ ...datos, nombrePaciente: nombrePaciente || datos.nombrePaciente || '' }),
    actualizadoEn: Timestamp.now()
  };
  if (!idExistente) registro.creadoEn = Timestamp.now();
  await esperarEscritura(setDoc(ref, registro, { merge: true }));
  return ref.id;
}

export const eliminarCalculo = (id, idUsuario = ESPACIO_ID) =>
  esperarEscritura(deleteDoc(doc(rutaCalculos(idUsuario), id)));

/** Texto corto para mostrar un cálculo en una lista. */
export const describirCalculo = (calculo) => {
  const r = calculo.resumen || {};
  return [
    r.kcal ? `${r.kcal} kcal` : r.get ? `GET ${r.get} kcal` : null,
    r.peso ? `${r.peso} kg` : null,
    r.talla ? `${r.talla} cm` : null,
    r.imc ? `IMC ${r.imc}` : null
  ].filter(Boolean).join(' · ');
};

export const fechaCalculo = (calculo) =>
  calculo.creadoEn?.toDate
    ? calculo.creadoEn.toDate().toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
