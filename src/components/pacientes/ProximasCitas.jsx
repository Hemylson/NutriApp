// src/components/pacientes/ProximasCitas.jsx
// Lista de las próximas citas para la página de inicio (solo con sesión iniciada).
import { useEffect, useState } from 'react';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { CalendarDays } from 'lucide-react';
import { db, ESPACIO_ID, escucharEnVivo } from '../../firebase/config';
import { useSesion } from '../auth/useSesion';
import { hoyISO, describirCita, diasHasta } from './utilidades';
import './ProximasCitas.css';

const DIAS_A_MOSTRAR = 14;

export default function ProximasCitas() {
  const { usuario } = useSesion();
  if (!usuario) return null;
  return <ListaCitas />;
}

function ListaCitas() {
  const [citas, setCitas] = useState(null);

  useEffect(() => {
    const q = query(
      collection(db, 'usuarios', ESPACIO_ID, 'pacientes'),
      where('proximaCita', '>=', hoyISO()),
      orderBy('proximaCita', 'asc')
    );
    return escucharEnVivo(q, (snap) => {
      const lista = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.proximaCita + (a.horaCita || '99')).localeCompare(b.proximaCita + (b.horaCita || '99')));
      setCitas(lista);
    }, () => {});
  }, []);

  if (citas == null) return null;
  const cercanas = citas.filter(c => diasHasta(c.proximaCita) <= DIAS_A_MOSTRAR);
  const masAdelante = citas.length - cercanas.length;

  return (
    <section className="citas-inicio" aria-labelledby="titulo-citas">
      <div className="citas-cabecera">
        <h2 id="titulo-citas"><CalendarDays size={20} /> Próximas citas</h2>
        <a href="/pacientes">Ver pacientes</a>
      </div>
      {cercanas.length === 0 ? (
        <p className="citas-vacio">
          No hay citas en los próximos {DIAS_A_MOSTRAR} días.
          {masAdelante > 0 ? ` Hay ${masAdelante} más adelante.` : ' Puedes programarlas desde la ficha de cada paciente.'}
        </p>
      ) : (
        <ul>
          {cercanas.map(c => {
            const dias = diasHasta(c.proximaCita);
            return (
              <li key={c.id}>
                <a href={`/pacientes?id=${c.id}`} className={dias <= 1 ? 'pronto' : ''}>
                  <strong>{c.nombre}</strong>
                  <span>{describirCita(c.proximaCita, c.horaCita)}</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {cercanas.length > 0 && masAdelante > 0 && <p className="citas-vacio">Y {masAdelante} más adelante.</p>}
    </section>
  );
}
