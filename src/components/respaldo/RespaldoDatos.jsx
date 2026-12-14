// src/components/respaldo/RespaldoDatos.jsx
import { useState } from 'react';
import { Download, FileSpreadsheet, FileJson, ShieldCheck } from 'lucide-react';
import { descargarExcel, descargarJSON, registrarRespaldo, ultimoRespaldo } from '../../utils/respaldo';
import './RespaldoDatos.css';

export default function RespaldoDatos() {
  const [trabajando, setTrabajando] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [ultimo, setUltimo] = useState(() => ultimoRespaldo());

  const ejecutar = async (tipo) => {
    setTrabajando(tipo);
    setMensaje(null);
    try {
      const r = tipo === 'excel' ? await descargarExcel() : await descargarJSON();
      registrarRespaldo();
      setUltimo(new Date());
      setMensaje({
        tipo: 'ok',
        texto: `Listo: ${r.pacientes} pacientes, ${r.controles} controles, ${r.planes} planes, ${r.preparaciones} preparaciones y ${r.calculos} cálculos.`
          + (navigator.onLine ? '' : ' Sin internet: se usó lo guardado en este dispositivo.')
      });
    } catch (error) {
      console.error('Error al generar el respaldo:', error);
      setMensaje({ tipo: 'error', texto: 'No se pudo generar el respaldo. Intenta de nuevo.' });
    } finally {
      setTrabajando(null);
    }
  };

  const dias = ultimo ? Math.floor((Date.now() - ultimo.getTime()) / 86400000) : null;

  return (
    <div className="respaldo-contenedor">
      <section className="respaldo-panel">
        <h1><ShieldCheck size={26} /> Respaldo de datos</h1>
        <p className="respaldo-intro">
          Descarga una copia de toda la información: pacientes, controles, cálculos, planes y preparaciones.
          Guárdala en tu computadora, en Google Drive o en una memoria USB.
        </p>
        <p className={`respaldo-ultimo ${dias == null || dias > 30 ? 'alerta' : ''}`}>
          {ultimo
            ? `Último respaldo en este dispositivo: ${ultimo.toLocaleDateString('es-SV', { day: 'numeric', month: 'long', year: 'numeric' })}${dias > 30 ? ' (hace más de un mes)' : ''}.`
            : 'Todavía no se ha hecho un respaldo desde este dispositivo.'}
        </p>

        <div className="respaldo-opciones">
          <article className="respaldo-opcion">
            <FileSpreadsheet size={30} />
            <h2>Excel</h2>
            <p>Una hoja por cada tipo de dato. Ideal para revisar, imprimir o hacer informes.</p>
            <button type="button" onClick={() => ejecutar('excel')} disabled={!!trabajando}>
              <Download size={17} /> {trabajando === 'excel' ? 'Preparando...' : 'Descargar Excel'}
            </button>
          </article>
          <article className="respaldo-opcion">
            <FileJson size={30} />
            <h2>Copia completa</h2>
            <p>Archivo JSON con todos los datos tal como están guardados. Sirve para recuperar la información si algún día hiciera falta.</p>
            <button type="button" onClick={() => ejecutar('json')} disabled={!!trabajando}>
              <Download size={17} /> {trabajando === 'json' ? 'Preparando...' : 'Descargar copia completa'}
            </button>
          </article>
        </div>

        {mensaje && <p className={`respaldo-mensaje ${mensaje.tipo}`} role="status">{mensaje.texto}</p>}
        <p className="respaldo-nota">
          Los archivos contienen datos de salud de los pacientes: guárdalos en un lugar privado y no los compartas.
          Se recomienda hacer un respaldo al menos una vez al mes.
        </p>
      </section>
    </div>
  );
}
