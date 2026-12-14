// src/utils/informePaciente.js
// Informe nutricional del paciente en PDF (carta, vertical): datos, estado actual,
// evaluación por grupo, gráficas de evolución y crecimiento, y tabla de controles.
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  edadEnMeses, edadCorregida, evaluarCrecimiento, tablaReferencia, curvasDE
} from './crecimiento';
import {
  nombreGrupo, clasificarIMCPorEdad, categoriaGestante, gananciaEsperada, semanasGestacion,
  trimestre, ESTADIOS_RENALES, EDEMA, pesoCorregidoEdema
} from './criteriosClinicos';
import { calcularEdad, calcularIMC, formatearFecha, describirCita, diasHasta, hoyISO } from '../components/pacientes/utilidades';
import { describirCalculo, fechaCalculo } from './calculos';

const NUTRICIONISTA = 'Lesly Carolina Ayala Chicas';
const ROSA = [194, 83, 108];
const GRIS = [109, 101, 98];
const GRIS_CLARO = [150, 142, 140];
const MARGEN = 16;

const redondear = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export async function generarInformePaciente({ paciente, controles = [], planes = [], calculos = [] }, { soloDocumento = false } = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const util = ancho - MARGEN * 2;
  let y = MARGEN;

  const nuevaPaginaSiFalta = (espacio) => {
    if (y + espacio > alto - 18) {
      doc.addPage();
      y = MARGEN;
    }
  };

  const titulo = (texto) => {
    nuevaPaginaSiFalta(14);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...ROSA);
    doc.text(texto, MARGEN, y);
    doc.setDrawColor(240, 188, 201);
    doc.setLineWidth(0.4);
    doc.line(MARGEN, y + 1.8, ancho - MARGEN, y + 1.8);
    y += 7;
    doc.setTextColor(...GRIS);
  };

  // Filas "Etiqueta: valor" en dos columnas
  const pares = (lista) => {
    const filas = lista.filter(([, v]) => v != null && v !== '');
    const col = util / 2;
    doc.setFontSize(9.5);
    for (let i = 0; i < filas.length; i += 2) {
      let altoFila = 5.2;
      [filas[i], filas[i + 1]].forEach((par, j) => {
        if (!par) return;
        const [etiqueta, valor] = par;
        const x = MARGEN + j * col;
        doc.setFont('helvetica', 'bold');
        doc.text(`${etiqueta}:`, x, y);
        const anchoEtiqueta = doc.getTextWidth(`${etiqueta}: `);
        doc.setFont('helvetica', 'normal');
        const lineas = doc.splitTextToSize(String(valor), col - anchoEtiqueta - 4);
        doc.text(lineas, x + anchoEtiqueta, y);
        altoFila = Math.max(altoFila, lineas.length * 4.3 + 1);
      });
      y += altoFila;
      nuevaPaginaSiFalta(6);
    }
  };

  const parrafo = (texto, tam = 9.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tam);
    const lineas = doc.splitTextToSize(texto, util);
    nuevaPaginaSiFalta(lineas.length * 4.3 + 2);
    doc.text(lineas, MARGEN, y);
    y += lineas.length * 4.3 + 1.5;
  };

  // ===== Encabezado =====
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...ROSA);
  doc.text('Informe nutricional', MARGEN, y + 5);
  doc.setFontSize(10);
  doc.setTextColor(...GRIS);
  doc.text(NUTRICIONISTA, ancho - MARGEN, y + 1.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Nutricionista', ancho - MARGEN, y + 6, { align: 'right' });
  doc.text(`Fecha: ${formatearFecha(hoyISO())}`, ancho - MARGEN, y + 10.5, { align: 'right' });
  y += 17;

  // ===== Datos del paciente =====
  const edad = calcularEdad(paciente.fechaNacimiento);
  const grupos = paciente.grupos || [];
  const ultimo = controles.at(-1) || null;
  const primero = controles[0] || null;
  titulo('Datos del paciente');
  pares([
    ['Nombre', paciente.nombre],
    ['Edad', edad != null ? `${edad} años${paciente.fechaNacimiento ? ` (nació el ${formatearFecha(paciente.fechaNacimiento)})` : ''}` : ''],
    ['Sexo', paciente.sexo === 'masculino' ? 'Masculino' : paciente.sexo === 'femenino' ? 'Femenino' : ''],
    ['Documento', paciente.documento],
    ['Teléfono', paciente.telefono],
    ['Grupo o condición', grupos.map(nombreGrupo).join(', ')],
    ['Diagnóstico o motivo', paciente.diagnostico],
    ['Próxima cita', paciente.proximaCita && diasHasta(paciente.proximaCita) >= 0 ? describirCita(paciente.proximaCita, paciente.horaCita).replace(/^[^·]*· /, '') : '']
  ]);

  // ===== Estado actual =====
  titulo('Estado actual');
  if (!ultimo) {
    parrafo('Todavía no hay controles registrados.');
  } else {
    const meses = edadEnMeses(paciente.fechaNacimiento, ultimo.fecha);
    const esMenor = meses != null && meses < 229;
    const imc = ultimo.imc ?? calcularIMC(ultimo.peso, ultimo.talla);
    const enEmbarazo = grupos.includes('gestante');
    const clasif = !esMenor && !enEmbarazo && imc != null ? clasificarIMCPorEdad(imc, calcularEdad(paciente.fechaNacimiento, ultimo.fecha)) : null;
    const cambio = primero && primero !== ultimo && primero.peso != null && ultimo.peso != null
      ? redondear(ultimo.peso - primero.peso) : null;
    pares([
      ['Último control', formatearFecha(ultimo.fecha)],
      ['Peso', ultimo.peso != null ? `${ultimo.peso} kg` : ''],
      ['Talla', ultimo.talla != null ? `${ultimo.talla} cm` : ''],
      ['IMC', imc != null ? `${imc} kg/m²${clasif ? ` (${clasif.texto}${clasif.referencia === 'adulto mayor' ? ', adulto mayor' : ''})` : esMenor ? ' (ver IMC para la edad)' : enEmbarazo ? ' (en el embarazo se evalúa la ganancia de peso)' : ''}` : ''],
      ['Cintura', ultimo.cintura != null ? `${ultimo.cintura} cm` : ''],
      ['Cambio de peso', cambio != null ? `${cambio > 0 ? '+' : ''}${cambio} kg desde el ${formatearFecha(primero.fecha)}` : '']
    ]);

    // ===== Crecimiento =====
    if (esMenor && paciente.sexo) {
      const resultados = evaluarCrecimiento({
        sexo: paciente.sexo, meses, peso: ultimo.peso, talla: ultimo.talla, semanasGestacion: paciente.semanasNacimiento
      });
      if (resultados.length) {
        titulo('Crecimiento (patrones OMS / MINSAL)');
        const prematuro = parseFloat(paciente.semanasNacimiento) < 37 && meses < 24;
        if (prematuro) parrafo(`Nació con ${paciente.semanasNacimiento} semanas: se usa la edad corregida (${redondear(edadCorregida(meses, paciente.semanasNacimiento))} meses).`, 9);
        autoTable(doc, {
          startY: y,
          margin: { left: MARGEN, right: MARGEN },
          head: [['Indicador', 'Valor', 'Puntaje Z', 'Clasificación']],
          body: resultados.map(r => [r.nombre, `${r.valor} ${r.unidad}`, `${r.z > 0 ? '+' : ''}${r.z}`, r.clasificacion?.texto || '']),
          styles: { fontSize: 9, textColor: GRIS, cellPadding: 1.8 },
          headStyles: { fillColor: [253, 242, 245], textColor: ROSA, fontStyle: 'bold' },
          theme: 'grid'
        });
        y = doc.lastAutoTable.finalY + 5;

        // Gráficas: el indicador de peso principal y la talla para la edad
        const claves = [resultados.find(r => r.clave === 'pesoTalla' || r.clave === 'imcEdad'), resultados.find(r => r.clave === 'tallaEdad')].filter(Boolean);
        const anchoGraf = (util - 6) / 2;
        nuevaPaginaSiFalta(72);
        claves.forEach((r, i) => {
          dibujarCurva(doc, {
            x: MARGEN + i * (anchoGraf + 6), y, w: anchoGraf, h: 62,
            clave: r.clave, nombre: r.nombre, unidad: r.unidad, sexo: paciente.sexo, mesesRef: meses,
            controles, fechaNacimiento: paciente.fechaNacimiento, semanas: paciente.semanasNacimiento
          });
        });
        y += 70;
      }
    }

    // ===== Embarazo =====
    if (grupos.includes('gestante') && paciente.fum && paciente.pesoPregestacional) {
      titulo('Embarazo');
      const semanas = semanasGestacion(paciente.fum, ultimo.fecha);
      const tallaG = paciente.tallaGestante || ultimo.talla;
      const imcPre = calcularIMC(paciente.pesoPregestacional, tallaG);
      const cat = categoriaGestante(imcPre);
      const ganancia = ultimo.peso != null ? redondear(ultimo.peso - parseFloat(paciente.pesoPregestacional)) : null;
      const esperada = gananciaEsperada(cat, semanas);
      pares([
        ['FUM', formatearFecha(paciente.fum)],
        ['Semanas al último control', semanas != null ? `${Math.floor(semanas)} (${trimestre(semanas)}.º trimestre)` : ''],
        ['Peso pregestacional', `${paciente.pesoPregestacional} kg`],
        ['IMC pregestacional', imcPre != null ? `${imcPre}${cat ? ` (${cat.categoria})` : ''}` : ''],
        ['Ganancia recomendada total', cat ? `${cat.total[0]} a ${cat.total[1]} kg` : ''],
        ['Ganancia actual', ganancia != null ? `${ganancia > 0 ? '+' : ''}${ganancia} kg${esperada ? ` (esperado aprox. ${redondear(esperada[0])} a ${redondear(esperada[1])} kg)` : ''}` : '']
      ]);
    }

    // ===== Renal =====
    if (grupos.includes('renal')) {
      titulo('Paciente renal');
      const estadio = ESTADIOS_RENALES.find(e => e.id === paciente.estadioRenal);
      const edema = EDEMA.find(e => e.id === (paciente.edema || ''));
      const corregido = edema?.id ? pesoCorregidoEdema(ultimo.peso, paciente.edema) : null;
      pares([
        ['Estadio', estadio ? `${estadio.id} (TFG ${estadio.tfg}) · ${estadio.descripcion}` : 'Sin definir'],
        ['Diálisis', paciente.dialisis === 'hemodialisis' ? 'Hemodiálisis' : paciente.dialisis === 'peritoneal' ? 'Diálisis peritoneal' : 'No'],
        ['Diuresis', { mayor1L: 'Más de 1 L al día', menor1L: 'Menos de 1 L al día', anuria: 'Anuria' }[paciente.diuresis] || ''],
        ['Edema', edema?.nombre || ''],
        ['Peso corregido por edema', corregido ? (corregido[0] === corregido[1] ? `${corregido[0]} kg` : `${corregido[0]} a ${corregido[1]} kg`) : '']
      ]);
    }

    // ===== Evolución del peso =====
    const conPeso = controles.filter(c => c.peso != null);
    if (conPeso.length >= 2) {
      nuevaPaginaSiFalta(72); // título y gráfica en la misma página
      titulo('Evolución del peso');
      dibujarEvolucion(doc, { x: MARGEN, y, w: util, h: 52, controles: conPeso });
      y += 58;
    }
  }

  // ===== Requerimientos (último cálculo) =====
  if (calculos.length) {
    const c = calculos[0];
    const r = c.resumen || {};
    titulo('Último cálculo nutricional');
    pares([
      ['Fecha', fechaCalculo(c)],
      ['Resumen', describirCalculo(c)],
      ['Energía', r.kcal ? `${r.kcal} kcal/día` : r.get ? `${r.get} kcal/día` : ''],
      ['Carbohidratos', r.cho != null ? `${r.cho} g` : ''],
      ['Proteínas', r.chon != null ? `${r.chon} g` : ''],
      ['Grasas', r.cooh != null ? `${r.cooh} g` : '']
    ]);
  }

  if (planes.length) {
    titulo('Planes de alimentación');
    planes.slice(0, 6).forEach(p => {
      const fecha = p.creadoEn?.toDate ? p.creadoEn.toDate().toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
      parrafo(`- Plan del ${fecha}${p.tiemposComida?.length ? ` · ${p.tiemposComida.length} tiempos de comida` : ''}${p.datosNutricionales?.get ? ` · ${p.datosNutricionales.get} kcal` : ''}`, 9);
    });
  }

  // ===== Controles =====
  if (controles.length) {
    titulo(`Controles (${controles.length})`);
    autoTable(doc, {
      startY: y,
      margin: { left: MARGEN, right: MARGEN },
      head: [['Fecha', 'Peso (kg)', 'Talla (cm)', 'IMC', 'Cintura (cm)', 'Notas']],
      body: [...controles].reverse().map(c => [
        formatearFecha(c.fecha), c.peso ?? '', c.talla ?? '', c.imc ?? '', c.cintura ?? '', c.notas || ''
      ]),
      styles: { fontSize: 8.5, textColor: GRIS, cellPadding: 1.6 },
      headStyles: { fillColor: [253, 242, 245], textColor: ROSA, fontStyle: 'bold' },
      columnStyles: { 5: { cellWidth: 62 } },
      theme: 'grid'
    });
    y = doc.lastAutoTable.finalY + 5;
  }

  if (paciente.notas) {
    titulo('Notas');
    parrafo(paciente.notas);
  }

  // ===== Firma =====
  nuevaPaginaSiFalta(30);
  y += 10;
  const firmaW = 70;
  const firmaX = ancho - MARGEN - firmaW;
  doc.setDrawColor(...GRIS);
  doc.setLineWidth(0.3);
  doc.line(firmaX, y + 8, firmaX + firmaW, y + 8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(NUTRICIONISTA, firmaX + firmaW / 2, y + 12.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Nutricionista', firmaX + firmaW / 2, y + 16.5, { align: 'center' });

  // Pie de página con número de página
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(...GRIS_CLARO);
    doc.text(`${paciente.nombre} · Informe nutricional · Página ${i} de ${total}`, ancho / 2, alto - 8, { align: 'center' });
  }

  if (soloDocumento) return doc;
  const nombreArchivo = `informe-${(paciente.nombre || 'paciente').trim().replace(/\s+/g, '-')}-${hoyISO()}.pdf`;
  doc.save(nombreArchivo);
  return true;
}

// =================== Gráficas dibujadas a mano ===================

function marco(doc, { x, y, w, h, titulo, espacioDerecha = 2 }) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...GRIS);
  doc.text(titulo, x, y + 3);
  return { x: x + 10, y: y + 8, w: w - 10 - espacioDerecha, h: h - 16 };
}

function pasoRedondo(rango, divisiones) {
  const bruto = rango / divisiones;
  const base = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map(m => m * base).find(p => p >= bruto) || bruto;
}

function ejes(doc, area, xMin, xMax, yMin, yMax, etiquetaX, pasoX = null) {
  doc.setDrawColor(225, 218, 220);
  doc.setLineWidth(0.15);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRIS_CLARO);
  const pasoY = pasoRedondo(yMax - yMin, 5);
  for (let v = Math.ceil(yMin / pasoY) * pasoY; v <= yMax + 1e-9; v += pasoY) {
    const py = area.y + area.h - ((v - yMin) / (yMax - yMin)) * area.h;
    doc.line(area.x, py, area.x + area.w, py);
    doc.text(String(redondear(v, 1)), area.x - 1.5, py + 1, { align: 'right' });
  }
  const paso = pasoX || pasoRedondo(xMax - xMin, 6);
  for (let v = Math.ceil(xMin / paso) * paso; v <= xMax + 1e-9; v += paso) {
    const px = area.x + ((v - xMin) / (xMax - xMin)) * area.w;
    doc.text(String(redondear(v, 1)), px, area.y + area.h + 3.5, { align: 'center' });
  }
  doc.text(etiquetaX, area.x + area.w / 2, area.y + area.h + 7, { align: 'center' });
}

function escala(area, xMin, xMax, yMin, yMax) {
  return (x, yv) => [
    area.x + ((x - xMin) / (xMax - xMin || 1)) * area.w,
    area.y + area.h - ((yv - yMin) / (yMax - yMin || 1)) * area.h
  ];
}

function polilinea(doc, todos) {
  const puntos = todos.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  for (let i = 1; i < puntos.length; i++) {
    doc.line(puntos[i - 1][0], puntos[i - 1][1], puntos[i][0], puntos[i][1]);
  }
}

function dibujarEvolucion(doc, { x, y, w, h, controles }) {
  controles = controles.filter(c => !isNaN(new Date(`${c.fecha}T00:00:00`).getTime()) && Number.isFinite(parseFloat(c.peso)));
  if (controles.length < 2) return;
  const area = marco(doc, { x, y, w, h, titulo: 'Peso (kg) por control' });
  const tiempos = controles.map(c => new Date(`${c.fecha}T00:00:00`).getTime());
  const pesos = controles.map(c => parseFloat(c.peso));
  const tMin = Math.min(...tiempos);
  const tMax = Math.max(...tiempos);
  const margenY = Math.max(1, (Math.max(...pesos) - Math.min(...pesos)) * 0.2);
  const yMin = Math.floor(Math.min(...pesos) - margenY);
  const yMax = Math.ceil(Math.max(...pesos) + margenY);
  // Ejes Y y líneas guía
  doc.setFont('helvetica', 'normal');
  doc.setDrawColor(225, 218, 220);
  doc.setLineWidth(0.15);
  doc.setFontSize(6.5);
  doc.setTextColor(...GRIS_CLARO);
  const pasoY = pasoRedondo(yMax - yMin, 4);
  for (let v = Math.ceil(yMin / pasoY) * pasoY; v <= yMax + 1e-9; v += pasoY) {
    const py = area.y + area.h - ((v - yMin) / (yMax - yMin)) * area.h;
    doc.line(area.x, py, area.x + area.w, py);
    doc.text(String(redondear(v, 1)), area.x - 1.5, py + 1, { align: 'right' });
  }
  const a = escala(area, tMin, tMax, yMin, yMax);
  const puntos = controles.map((c, i) => a(tiempos[i], pesos[i]));
  doc.setDrawColor(...ROSA);
  doc.setLineWidth(0.6);
  polilinea(doc, puntos);
  doc.setFillColor(...ROSA);
  // Etiquetas de fecha: primera, última y algunas intermedias
  const cada = Math.max(1, Math.ceil(controles.length / 7));
  const ultimoIndice = controles.length - 1;
  controles.forEach((c, i) => {
    doc.setFillColor(...ROSA);
    doc.circle(puntos[i][0], puntos[i][1], 0.9, 'F');
    if (i % cada === 0 || i === ultimoIndice) {
      // En los extremos se alinea hacia adentro para que no se salga ni choque con el eje
      const alinear = i === 0 ? 'left' : i === ultimoIndice ? 'right' : 'center';
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...GRIS_CLARO);
      doc.text(formatearFecha(c.fecha), puntos[i][0], area.y + area.h + 3.5, { align: alinear });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...GRIS);
      doc.text(String(pesos[i]), puntos[i][0] + (i === 0 ? 1.2 : 0), puntos[i][1] - 1.8, { align: alinear });
    }
  });
  doc.setFont('helvetica', 'normal');
}

const TEXTO_DE = {
  'z-3': [142, 36, 51], 'z-2': [168, 73, 47], 'z-1': [109, 101, 98], z0: [36, 97, 79],
  z1: [109, 101, 98], z2: [168, 73, 47], z3: [142, 36, 51]
};
const NOMBRE_DE = { 'z-3': '-3', 'z-2': '-2', 'z-1': '-1', z0: '0', z1: '+1', z2: '+2', z3: '+3' };

const COLORES_DE = {
  'z-3': [178, 58, 72], 'z-2': [224, 122, 95], 'z-1': [201, 193, 191], z0: [62, 142, 120],
  z1: [201, 193, 191], z2: [224, 122, 95], z3: [178, 58, 72]
};

function dibujarCurva(doc, { x, y, w, h, clave, nombre, unidad, sexo, mesesRef, controles, fechaNacimiento, semanas }) {
  const tabla = tablaReferencia(clave, sexo, mesesRef);
  if (!tabla) return;
  const porTalla = clave === 'pesoTalla';
  const enAnios = !porTalla && mesesRef >= 60;
  const curvas = curvasDE(tabla).map(f => ({ ...f, x: enAnios ? f.x / 12 : f.x }));

  // Puntos del paciente en la misma escala
  const puntos = controles.map(c => {
    const m = edadEnMeses(fechaNacimiento, c.fecha);
    if (m == null || (m < 60) !== (mesesRef < 60)) return null;
    if (porTalla && (m < 24) !== (mesesRef < 24)) return null;
    const edad = m < 24 ? edadCorregida(m, semanas) : m;
    const r = evaluarCrecimiento({ sexo, meses: m, peso: c.peso, talla: c.talla, semanasGestacion: semanas }).find(v => v.clave === clave);
    if (!r) return null;
    return [porTalla ? parseFloat(c.talla) : enAnios ? edad / 12 : edad, r.valor];
  }).filter(Boolean);

  const xMin = curvas[0].x;
  const xMax = curvas.at(-1).x;
  const valores = curvas.flatMap(f => [f['z-3'], f.z3]).concat(puntos.map(p => p[1]));
  const yMin = Math.floor(Math.min(...valores));
  const yMax = Math.ceil(Math.max(...valores));

  const area = marco(doc, { x, y, w, h, titulo: `${nombre} (${unidad})`, espacioDerecha: 9 });
  ejes(doc, area, xMin, xMax, yMin, yMax, porTalla ? (mesesRef < 24 ? 'Longitud (cm)' : 'Talla (cm)') : enAnios ? 'Edad (años)' : 'Edad (meses)',
    porTalla ? 5 : enAnios ? 2 : (xMax - xMin > 30 ? 6 : 3));
  const a = escala(area, xMin, xMax, yMin, yMax);

  Object.keys(COLORES_DE).forEach(k => {
    doc.setDrawColor(...COLORES_DE[k]);
    doc.setLineWidth(k === 'z0' ? 0.5 : 0.3);
    if (k === 'z-1' || k === 'z1') doc.setLineDashPattern([1, 1], 0);
    polilinea(doc, curvas.map(f => a(f.x, f[k])));
    doc.setLineDashPattern([], 0);
  });

  // Puntaje Z de cada curva a la derecha, separados para que no se encimen
  const SEPARACION = 3.2;
  const etiquetas = Object.keys(COLORES_DE)
    .map(k => ({ k, y: a(curvas.at(-1).x, curvas.at(-1)[k])[1] }))
    .sort((p, q) => p.y - q.y);
  etiquetas.forEach((e, i) => { e.yTexto = i === 0 ? e.y : Math.max(e.y, etiquetas[i - 1].yTexto + SEPARACION); });
  const exceso = etiquetas.at(-1).yTexto - (area.y + area.h + 1.5);
  if (exceso > 0) etiquetas.forEach(e => { e.yTexto -= exceso; });
  const xFin = area.x + area.w;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  etiquetas.forEach(({ k, y: yLinea, yTexto }) => {
    doc.setDrawColor(...COLORES_DE[k]);
    doc.setLineWidth(0.2);
    doc.line(xFin, yLinea, xFin + 1.5, yTexto);
    doc.setTextColor(...TEXTO_DE[k]);
    doc.text(NOMBRE_DE[k], xFin + 2, yTexto + 1);
  });
  doc.setFont('helvetica', 'normal');

  if (puntos.length) {
    const pts = puntos.sort((p, q) => p[0] - q[0]).map(p => a(p[0], p[1]));
    doc.setDrawColor(...ROSA);
    doc.setLineWidth(0.5);
    polilinea(doc, pts);
    pts.forEach(p => { doc.setFillColor(...ROSA); doc.circle(p[0], p[1], 0.9, 'F'); });
    // Valor del paciente sobre cada punto (si son muchos, solo el último)
    const ordenados = [...puntos].sort((p, q) => p[0] - q[0]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    ordenados.forEach((p, i) => {
      if (ordenados.length > 6 && i !== ordenados.length - 1) return;
      const texto = `${p[1]}${unidad === 'kg/m²' ? '' : ` ${unidad}`}`;
      const [px, py] = pts[i];
      // Fondo blanco detrás del número para que se lea sobre las líneas
      const ancho = doc.getTextWidth(texto) + 1.4;
      doc.setFillColor(255, 255, 255);
      doc.rect(px - ancho / 2, py - 5.3, ancho, 3.3, 'F');
      doc.setTextColor(...ROSA);
      doc.text(texto, px, py - 2.8, { align: 'center' });
    });
    doc.setFont('helvetica', 'normal');
  }
}
