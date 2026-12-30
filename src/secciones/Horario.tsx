import { Palomita } from '../componentes/Icono.tsx'
import { useState, type CSSProperties, type FormEvent } from 'react'
import { aHora, diaSemana, minutos } from '../../supabase/functions/_shared/fechas.ts'
import { NOMBRES_TONO, TONOS, type Bloque, type ColorProyecto, type Datos, type Tono } from '../../supabase/functions/_shared/tipos.ts'
import { validarBloque } from '../../supabase/functions/_shared/validar.ts'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { letraSobre } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { colorHorario, espacioDe } from '../lib/espacios.ts'
import { ahoraYSigue, delDia, horasCortas, minutosHorario, tituloCorto } from '../lib/horas.ts'
import { ubicar } from '../lib/traslapes.ts'

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const LETRAS = 'LKMJVSD', ALTO = 40
type Valor = Pick<Bloque, 'espacio' | 'titulo' | 'color' | 'dias' | 'inicio' | 'fin'> & { original?: Bloque; recuperado?: boolean }

type Pintable = Tono | ColorProyecto
const colorEn = (d: Datos) => (b: Pick<Bloque, 'espacio' | 'color'>): Pintable => b.color ?? colorHorario(espacioDe(d, b.espacio))
/** Letra blanca, menos en los tres tonos pálidos, donde no se leería. */
const PALIDOS: Tono[] = ['ocre-claro', 'oliva-claro', 'lavanda-claro']
const pintar = (t: Pintable) => (t.startsWith('#') ? { background: t, color: letraSobre(t) } : { background: TONOS[t as Tono], color: PALIDOS.includes(t as Tono) ? 'var(--negro)' : 'var(--blanco)' })
const nombreTono = (t: Tono) => t.replace('-', ' ')

/** La semana típica: trabajo, U y personal juntos, sin importar qué espacio esté abierto. */
export function Horario() {
  const { todo, espacio, hoy, hora } = useApp()
  const [abierto, setAbierto] = useState<(Valor & { llave: number }) | null>(null)
  const hoyN = diaSemana(hoy), [dia, setDia] = useState(hoyN)
  const h = todo.horario, colorDe = colorEn(todo)
  const abrir = (v: Partial<Valor> = {}) => setAbierto({ espacio, titulo: '', color: null, dias: [], inicio: '', fin: '', ...v, llave: Date.now() })
  const editar = (b: Bloque) => abrir({ ...b, original: b })
  const usados = todo.espacios.map((e) => [e.id, minutosHorario(h.filter((b) => b.espacio === e.id))] as const).filter(([, m]) => m)
  const { ahora, sigue } = ahoraYSigue(h, hoyN, hora)
  const frase = [ahora && `Ahora: ${ahora.titulo}, hasta las ${ahora.fin}.`, sigue && `${ahora ? 'Sigue' : 'Hoy sigue'} ${sigue.titulo} a las ${sigue.inicio}.`].filter(Boolean).join(' ')
  const formulario = abierto && <FormBloque key={abierto.llave} valor={abierto} alCerrar={() => setAbierto(null)} reabrir={abrir} />

  if (!h.length) return (
    <section className="hoja-blanca horario-vacio" aria-labelledby="i-horario">
      <div>
        <h2 id="i-horario">Mi horario</h2>
        <p className="gris">Aquí va tu semana completa, con todos tus espacios juntos. Lo armás una vez y se repite cada semana.</p>
        <button className="boton" onClick={() => abrir()}>Armar mi horario</button>
      </div>
      <div className="horario-muestra" aria-hidden="true">{[...LETRAS].map((l, i) => <span key={l} className={i === hoyN ? 'es-hoy' : undefined}>{l}</span>)}</div>
      {formulario}
    </section>
  )

  const h0 = Math.min(...h.map((b) => Math.floor(minutos(b.inicio) / 60))), h1 = Math.max(...h.map((b) => Math.ceil(minutos(b.fin) / 60)))
  const horas = Array.from({ length: h1 - h0 }, (_, i) => h0 + i), m = minutos(hora)
  return (
    <section className="hoja-blanca mi-horario" aria-labelledby="i-horario">
      <div className="horario-cabeza">
        <div><h2 id="i-horario">Mi horario</h2><p className="gris">{frase || 'Hoy no te queda nada fijo.'}</p></div>
        <ul className="horario-totales">{usados.map(([e, t]) => {
          // El punto solo sale si todo ese espacio tiene un mismo color.
          const colores = [...new Set(h.filter((b) => b.espacio === e).map(colorDe))]
          return <li key={e}>{colores.length === 1 && <i className="punto" style={pintar(colores[0])} aria-hidden="true" />}{espacioDe(todo, e).nombre} <b>{horasCortas(t)}</b></li>
        })}</ul>
        <button className="boton borde" onClick={() => abrir()}>+ Agregar</button>
      </div>

      <div className="sem" style={{ '--alto': `${ALTO}px` } as CSSProperties}>
        <span />
        {DIAS.map((d, i) => <div key={d} className={`sem-dia${i === hoyN ? ' es-hoy' : ''}`}>{d.slice(0, 3).toLowerCase()}</div>)}
        <div className="sem-eje" aria-hidden="true">{horas.map((x) => <span key={x}>{x}:00</span>)}</div>
        {DIAS.map((d, i) => {
          const lista = delDia(h, i), lugar = ubicar(lista, 'dia')
          return (
            <div key={d} role="group" aria-label={d} className={`sem-columna${i === hoyN ? ' de-hoy' : ''}`}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return
                const x = h0 * 60 + Math.floor((e.clientY - e.currentTarget.getBoundingClientRect().top) / (ALTO / 2)) * 30
                abrir({ dias: [i], inicio: aHora(x), fin: aHora(x + 60) })
              }}>
              {lista.map((b) => {
                const l = lugar.get(b.id)!, alto = Math.max(20, (minutos(b.fin) - minutos(b.inicio)) / 60 * ALTO)
                return (
                  <button key={b.id} className="sem-bloque" title={`${b.titulo} · ${b.inicio}–${b.fin}`} aria-label={`${b.titulo}, ${espacioDe(todo, b.espacio).nombre}, de ${b.inicio} a ${b.fin}. Editar`} onClick={() => editar(b)}
                    style={{ ...pintar(colorDe(b)), top: (minutos(b.inicio) / 60 - h0) * ALTO, height: alto, left: `${l.izquierda}%`, width: `${l.ancho}%` }}>
                    <b style={{ WebkitLineClamp: Math.max(1, Math.min(3, Math.floor((alto - 8) / 17))) }}>{tituloCorto(b.titulo)}</b>
                  </button>
                )
              })}
              {i === hoyN && m >= h0 * 60 && m <= h1 * 60 && <div className="linea-ahora" style={{ top: (m / 60 - h0) * ALTO }} role="img" aria-label={`Ahora son las ${hora}`} />}
            </div>
          )
        })}
      </div>

      {/* En celular se ve un día a la vez. */}
      <div className="sem-celular">
        <div className="selector" role="group" aria-label="Día">{DIAS.map((d, i) => <button key={d} aria-pressed={dia === i} aria-label={`${d}${i === hoyN ? ', hoy' : ''}`} onClick={() => setDia(i)}>{LETRAS[i]}</button>)}</div>
        {!delDia(h, dia).length && <p className="vacio">Nada fijo ese día.</p>}
        <ul className="dia-lista">{delDia(h, dia).map((b) => (
          <li key={b.id}><button onClick={() => editar(b)} aria-label={`Editar ${b.titulo}`}><span className="chico">{b.inicio}<br />{b.fin}</span><span className="dia-ficha"><i style={pintar(colorDe(b))} aria-hidden="true" /><b>{b.titulo}</b><span className="chico">{espacioDe(todo, b.espacio).nombre}</span></span></button></li>
        ))}</ul>
      </div>
      {formulario}
    </section>
  )
}

function FormBloque({ valor, alCerrar, reabrir }: { valor: Valor; alCerrar: () => void; reabrir: (v: Valor) => void }) {
  const { todo, guardar, intentar, avisar } = useApp(), colorDe = colorEn(todo)
  const o = valor.original
  const [v, setV] = useState<Valor>(valor), [base, setBase] = useState<Valor>(valor)
  const [error, setError] = useState(''), [listo, setListo] = useState(''), [ocupado, setOcupado] = useState(false)
  const poner = (x: Partial<Valor>) => { setV({ ...v, ...x }); setError(''); setListo('') }

  function cerrar() {
    alCerrar()
    if (valor.recuperado || JSON.stringify(v) !== JSON.stringify(base)) avisar({ mensaje: 'Cerraste sin guardar.', accion: 'Seguir editando', alTocar: () => reabrir({ ...v, recuperado: true }) })
  }
  async function guardarlo(otro: boolean) {
    if (ocupado) return
    setOcupado(true)
    try {
      const b = validarBloque({ id: o?.id ?? crypto.randomUUID(), creado: o?.creado ?? new Date().toISOString(), espacio: v.espacio, titulo: v.titulo, color: v.color, dias: v.dias, inicio: v.inicio, fin: v.fin }, todo.espacios)
      await guardar([{ tabla: 'horario', antes: o ?? null, despues: b }], otro ? undefined : o ? 'Horario actualizado.' : 'Agregado a tu horario.')
      if (!otro) return alCerrar()
      // Se conservan el espacio y los días, que suelen repetirse.
      const limpio = { espacio: v.espacio, titulo: '', color: null, dias: v.dias, inicio: '', fin: '' }
      setV(limpio); setBase(limpio); setError(''); setListo(`${b.titulo} ya está en tu horario. Seguí con el próximo.`)
      document.getElementById('bloque-titulo')?.focus()
    } catch (x) { setError(explicar(x)) }
    setOcupado(false)
  }
  return (
    <Ventana titulo={o ? 'Editar horario' : 'Agregar a mi horario'} alCerrar={cerrar}>
      <form className="ventana sin-margen" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void guardarlo(false) }}>
        <p role="status" className={listo ? 'listo-aviso' : 'solo-lector'}>{listo}</p>
        <label className="campo"><span>¿Qué es?</span><input id="bloque-titulo" data-foco maxLength={80} placeholder="Una clase, el trabajo, el gimnasio…" value={v.titulo} onChange={(e) => poner({ titulo: e.target.value })} /></label>
        <fieldset><legend>Espacio</legend><div className="opciones">
          {todo.espacios.map((e) => <label key={e.id} className="opcion"><input type="radio" name="espacio" checked={v.espacio === e.id} onChange={() => poner({ espacio: e.id })} /><span>{e.nombre}</span></label>)}
        </div></fieldset>
        <fieldset><legend>Color</legend><div className="opciones tonos">
          {NOMBRES_TONO.map((c) => <label key={c} className="opcion color" title={nombreTono(c)}><input type="radio" name="color" aria-label={nombreTono(c)} checked={colorDe(v) === c} onChange={() => poner({ color: c })} /><span style={pintar(c)}>{colorDe(v) === c && <Palomita t={18} sola />}</span></label>)}
        </div></fieldset>
        <fieldset><legend>Días</legend><div className="opciones dias">
          {DIAS.map((d, i) => <label key={d} className="opcion" title={d}><input type="checkbox" aria-label={d} checked={v.dias.includes(i)} onChange={(e) => poner({ dias: e.target.checked ? [...v.dias, i].sort() : v.dias.filter((x) => x !== i) })} /><span>{LETRAS[i]}</span></label>)}
        </div></fieldset>
        <div className="fila">
          <label className="campo"><span>Desde</span><input type="time" value={v.inicio} onChange={(e) => poner({ inicio: e.target.value })} /></label>
          <label className="campo"><span>Hasta</span><input type="time" value={v.fin} onChange={(e) => poner({ fin: e.target.value })} /></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>Guardar</button>
          {!o && <button type="button" className="boton borde" disabled={ocupado} onClick={() => void guardarlo(true)}>Guardar y agregar otro</button>}
          {o && <button type="button" className="enlace derecha" onClick={async () => { if (await intentar([{ tabla: 'horario', antes: o, despues: null }], `Quitaste ${o.titulo} de tu horario.`)) alCerrar() }}>Eliminar</button>}
        </div>
      </form>
    </Ventana>
  )
}
