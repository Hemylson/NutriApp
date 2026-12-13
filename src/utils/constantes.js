// src/utils/constantes.js

/**
 * Unidades de medida predefinidas para ingredientes
 */
export const UNIDADES_PREDEFINIDAS = [
  { valor: 'g', etiqueta: 'Gramos (g)' },
  { valor: 'kg', etiqueta: 'Kilogramos (kg)' },
  { valor: 'ml', etiqueta: 'Mililitros (ml)' },
  { valor: 'l', etiqueta: 'Litros (l)' },
  { valor: 'oz', etiqueta: 'Onzas (oz)' },
  { valor: 'lb', etiqueta: 'Libras (lb)' },
  { valor: 'taza', etiqueta: 'Taza' },
  { valor: 'cucharada', etiqueta: 'Cucharada' },
  { valor: 'cucharadita', etiqueta: 'Cucharadita' },
  { valor: 'pizca', etiqueta: 'Pizca' },
  { valor: 'unidad', etiqueta: 'Unidad' }
];

/**
 * Métodos de cocción disponibles
 */
export const METODOS_COCCION = [
  'Al vapor',
  'Hervido',
  'A la plancha',
  'Al horno',
  'Frito',
  'Salteado',
  'Asado',
  'Guisado',
  'A la parrilla',
  'Horneado'
];

/**
 * Tiempos de comida para planes nutricionales
 */
export const TIEMPOS_COMIDA = [
  'Desayuno',
  'Refrigerio AM',
  'Almuerzo',
  'Refrigerio PM',
  'Cena'
];

/**
 * Tipos de intercambios nutricionales con sus colores
 */
export const INTERCAMBIOS_NUTRICIONALES = [
  { 
    id: 'lecheDescremada',
    nombre: 'Leche descremada',
    iniciales: 'LD',
    color: '#E3F2FD', // Azul claro pastel
    borderColor: '#90CAF9'
  },
  { 
    id: 'lecheSemidescremada',
    nombre: 'Leche semidescremada',
    iniciales: 'LS',
    color: '#BBDEFB', // Azul medio pastel
    borderColor: '#64B5F6'
  },
  { 
    id: 'lecheEntera',
    nombre: 'Leche entera',
    iniciales: 'LE',
    color: '#90CAF9', // Azul pastel
    borderColor: '#42A5F5'
  },
  { 
    id: 'vegetales',
    nombre: 'Vegetales',
    iniciales: 'V',
    color: '#E8F5E9', // Verde claro pastel
    borderColor: '#81C784'
  },
  { 
    id: 'frutas',
    nombre: 'Frutas',
    iniciales: 'F',
    color: '#FFF9C4', // Amarillo pastel
    borderColor: '#FFD54F'
  },
  { 
    id: 'panesCereales',
    nombre: 'Panes y cereales',
    iniciales: 'PC',
    color: '#FFE0B2', // Naranja/dorado pastel
    borderColor: '#FFB74D'
  },
  { 
    id: 'proteinasMagras',
    nombre: 'Proteínas magras',
    iniciales: 'PM',
    color: '#FCE4EC', // Rosa claro pastel
    borderColor: '#F48FB1'
  },
  { 
    id: 'proteinasSemimagras',
    nombre: 'Proteínas semimagras',
    iniciales: 'PS',
    color: '#F8BBD0', // Rosa pastel
    borderColor: '#EC407A'
  },
  { 
    id: 'grasas',
    nombre: 'Grasas',
    iniciales: 'G',
    color: '#FFF8E1', // Amarillo/mostaza pastel
    borderColor: '#FFC107'
  }
];

/**
 * Valores nutricionales de 1 intercambio (Listas de Alimentos ADA).
 * cho = carbohidratos (g), chon = proteína (g), cooh = grasa (g), kcal = calorías.
 * Fuente única: la calculadora (paso 3) y el planificador leen de aquí.
 */
export const VALORES_INTERCAMBIO = {
  lecheDescremada:     { cho: 12, chon: 8, cooh: 2, kcal: 100 },
  lecheSemidescremada: { cho: 12, chon: 8, cooh: 5, kcal: 120 },
  lecheEntera:         { cho: 12, chon: 8, cooh: 8, kcal: 160 },
  vegetales:           { cho: 5,  chon: 2, cooh: 0, kcal: 25 },
  frutas:              { cho: 15, chon: 0, cooh: 0, kcal: 60 },
  panesCereales:       { cho: 15, chon: 3, cooh: 1, kcal: 80 },
  proteinasMagras:     { cho: 0,  chon: 7, cooh: 2, kcal: 45 },
  proteinasSemimagras: { cho: 0,  chon: 7, cooh: 5, kcal: 75 },
  proteinasAltas:      { cho: 0,  chon: 7, cooh: 8, kcal: 100 },
  grasas:              { cho: 0,  chon: 0, cooh: 5, kcal: 45 }
};

/**
 * Gramos del macronutriente que aporta 1 intercambio del grupo usado para
 * sugerir cuántos intercambios faltan (como la fila "INTER" del Excel).
 */
export const DIVISORES_SUGERENCIA = {
  cereales: 15,  // carbohidratos por intercambio de panes y cereales
  proteinas: 7,  // proteína por intercambio de carne
  grasas: 5      // grasa por intercambio de grasas
};

/**
 * Recomendaciones nutricionales predeterminadas
 */
export const RECOMENDACIONES_PREDETERMINADAS = {
  calorias: 2000,
  proteinas: 50,
  carbohidratos: 275,
  grasas: 65
};

/**
 * Genera un ID único
 */
export function generarId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}