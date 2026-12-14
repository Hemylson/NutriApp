// src/components/auth/paginasProtegidas.jsx
// Versiones de los componentes de página que exigen sesión iniciada.
import { conSesion } from './RequiereSesion.jsx';
import CalculadoraNutricional from '../CalculadoraNutricional.jsx';
import GestionPlanes from '../GestionPlanes.jsx';
import GestionPreparaciones from '../GestionPreparaciones.jsx';
import PlanificadorMenu from '../PlanificadorMenu.jsx';
import FormularioPreparacion from '../FormularioPreparacion.jsx';
import ListaPreparaciones from '../ListaPreparaciones.jsx';
import GestionPacientes from '../pacientes/GestionPacientes.jsx';
import RespaldoDatos from '../respaldo/RespaldoDatos.jsx';

export const CalculadoraProtegida = conSesion(CalculadoraNutricional);
export const PlanesProtegidos = conSesion(GestionPlanes);
export const PreparacionesProtegidas = conSesion(GestionPreparaciones);
export const PlanificadorProtegido = conSesion(PlanificadorMenu);
export const FormularioPreparacionProtegido = conSesion(FormularioPreparacion);
export const ListaPreparacionesProtegida = conSesion(ListaPreparaciones);
export const PacientesProtegidos = conSesion(GestionPacientes);
export const RespaldoProtegido = conSesion(RespaldoDatos);
