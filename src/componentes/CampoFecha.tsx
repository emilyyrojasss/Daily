import { diaSemana, fechaCorta, mayuscula, sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import { Icono } from './Icono.tsx'

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']
const leer = (f: string, hoy: string) => (f === hoy ? 'Hoy' : f === sumarDias(hoy, -1) ? 'Ayer' : f === sumarDias(hoy, 1) ? 'Mañana' : `${mayuscula(DIAS[diaSemana(f)])} ${fechaCorta(f)}`)

/** La fecha como se diría. El campo real está encima, invisible: abre el calendario y se puede escribir con el teclado. */
export const CampoFecha = ({ valor, hoy, etiqueta, vacia = 'Sin fecha', alCambiar }: { valor: string; hoy: string; etiqueta: string; vacia?: string; alCambiar: (f: string) => void }) => (
  <label className="casilla casilla-fecha">
    <Icono nombre="calendario" t={20} /><span aria-hidden="true">{valor ? leer(valor, hoy) : vacia}</span>
    <input type="date" aria-label={etiqueta} value={valor} onChange={(e) => alCambiar(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* se abre solo */ } }} />
  </label>
)
