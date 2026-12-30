import { useState } from 'react'
import { fechaCorta, sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import { Ventana } from '../componentes/Ventana.tsx'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { horasCortas, sinProyecto } from '../lib/horas.ts'
import { armarReporte, textoReporte, type Grupo } from '../lib/reporte.ts'

export function Reporte({ fecha: inicial, tipo: t0, alCerrar }: { fecha: string; tipo: 'semana' | 'mes'; alCerrar: () => void }) {
  const { datos, espacio, esp } = useApp()
  const [tipo, setTipo] = useState(t0), [fecha, setFecha] = useState(inicial)
  const [estado, setEstado] = useState(''), [error, setError] = useState('')
  const r = armarReporte(datos, tipo, fecha, esp.nombre)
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
  const lista = (titulo: string, g: Grupo[], cuantas: number) => cuantas > 0 && (
    <section className="rep-lista">
      <h3>{titulo} <span>{cuantas}</span></h3>
      {g.map((x) => (
        <div key={x.proyecto}>
          <p className="rep-proyecto"><i className={`punto c-${x.color}`} style={pintura(x.color)} aria-hidden="true" />{x.proyecto}</p>
          <ul>{x.items.map((i, n) => <li key={n}><b>{sinProyecto(i.titulo, x.proyecto)}</b><span>{i.horas}</span><p>{i.cuando}{i.nota && ` · ${i.nota}`}</p></li>)}</ul>
        </div>
      ))}
    </section>
  )
  const [n, u] = horasCortas(r.minutos).split(' '), conHoras = r.proyectos.filter((p) => p.minutos), mayor = Math.max(1, ...conHoras.map((p) => p.minutos))
  return (
    <Ventana titulo={`Reporte de ${esp.nombre}`} alCerrar={alCerrar}>
      <div className="rep-periodo">
        <div className="selector" role="group" aria-label="Periodo">
          {(['semana', 'mes'] as const).map((t) => <button key={t} aria-pressed={tipo === t} onClick={() => { setTipo(t); setEstado('') }}>{t === 'semana' ? 'Semana' : 'Mes'}</button>)}
        </div>
        <div className="rep-mover">
          <button aria-label="Periodo anterior" onClick={() => mover(-1)}>←</button>
          <b aria-live="polite">{tipo === 'mes' ? r.periodo : `${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}`}</b>
          <button aria-label="Periodo siguiente" onClick={() => mover(1)}>→</button>
        </div>
      </div>
      <section className="rep-hoja" aria-label="Resumen">
        <div className="rep-cifras">
          <p><b className="numero">{n}<small>{u}</small></b>en total</p>
          <p><b className="numero">{r.listas}</b>{r.listas === 1 ? 'terminada' : 'terminadas'}</p>
          <p><b className="numero">{r.proceso}</b>en proceso</p>
        </div>
        {conHoras.length > 0 && <ul className="rep-barras">{conHoras.map((p) => <li key={p.id ?? 'sin'}><span>{p.nombre}</span><span className="rep-via" aria-hidden="true"><i className={`c-${p.color}`} style={{ ...pintura(p.color), width: `${(p.minutos / mayor) * 100}%` }} /></span><span>{horasCortas(p.minutos)}</span></li>)}</ul>}
        {r.sinHora > 0 && <p className="chico">{r.sinHora === 1 ? '1 actividad sin hora no suma.' : `${r.sinHora} actividades sin hora no suman.`}</p>}
      </section>
      {r.listas + r.proceso === 0
        ? <p className="vacio">No anotaste nada en este periodo. Probá con otro.</p>
        : <div className="rep-hoja">{lista('Terminado', r.terminado, r.listas)}{lista('En proceso', r.enProceso, r.proceso)}</div>}
      <div className="rep-pie">
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton" onClick={pdf}>Guardar PDF</button>
        <button className="boton borde" onClick={copiar}>Copiar texto</button>
        <span role="status">{estado}</span>
      </div>
    </Ventana>
  )
}
