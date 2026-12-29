import { useState } from 'react'
import { fechaLarga, mayuscula } from '../../supabase/functions/_shared/fechas.ts'
import { useApp } from '../lib/contexto.ts'
import { duracion, ordenDia, textoHoras, totalMin } from '../lib/horas.ts'

const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Historial({ proyecto = '' }: { proyecto?: string }) {
  const { datos, anotar } = useApp()
  const [busca, setBusca] = useState(''), [filtro, setFiltro] = useState(proyecto), [tope, setTope] = useState(40)
  const pr = new Map(datos.proyectos.map((p) => [p.id, p]))
  const palabras = llano(busca).split(/\s+/).filter(Boolean)
  const lista = datos.actividades.filter((a) => {
    if (filtro && (filtro === 'sin' ? !!a.proyecto_id : a.proyecto_id !== filtro)) return false
    const t = llano(`${a.titulo} ${a.nota} ${pr.get(a.proyecto_id ?? '')?.nombre ?? ''}`)
    return palabras.every((p) => t.includes(p))
  })
  const dias = [...Map.groupBy(lista, (a) => a.fecha)].sort((a, b) => b[0].localeCompare(a[0]))
  return (
    <section className="panel historial" aria-labelledby="t-historial">
      <div className="panel-cabeza"><h2 id="t-historial">Actividades</h2><span role="status">{lista.length} {lista.length === 1 ? 'actividad' : 'actividades'}</span></div>
      <div className="fila">
        <label className="campo"><span>Buscar</span><input type="search" placeholder="Título, nota o proyecto" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <label className="campo"><span>Proyecto</span>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="">Todos</option>
            {datos.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            <option value="sin">Sin proyecto</option>
          </select></label>
      </div>
      {!dias.length && (datos.actividades.length
        ? <p className="vacio">No hay nada con esa búsqueda. Probá con otra palabra o con todos los proyectos.</p>
        : <p className="vacio">Todavía no hay nada anotado. Tocá «+ Anotar» para empezar.</p>)}
      {dias.slice(0, tope).map(([f, l]) => (
        <section key={f} className="historial-dia">
          <h3>{mayuscula(fechaLarga(f))} de {f.slice(0, 4)}<span>{textoHoras(totalMin(l))}</span></h3>
          <ul>
            {l.sort(ordenDia).map((a) => {
              const p = pr.get(a.proyecto_id ?? '')
              return (
                <li key={a.id}>
                  <i className={`punto c-${p?.color ?? 'ninguno'}`} aria-hidden="true" />
                  <div>
                    <b>{a.titulo}</b>
                    <p className="sub">{p?.nombre ?? 'Sin proyecto'} · {a.inicio ? `${a.inicio}–${a.fin} · ${textoHoras(duracion(a))}` : 'Sin hora'} · {a.estado === 'listo' ? 'Terminado' : 'En proceso'}</p>
                    {a.nota && <p className="nota">{a.nota}</p>}
                  </div>
                  <button className="enlace" aria-label={`Editar ${a.titulo}`} onClick={() => anotar({ original: a, ...a })}>Editar</button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {dias.length > tope && <button className="boton borde" onClick={() => setTope(tope + 40)}>Ver más días</button>}
    </section>
  )
}
