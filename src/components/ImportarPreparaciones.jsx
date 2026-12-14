// src/components/ImportarPreparaciones.jsx
// Sube varias preparaciones desde un archivo que elige la nutricionista
// (.json preparado, Excel .xlsx o .csv), con el mismo formato del formulario.
import { useState } from 'react';
import { collection, doc, getDocs, writeBatch, Timestamp } from 'firebase/firestore';
import { db, esperarEscritura, ESPACIO_ID } from '../firebase/config';
import { generarId, INTERCAMBIOS_NUTRICIONALES, METODOS_COCCION } from '../utils/constantes';
import { leerArchivoPreparaciones, forzarFila, normalizarNombre, NOMBRES_COLUMNAS } from '../utils/importarPreparaciones';
import './ImportarPreparaciones.css';

const textoIntercambios = (intercambios = {}) =>
  INTERCAMBIOS_NUTRICIONALES
    .filter(i => intercambios[i.id] > 0)
    .map(i => `${intercambios[i.id] === 0.5 ? '1/2' : intercambios[i.id]} ${i.iniciales}`)
    .join(', ');

function Instrucciones() {
  return (
    <details className="importar-prep-ayuda">
      <summary>Cómo debe estar hecho el archivo</summary>
      <div>
        <p><strong>Tipos admitidos:</strong> .json (archivo ya preparado), Excel .xlsx o .csv.</p>

        <p><strong>Excel o CSV:</strong></p>
        <ul>
          <li>Una preparación por fila. En Excel se lee solo la primera hoja.</li>
          <li>
            La primera fila debe tener estos encabezados (el orden no importa):{' '}
            <code>{NOMBRES_COLUMNAS.nombre}</code>, <code>{NOMBRES_COLUMNAS.intercambios}</code>,{' '}
            <code>{NOMBRES_COLUMNAS.ingredientes}</code> y, si se quiere, <code>{NOMBRES_COLUMNAS.metodo}</code>.
          </li>
          <li>
            <strong>Intercambios:</strong> cantidad y grupo, separados por punto y coma. Ejemplo:{' '}
            <code>1 Leche E; 1 Vegetal; 1 Fruta; 2 Almidones; 1 PSM; 1 Grasa</code>.
            Deben ser los de esa preparación, no el total del día.
          </li>
          <li>
            Grupos que se reconocen: Leche D / Leche SD / Leche E, Vegetal (o Verdura), Fruta,
            Almidones (o Cereales, PC), PM (carne magra), PSM (carne semimagra), Grasa.
            "Otros CHO", "Misceláneo" y "Suplemento" se guardan en las notas.
          </li>
          <li>
            <strong>Ingredientes:</strong> separados por punto y coma, y cada uno empieza con la cantidad. Ejemplo:{' '}
            <code>1/2 taza de frijoles; 1 huevo entero; 2 cditas de aceite vegetal</code>.
            Unidades: taza, cdita, cda, oz (u onz), g, ml, lb, unidad. Si no lleva unidad, se toma como "unidad".
          </li>
          <li>
            <strong>Método de cocción:</strong> uno de la lista de la app ({METODOS_COCCION.join(', ')}).
            Si hay varios separados por punto y coma, se usa el primero que se reconozca;
            "Sancochado" y "Cocido" cuentan como Hervido, "Revuelto" como Salteado y "Estrellado" como Frito.
            El texto original queda en las notas.
          </li>
          <li>CSV: separado por comas o por punto y coma (como lo guarda Excel).</li>
        </ul>

        <p>
          Si una fila no cumple estas reglas, la app no la deja guardar y explica el motivo.
          Se puede corregir el archivo y elegirlo de nuevo, desmarcar esa fila o usar "Guardar de todas formas".
          Las preparaciones que ya existen con el mismo nombre no se repiten.
        </p>
      </div>
    </details>
  );
}

export default function ImportarPreparaciones({ idUsuario = ESPACIO_ID }) {
  const [abierto, setAbierto] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [archivo, setArchivo] = useState('');
  const [lista, setLista] = useState([]); // [{ numeroFila, prep, errores, avisos, campos?, existe, elegida }]
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const elegirArchivo = async (evento) => {
    const seleccionado = evento.target.files?.[0];
    evento.target.value = ''; // permite volver a elegir el mismo archivo después de corregirlo
    if (!seleccionado) return;
    setArchivo(seleccionado.name);
    setLista([]);
    setMensaje('');
    setError('');
    setLeyendo(true);
    try {
      const [filas, snap] = await Promise.all([
        leerArchivoPreparaciones(seleccionado),
        getDocs(collection(db, 'usuarios', idUsuario, 'preparaciones')).catch(() => {
          throw new Error('No se pudo revisar qué preparaciones ya existen. Revisa la conexión e intenta de nuevo.');
        })
      ]);
      const existentes = new Set(snap.docs.map(d => normalizarNombre(d.data().nombre)));
      setLista(filas.map(fila => {
        const existe = existentes.has(normalizarNombre(fila.prep.nombre));
        return { ...fila, existe, elegida: !existe };
      }));
    } catch (err) {
      console.error('Error al leer el archivo de preparaciones:', err);
      setError(err.message || 'No se pudo leer el archivo.');
    } finally {
      setLeyendo(false);
    }
  };

  const alternar = (indice) => {
    setLista(prev => prev.map((item, i) => (i === indice && !item.existe ? { ...item, elegida: !item.elegida } : item)));
  };

  const marcar = (condicion, valor) => {
    setLista(prev => prev.map(item => (item.existe || !condicion(item) ? item : { ...item, elegida: valor })));
  };

  const elegidas = lista.filter(item => item.elegida);
  const elegidasConError = elegidas.filter(item => item.errores.length);
  const nuevas = lista.filter(item => !item.existe);
  const conError = nuevas.filter(item => item.errores.length);

  const guardar = async (forzar) => {
    if (!elegidas.length || (elegidasConError.length && !forzar)) return;
    const pregunta = forzar
      ? `¿Guardar ${elegidas.length} preparaciones, incluidas ${elegidasConError.length} con errores?\n\n` +
        'En las que tienen errores, los ingredientes sin cantidad quedan como "1 unidad" y los intercambios que no se pudieron leer quedan en 0 ' +
        '(el texto original va en las notas). Después habrá que revisarlas con "Editar".'
      : `¿Guardar ${elegidas.length} preparaciones en "Preparaciones"?`;
    if (!confirm(pregunta)) return;

    setGuardando(true);
    setError('');
    try {
      const ahora = Timestamp.now();
      const preps = elegidas.map(item => (item.errores.length ? forzarFila(item) : item.prep));
      // Firestore admite hasta 500 escrituras por lote
      for (let i = 0; i < preps.length; i += 400) {
        const lote = writeBatch(db);
        preps.slice(i, i + 400).forEach(prep => {
          lote.set(doc(collection(db, 'usuarios', idUsuario, 'preparaciones')), {
            nombre: prep.nombre,
            ingredientes: prep.ingredientes.map(ing => ({
              id: generarId(),
              alimento: ing.alimento,
              cantidad: Number(ing.cantidad),
              unidad: ing.unidad,
              notas: ''
            })),
            metodoCoccion: prep.metodoCoccion || '',
            notas: prep.notas || '',
            acompanamiento: prep.acompanamiento || '',
            intercambios: prep.intercambios,
            idUsuario,
            creadoEn: ahora,
            actualizadoEn: ahora
          });
        });
        await esperarEscritura(lote.commit());
      }
      const guardadas = new Set(elegidas.map(item => item.prep.nombre));
      setLista(prev => prev.map(item => (guardadas.has(item.prep.nombre) ? { ...item, existe: true, elegida: false } : item)));
      setMensaje(`Se guardaron ${guardadas.size} preparaciones. Ya aparecen en la lista.`);
    } catch (err) {
      console.error('Error al importar preparaciones:', err);
      setError('No se pudieron guardar. Si eran más de 400, puede que una parte sí se haya guardado: vuelve a elegir el archivo y la app marcará como "Ya existe" las que quedaron.');
    } finally {
      setGuardando(false);
    }
  };

  if (!abierto) {
    return (
      <div className="importar-prep-barra">
        <button type="button" className="importar-prep-boton" onClick={() => setAbierto(true)}>
          Importar preparaciones desde archivo
        </button>
      </div>
    );
  }

  return (
    <div className="importar-prep-panel">
      <div className="importar-prep-cabecera">
        <div>
          <h3>Importar preparaciones</h3>
          <p>Elige un archivo .json, Excel (.xlsx) o .csv. Antes de guardar se muestra la lista para revisarla.</p>
        </div>
        <button type="button" className="importar-prep-cerrar" onClick={() => setAbierto(false)}>Cerrar</button>
      </div>

      <Instrucciones />

      <label className="importar-prep-archivo">
        <input type="file" accept=".json,.csv,.xlsx" onChange={elegirArchivo} disabled={leyendo || guardando} />
        <span>{leyendo ? 'Leyendo el archivo...' : archivo ? `Archivo: ${archivo} (toca para elegir otro)` : 'Elegir archivo'}</span>
      </label>

      {error && <div className="importar-prep-error">{error}</div>}
      {mensaje && <div className="importar-prep-ok">{mensaje}</div>}

      {lista.length > 0 && (
        <>
          <p className="importar-prep-resumen">
            {lista.length} en el archivo · {nuevas.length - conError.length} listas para guardar
            {conError.length > 0 && ` · ${conError.length} con errores`}
            {lista.length - nuevas.length > 0 && ` · ${lista.length - nuevas.length} ya existen (no se repiten)`}
          </p>

          <div className="importar-prep-acciones">
            <button type="button" onClick={() => marcar(() => true, true)} disabled={!nuevas.length}>Marcar todas</button>
            <button type="button" onClick={() => marcar(() => true, false)} disabled={!nuevas.length}>Desmarcar todas</button>
            {conError.length > 0 && (
              <button type="button" onClick={() => marcar(item => item.errores.length > 0, false)}>Desmarcar las que tienen errores</button>
            )}
          </div>

          <ul className="importar-prep-lista">
            {lista.map((item, i) => {
              const estado = item.existe ? 'existe' : item.errores.length ? 'error' : item.avisos.length ? 'aviso' : 'lista';
              const etiqueta = { existe: 'Ya existe', error: 'Con errores', aviso: 'Con avisos', lista: 'Lista' }[estado];
              return (
                <li key={`${item.numeroFila}-${item.prep.nombre}`} className={`estado-${estado}`}>
                  <label>
                    <input
                      type="checkbox"
                      checked={item.elegida}
                      disabled={item.existe || guardando}
                      onChange={() => alternar(i)}
                    />
                    <span className="importar-prep-textos">
                      <strong>{item.prep.nombre}</strong>
                      <small>
                        Fila {item.numeroFila} · {item.prep.metodoCoccion || 'Sin método'} · {item.prep.ingredientes?.length || 0} ingredientes
                        {textoIntercambios(item.prep.intercambios) ? ` · ${textoIntercambios(item.prep.intercambios)}` : ''}
                      </small>
                      {!item.existe && item.errores.map((e, k) => <span key={`e${k}`} className="importar-prep-detalle error">{e}</span>)}
                      {!item.existe && item.avisos.map((a, k) => <span key={`a${k}`} className="importar-prep-detalle aviso">{a}</span>)}
                    </span>
                    <span className={`importar-prep-etiqueta ${estado}`}>{etiqueta}</span>
                  </label>
                </li>
              );
            })}
          </ul>

          {elegidasConError.length > 0 && (
            <div className="importar-prep-bloqueo">
              <p>
                <strong>{elegidasConError.length} de las preparaciones marcadas tienen errores</strong> y no se pueden guardar así.
                Corrige el archivo y vuelve a elegirlo, desmárcalas, o guárdalas de todas formas
                (después habrá que revisarlas con "Editar").
              </p>
              <button type="button" className="importar-prep-forzar" onClick={() => guardar(true)} disabled={guardando}>
                Guardar de todas formas
              </button>
            </div>
          )}

          <div className="importar-prep-pie">
            <button
              type="button"
              className="importar-prep-guardar"
              onClick={() => guardar(false)}
              disabled={guardando || !elegidas.length || elegidasConError.length > 0}
            >
              {guardando ? 'Guardando...' : `Guardar ${elegidas.length} preparaciones`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
