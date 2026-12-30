import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { ColorProyecto } from '../../supabase/functions/_shared/tipos.ts'
import { pintura } from '../lib/color.ts'
import { Icono, type NombreIcono, Palomita } from './Icono.tsx'

export interface Opcion { valor: string; nombre: string; color?: ColorProyecto | 'ninguno'; icono?: NombreIcono }
const ALTO = 48

/** Una lista para escoger, con el estilo de la app en lugar del menú del sistema. El foco se queda en el botón. */
export function Desplegable({ valor, opciones, alCambiar, etiqueta, clase = '' }: { valor: string; opciones: Opcion[]; alCambiar: (v: string) => void; etiqueta?: string; clase?: string }) {
  const id = useId(), boton = useRef<HTMLButtonElement>(null), lista = useRef<HTMLUListElement>(null)
  const [abierto, setAbierto] = useState(false), [activa, setActiva] = useState(0), tecleo = useRef({ t: '', cuando: 0 })
  const actual = Math.max(0, opciones.findIndex((o) => o.valor === valor)), o = opciones[actual]

  useEffect(() => {
    if (!abierto) return
    const seguir = (e: Event) => { // la lista acompaña al botón; si el botón sale de la pantalla, se cierra
      if (e.type === 'scroll' && lista.current?.contains(e.target as Node)) return
      const r = boton.current!.getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) lista.current?.hidePopover(); else ubicar()
    }
    addEventListener('scroll', seguir, true); addEventListener('resize', seguir)
    return () => { removeEventListener('scroll', seguir, true); removeEventListener('resize', seguir) }
  }, [abierto])
  useEffect(() => { if (abierto) lista.current?.children[activa]?.scrollIntoView({ block: 'nearest' }) }, [abierto, activa])

  function ubicar() {
    const r = boton.current!.getBoundingClientRect(), l = lista.current!, ancho = Math.max(r.width, 210), alto = Math.min(opciones.length * ALTO + 14, 340)
    const x = boton.current!.closest('.renglon') ? r.right - ancho : r.left // en un renglón, alineada a la derecha
    const abajo = innerHeight - r.bottom - 14, arriba = r.top - 14, sube = abajo < alto && arriba > abajo
    Object.assign(l.style, { width: `${ancho}px`, maxHeight: `${Math.min(alto, sube ? arriba : abajo)}px`, left: `${Math.max(8, Math.min(x, innerWidth - ancho - 8))}px`, top: sube ? 'auto' : `${r.bottom + 6}px`, bottom: sube ? `${innerHeight - r.top + 6}px` : 'auto' })
  }
  const escoger = (i: number) => { lista.current?.hidePopover(); if (opciones[i].valor !== valor) alCambiar(opciones[i].valor) }

  function tecla(e: KeyboardEvent) {
    const mover = { ArrowDown: Math.min(activa + 1, opciones.length - 1), ArrowUp: Math.max(activa - 1, 0), Home: 0, End: opciones.length - 1 }[e.key]
    if (!abierto) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); lista.current?.showPopover() } return }
    if (mover !== undefined) { e.preventDefault(); setActiva(mover) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escoger(activa) }
    else if (e.key === 'Tab') lista.current?.hidePopover()
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const x = tecleo.current; x.t = e.timeStamp - x.cuando < 700 ? x.t + e.key.toLowerCase() : e.key.toLowerCase(); x.cuando = e.timeStamp
      const i = opciones.findIndex((y) => y.nombre.toLowerCase().startsWith(x.t)); if (i >= 0) setActiva(i)
    }
  }
  const marca = (x: Opcion) => (x.icono ? <Icono nombre={x.icono} t={20} /> : x.color ? <i className={`punto c-${x.color}`} style={pintura(x.color)} aria-hidden="true" /> : null)
  return (
    <>
      <button ref={boton} type="button" role="combobox" className={`desplegable ${clase}`} popoverTarget={id} aria-haspopup="listbox" aria-expanded={abierto} aria-controls={id} aria-label={etiqueta && `${etiqueta}: ${o.nombre}`} aria-activedescendant={abierto ? `${id}-${activa}` : undefined} onKeyDown={tecla}>
        {marca(o)}<span>{o.nombre}</span><svg width="12" height="8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" /></svg>
      </button>
      <ul ref={lista} id={id} popover="auto" role="listbox" aria-label={etiqueta ?? 'Opciones'} className="opciones-lista" onPointerDown={(e) => e.preventDefault()} onClick={(e) => e.preventDefault()}
        onBeforeToggle={(e) => { const abre = e.newState === 'open'; if (abre) { ubicar(); setActiva(actual) } setAbierto(abre) }}>
        {opciones.map((x, i) => <li key={x.valor} id={`${id}-${i}`} role="option" aria-selected={i === actual} className={i === activa ? 'activa' : undefined} onPointerMove={() => setActiva(i)} onClick={() => escoger(i)}>{marca(x)}<span>{x.nombre}</span>{i === actual && <span aria-hidden="true"><Palomita t={16} sola /></span>}</li>)}
      </ul>
    </>
  )
}
