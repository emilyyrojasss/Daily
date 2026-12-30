import { useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { dia, diaSemana, fechaCorta, fechaLarga, mesLargo, nombreDia, nombreMes, rangoMes, semanasDelMes, sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import type { Cambio, Espacio, Evento, Habito, Meta } from '../../supabase/functions/_shared/tipos.ts'
import { validarMeta } from '../../supabase/functions/_shared/validar.ts'
import { EnPortada } from '../componentes/EnPortada.tsx'
import { Icono, Palomita } from '../componentes/Icono.tsx'
import { explicar } from '../datos/errores.ts'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import type { Pestana } from './Menu.tsx'
import { fraseDe, versiculoDe } from '../lib/animo.ts'
import { duracion, textoHoras } from '../lib/horas.ts'
import { porMes, propios, proximoRepaso } from '../lib/finanzas.ts'
import { dinero, eventosEntre, numeroTexto, racha, type Cita } from '../lib/plan.ts'

export const horasEvento = (e: Evento) => (e.inicio ? (e.fin ? `${e.inicio}–${e.fin}` : e.inicio) : 'Todo el día')
const REPITE = { semana: 'cada semana', mes: 'cada mes', anio: 'cada año' }

/** El mes que se está viendo, con sus flechas en la portada. */
function useMes() {
  const { hoy } = useApp()
  const [mes, setMes] = useState(hoy.slice(0, 7))
  const mover = (n: number) => setMes(sumarMeses(`${mes}-01`, n).slice(0, 7))
  return [mes, <EnPortada><div className="g-mover pf-mes"><button className="boton borde redondo" aria-label="Mes anterior" onClick={() => mover(-1)}>←</button><b aria-live="polite">{mesLargo(`${mes}-01`)}</b><button className="boton borde redondo" aria-label="Mes siguiente" onClick={() => mover(1)}>→</button></div></EnPortada>] as const
}

export function NotaEjemplo() {
  const { todo } = useApp()
  return [...todo.eventos, ...todo.habitos, ...todo.movimientos].some((x) => x.id.startsWith('ejemplo-')) && <p className="chico">Los datos de esta página son inventados y no se guardan. Desaparecen cuando agregués lo tuyo.</p>
}

/** La entrada a todo: el día, el mes, las metas y un vistazo de hábitos y finanzas. */
export function Perfil({ abrir, ir }: { abrir: (e: Espacio | null) => void; ir: (p: Pestana) => void }) {
  const { todo, hoy, planear } = useApp()
  const [mes, flechas] = useMes(), verso = versiculoDe(hoy)
  return (
    <div className="pf">
      {flechas}
      <div className="notitas">
        <blockquote className="notita c-oliva"><p className="numero">{fraseDe(hoy)}</p></blockquote>
        <blockquote className="notita versiculo hoja-blanca"><p>{verso.texto}</p><footer>{verso.cita}</footer></blockquote>
      </div>
      <div className="pf-tres"><Agenda key={mes} mes={mes} /><Metas mes={mes} /></div>
      <div className="widgets dos"><HabitosDeHoy ir={ir} /><VistazoFinanzas ir={ir} /></div>
      <section aria-labelledby="p-esp">
        <div className="panel-cabeza"><h2 id="p-esp">Mis espacios</h2><span className="pf-enlaces"><button className="enlace" onClick={() => planear({ tipo: 'perfil', original: todo.perfil ?? undefined })}>{todo.perfil?.nombre ? 'Editar perfil' : 'Poner tu nombre'}</button><button className="enlace" onClick={() => abrir(null)}>Editar espacios</button></span></div>
        <div className="pf-espacios">{todo.espacios.map((e) => <button key={e.id} className={`c-${e.color}`} style={pintura(e.color)} aria-label={`Ir a ${e.nombre}`} onClick={() => abrir(e.id)}><Icono nombre={e.icono} t={28} /><span className="numero">{e.nombre}</span></button>)}</div>
      </section>
      <NotaEjemplo />
    </div>
  )
}

export function PaginaHabitos() {
  const [mes, flechas] = useMes()
  return <div className="pf">{flechas}<Habitos mes={mes} /><NotaEjemplo /></div>
}


const marcarHabito = (h: Habito, f: string): Cambio => ({ tabla: 'habitos', antes: h, despues: { ...h, hechos: h.hechos.includes(f) ? h.hechos.filter((x) => x !== f) : [...h.hechos, f].sort() } })

function HabitosDeHoy({ ir }: { ir: (p: Pestana) => void }) {
  const { todo, hoy, intentar } = useApp()
  const l = todo.habitos, van = l.filter((h) => h.hechos.includes(hoy)).length
  return (
    <section className="hoja-blanca" aria-labelledby="p-hh">
      <div className="panel-cabeza"><h2 id="p-hh">Hábitos de hoy{l.length > 0 && <span className="gris"> {van} de {l.length}</span>}</h2><button className="enlace" onClick={() => ir('habitos')}>{l.length ? 'Ver todo' : 'Empezar uno'}</button></div>
      {!l.length && <p className="vacio">Marcá aquí lo que querés hacer todos los días.</p>}
      <ul className="pf-hoy">{l.map((h) => { const si = h.hechos.includes(hoy), r = racha(h.hechos, hoy); return (
        <li key={h.id}><button role="checkbox" aria-checked={si} onClick={() => void intentar([marcarHabito(h, hoy)])}><i className={si ? `t-${h.color}` : undefined} style={si && h.color.startsWith('#') ? { color: h.color } : undefined} aria-hidden="true">{si && <Palomita t={26} />}</i><span>{h.nombre}</span><span>{r} {r === 1 ? 'día' : 'días'}</span></button><button className="pf-quitar" title="Quitar" aria-label={`Quitar hábito: ${h.nombre}`} onClick={() => void intentar(...quitarHabito(h))}>✕</button></li>
      ) })}</ul>
    </section>
  )
}

function VistazoFinanzas({ ir }: { ir: (p: Pestana) => void }) {
  const { todo, hoy } = useApp()
  const plata = (n: number) => dinero(n, todo.perfil?.moneda ?? 'CRC'), aparte = todo.ahorros.reduce((s, a) => s + (porMes(a, hoy) ?? 0), 0)
  const movs = propios(todo.movimientos), r = proximoRepaso(hoy, (m) => movs.some((x) => x.fecha.startsWith(m)))
  return (
    <section className="pf-vistazo c-frambuesa" aria-labelledby="p-pm">
      <h2 id="p-pm">{todo.ahorros.length ? 'Llevás ahorrado' : 'Tus finanzas'}</h2>
      <p className="numero">{todo.ahorros.length ? plata(todo.ahorros.reduce((s, a) => s + a.ahorrado, 0)) : 'Poné una meta'}</p>
      <dl>{aparte > 0 && <div><dt>Por apartar</dt><dd>{plata(aparte)} al mes</dd></div>}<div><dt>{r.toca ? 'Te toca' : 'Próximo repaso'}</dt><dd>{r.toca ? `Repaso de ${nombreMes(`${r.mes}-01`)}` : fechaCorta(r.fecha)}</dd></div></dl>
      <button className="boton blanco" onClick={() => ir('finanzas')}>Ver finanzas</button>
    </section>
  )
}

/** El día escogido con todo lo que tiene (agenda, horario y pendientes) y, al lado, el mes para moverse. */
/** Filas vacías, como en una agenda de papel: cada tarjeta tiene al menos seis y todas calzan. */
const renglones = (n: number) => Array.from({ length: Math.max(0, 6 - n) }, (_, i) => <li key={i} className="vacio" aria-hidden="true" />)

function Agenda({ mes }: { mes: string }) {
  const { todo, hoy, hora, planear } = useApp()
  const [a, b] = rangoMes(`${mes}-01`), semanas = semanasDelMes(a), fin = semanas.at(-1)![6]
  const [sel, setSel] = useState(hoy.startsWith(mes) ? hoy : a)
  const citas = eventosEntre(todo.eventos, semanas[0][0], fin), luego = eventosEntre(todo.eventos, sumarDias(sel, 1), sumarDias(sel, 60)).slice(0, Math.min(6, Math.max(4, todo.metas.filter((m) => m.mes === mes).length + 1)))
  const filas = [
    ...eventosEntre(todo.eventos, sel, sel).map(({ e }) => ({ id: e.id, titulo: e.titulo, inicio: e.inicio, fin: e.fin, dato: [e.repite && REPITE[e.repite], e.nota].filter(Boolean).join(' · '), e })),
    ...todo.horario.filter((h) => h.dias.includes(diaSemana(sel))).map((h) => ({ id: h.id, titulo: h.titulo, inicio: h.inicio, fin: h.fin, dato: '', e: null })),
    ...todo.pendientes.filter((x) => !x.hecho && x.fecha_limite === sel).map((x) => ({ id: x.id, titulo: x.texto, inicio: null, fin: null, dato: 'Vence este día', e: null })),
  ].sort((x, y) => (x.inicio ?? '').localeCompare(y.inicio ?? ''))
  const delMes = citas.filter((c) => c.fecha >= a && c.fecha <= b).length
  const abrir = (e: Evento) => planear({ tipo: 'evento', original: e })
  const foco = sel >= semanas[0][0] && sel <= fin ? sel : a
  function flecha(e: KeyboardEvent<HTMLButtonElement>, f: string) {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const x = n && document.querySelector<HTMLElement>(`[data-pf-dia="${sumarDias(f, n)}"]`)
    if (x) { e.preventDefault(); x.focus() }
  }
  return (
    <>
      <section className="pf-dia c-naranja" aria-label={`Agenda del ${fechaLarga(sel)}`}>
        <div className="pf-cab"><span className="numero" aria-hidden="true">{dia(sel)}</span><div><h2>{nombreDia(sel)}</h2><p>{sel === hoy ? 'hoy' : `de ${nombreMes(sel)}`}</p></div></div>
        {!filas.length && <p className="pf-libre">{sel < hoy ? 'No hubo nada agendado este día.' : 'Tenés el día libre. Agendá una cita, una entrega o un rato para vos.'}</p>}
        <ul>{filas.map((x) => {
          const ahora = sel === hoy && x.inicio && x.fin && x.inicio <= hora && hora < x.fin
          const texto = <><span className="pf-hora">{x.inicio ?? 'Todo el día'}</span><span className="pf-que"><span>{x.titulo}</span>{(ahora || x.dato) && <span className="chico">{[ahora && 'Ahora', x.dato].filter(Boolean).join(' · ')}</span>}</span>{x.inicio && x.fin && <span className="pf-dura">{textoHoras(duracion(x))}</span>}</>
          return <li key={x.id} className={x.e ? 'agendado' : undefined}>{x.e ? <button aria-label={`Editar ${x.titulo}, ${horasEvento(x.e)}`} onClick={() => abrir(x.e!)}>{texto}</button> : <div>{texto}</div>}</li>
        })}{renglones(filas.length || 1)}</ul>
        <button className="pf-agregar" onClick={() => planear({ tipo: 'evento', v: { fecha: sel } })}><span>Agregar un evento</span><span aria-hidden="true">+</span></button>
      </section>
      <section className="hoja-blanca pf-calen" aria-label={`Agenda de ${mesLargo(a)}`}>
        <div className="pf-cab"><span className="numero">{delMes}</span><div><h2>{delMes === 1 ? 'evento' : 'eventos'}</h2><p>en {nombreMes(a)}</p></div></div>
        <div className="pf-rejilla">
          {'LKMJVSD'.split('').map((x) => <span key={x} aria-hidden="true">{x}</span>)}
          {semanas.flat().map((f) => {
            const l = citas.filter((c) => c.fecha === f)
            return <button key={f} className={[f < a || f > b ? 'otro' : '', f === hoy ? 'es-hoy' : '', l.length ? 'lleno' : ''].filter(Boolean).join(' ') || undefined} data-pf-dia={f} tabIndex={f === foco ? 0 : -1} aria-pressed={f === sel} onKeyDown={(e) => flecha(e, f)} aria-label={`${fechaLarga(f)}${f === hoy ? ', hoy' : ''}${l.length ? `, ${l.length} en la agenda` : ''}`} title={l.map((c) => c.e.titulo).join(', ') || undefined} onClick={() => setSel(f)}>
              <span className="pf-citas">{l.slice(0, 2).map(({ e }) => <i key={e.id} className={`c-${e.color}`} />)}</span><b>{dia(f)}</b></button>
          })}
        </div>
      </section>
      <section className="hoja-blanca pf-luego" aria-labelledby="p-luego">
        <div className="pf-sub"><h2 id="p-luego">Lo que viene</h2></div>
        {!luego.length && <p>Nada agendado después de este día.</p>}
        <ul>{luego.map(({ e, fecha }) => <li key={e.id + fecha}><button onClick={() => abrir(e)} aria-label={`Editar ${e.titulo}, ${fechaLarga(fecha)}`}><i className={`c-${e.color}`} aria-hidden="true" /><span>{e.titulo}</span><span>{fechaCorta(fecha)}</span></button></li>)}</ul>
      </section>
    </>
  )
}

const IDEAS_META = ['Leer un libro', 'Ordenar la casa', 'Terminar algo pendiente'], IDEAS_HABITO = ['Tomar agua', 'Leer', 'Entrenar', 'Dormir 8 horas']
const LLAVE_IDEAS = 'my-daily-ideas-quitadas'
/** Ideas para empezar. Las que se quitan no vuelven a salir en este navegador. */
function useIdeas(clase: string, todas: string[]) {
  const [fuera, setFuera] = useState<string[]>(() => { try { const x = JSON.parse(localStorage.getItem(LLAVE_IDEAS) ?? '[]'); return Array.isArray(x) ? x : [] } catch { return [] } })
  const quitar = (x: string) => { const n = [...fuera, `${clase}:${x}`]; setFuera(n); try { localStorage.setItem(LLAVE_IDEAS, JSON.stringify(n)) } catch { /* sin espacio: solo se quita por ahora */ } }
  return [todas.filter((x) => !fuera.includes(`${clase}:${x}`)), quitar] as const
}
const quitarHabito = (h: Habito): [Cambio[], string] => [[{ tabla: 'habitos', antes: h, despues: null }], `Quitaste ${h.nombre}.`]

function Metas({ mes }: { mes: string }) {
  const { todo, guardar, intentar, planear } = useApp()
  const [texto, setTexto] = useState(''), [error, setError] = useState(''), [ideas, quitarIdea] = useIdeas('meta', IDEAS_META)
  const lista = todo.metas.filter((m) => m.mes === mes).sort((a, b) => Number(a.hecha) - Number(b.hecha) || a.creado.localeCompare(b.creado))
  const antes = sumarMeses(`${mes}-01`, -1), quedaron = lista.length ? [] : todo.metas.filter((m) => m.mes === antes.slice(0, 7) && !m.hecha)
  const nueva = (m: Partial<Meta>): Cambio => ({ tabla: 'metas', antes: null, despues: validarMeta({ id: crypto.randomUUID(), creado: new Date().toISOString(), mes, texto: '', objetivo: null, avance: 0, hecha: false, ...m }) })
  const poner = (m: Meta, x: Partial<Meta>) => intentar([{ tabla: 'metas', antes: m, despues: { ...m, ...x } }])
  async function agregar(e: FormEvent) {
    e.preventDefault()
    try { await guardar([nueva({ texto })]); setTexto(''); setError('') } catch (x) { setError(explicar(x)) }
  }
  return (
    <section className="pf-metas c-baya" aria-labelledby="p-metas">
      <div className="pf-sub"><h2 id="p-metas">Metas de {nombreMes(`${mes}-01`)}</h2>{lista.length > 0 && <span>{lista.filter((m) => m.hecha).length} de {lista.length}</span>}</div>
        {!lista.length && <><p className="pf-libre">¿Qué querés lograr este mes? Escribilo abajo{ideas.length > 0 && ' o empezá con una idea'}.</p><ul className="pf-ideas">{ideas.map((x) => <li key={x}><button onClick={() => planear({ tipo: 'meta', v: { titulo: x, mes } })}><span>{x}</span><span aria-hidden="true">+</span></button><button className="pf-quitar" title="Quitar" aria-label={`Quitar idea: ${x}`} onClick={() => quitarIdea(x)}>✕</button></li>)}</ul></>}
        {quedaron.length > 0 && <button className="boton blanco" onClick={() => void intentar(quedaron.map((m) => nueva({ texto: m.texto, objetivo: m.objetivo, avance: m.avance })), 'Metas copiadas.')}>Traer {quedaron.length === 1 ? 'la que quedó' : `las ${quedaron.length} que quedaron`} de {nombreMes(antes)}</button>}
        <ul className="pf-lista">{lista.map((m) => (
          <li key={m.id}>
            <button className="marca" role="checkbox" aria-checked={m.hecha} aria-label={`Meta lograda: ${m.texto}`} onClick={() => void poner(m, m.hecha ? { hecha: false, avance: m.objetivo ? Math.max(0, m.objetivo - 1) : 0 } : { hecha: true, avance: m.objetivo ?? 0 })}><span>{m.hecha && <Palomita t={24} />}</span></button>
            <button className="pf-meta" aria-label={`Editar meta: ${m.texto}`} onClick={() => planear({ tipo: 'meta', original: m })}><span>{m.texto}</span></button>
            {m.objetivo && !m.hecha && <button className="mas" title="Sumar 1" aria-label={`Sumar 1 a ${m.texto}`} onClick={() => { const avance = Math.min(m.objetivo!, m.avance + 1); void poner(m, { avance, hecha: avance >= m.objetivo! }) }}>+1</button>}
            {m.objetivo && <span className="pf-cuenta">{numeroTexto(m.avance)} de {numeroTexto(m.objetivo)}</span>}
            <button className="pf-quitar" title="Quitar" aria-label={`Quitar meta: ${m.texto}`} onClick={() => void intentar([{ tabla: 'metas', antes: m, despues: null }], 'Meta eliminada.')}>✕</button>
          </li>
        ))}</ul>
        <form className="plan-rapido" onSubmit={agregar}><input aria-label="Nueva meta" placeholder="Agregar una meta" maxLength={200} value={texto} onChange={(e) => { setTexto(e.target.value); setError('') }} /><button className="mas" aria-label="Agregar meta" title="Agregar">+</button></form>
        {error && <p role="alert">{error}</p>}
    </section>
  )
}

/** Lo agendado, agrupado por día: la fecha sale una sola vez. */
export function ListaCitas({ citas }: { citas: Cita[] }) {
  const { hoy, planear } = useApp()
  const dias = [...new Set(citas.map((c) => c.fecha))]
  return (
    <ul className="citas">{dias.map((f) => (
      <li key={f} className={f === hoy ? 'es-hoy' : undefined}>
        <div className="cita-dia" aria-hidden="true"><b className="numero">{dia(f)}</b><span>{f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana' : nombreDia(f)}</span></div>
        <div>{citas.filter((c) => c.fecha === f).map(({ e }) => (
          <button key={e.id} onClick={() => planear({ tipo: 'evento', original: e })} aria-label={`Editar ${e.titulo}, ${fechaLarga(f)}, ${horasEvento(e)}`}>
            <i className={`c-${e.color}`} /><span className="cita-texto"><span>{e.titulo}</span>{(e.repite || e.nota) && <span className="chico">{[e.repite && REPITE[e.repite], e.nota].filter(Boolean).join(' · ')}</span>}</span><span className="cita-hora">{horasEvento(e)}</span>
          </button>
        ))}</div>
      </li>
    ))}</ul>
  )
}

/** Cada hábito es una ficha de su color, con su mes para marcar. */
/** Una tarjeta por hábito: hoy, el mes para marcar y cómo han ido los últimos seis meses. */
function Habitos({ mes }: { mes: string }) {
  const { todo, hoy, intentar, planear } = useApp()
  const [ideas, quitarIdea] = useIdeas('habito', IDEAS_HABITO)
  const l = todo.habitos, [a, b] = rangoMes(`${mes}-01`)
  const dias = [...Array.from({ length: diaSemana(a) }, () => null), ...Array.from({ length: dia(b) }, (_, i) => sumarDias(a, i))]
  const meses = Array.from({ length: 6 }, (_, i) => sumarMeses(a, i - 5)), foco = hoy.startsWith(mes) ? hoy : a
  // De dos en dos; solo con tres van las tres en una fila.
  const columnas = l.length === 3 ? 3 : Math.min(l.length, 2) || 1
  const cambiar = (h: Habito, f: string) => void intentar([marcarHabito(h, f)])
  function flecha(e: KeyboardEvent<HTMLButtonElement>, f: string) {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const x = n && e.currentTarget.parentElement!.querySelector<HTMLElement>(`[data-celda="${sumarDias(f, n)}"]`)
    if (x) { e.preventDefault(); x.focus() }
  }
  return (
    <section aria-labelledby="p-hab">
      <div className="panel-cabeza"><h2 id="p-hab">{l.length ? `Hoy: ${l.filter((h) => h.hechos.includes(hoy)).length} de ${l.length}` : 'Empezá con uno'}</h2><button className="boton borde" onClick={() => planear({ tipo: 'habito' })}>+ Hábito</button></div>
      {!l.length && <div className="hoja-blanca pf-sin-habitos"><p>¿Qué querés hacer todos los días? {ideas.length ? 'Escogé uno para empezar.' : 'Tocá «+ Hábito» para empezar.'}</p>{ideas.length > 0 && <div>{ideas.map((x) => <span key={x} className="hab-idea"><button onClick={() => planear({ tipo: 'habito', v: { titulo: x } })}>{x}</button><button title="Quitar" aria-label={`Quitar idea: ${x}`} onClick={() => quitarIdea(x)}>✕</button></span>)}</div>}</div>}
      <div className="hab-lista" style={{ '--cols': columnas } as CSSProperties}>{l.map((h) => {
        const s = new Set(h.hechos), si = s.has(hoy), r = racha(h.hechos, hoy)
        const barras = meses.map((m) => {
          const [, fin] = rangoMes(m), hasta = m > hoy ? 0 : fin < hoy ? dia(fin) : dia(hoy), van = h.hechos.filter((f) => f.startsWith(m.slice(0, 7))).length
          return { m, van, hasta, pct: hasta ? Math.round((van / hasta) * 100) : 0 }
        }), este = barras[5]
        return (
          <article key={h.id} className={`hab hoja-blanca t-${h.color}`} style={h.color.startsWith('#') ? { color: h.color } : undefined} aria-label={h.nombre}><div>
            <div className="hab-cabeza"><button className="hab-nombre" aria-label={`Editar ${h.nombre}`} onClick={() => planear({ tipo: 'habito', original: h })}>{h.nombre}</button>
              <button className="hab-marca" role="checkbox" aria-checked={si} aria-label={`${h.nombre}, hoy`} onClick={() => cambiar(h, hoy)}><i aria-hidden="true">{si && <Palomita t={34} />}</i></button>
              <button className="pf-quitar" title="Quitar" aria-label={`Quitar hábito: ${h.nombre}`} onClick={() => void intentar(...quitarHabito(h))}>✕</button></div>
            <div className="hab-dias">
              {'LKMJVSD'.split('').map((x) => <span key={x} aria-hidden="true">{x}</span>)}
              {dias.map((f, i) => (f ? <button key={f} data-celda={f} data-hoy={f === hoy || undefined} aria-pressed={s.has(f)} disabled={f > hoy} tabIndex={f === foco ? 0 : -1} onKeyDown={(e) => flecha(e, f)} aria-label={`${h.nombre}, ${fechaLarga(f)}`} onClick={() => cambiar(h, f)}><i><span>{f > hoy ? '·' : dia(f)}</span></i></button> : <span key={`v${i}`} />))}
            </div>
            <div className="hab-meses">
              <p><span className="hab-racha"><b className="numero">{r}</b>{r === 1 ? 'día seguido' : 'días seguidos'}</span><span>{este.van} de {este.hasta} días</span></p>
              <ol aria-label="Porcentaje de días cumplidos por mes">{barras.map((x) => <li key={x.m} aria-label={`${nombreMes(x.m)}: ${x.van} de ${x.hasta} días, ${x.pct}%`}>{x === este && <span>{x.pct}%</span>}<i style={{ height: `${Math.max(3, x.pct * .64)}px` }} /><span>{nombreMes(x.m).slice(0, 3)}</span></li>)}</ol>
            </div></div>
          </article>
        )
      })}</div>
    </section>
  )
}
