import { useState, type PointerEvent, type FocusEvent } from 'react'
import { dia, fechaCorta, fechaLarga, lunesDe, mayuscula, mesLargo, nombreDia, nombreMes, rangoTexto, sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import type { Actividad } from '../../supabase/functions/_shared/tipos.ts'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { EnPortada } from '../componentes/EnPortada.tsx'
import { codigoDe, pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { porActividad, porHora, rangoDe, tramos, type Periodo, type Tramo } from '../lib/graficos.ts'
import { duracion, enRango, horasCortas, ordenDia, porProyecto, textoHoras, totalMin, type FilaProyecto } from '../lib/horas.ts'

const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const cuantas = (n: number) => `${n} ${n === 1 ? 'actividad' : 'actividades'}`
const corto = (l: string) => `${fechaCorta(l)} al ${fechaCorta(sumarDias(l, 6))}`
const nombreSemana = (l: string, actual: string) => (l === actual ? 'Esta semana' : l === sumarDias(actual, -7) ? 'Semana pasada' : corto(l))
const PERIODOS: [Periodo, string][] = [['semana', 'Semana'], ['mes', 'Mes'], ['todo', 'Todo']]

/** Todo lo hecho en gráficas. La lista de actividades queda abajo, cerrada hasta que se pida o se busque algo. */
export function Historial({ proyecto = '' }: { proyecto?: string }) {
  const { datos, hoy } = useApp()
  const [periodo, setPeriodo] = useState<Periodo>('todo'), [ancla, setAncla] = useState(hoy)
  const [busca, setBusca] = useState(''), [filtro, setFiltro] = useState(proyecto), [verLista, setVerLista] = useState(false)
  const delFiltro = datos.actividades.filter((a) => !filtro || (filtro === 'sin' ? !datos.proyectos.some((p) => p.id === a.proyecto_id) : a.proyecto_id === filtro))
  const [desde, hasta] = rangoDe(periodo, ancla, delFiltro, hoy), acts = enRango(delFiltro, desde, hasta)
  const mover = (n: number) => setAncla(periodo === 'mes' ? sumarMeses(ancla.slice(0, 8) + '01', n) : sumarDias(ancla, n * 7))
  const titulo = periodo === 'todo' ? 'Todo hasta hoy' : periodo === 'mes' ? mesLargo(ancla) : nombreSemana(desde, lunesDe(hoy))
  const buscando = !!busca.trim()
  return (
    <div className="historia">
      <EnPortada>
        <div className="buscador">
          <label><span className="solo-lector">Buscar</span><input type="search" placeholder="Buscar en lo anotado" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
          <Desplegable etiqueta="Proyecto" valor={filtro} alCambiar={setFiltro} opciones={[{ valor: '', nombre: 'Todos los proyectos' }, ...datos.proyectos.map((p) => ({ valor: p.id, nombre: p.nombre, color: p.color })), { valor: 'sin', nombre: 'Sin proyecto', color: 'ninguno' }]} />
        </div>
      </EnPortada>
      {!datos.actividades.length ? <p className="vacio">Todavía no hay nada anotado. Tocá «+ Anotar» y aquí vas a ver tus gráficas.</p> : <>
        {!buscando && <>
          <div className="g-periodo">
            <div className="selector" role="group" aria-label="Periodo">{PERIODOS.map(([p, n]) => <button key={p} aria-pressed={periodo === p} onClick={() => { setPeriodo(p); setAncla(hoy) }}>{n}</button>)}</div>
            {periodo !== 'todo' && <div className="g-mover"><button className="boton borde redondo" aria-label="Anterior" onClick={() => mover(-1)}>←</button><b role="status">{titulo}</b><button className="boton borde redondo" aria-label="Siguiente" onClick={() => mover(1)}>→</button></div>}
          </div>
          <Graficas acts={acts} previas={periodo === 'todo' ? null : enRango(delFiltro, ...rangoDe(periodo, periodo === 'mes' ? sumarMeses(desde, -1) : sumarDias(desde, -7), [], hoy))}
            cols={tramos(periodo, desde, hasta)} titulo={titulo} periodo={periodo} filtro={filtro} filtrar={setFiltro} abrir={(t) => { setPeriodo(t.tipo === 'mes' ? 'mes' : 'semana'); setAncla(t.desde) }} />
        </>}
        <Lista acts={buscando ? delFiltro : acts} busca={busca} abierta={verLista || buscando} alternar={() => setVerLista(!verLista)} limpiar={() => { setBusca(''); setFiltro(''); setPeriodo('todo') }} />
      </>}
    </div>
  )
}

function Graficas({ acts, previas, cols, titulo, periodo, filtro, filtrar, abrir }: { acts: Actividad[]; previas: Actividad[] | null; cols: Tramo[]; titulo: string; periodo: Periodo; filtro: string; filtrar: (id: string) => void; abrir: (t: Tramo) => void }) {
  const { datos, hoy, irA } = useApp()
  const [nota, setNota] = useState<{ t: string; x: number; y: number } | null>(null)
  const señalar = (e: PointerEvent | FocusEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-nota]')
    if (!el) return setNota(null)
    const r = el.getBoundingClientRect()
    setNota({ t: el.dataset.nota!, x: Math.max(90, Math.min(window.innerWidth - 90, r.left + r.width / 2)), y: r.top })
  }
  const elegido = datos.proyectos.find((p) => p.id === filtro), color = filtro ? elegido?.color ?? 'ninguno' : null
  const total = totalMin(acts), listas = acts.filter((a) => a.estado === 'listo').length, sinHora = acts.filter((a) => !a.inicio).length
  const [n, u] = horasCortas(total).split(' ')

  // Mismo orden de colores en todas las columnas.
  const lugar = (id: string | null) => (id ? datos.proyectos.findIndex((p) => p.id === id) : 999)
  const filas = porProyecto(acts, datos.proyectos), conHoras = filas.filter((f) => f.minutos)
  const barras = cols.map((c) => { const l = enRango(acts, c.desde, c.hasta); return { ...c, total: totalMin(l), filas: porProyecto(l, datos.proyectos).filter((f) => f.minutos).sort((a, b) => lugar(a.id) - lugar(b.id)) } })
  const tope = Math.max(1, ...barras.map((c) => c.total)), muchas = barras.length > 16
  const nombre = (c: Tramo) => (c.tipo === 'dia' ? mayuscula(fechaLarga(c.desde)) : c.tipo === 'mes' ? mesLargo(c.desde) : `Semana del ${rangoTexto(c.desde, c.hasta)}`)
  const eje = (c: Tramo) => (c.tipo === 'mes' ? nombreMes(c.desde).slice(0, 3) : c.tipo === 'semana' ? fechaCorta(c.desde) : muchas ? ([1, 8, 15, 22, 29].includes(dia(c.desde)) ? dia(c.desde) : '') : `${nombreDia(c.desde).slice(0, 3)} ${dia(c.desde)}`)

  const ranking: FilaProyecto[] = filtro ? porActividad(acts).map((x) => ({ ...x, id: null, color: color! })) : filas
  const mayor = Math.max(1, ...ranking.map((f) => f.minutos))

  const horas = porHora(acts), usadas = horas[0].map((_, h) => h).filter((h) => horas.some((d) => d[h]))
  const h0 = Math.min(8, ...usadas), h1 = Math.max(17, ...usadas), pico = Math.max(1, ...horas.flat())
  const rango = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i)
  return (
    <div className="g-todo" onPointerOver={señalar} onPointerLeave={() => setNota(null)} onFocus={señalar} onBlur={() => setNota(null)}>
      <section className={`g-total c-${color ?? 'frambuesa'}`} style={color ? pintura(color) : undefined} aria-labelledby="t-total">
        <h2 id="t-total">{filtro ? elegido?.nombre ?? 'Sin proyecto' : titulo}</h2>
        {filtro && <p>{titulo}</p>}
        <p className={`gigante numero${n.length > 3 ? ' larga' : ''}`}>{n}<small>{u}</small></p>
        {previas && <p>{total === totalMin(previas) ? 'Igual que' : `${textoHoras(Math.abs(total - totalMin(previas)))} ${total > totalMin(previas) ? 'más' : 'menos'} que`} {periodo === 'mes' ? 'el mes anterior' : 'la semana anterior'}</p>}
        <div className="g-estado">
          {acts.length > 0 && <span className="g-avance" aria-hidden="true">{listas > 0 && <i style={{ flexGrow: listas }} />}{acts.length > listas && <i className="hueca" style={{ flexGrow: acts.length - listas }} />}</span>}
          <p><b>{listas}</b> {listas === 1 ? 'terminada' : 'terminadas'}</p><p><b>{acts.length - listas}</b> en proceso</p>
        </div>
      </section>

      <section className="hoja-blanca g-tiempo" aria-labelledby="t-tiempo">
        <h2 id="t-tiempo">{cols[0].tipo === 'dia' ? 'Horas por día' : cols[0].tipo === 'semana' ? 'Horas por semana' : 'Horas por mes'}</h2>
        <div className={`g-cols${muchas ? ' muchas' : barras.length > 7 ? ' varias' : ''}`} style={{ gridTemplateColumns: `repeat(${barras.length}, minmax(0, 1fr))` }}>
          {barras.map((c) => {
            const detalle = `${nombre(c)}: ${textoHoras(c.total)}${!filtro && c.filas.length ? `\n${c.filas.map((f) => `${f.nombre}: ${textoHoras(f.minutos)}`).join('\n')}` : ''}`
            return (
              <button key={c.desde} data-nota={detalle} aria-label={`${detalle.replaceAll('\n', '. ')}. ${c.tipo === 'dia' ? 'Ver el día' : 'Ver solo este periodo'}`} onClick={() => (c.tipo === 'dia' ? irA(c.desde, 'dia') : abrir(c))}>
                <b>{!muchas && c.total > 0 && horasCortas(c.total)}</b>
                <span className="g-pila" style={{ height: `${(c.total / tope) * 170}px` }}>{c.filas.map((f) => <i key={f.id ?? 'sin'} className={`c-${f.color}`} style={{ ...pintura(f.color), flexGrow: f.minutos }} />)}</span>
                <span className={c.desde <= hoy && hoy <= c.hasta ? 'g-hoy' : undefined}>{eje(c)}</span>
              </button>
            )
          })}
        </div>
        {!filtro && conHoras.length > 1 && <ul className="g-leyenda">{conHoras.map((f) => <li key={f.id ?? 'sin'}><i className={`punto c-${f.color}`} style={pintura(f.color)} aria-hidden="true" />{f.nombre}</li>)}</ul>}
      </section>

      <section className="hoja-blanca g-ranking" aria-labelledby="t-ranking">
        <h2 id="t-ranking">{filtro ? 'En qué se fue el tiempo' : 'Por proyecto'}</h2>
        {!ranking.length && <p className="vacio">No hay horas en este periodo.</p>}
        <ul>{ranking.map((f) => {
          const dentro = <><span>{f.nombre}</span><b>{horasCortas(f.minutos)}</b><span className="g-barra" aria-hidden="true">{f.minutos > 0 && <i className={`c-${f.color}`} style={{ ...pintura(f.color), width: `${(f.minutos / mayor) * 100}%` }} />}</span></>
          const detalle = `${f.nombre}: ${textoHoras(f.minutos)}${total ? `, ${Math.round((f.minutos / total) * 100)} % del tiempo` : ''}`
          return <li key={f.id ?? f.nombre} data-nota={detalle}>{filtro ? <div>{dentro}</div> : <button aria-label={`${detalle}. Ver solo este proyecto`} onClick={() => filtrar(f.id ?? 'sin')}>{dentro}</button>}</li>
        })}</ul>
        {sinHora > 0 && <p className="chico">{sinHora === 1 ? 'Hay 1 actividad sin horas que no suma.' : `Hay ${sinHora} actividades sin horas que no suman.`}</p>}
      </section>

      <section className="hoja-blanca g-cuando" aria-labelledby="t-cuando">
        <h2 id="t-cuando">A qué hora</h2>
        <p className="sub">Entre más grande el círculo, más tiempo.</p>
        <div className="g-puntos" role="img" aria-label={usadas.length ? `Horas con más tiempo: ${horas.flatMap((d, i) => d.map((m, h) => ({ i, m, h }))).filter((x) => x.m).sort((a, b) => b.m - a.m).slice(0, 3).map((x) => `${nombreDia(sumarDias('2026-12-28', x.i))} a las ${x.h}:00, ${textoHoras(x.m)}`).join('; ')}` : 'Sin horas en este periodo'}>
          <span />{horas.map((_, i) => <span key={i} className="g-eje">{'LKMJVSD'[i]}</span>)}
          {rango.map((h) => <span key={h} style={{ display: 'contents' }}><span className="g-eje">{h}:00</span>
            {horas.map((d, i) => { const t = Math.sqrt(d[h] / pico) * 24; return <span key={i} className="g-punto" data-nota={d[h] ? `${mayuscula(nombreDia(sumarDias('2026-12-28', i)))}, ${h}:00: ${textoHoras(d[h])}` : undefined}><i style={d[h] ? { width: Math.max(6, t), height: Math.max(6, t), background: color ? codigoDe(color) : undefined } : undefined} className={d[h] ? 'lleno' : ''} /></span> })}</span>)}
        </div>
      </section>
      {nota && <div className="g-nota" aria-hidden="true" style={{ left: nota.x, top: nota.y }}>{nota.t}</div>}
    </div>
  )
}

function Lista({ acts, busca, abierta, alternar, limpiar }: { acts: Actividad[]; busca: string; abierta: boolean; alternar: () => void; limpiar: () => void }) {
  const { datos, hoy, irA } = useApp()
  const [tope, setTope] = useState(6)
  const actual = lunesDe(hoy), buscando = !!busca.trim()
  const nombres = new Map(datos.proyectos.map((p) => [p.id, p.nombre]))
  const palabras = llano(busca).split(/\s+/).filter(Boolean)
  const lista = acts.filter((a) => { const t = llano(`${a.titulo} ${a.nota} ${nombres.get(a.proyecto_id ?? '') ?? ''}`); return palabras.every((p) => t.includes(p)) })
  const semanas = [...Map.groupBy(lista, (a) => lunesDe(a.fecha))].sort((a, b) => b[0].localeCompare(a[0]))
  return (
    <section className="historial-lista" aria-labelledby="t-historial">
      <div className="grupo-cabeza">
        <h2 id="t-historial">{buscando ? 'Resultados' : 'Lista'}</h2>
        <span className="gris" role="status">{cuantas(lista.length)}</span>
        {buscando ? <button className="enlace" onClick={limpiar}>Ver todo</button> : lista.length > 0 && <button className="enlace" aria-expanded={abierta} onClick={alternar}>{abierta ? 'Ocultar' : 'Ver lista'}</button>}
      </div>
      {buscando && !lista.length && <p className="vacio">No hay nada con esa búsqueda. Probá con otra palabra o con todos los proyectos.</p>}
      {abierta && semanas.slice(0, tope).map(([l, acts]) => (
        <section key={l} className="h-semana hoja-blanca" aria-labelledby={`s-${l}`}>
          <header>
            <h3 id={`s-${l}`}>{nombreSemana(l, actual)}</h3>
            <span className="gris">{nombreSemana(l, actual) !== corto(l) && `${corto(l)} · `}{horasCortas(totalMin(acts))}</span>
            <button className="enlace" aria-label={`Ver en el calendario la semana del ${corto(l)}`} onClick={() => irA(l, 'semana')}>Ver<span className="h-largo"> en el calendario</span></button>
          </header>
          {[...Map.groupBy(acts, (a) => a.fecha)].sort((a, b) => b[0].localeCompare(a[0])).map(([f, delDia]) => <Dia key={f} fecha={f} acts={delDia} />)}
        </section>
      ))}
      {abierta && semanas.length > tope && <button className="boton borde" onClick={() => setTope(tope + 6)}>Ver semanas anteriores</button>}
    </section>
  )
}

function Dia({ fecha, acts }: { fecha: string; acts: Actividad[] }) {
  const { datos, hoy, anotar } = useApp()
  const total = totalMin(acts)
  return (
    <div className={`h-dia${fecha === hoy ? ' de-hoy' : ''}`}>
      <h4 aria-label={`${fechaLarga(fecha)} de ${fecha.slice(0, 4)}, ${textoHoras(total)}`}>
        <b className="numero">{dia(fecha)}</b><span><strong>{fecha === hoy ? 'Hoy' : mayuscula(nombreDia(fecha))}</strong><span className="gris">{total ? horasCortas(total) : 'Sin horas'}</span></span>
      </h4>
      <ul>
        {[...acts].sort(ordenDia).map((a) => {
          const p = datos.proyectos.find((x) => x.id === a.proyecto_id)
          return (
            <li key={a.id}>
              <button onClick={() => anotar({ original: a, ...a })}>
                <span className="solo-lector">Editar: </span>
                <span className="h-hora">{a.inicio ? `${a.inicio}–${a.fin}` : 'Sin hora'}</span>
                <span className="h-texto"><b>{a.titulo}</b>{a.estado === 'proceso' && <> <em>En proceso</em></>}{a.nota && <span className="nota">{a.nota}</span>}</span>
                <span className="h-proyecto"><i className={`punto c-${p?.color ?? 'ninguno'}`} style={pintura(p?.color ?? 'ninguno')} aria-hidden="true" />{p?.nombre ?? 'Sin proyecto'}</span>
                <span className="h-dura">{a.inicio && textoHoras(duracion(a))}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
