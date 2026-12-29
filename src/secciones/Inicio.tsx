import { useRef, useState } from 'react'
import { fechaLarga, nombreDia, semanaDe, sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import { COLORES, ESPACIOS, type Color, type Espacio, type Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { Carpeta } from '../componentes/Carpeta.tsx'
import { Icono } from '../componentes/Icono.tsx'
import { supabase } from '../datos/supabase.ts'
import { useApp } from '../lib/contexto.ts'
import { enRango, horasCortas, ordenPendientes, porProyecto, textoHoras, totalMin } from '../lib/horas.ts'
import type { Pestana } from './Menu.tsx'
import { FilaPendiente } from './Pendientes.tsx'

/** Color del bloque de proyectos y de la tarjeta del chat, para que no se repitan. */
const BLOQUE_CHAT: Record<Espacio, Color> = { trabajo: 'baya', u: 'frambuesa', personal: 'baya' }

export function Inicio({ ir, verProyecto }: { ir: (p: Pestana) => void; verProyecto: (id: string) => void }) {
  const { datos, espacio, hoy, irA } = useApp()
  const s = semanaDe(hoy), acts = datos.actividades, color = ESPACIOS[espacio].color
  const semana = enRango(acts, s[0], s[6]), total = totalMin(semana), filas = porProyecto(semana, datos.proyectos).filter((f) => f.minutos)
  // Se compara contra los mismos días de la semana pasada, para que sea justo.
  const dif = totalMin(enRango(acts, s[0], hoy)) - totalMin(enRango(acts, sumarDias(s[0], -7), sumarDias(hoy, -7)))
  const faltan = datos.pendientes.filter((p) => !p.hecho).sort(ordenPendientes), hechos = datos.pendientes.length - faltan.length
  const parte = datos.pendientes.length ? Math.round((hechos / datos.pendientes.length) * 100) : 0
  const urgentes = faltan.filter((p) => p.fecha_limite && p.fecha_limite <= hoy).length
  const dias = s.map((f) => { const l = enRango(acts, f, f); return { f, n: l.length, m: totalMin(l) } }), tope = Math.max(1, ...dias.map((d) => d.m))

  return (
    <div className="resumen">
      <section className="panel r-estado" aria-labelledby="i-estado">
        <div className="panel-cabeza"><h2 id="i-estado">Tu semana</h2><button className="boton borde" onClick={() => ir('semanas')}>Comparar</button></div>
        <div className="anillo" role="img" aria-label={datos.pendientes.length ? `${parte}% de tus pendientes están listos` : 'Sin pendientes'}>
          <svg viewBox="0 0 120 120" fill="none" strokeWidth="4" aria-hidden="true"><circle cx="60" cy="60" r="57" stroke={COLORES.lavanda} />{parte > 0 && <circle cx="60" cy="60" r="57" stroke={COLORES.naranja} strokeLinecap="round" pathLength="100" strokeDasharray={`${parte} 100`} transform="rotate(-90 60 60)" />}</svg>
          <span className={`anillo-centro c-${color}`}><Icono nombre={espacio} t={44} /></span>
          <span className="anillo-dato c-naranja chico">{datos.pendientes.length ? `${parte}% listo` : 'Sin pendientes'}</span>
        </div>
        <p className="r-fecha">Hoy es {fechaLarga(hoy)}</p>
        <div className="r-total"><b className="numero">{horasCortas(total)}</b><span>{dif === 0 ? 'Igual que la semana pasada' : `${textoHoras(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} que hasta el ${nombreDia(hoy)} pasado`}</span></div>
        {filas.length > 0 && <ul className="partes chico" aria-label="Horas por proyecto esta semana">{filas.map((f) => <li key={f.id ?? 'sin'} style={{ flexGrow: f.minutos }} title={f.nombre}><i className={`c-${f.color}`} /><span className="solo-lector">{f.nombre}: </span>{horasCortas(f.minutos)}</li>)}</ul>}
        <div className="cifras">
          <button onClick={() => ir('pendientes')}><span className="cifra-icono c-naranja"><Icono nombre="campana" t={20} /></span><b className="numero">{urgentes}</b><span className="chico">Para hoy</span></button>
          <button onClick={() => ir('pendientes')}><span className="cifra-icono c-baya"><Icono nombre="pendientes" t={20} /></span><b className="numero">{faltan.length}</b><span className="chico">Por hacer</span></button>
          <button onClick={() => ir('pendientes')}><span className="cifra-icono c-oliva"><Icono nombre="listo" t={20} /></span><b className="numero">{hechos}</b><span className="chico">Listos</span></button>
        </div>
      </section>

      <BloqueProyectos ir={ir} verProyecto={verProyecto} />

      <section className="panel r-dias" aria-labelledby="i-dias">
        <div className="panel-cabeza"><h2 id="i-dias">Día por día</h2><button className="boton borde" onClick={() => irA(hoy, 'semana')}>Calendario</button></div>
        <div className="barras">
          {dias.map((d) => (
            <button key={d.f} onClick={() => irA(d.f, 'dia')} aria-label={`${fechaLarga(d.f)}${d.f === hoy ? ', hoy' : ''}: ${d.n} ${d.n === 1 ? 'actividad' : 'actividades'}, ${textoHoras(d.m)}. Ver día`}>
              <span className="barra-riel"><span className={`barra-llena c-${d.f === hoy ? color : 'lavanda'}`} style={{ height: `${(d.m / tope) * 100}%` }} />{d.m > 0 && <span className={`barra-dato chico${d.m / tope < 0.2 ? ' fuera' : ''}`} style={{ bottom: `calc(${(d.m / tope) * 100}% ${d.m / tope < 0.2 ? '+ 4px' : '- 32px'})` }}>{horasCortas(d.m)}</span>}</span>
              <span className={`barra-dia chico${d.f === hoy ? ` c-${color}` : ''}`}>{nombreDia(d.f).slice(0, 3)}</span>
            </button>
          ))}
        </div>
      </section>

      <TarjetaChat color={BLOQUE_CHAT[espacio]} />

      <section className="panel r-proximo" aria-labelledby="i-prox">
        <div className="panel-cabeza"><h2 id="i-prox">Lo próximo</h2><button className="boton borde" onClick={() => ir('pendientes')}>{faltan.length ? 'Ver todo' : 'Agregar'}</button></div>
        {!faltan.length && <p className="vacio">No tenés nada pendiente en {ESPACIOS[espacio].nombre}.</p>}
        <ul className="lista-pend dos">{faltan.slice(0, 6).map((p) => <FilaPendiente key={p.id} p={p} />)}</ul>
      </section>
    </div>
  )
}

function BloqueProyectos({ ir, verProyecto }: { ir: (p: Pestana) => void; verProyecto: (id: string) => void }) {
  const { datos, espacio } = useApp()
  const lista = useRef<HTMLUListElement>(null)
  const mover = (n: number) => lista.current?.scrollBy({ left: n * (lista.current.firstElementChild!.clientWidth + 12), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  return (
    <section className={`panel r-proyectos c-${ESPACIOS[espacio].color}`} aria-labelledby="i-proy">
      <div className="panel-cabeza"><h2 id="i-proy">Tus proyectos</h2>
        <div className="pie">
          {datos.proyectos.length > 1 && <span className="flechas"><button aria-label="Proyectos anteriores" onClick={() => mover(-1)}>←</button><button aria-label="Proyectos siguientes" onClick={() => mover(1)}>→</button></span>}
          <button className="boton borde" onClick={() => ir('proyectos')}>{datos.proyectos.length ? 'Ver todos' : '+ Proyecto'}</button>
        </div>
      </div>
      {!datos.proyectos.length ? <p className="proy-vacio">{SIN_PROYECTOS[espacio]}</p> : (
        <ul className="proys" ref={lista}>
          {datos.proyectos.map((p) => {
            const x = datosProyecto(datos, p), todos = datos.pendientes.filter((y) => y.proyecto_id === p.id).length, listo = todos ? Math.round(((todos - x.faltan) / todos) * 100) : 0
            return (
              <li key={p.id}><button className="proy" onClick={() => verProyecto(p.id)}>
                <b>{p.nombre}</b>
                <span className="proy-datos chico"><span>{x.total} {x.total === 1 ? 'actividad' : 'actividades'}</span><span>{x.faltan} {x.faltan === 1 ? 'pendiente' : 'pendientes'}</span></span>
                <span className="proy-horas"><span className="numero">{horasCortas(x.minutos)}</span><span className="chico">{todos ? `${listo}% listo` : 'Sin pendientes'}</span></span>
                <span className="proy-riel" aria-hidden="true"><i className={`c-${p.color}`} style={{ width: `${listo}%` }} /></span>
              </button></li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function TarjetaChat({ color }: { color: Color }) {
  const { contarle } = useApp()
  const [texto, setTexto] = useState('')
  return (
    <section className={`panel r-chat c-${color}`} aria-labelledby="i-chat">
      <p className="numero r-chat-lema">¿Qué hiciste hoy?</p>
      <form onSubmit={(e) => { e.preventDefault(); contarle(texto.trim()); setTexto('') }}>
        <h2 id="i-chat">Contale a Claude</h2>
        <div className="r-chat-campo">
          <label><span className="solo-lector">Mensaje para Claude</span><input maxLength={10000} disabled={!supabase} placeholder={supabase ? 'Contalo como te salga' : 'Se activa con Supabase'} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
          <button className="boton redondo" aria-label={texto.trim() ? 'Enviar a Claude' : 'Abrir el chat'}>→</button>
        </div>
      </form>
    </section>
  )
}

export function datosProyecto(d: ReturnType<typeof useApp>['datos'], p: Proyecto) {
  const l = d.actividades.filter((a) => a.proyecto_id === p.id)
  return { minutos: totalMin(l), total: l.length, hojas: Math.min(3, l.length), faltan: d.pendientes.filter((x) => x.proyecto_id === p.id && !x.hecho).length }
}

const SIN_PROYECTOS: Record<Espacio, string> = {
  trabajo: 'Todavía no tenés proyectos. Creá uno en la sección Proyectos.',
  u: 'Todavía no hay nada aquí. En la sección Proyectos podés crear una carpeta por cada curso.',
  personal: 'Todavía no hay nada aquí. En la sección Proyectos podés crear una carpeta para cada cosa: casa, ejercicio, viajes…',
}

export function Carpetas({ verProyecto }: { verProyecto: (id: string) => void }) {
  const { datos, espacio } = useApp()
  if (!datos.proyectos.length) return <p className="vacio">{SIN_PROYECTOS[espacio]}</p>
  return (
    <div className="carpetas">
      {datos.proyectos.map((p) => { const x = datosProyecto(datos, p); return <Carpeta key={p.id} proyecto={p} dato={horasCortas(x.minutos)} detalle={`${x.faltan} ${x.faltan === 1 ? 'pendiente' : 'pendientes'}`} hojas={x.hojas} alTocar={() => verProyecto(p.id)} /> })}
    </div>
  )
}
