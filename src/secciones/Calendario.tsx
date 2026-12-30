import { Palomita } from '../componentes/Icono.tsx'
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import type { Actividad, Evento, Pendiente } from '../../supabase/functions/_shared/tipos.ts'
import { aHora, dia, fechaCorta, fechaLarga, mayuscula, mesLargo, minutos, nombreDia, rangoMes, semanaDe, semanasDelMes, sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import { EnPortada } from '../componentes/EnPortada.tsx'
import { useApp } from '../lib/contexto.ts'
import { coloresDelDia, enRango, horasCortas, ordenDia, tituloCorto, textoHoras, totalMin } from '../lib/horas.ts'
import { eventosEntre } from '../lib/plan.ts'
import { ubicar } from '../lib/traslapes.ts'

import { horasEvento } from './Perfil.tsx'

export type Modo = 'dia' | 'semana' | 'mes'
const ALTO = 54, ALTO_MAX = 100 // px por hora

export function Calendario({ modo, fecha, hecho, alReporte }: { modo: Modo; fecha: string; hecho: boolean; alReporte: () => void }) {
  const { datos, hoy, irA, planear } = useApp()
  const mover = (n: number) => irA(modo === 'mes' ? sumarMeses(fecha, n) : sumarDias(fecha, modo === 'dia' ? n : n * 7))
  const s = semanaDe(fecha)
  const titulo = modo === 'mes' ? mesLargo(fecha) : modo === 'dia' ? mayuscula(fechaLarga(fecha)) : `${fechaCorta(s[0])} al ${fechaCorta(s[6])}`
  const [a, b] = modo === 'dia' ? [fecha, fecha] : modo === 'semana' ? [s[0], s[6]] : rangoMes(fecha)
  const que = { dia: 'día', semana: 'semana', mes: 'mes' }[modo]
  return (
    <section className="calendario panel" aria-label="Calendario">
      <div className="barra">
        <h2 aria-live="polite">{titulo}</h2>
        {hecho && <span className="gris">{textoHoras(totalMin(enRango(datos.actividades, a, b)))}</span>}
        <div className="barra-mover">
          <button className="boton borde redondo" aria-label={`${mayuscula(que)} anterior`} onClick={() => mover(-1)}>←</button>
          <button className="boton borde" onClick={() => irA(hoy)}>Hoy</button>
          <button className="boton borde redondo" aria-label={`${mayuscula(que)} siguiente`} onClick={() => mover(1)}>→</button>
        </div>
        <EnPortada><div className="barra-modos">
          <div className="selector" role="group" aria-label="Vista del calendario">
            {(['dia', 'semana', 'mes'] as const).map((m) => <button key={m} aria-pressed={modo === m} onClick={() => irA(fecha, m)}>{{ dia: 'Día', semana: 'Semana', mes: 'Mes' }[m]}</button>)}
          </div>
          {!hecho && <button className="boton borde" onClick={() => planear({ tipo: 'evento', v: { fecha: modo === 'dia' ? fecha : hoy } })}>+ Evento</button>}
          <button className="boton borde barra-reporte" onClick={alReporte}>Reporte</button>
        </div></EnPortada>
      </div>
      {modo === 'mes' ? <Mes fecha={fecha} /> : <Horario dias={modo === 'dia' ? [fecha] : s} hecho={hecho} />}
    </section>
  )
}

const etiqueta = (a: Actividad, proyecto?: string) =>
  `${a.titulo}${proyecto ? `, ${proyecto}` : ''}${a.inicio ? `, de ${a.inicio} a ${a.fin}` : ', sin hora'}, ${a.estado === 'listo' ? 'terminado' : 'en proceso'}. Editar`

/** Un evento sin hora de fin ocupa una hora en el calendario. */
const finDe = (e: Evento) => e.fin ?? aHora(minutos(e.inicio!) + 60)
const etiquetaEvento = (e: Evento) => `Agendado: ${e.titulo}, ${horasEvento(e)}. Editar`

function Horario({ dias, hecho }: { dias: string[]; hecho: boolean }) {
  const { datos, hoy, hora, anotar, planear, verPendiente, irA } = useApp()
  const caja = useRef<HTMLDivElement>(null)
  const nombre = new Map(datos.proyectos.map((p) => [p.id, p.nombre]))
  const deDia = (f: string) => datos.actividades.filter((a) => a.fecha === f).sort(ordenDia)
  const pendientesDe = (f: string) => datos.pendientes.filter((p) => !p.hecho && p.fecha_limite === f)
  const porDia = dias.map((f) => ({ f, lista: deDia(f), pend: pendientesDe(f), citas: eventosEntre(datos.eventos, f, f).map((x) => x.e) }))
  const piezasDe = (d: (typeof porDia)[number]) => [...d.lista.filter((a) => a.inicio), ...d.citas.filter((e) => e.inicio).map((e) => ({ id: e.id, inicio: e.inicio, fin: finDe(e) }))]
  const conHora = porDia.flatMap(piezasDe)
  // Si hay actividades cortas, las horas crecen para que se lean: 15 min quedan de 25 px.
  const corta = Math.min(60, ...conHora.map((a) => minutos(a.fin!) - minutos(a.inicio!)))
  const ALTURA = Math.min(ALTO_MAX, Math.max(ALTO, (25 * 60) / corta)), px = (min: number) => (min / 60) * ALTURA
  const h0 = Math.min(7, ...conHora.map((a) => Math.floor(minutos(a.inicio!) / 60)))
  const h1 = Math.max(18, ...conHora.map((a) => Math.ceil(minutos(a.fin!) / 60)))
  const horas = Array.from({ length: h1 - h0 }, (_, i) => h0 + i)
  const franja = porDia.some((d) => d.pend.length || d.citas.some((e) => !e.inicio) || d.lista.some((a) => !a.inicio))
  const uno = dias.length === 1
  const ahora = minutos(hora)
  const columnas = `var(--eje) repeat(${dias.length}, minmax(0, 1fr))`

  // En pantallas angostas la semana se desplaza: se muestra el día de hoy.
  useEffect(() => {
    const c = caja.current, col = c?.querySelector<HTMLElement>('[data-hoy]')
    if (c && col && c.scrollWidth > c.clientWidth) c.scrollLeft = col.offsetLeft - 64
  }, [dias[0], dias.length])

  function mover(e: KeyboardEvent<HTMLButtonElement>, col: number, h: number) {
    const [dc, dh] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key] ?? []
    if (dc === undefined) return
    e.preventDefault()
    caja.current?.querySelector<HTMLElement>(`[data-hueco="${col + dc}-${h + dh}"]`)?.focus()
  }

  return (
    <div className="horario-caja" ref={caja} tabIndex={uno ? undefined : 0} role="group" aria-label={uno ? 'Horas del día' : 'Horas de la semana'}>
      <div className={`horario${uno ? ' uno' : ''}`} style={{ gridTemplateColumns: columnas, '--alto': `${ALTURA}px` } as CSSProperties}>
        {!uno && <>
          <div className="eje" />
          {porDia.map(({ f, lista }) => (
            <button key={f} className="cabeza-dia" data-hoy={f === hoy || undefined} aria-label={`Ver ${fechaLarga(f)}${f === hoy ? ', hoy' : ''}: ${textoHoras(totalMin(lista))}`} onClick={() => irA(f, 'dia')}>
              <span>{nombreDia(f).slice(0, 3)}</span><span className={`numero-dia${f === hoy ? ' es-hoy c-frambuesa' : ''}`}>{dia(f)}</span>
              {hecho && <span className="chico">{totalMin(lista) > 0 ? horasCortas(totalMin(lista)) : '\u00a0'}</span>}
            </button>
          ))}
        </>}
        {franja && <>
          <div className="eje eje-franja chico">Sin hora</div>
          {porDia.map(({ f, lista, pend, citas }) => {
            const color = coloresDelDia(f, lista)
            return (
              <div key={f} className="franja-dia">
                {lista.filter((a) => !a.inicio).map((a) => <button key={a.id} className={`ficha c-${color.get(a.id)}`} aria-label={etiqueta(a, nombre.get(a.proyecto_id ?? ''))} title={a.titulo} onClick={() => anotar({ original: a, ...a })}>{tituloCorto(a.titulo, nombre.get(a.proyecto_id ?? ''), !uno)}</button>)}
                {citas.filter((e) => !e.inicio).map((e) => <button key={e.id} className={`ficha evento c-${e.color}`} aria-label={etiquetaEvento(e)} title={e.titulo} onClick={() => planear({ tipo: 'evento', original: e })}>{uno ? e.titulo : tituloCorto(e.titulo, undefined, true)}</button>)}
                {pend.map((p) => <button key={p.id} className="ficha pendiente" aria-label={`Pendiente: ${p.texto}. Editar`} title={p.texto} onClick={() => verPendiente(p.id)}>{uno ? p.texto : tituloCorto(p.texto, nombre.get(p.proyecto_id ?? ''), true)}</button>)}
              </div>
            )
          })}
        </>}
        <div className="eje" aria-hidden="true">{horas.map((h) => <div key={h} className="eje-hora chico">{h}:00</div>)}</div>
        {porDia.map((d, col) => {
          const { f, lista, citas } = d, piezas = piezasDe(d)
          const color = coloresDelDia(f, lista), lugar = ubicar(piezas, uno ? 'dia' : 'semana')
          return (
            <div key={f} className={`columna${f === hoy && !uno ? ' de-hoy' : ''}`}>
              {horas.map((h) => { const luego = !hecho && (f > hoy || (f === hoy && h * 60 >= ahora)); return (
                <button key={h} className="hueco" data-hueco={`${col}-${h}`} tabIndex={col === 0 && h === h0 ? 0 : -1} onKeyDown={(e) => mover(e, col, h)}
                  aria-label={`${luego ? 'Agendar' : 'Anotar'} el ${fechaLarga(f)} a las ${h}:00`}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect()
                    const m = h * 60 + (e.detail && e.clientY - r.top > r.height / 2 ? 30 : 0)
                    // Lo que todavía no ha pasado se agenda; lo demás se anota.
                    if (luego) planear({ tipo: 'evento', v: { fecha: f, inicio: aHora(m), fin: aHora(m + 60) } })
                    else anotar({ fecha: f, inicio: aHora(m), fin: aHora(m + 60) })
                  }} />
              ) })}
              {lista.filter((a) => a.inicio).map((a) => {
                const l = lugar.get(a.id)!, alto = Math.max(22, px(minutos(a.fin!) - minutos(a.inicio!)))
                const lineas = Math.max(1, Math.floor((alto - 8) / 21)), pr = nombre.get(a.proyecto_id ?? '')
                // Si otra se le monta encima, el texto va arriba y solo ocupa lo que queda a la vista.
                const encima = piezas.filter((b) => { const m = b.inicio && b.id !== a.id && lugar.get(b.id); return m && m.capa > l.capa && b.inicio! < a.fin! && a.inicio! < b.fin! && m.izquierda < l.izquierda + l.ancho && l.izquierda < m.izquierda + m.ancho })
                const tapado = encima.length > 0, libre = tapado ? px(Math.min(...encima.map((b) => minutos(b.inicio!))) - minutos(a.inicio!)) : alto
                const caben = Math.min(3, Math.max(1, Math.floor((libre - 8) / 17))), corto = tituloCorto(a.titulo, pr, !uno && (alto < 44 || (tapado && caben < 3)))
                const visto = !hecho && a.estado === 'listo' && <span className="visto"><Palomita t={11} sola /></span>
                return (
                  <button key={a.id} className={`bloque c-${color.get(a.id)}${alto < 44 ? ' corto' : ''}${tapado ? ' tapado' : ''}`} aria-label={etiqueta(a, pr)} title={`${a.titulo} · ${a.inicio}–${a.fin}`} onClick={() => anotar({ original: a, ...a })}
                    style={{ top: px(minutos(a.inicio!) - h0 * 60), height: alto, left: `${l.izquierda}%`, width: `${l.ancho}%`, zIndex: l.capa }}>
                    {alto < 44 ? <><b>{visto}{corto}</b>{uno && <span>{a.inicio}–{a.fin}{pr ? ` · ${pr}` : ''}</span>}</>
                      : uno ? <span className="bloque-texto" style={{ WebkitLineClamp: lineas }}><b>{visto}{corto}</b><br />{a.inicio}–{a.fin}{pr ? ` · ${pr}` : ''}{a.nota && lineas > 2 ? <><br />{a.nota}</> : null}</span>
                      : <><b className="bloque-texto" style={{ WebkitLineClamp: caben }}>{visto}{corto}</b>{pr && libre > 80 && <span className="bloque-pie">{pr}</span>}</>}
                  </button>
                )
              })}
              {citas.filter((e) => e.inicio).map((e) => {
                const l = lugar.get(e.id)!, alto = Math.max(22, px(minutos(finDe(e)) - minutos(e.inicio!)))
                return (
                  <button key={e.id} className={`bloque evento c-${e.color}${alto < 44 ? ' corto' : ''}`} aria-label={etiquetaEvento(e)} title={`${e.titulo} · ${horasEvento(e)}`} onClick={() => planear({ tipo: 'evento', original: e })}
                    style={{ top: px(minutos(e.inicio!) - h0 * 60), height: alto, left: `${l.izquierda}%`, width: `${l.ancho}%`, zIndex: l.capa }}>
                    <span className="bloque-texto" style={{ WebkitLineClamp: Math.max(1, Math.floor((alto - 8) / 21)) }}><b>{tituloCorto(e.titulo, undefined, !uno && alto < 44)}</b>{uno && ` · ${horasEvento(e)}`}</span>
                  </button>
                )
              })}
              {f === hoy && ahora >= h0 * 60 && ahora <= h1 * 60 && <div className="linea-ahora" style={{ top: px(ahora - h0 * 60) }} role="img" aria-label={`Ahora son las ${hora}`} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Mes({ fecha }: { fecha: string }) {
  const { datos, hoy, irA } = useApp()
  const semanas = semanasDelMes(fecha), mes = fecha.slice(0, 7)
  return (
    <div className="mes">
      {semanas[0].map((f) => <div key={f} className="mes-cabeza">{nombreDia(f).slice(0, 3)}</div>)}
      {semanas.flat().map((f) => {
        const lista = datos.actividades.filter((a) => a.fecha === f).sort(ordenDia), color = coloresDelDia(f, lista)
        const pend = datos.pendientes.filter((p) => !p.hecho && p.fecha_limite === f)
        const citas = eventosEntre(datos.eventos, f, f).map((x) => x.e)
        const todo: (Actividad | Pendiente | Evento)[] = [...citas, ...lista, ...pend]
        return (
          <button key={f} className={`mes-dia${f.startsWith(mes) ? '' : ' otro'}`} onClick={() => irA(f, 'dia')}
            aria-label={`${fechaLarga(f)}${f === hoy ? ', hoy' : ''}: ${lista.length} ${lista.length === 1 ? 'actividad' : 'actividades'}${citas.length ? `, ${citas.length} en la agenda` : ''}${pend.length ? ` y ${pend.length} ${pend.length === 1 ? 'pendiente' : 'pendientes'}` : ''}`}>
            <span className={`numero-dia${f === hoy ? ' es-hoy c-frambuesa' : ''}`}>{dia(f)}</span>
            {todo.slice(0, 3).map((x) => 'repite' in x ? <span key={x.id} className={`ficha evento c-${x.color}`}>{tituloCorto(x.titulo, undefined, true)}</span> : 'titulo' in x
              ? <span key={x.id} className={`ficha c-${color.get(x.id)}`}>{tituloCorto(x.titulo, datos.proyectos.find((p) => p.id === x.proyecto_id)?.nombre, true)}</span>
              : <span key={x.id} className="ficha pendiente">{tituloCorto(x.texto, undefined, true)}</span>)}
            {todo.length > 3 && <span className="chico">+{todo.length - 3}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function MiniCalendario({ fecha, modo, mes, setMes }: { fecha: string; modo: Modo; mes: string; setMes: (f: string) => void }) {
  const { datos, hoy, irA } = useApp()
  const semanas = semanasDelMes(mes)
  const con = new Set([...eventosEntre(datos.eventos, semanas[0][0], semanas.at(-1)![6]).map((x) => x.fecha), ...datos.actividades.map((a) => a.fecha), ...datos.pendientes.filter((p) => !p.hecho).map((p) => p.fecha_limite)])
  const vista = modo === 'mes' ? null : semanaDe(fecha)[0]
  return (
    <section className="panel mini c-baya" aria-label="Mini calendario">
      <div className="mini-cabeza">
        <button className="enlace" aria-label="Mes anterior" onClick={() => setMes(sumarMeses(mes, -1))}>←</button>
        <h3 aria-live="polite">{mesLargo(mes)}</h3>
        <button className="enlace" aria-label="Mes siguiente" onClick={() => setMes(sumarMeses(mes, 1))}>→</button>
      </div>
      <div className="mini-dias" aria-hidden="true">{['L', 'K', 'M', 'J', 'V', 'S', 'D'].map((d) => <span key={d}>{d}</span>)}</div>
      {semanas.map((s) => (
        <div key={s[0]} className={`mini-semana${s[0] === vista ? ' c-frambuesa' : ''}`}>
          {s.map((f) => (
            <button key={f} className={`mini-dia${f.slice(0, 7) === mes.slice(0, 7) ? '' : ' otro'}`} aria-current={f === hoy ? 'date' : undefined}
              aria-label={`${fechaLarga(f)}${con.has(f) ? ', tiene algo anotado' : ''}`} title={fechaCorta(f)} onClick={() => irA(f)}>
              <span className={f === hoy ? 'c-naranja' : undefined}>{dia(f)}</span>
              {con.has(f) && <i aria-hidden="true" />}
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}
