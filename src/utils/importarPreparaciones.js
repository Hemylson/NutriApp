// src/utils/importarPreparaciones.js
// Lee un archivo de preparaciones (.json, .csv o .xlsx), lo convierte al formato
// del formulario de preparaciones y marca qué filas tienen errores o avisos.
import { METODOS_COCCION, UNIDADES_PREDEFINIDAS } from './constantes';

export const CLAVES_INTERCAMBIO = [
  'lecheDescremada', 'lecheSemidescremada', 'lecheEntera', 'vegetales', 'frutas',
  'panesCereales', 'proteinasMagras', 'proteinasSemimagras', 'grasas'
];

const sinAcentos = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '');
const normalizar = (t = '') => sinAcentos(t).toLowerCase().replace(/[_\s]+/g, ' ').trim();

// ===== Columnas del Excel / CSV =====
const COLUMNAS = {
  nombre: ['nombre de la preparacion', 'nombre preparacion', 'nombre', 'preparacion'],
  intercambios: ['intercambios', 'intercambio'],
  metodo: ['metodo de coccion', 'metodos de coccion', 'metodo', 'coccion'],
  ingredientes: ['ingredientes', 'ingrediente']
};
const OBLIGATORIAS = ['nombre', 'intercambios', 'ingredientes'];
export const NOMBRES_COLUMNAS = {
  nombre: 'Nombre_de_la_preparacion',
  intercambios: 'Intercambios',
  metodo: 'Metodo_de_coccion',
  ingredientes: 'Ingredientes'
};

// ===== Grupos de intercambio =====
const GRUPOS = [
  [['leche descremada', 'leche d', 'ld'], 'lecheDescremada'],
  [['leche semidescremada', 'leche sdc', 'leche sd', 'leche s', 'ls', 'lsd'], 'lecheSemidescremada'],
  [['leche entera', 'leche e', 'le'], 'lecheEntera'],
  [['vegetal', 'vegetales', 'vegetal sa', 'vegetales sa', 'verdura', 'verduras', 'v', 'vg'], 'vegetales'],
  [['fruta', 'frutas', 'f'], 'frutas'],
  [['almidon', 'almidones', 'almidon (cho)', 'almidones (cho)', 'cereal', 'cereales', 'panes y cereales', 'pc', 'pyc'], 'panesCereales'],
  [['pm', 'carne magra', 'carnes magras', 'proteina magra', 'proteinas magras', 'cm'], 'proteinasMagras'],
  [['psm', 'ps', 'carne semimagra', 'carnes semimagras', 'proteina semimagra', 'proteinas semimagras', 'csm'], 'proteinasSemimagras'],
  [['grasa', 'grasas', 'g'], 'grasas']
];
const MAPA_GRUPOS = new Map(GRUPOS.flatMap(([nombres, clave]) => nombres.map(n => [n, clave])));
// Grupos que la app no tiene: se anotan en las notas de la preparación
const GRUPOS_EN_NOTAS = { 'otros cho': 'Otros CHO', 'miscelaneo': 'Misceláneo', 'miscelaneos': 'Misceláneo', 'suplemento': 'Suplemento', 'suplementos': 'Suplemento' };

// ===== Métodos de cocción (texto del archivo -> método de la app) =====
const METODOS = [
  ['estrellado', 'Frito'], ['frito', 'Frito'], ['parrilla', 'A la parrilla'], ['plancha', 'A la plancha'],
  ['al horno', 'Al horno'], ['horneado', 'Horneado'], ['vapor', 'Al vapor'],
  ['salteado', 'Salteado'], ['revuelto', 'Salteado'], ['sarten', 'Salteado'], ['waflera', 'Salteado'],
  ['asado', 'Asado'], ['asada', 'Asado'], ['guisado', 'Guisado'],
  ['sancochado', 'Hervido'], ['hervido', 'Hervido'], ['cocido', 'Hervido'], ['sopa', 'Hervido'], ['caldo', 'Hervido']
];
const metodoDeTexto = (texto = '') => {
  const exacto = METODOS_COCCION.find(m => normalizar(m) === normalizar(texto));
  if (exacto) return exacto;
  for (const parte of String(texto).split(';')) {
    const p = normalizar(parte);
    const encontrado = METODOS.find(([clave]) => p.includes(clave));
    if (encontrado) return encontrado[1];
  }
  return '';
};

// ===== Cantidades =====
const NUMERO = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s+(.*)$/;
const leerCantidad = (t) => {
  t = t.trim();
  const mixto = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixto) return Number(mixto[1]) + Number(mixto[2]) / Number(mixto[3]);
  const fraccion = t.match(/^(\d+)\/(\d+)$/);
  if (fraccion) return Number(fraccion[1]) / Number(fraccion[2]);
  return Number(t.replace(',', '.'));
};
const redondear = (n) => Math.round(n * 10000) / 10000;

// ===== Ingredientes =====
const UNIDADES = [
  ['tazas?|tz', 'taza'],
  ['cucharaditas?|cditas?|cdtas?', 'cucharadita'],
  ['cucharadas?|cdas?', 'cucharada'],
  ['onzas?|onz|oz', 'oz'],
  ['gramos?|g', 'g'],
  ['kilogramos?|kg', 'kg'],
  ['mililitros?|ml', 'ml'],
  ['litros?|l', 'l'],
  ['libras?|lb', 'lb'],
  ['pizcas?', 'pizca'],
  ['unidad(?:es)?|unid', 'unidad']
];
const VALORES_UNIDAD = new Set(UNIDADES_PREDEFINIDAS.map(u => u.valor));

function leerIngrediente(texto) {
  const limpio = texto.trim().replace(/\.$/, '');
  const m = limpio.match(NUMERO);
  if (!m) return null;
  const cantidad = leerCantidad(m[1]);
  const resto = m[2].replace(/^de\s+/i, '');
  for (const [patron, unidad] of UNIDADES) {
    const mu = resto.match(new RegExp(`^(?:${patron})\\.?\\s+(\\([^)]*\\)\\s+)?(?:de\\s+)?(.*)$`, 'i'));
    if (mu) {
      let alimento = mu[2];
      if (mu[1]) alimento = `${alimento} ${mu[1].trim()}`;
      return { cantidad: redondear(cantidad), unidad, alimento: alimento.trim() };
    }
  }
  // Sin unidad reconocida: "1 huevo entero", "1 lasca de queso" -> unidad
  return { cantidad: redondear(cantidad), unidad: 'unidad', alimento: resto.trim() };
}

/** Convierte el texto de ingredientes ("1/2 taza de frijoles; 1 huevo") en la lista de la app. */
function leerIngredientes(texto, avisos, errores, forzar) {
  const lista = [];
  String(texto || '').split(/[;\n]/).map(t => t.trim()).filter(Boolean).forEach(parte => {
    const ing = leerIngrediente(parte);
    if (ing) { lista.push(ing); return; }

    // "Café con 1 cdita de azúcar" -> café + azúcar
    const con = parte.match(/^(.+?)\s+con\s+(\d.*)$/i);
    if (con && leerIngrediente(con[2])) {
      lista.push({ cantidad: 1, unidad: 'unidad', alimento: con[1].trim() });
      lista.push(leerIngrediente(con[2]));
      avisos.push(`"${parte}": se separó en 1 unidad de ${con[1].trim()} y ${con[2].trim()}.`);
      return;
    }
    // "Casamiento: 1/2 taza de frijoles y 1/3 taza de arroz"
    const dosPuntos = parte.match(/^([^:]+):\s*(.+)$/);
    if (dosPuntos) {
      const partes = dosPuntos[2].split(/\s+y\s+|,\s*/).map(leerIngrediente);
      if (partes.length && partes.every(Boolean)) {
        partes.forEach(p => lista.push({ ...p, alimento: `${p.alimento} (${dosPuntos[1].trim().toLowerCase()})` }));
        return;
      }
    }
    errores.push(`Ingrediente sin cantidad: "${parte}". Debe empezar con un número, por ejemplo "1 taza de arroz".`);
    if (forzar) lista.push({ cantidad: 1, unidad: 'unidad', alimento: parte });
  });
  return lista;
}

/** Convierte el texto de intercambios ("1 Vegetal; 2 Almidones; 1 PSM") en el objeto de la app. */
function leerIntercambios(texto, avisos, errores, notas) {
  const intercambios = Object.fromEntries(CLAVES_INTERCAMBIO.map(k => [k, 0]));
  const original = String(texto || '').trim();
  if (!original) {
    errores.push('No tiene intercambios.');
    return intercambios;
  }
  if (/^dia total/i.test(sinAcentos(original)) || /no especificad/i.test(original)) {
    errores.push(`Intercambios no válidos para una preparación: "${original}". Deben ser los de esta preparación, no del día completo.`);
    notas.push(`Intercambios en el archivo: ${original}`);
    return intercambios;
  }
  const fuera = [];
  original.split(/[;\n]/).map(t => t.trim()).filter(Boolean).forEach(parte => {
    const m = parte.match(NUMERO);
    if (!m) { errores.push(`Intercambio sin cantidad: "${parte}". Ejemplo correcto: "2 Almidones".`); return; }
    const cantidad = leerCantidad(m[1]);
    const grupo = normalizar(m[2]).replace(/\s*:$/, '');
    if (MAPA_GRUPOS.has(grupo)) {
      intercambios[MAPA_GRUPOS.get(grupo)] = redondear(intercambios[MAPA_GRUPOS.get(grupo)] + cantidad);
    } else if (GRUPOS_EN_NOTAS[grupo]) {
      fuera.push(`${m[1]} ${GRUPOS_EN_NOTAS[grupo]}`);
    } else {
      errores.push(`Grupo de intercambio desconocido: "${m[2]}".`);
    }
  });
  if (fuera.length) {
    avisos.push(`La app no tiene el grupo ${fuera.join(', ')}: queda escrito en las notas.`);
    notas.push(`Otros intercambios: ${fuera.join(', ')}`);
  }
  if (!errores.length && CLAVES_INTERCAMBIO.every(k => !intercambios[k])) errores.push('Todos los intercambios quedaron en 0.');
  return intercambios;
}

/** Fila de Excel/CSV ya separada en campos -> { prep, errores, avisos } */
function convertirFila(campos, forzar) {
  const errores = [];
  const avisos = [];
  const notas = [];
  const nombre = String(campos.nombre || '').trim();
  const metodoTexto = String(campos.metodo || '').trim();
  const metodoCoccion = metodoDeTexto(metodoTexto);
  if (metodoTexto) {
    notas.push(`Cocción: ${metodoTexto}`);
    if (!metodoCoccion) avisos.push(`Método "${metodoTexto}" no está en la lista de la app: queda sin método (el texto va en las notas).`);
  }
  const intercambios = leerIntercambios(campos.intercambios, avisos, errores, notas);
  const ingredientes = leerIngredientes(campos.ingredientes, avisos, errores, forzar);
  if (!ingredientes.length && !errores.some(e => e.startsWith('Ingrediente'))) errores.push('No tiene ingredientes.');
  return {
    prep: {
      nombre,
      metodoCoccion,
      ingredientes,
      intercambios,
      notas: notas.length ? `${notas.join('. ')}.` : '',
      acompanamiento: ''
    },
    errores,
    avisos
  };
}

// ===== Lectura de archivos =====
function separarCSV(texto) {
  const primera = texto.split(/\r?\n/)[0] || '';
  const contar = (c) => primera.split('"').filter((_, i) => i % 2 === 0).join('').split(c).length - 1;
  const separador = [';', ',', '\t'].sort((a, b) => contar(b) - contar(a))[0];
  const filas = [];
  let fila = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === separador) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

async function leerTextoArchivo(archivo) {
  const bytes = await archivo.arrayBuffer();
  let texto = new TextDecoder('utf-8').decode(bytes);
  // Excel en español suele guardar el CSV en Windows-1252
  if (texto.includes('�')) texto = new TextDecoder('windows-1252').decode(bytes);
  return texto.replace(/^﻿/, '');
}

/** Tabla (primera fila = encabezados) -> lista de campos por fila */
function camposDeTabla(tabla) {
  const filas = tabla.filter(f => f.some(c => String(c ?? '').trim() !== ''));
  if (!filas.length) throw new Error('El archivo está vacío.');
  const encabezados = filas[0].map(c => normalizar(c));
  const indices = {};
  Object.entries(COLUMNAS).forEach(([clave, nombres]) => {
    const i = encabezados.findIndex(e => nombres.includes(e));
    if (i >= 0) indices[clave] = i;
  });
  const faltan = OBLIGATORIAS.filter(c => indices[c] === undefined);
  if (faltan.length) {
    throw new Error(`Faltan columnas en la primera fila: ${faltan.map(c => NOMBRES_COLUMNAS[c]).join(', ')}. Encabezados encontrados: ${filas[0].filter(Boolean).join(', ') || 'ninguno'}.`);
  }
  return filas.slice(1).map((f, n) => ({
    numeroFila: n + 2,
    nombre: f[indices.nombre],
    intercambios: f[indices.intercambios],
    metodo: indices.metodo !== undefined ? f[indices.metodo] : '',
    ingredientes: f[indices.ingredientes]
  }));
}

/** Preparación del archivo .json (ya con el formato de la app) -> { prep, errores, avisos } */
function revisarJSON(p) {
  const errores = [];
  const avisos = [];
  if (!p || typeof p !== 'object') return { prep: { nombre: '' }, errores: ['No es una preparación.'], avisos };
  const nombre = String(p.nombre || '').trim();
  const ingredientes = Array.isArray(p.ingredientes) ? p.ingredientes.map(i => ({
    cantidad: Number(i?.cantidad),
    unidad: String(i?.unidad || 'unidad'),
    alimento: String(i?.alimento || '').trim()
  })).filter(i => i.alimento) : [];
  if (!ingredientes.length) errores.push('No tiene ingredientes.');
  ingredientes.forEach(i => {
    if (!(i.cantidad > 0)) errores.push(`Ingrediente sin cantidad válida: "${i.alimento}".`);
    if (!VALORES_UNIDAD.has(i.unidad)) avisos.push(`Unidad "${i.unidad}" no está en la lista de la app.`);
  });
  const intercambios = Object.fromEntries(CLAVES_INTERCAMBIO.map(k => [k, Number(p.intercambios?.[k]) || 0]));
  if (CLAVES_INTERCAMBIO.every(k => !intercambios[k])) errores.push('Todos los intercambios están en 0.');
  const metodoCoccion = p.metodoCoccion ? metodoDeTexto(p.metodoCoccion) : '';
  if (p.metodoCoccion && !metodoCoccion) avisos.push(`Método "${p.metodoCoccion}" no está en la lista de la app.`);
  return {
    prep: {
      nombre,
      metodoCoccion,
      ingredientes: ingredientes.map(i => ({ ...i, cantidad: i.cantidad > 0 ? i.cantidad : 1 })),
      intercambios,
      notas: String(p.notas || ''),
      acompanamiento: String(p.acompanamiento || '')
    },
    errores,
    avisos
  };
}

/**
 * Lee el archivo y devuelve [{ numeroFila, prep, errores, avisos }].
 * Las filas sin nombre se descartan siempre. Si el archivo no se puede leer
 * (formato o columnas), lanza un Error con la explicación.
 */
export async function leerArchivoPreparaciones(archivo) {
  const nombreArchivo = archivo.name.toLowerCase();
  let resultado;

  if (nombreArchivo.endsWith('.json')) {
    let datos;
    try {
      datos = JSON.parse(await leerTextoArchivo(archivo));
    } catch {
      throw new Error('El archivo .json está dañado o no es un JSON válido.');
    }
    if (!Array.isArray(datos)) throw new Error('El archivo .json debe ser una lista de preparaciones.');
    resultado = datos.map((p, i) => ({ numeroFila: i + 1, ...revisarJSON(p) }));
  } else if (nombreArchivo.endsWith('.csv') || nombreArchivo.endsWith('.xlsx')) {
    let tabla;
    if (nombreArchivo.endsWith('.csv')) {
      tabla = separarCSV(await leerTextoArchivo(archivo));
    } else {
      const { readSheet } = await import('read-excel-file/universal-single-thread');
      try {
        tabla = await readSheet(archivo);
      } catch {
        throw new Error('No se pudo leer el Excel. Debe ser un archivo .xlsx (Excel 2007 o más nuevo).');
      }
    }
    resultado = camposDeTabla(tabla).map(campos => ({
      numeroFila: campos.numeroFila,
      campos,
      ...convertirFila(campos, false)
    }));
  } else {
    throw new Error('Tipo de archivo no admitido. Usa .json, .csv o .xlsx.');
  }

  resultado = resultado.filter(r => r.prep.nombre);
  if (!resultado.length) throw new Error('El archivo no tiene preparaciones con nombre.');

  // Nombres repetidos dentro del mismo archivo: "(2)", "(3)"...
  const vistos = new Map();
  resultado.forEach(r => {
    const clave = normalizar(r.prep.nombre);
    const n = (vistos.get(clave) || 0) + 1;
    vistos.set(clave, n);
    if (n > 1) {
      r.avisos.push(`Nombre repetido en el archivo: se guarda como "${r.prep.nombre} (${n})".`);
      r.prep.nombre = `${r.prep.nombre} (${n})`;
    }
  });
  return resultado;
}

/** Versión "forzada" de una fila con errores: guarda lo que se pueda leer. */
export function forzarFila(fila) {
  if (!fila.campos) return fila.prep; // .json: ya viene con cantidades corregidas
  const { prep } = convertirFila(fila.campos, true);
  return { ...prep, nombre: fila.prep.nombre };
}

export const normalizarNombre = normalizar;
