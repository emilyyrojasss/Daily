import { useState } from 'react'
import { sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import { ESPACIOS } from '../../supabase/functions/_shared/tipos.ts'
import { Ventana } from '../componentes/Ventana.tsx'
import { useApp } from '../lib/contexto.ts'
import { textoHoras } from '../lib/horas.ts'
import { armarReporte, textoReporte, type Grupo } from '../lib/reporte.ts'

export function Reporte({ fecha: inicial, tipo: t0, alCerrar }: { fecha: string; tipo: 'semana' | 'mes'; alCerrar: () => void }) {
  const { datos, espacio } = useApp()
  const [tipo, setTipo] = useState(t0), [fecha, setFecha] = useState(inicial)
  const [estado, setEstado] = useState(''), [error, setError] = useState('')
  const r = armarReporte(datos, tipo, fecha, ESPACIOS[espacio].nombre)
  const mover = (n: number) => { setFecha(tipo === 'mes' ? sumarMeses(fecha, n) : sumarDias(fecha, n * 7)); setEstado('') }

  async function pdf() {
    setError(''); setEstado('Preparando el PDF…')
    try {
      const { crearPDF, traerFuentes } = await import('../lib/pdf.ts')
      crearPDF(r, await traerFuentes()).save(`my-daily-${espacio}-${tipo === 'mes' ? r.desde.slice(0, 7) : `${r.desde}-a-${r.hasta}`}.pdf`)
      setEstado('PDF guardado.')
    } catch { setEstado(''); setError('No se pudo crear el PDF. Revisá tu conexión y probá de nuevo.') }
  }
  async function copiar() {
    setError('')
    try { await navigator.clipboard.writeText(textoReporte(r)); setEstado('Texto copiado.') } catch { setError('El navegador no dejó copiar. Probá de nuevo.') }
  }
  const lista = (titulo: string, g: Grupo[]) => (
    <section>
      <h3>{titulo}</h3>
      {!g.length && <p>Nada en este periodo.</p>}
      {g.map((x) => (
        <div key={x.proyecto} className="reporte-grupo">
          <p className={`etiqueta c-${x.color}`}>{x.proyecto}</p>
          <ul>{x.items.map((i, n) => <li key={n}><b>{i.titulo}</b><p className="sub">{i.detalle}</p>{i.nota && <p className="nota">{i.nota}</p>}</li>)}</ul>
        </div>
      ))}
    </section>
  )
  return (
    <Ventana titulo={`Reporte de ${ESPACIOS[espacio].nombre}`} alCerrar={alCerrar}>
      <div className="pie">
        <div className="selector" role="group" aria-label="Periodo">
          {(['semana', 'mes'] as const).map((t) => <button key={t} aria-pressed={tipo === t} onClick={() => { setTipo(t); setEstado('') }}>{t === 'semana' ? 'Semana' : 'Mes'}</button>)}
        </div>
        <button className="boton borde redondo" aria-label="Periodo anterior" onClick={() => mover(-1)}>←</button>
        <button className="boton borde redondo" aria-label="Periodo siguiente" onClick={() => mover(1)}>→</button>
      </div>
      <p aria-live="polite"><b>{r.periodo}</b><br />{textoHoras(r.minutos)} en total · {r.listas} {r.listas === 1 ? 'terminada' : 'terminadas'} · {r.proceso} en proceso{r.sinHora ? ` · ${r.sinHora} sin hora` : ''}</p>
      <div className="pie">
        <button className="boton" onClick={pdf}>Guardar PDF</button>
        <button className="boton borde" onClick={copiar}>Copiar texto</button>
        <span role="status">{estado}</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="reporte-vista">{lista('Terminado', r.terminado)}{lista('En proceso', r.enProceso)}</div>
    </Ventana>
  )
}
