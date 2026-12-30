import { useState, type FormEvent } from 'react'
import { colorLibre, validarAhorro, validarEvento, validarHabito, validarMeta, validarMonto, validarMovimiento, validarPerfil } from '../../supabase/functions/_shared/validar.ts'
import { NOMBRES_COLOR, type Color } from '../../supabase/functions/_shared/tipos.ts'
import type { Ahorro, Cambio, Datos, Evento, Habito, Meta, Moneda, Movimiento, Perfil } from '../../supabase/functions/_shared/tipos.ts'
import { CampoColor } from '../componentes/CampoColor.tsx'
import { CampoFecha } from '../componentes/CampoFecha.tsx'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Icono, Palomita } from '../componentes/Icono.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { codigoDe, leerCodigo } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { CATEGORIAS, dinero, leerMonto, numeroTexto, ocurre } from '../lib/plan.ts'

type V = Record<string, string>
/** `v` trae lo que ya se había escrito, o con qué empezar. */
export type Forma = { v?: V } & (
  | { tipo: 'evento'; original?: Evento } | { tipo: 'habito'; original?: Habito } | { tipo: 'meta'; original?: Meta }
  | { tipo: 'movimiento'; original?: Movimiento } | { tipo: 'ahorro'; original?: Ahorro } | { tipo: 'aporte'; original: Ahorro } | { tipo: 'tope'; original?: Perfil } | { tipo: 'perfil'; original?: Perfil })

const num = (n: number | null | undefined) => (n ? numeroTexto(n) : '')
function inicial(f: Forma, todo: Datos, hoy: string): V {
  switch (f.tipo) {
    case 'evento': { const o = f.original; return { titulo: o?.titulo ?? '', nota: o?.nota ?? '', fecha: o?.fecha ?? hoy, inicio: o?.inicio ?? '', fin: o?.fin ?? '', repite: o?.repite ?? '', color: o?.color ?? 'naranja' } }
    case 'habito': return { titulo: f.original?.nombre ?? '', color: codigoDe(f.original?.color ?? colorLibre(todo.habitos as { color: Habito['color'] }[])) }
    case 'meta': { const o = f.original; return { titulo: o?.texto ?? '', mes: o?.mes ?? hoy.slice(0, 7), objetivo: num(o?.objetivo), avance: num(o?.avance) } }
    case 'movimiento': { const o = f.original; return { tipo: o?.tipo ?? 'gasto', monto: num(o?.monto), categoria: o?.categoria ?? 'Comida', detalle: o?.detalle ?? '', fecha: o?.fecha ?? hoy } }
    case 'ahorro': { const o = f.original; return { titulo: o?.nombre ?? '', objetivo: num(o?.objetivo), ahorrado: num(o?.ahorrado), fecha: o?.fecha_meta ?? '' } }
    case 'aporte': return { monto: '' }
    case 'tope': return { categoria: 'Comida', monto: '' }
    case 'perfil': return { titulo: f.original?.nombre ?? '', moneda: f.original?.moneda ?? 'CRC' }
  }
}

const nuevo = () => ({ id: crypto.randomUUID(), creado: new Date().toISOString() })
const oCero = (t: string) => (t.trim() ? leerMonto(t) : 0), oNada = (t: string) => (t.trim() ? leerMonto(t) : null)
function armar(f: Forma, v: V): Cambio[] {
  switch (f.tipo) {
    case 'evento': return [{ tabla: 'eventos', antes: f.original ?? null, despues: validarEvento({ ...(f.original ?? nuevo()), titulo: v.titulo, color: v.color as Color, fecha: v.fecha, inicio: v.inicio, fin: v.fin, repite: (v.repite || null) as Evento['repite'], nota: v.nota }) }]
    case 'habito': return [{ tabla: 'habitos', antes: f.original ?? null, despues: validarHabito({ hechos: [], ...(f.original ?? nuevo()), nombre: v.titulo, color: leerCodigo(v.color) ?? (v.color as Habito['color']) }) }]
    case 'meta': return [{ tabla: 'metas', antes: f.original ?? null, despues: validarMeta({ hecha: false, ...(f.original ?? nuevo()), mes: v.mes, texto: v.titulo, objetivo: oNada(v.objetivo), avance: oCero(v.avance) }) }]
    case 'movimiento': return [{ tabla: 'movimientos', antes: f.original ?? null, despues: validarMovimiento({ ...(f.original ?? nuevo()), tipo: v.tipo as Movimiento['tipo'], monto: leerMonto(v.monto), categoria: v.categoria, detalle: v.detalle, fecha: v.fecha }) }]
    case 'ahorro': return [{ tabla: 'ahorros', antes: f.original ?? null, despues: validarAhorro({ ...(f.original ?? nuevo()), nombre: v.titulo, objetivo: leerMonto(v.objetivo), ahorrado: oCero(v.ahorrado), fecha_meta: v.fecha }) }]
    case 'aporte': return [{ tabla: 'ahorros', antes: f.original, despues: validarAhorro({ ...f.original, ahorrado: f.original.ahorrado + validarMonto(leerMonto(v.monto)) }) }]
    case 'perfil': return [{ tabla: 'perfil', antes: f.original ?? null, despues: validarPerfil({ ...f.original, nombre: v.titulo, moneda: v.moneda as Moneda, presupuesto: f.original?.presupuesto ?? null }) }]
    case 'tope': { // vacío quita el tope
      const topes = { ...f.original?.topes }, n = oNada(v.monto)
      if (n === null) delete topes[v.categoria]
      else topes[v.categoria] = n
      return [{ tabla: 'perfil', antes: f.original ?? null, despues: validarPerfil({ nombre: '', moneda: 'CRC', presupuesto: null, ...f.original, topes }) }]
    }
  }
}

const TEXTOS = {
  evento: ['Agendar', 'Editar evento', '¿Qué tenés?', 'Evento agendado.', 'Evento eliminado.'],
  habito: ['Nuevo hábito', 'Editar hábito', '¿Qué querés hacer cada día?', 'Hábito agregado.', 'Hábito eliminado.'],
  meta: ['Nueva meta', 'Editar meta', '¿Qué querés lograr?', 'Meta agregada.', 'Meta eliminada.'],
  movimiento: ['Nuevo movimiento', 'Editar movimiento', 'Monto', 'Movimiento anotado.', 'Movimiento eliminado.'],
  ahorro: ['Nueva meta de ahorro', 'Editar meta de ahorro', '¿Para qué estás ahorrando?', 'Meta de ahorro agregada.', 'Meta de ahorro eliminada.'],
  aporte: ['Aportar', 'Aportar', 'Monto', 'Aporte guardado.', ''],
  tope: ['Tope del mes', 'Tope del mes', 'Monto', 'Tope guardado.', ''],
  perfil: ['Tu perfil', 'Tu perfil', '¿Cómo te llamás?', 'Perfil guardado.', ''],
} as const
const TABLAS = { evento: 'eventos', habito: 'habitos', meta: 'metas', movimiento: 'movimientos', ahorro: 'ahorros' } as const

/** Una sola hoja para todo lo del perfil: cambia qué se pregunta, no cómo funciona. */
export function FormPlan({ forma, alCerrar }: { forma: Forma; alCerrar: () => void }) {
  const { todo, hoy, espacio, guardar, intentar, avisar, planear, anotar } = useApp()
  const [base] = useState(() => inicial(forma, todo, hoy))
  const [v, setV] = useState<V>(() => ({ ...base, ...forma.v }))
  const [limpio] = useState(() => JSON.stringify(v))
  const [conHora, setConHora] = useState(false), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  const poner = (x: V) => { setV((a) => ({ ...a, ...x })); setError('') }
  const { tipo } = forma, o = tipo === 'aporte' || tipo === 'tope' ? undefined : forma.original, t = TEXTOS[tipo], esMonto = tipo === 'movimiento' || tipo === 'aporte' || tipo === 'tope'
  const yaPaso = forma.tipo === 'evento' && forma.original && (ocurre(forma.original, hoy) || (!forma.original.repite && forma.original.fecha < hoy))
  const signo = todo.perfil?.moneda === 'USD' ? '$' : '₡'

  function cerrar() {
    alCerrar()
    if (JSON.stringify(v) !== limpio || forma.v?.recuperado) avisar({ mensaje: 'Cerraste sin guardar.', accion: 'Seguir editando', alTocar: () => planear({ ...forma, v: { ...v, recuperado: 'si' } }) })
  }
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setOcupado(true)
    try {
      await guardar(armar(forma, v), o ? 'Cambios guardados.' : t[3], tipo === 'aporte' || tipo === 'tope')
      alCerrar()
    } catch (x) { setError(explicar(x)); setOcupado(false) }
  }
  const eliminar = async () => { if (await intentar([{ tabla: TABLAS[tipo as keyof typeof TABLAS], antes: o, despues: null } as Cambio], t[4])) alCerrar() }
  const cantidad = (campo: string, nombre: string, ayuda: string) => <label className="casilla casilla-dato"><span>{nombre}</span><input inputMode="decimal" autoComplete="off" placeholder={ayuda} value={v[campo]} onChange={(e) => poner({ [campo]: e.target.value })} /></label>

  return (
    <Ventana titulo={tipo === 'aporte' ? `Aportar a ${forma.original.nombre}` : t[o ? 1 : 0]} alCerrar={cerrar} limpia>
      <form className="ventana sin-margen" onSubmit={enviar} noValidate>
        {tipo === 'movimiento' && <div className="selector doble" role="group" aria-label="Tipo">{(['gasto', 'ingreso'] as const).map((x) => <button key={x} type="button" aria-pressed={v.tipo === x} onClick={() => poner({ tipo: x, categoria: CATEGORIAS[x].includes(v.categoria) ? v.categoria : CATEGORIAS[x][0] })}>{x === 'gasto' ? 'Gasto' : 'Ingreso'}</button>)}</div>}
        <div className="form-texto">
          {esMonto
            ? <div className="form-monto"><span aria-hidden="true">{signo}</span><input className="form-titulo" aria-label="Monto" placeholder="0" inputMode="decimal" autoComplete="off" data-foco value={v.monto} onChange={(e) => poner({ monto: e.target.value })} /></div>
            : <input className="form-titulo" aria-label={t[2]} placeholder={t[2]} data-foco maxLength={{ evento: 200, meta: 200, habito: 60, ahorro: 80, perfil: 40 }[tipo as 'evento']} value={v.titulo} onChange={(e) => poner({ titulo: e.target.value })} />}
          {tipo === 'evento' && <textarea className="form-nota" aria-label="Notas" placeholder="Lugar, enlace o nota" rows={1} maxLength={5000} value={v.nota} onChange={(e) => poner({ nota: e.target.value })} />}
          {tipo === 'movimiento' && <input className="form-nota" aria-label="Detalle" placeholder="¿En qué?" maxLength={200} value={v.detalle} onChange={(e) => poner({ detalle: e.target.value })} />}
        </div>
        {tipo === 'evento' && <>
          <div className="casillas">
            <CampoFecha etiqueta="Fecha" hoy={hoy} valor={v.fecha} alCambiar={(fecha) => poner({ fecha })} />
            {v.inicio || v.fin || conHora
              ? <div className="casilla casilla-hora"><input type="time" aria-label="Desde" autoFocus={conHora} value={v.inicio} onChange={(e) => poner({ inicio: e.target.value })} /><span aria-hidden="true">a</span><input type="time" aria-label="Hasta (opcional)" value={v.fin} onChange={(e) => poner({ fin: e.target.value })} /><button type="button" aria-label="Quitar la hora" title="Quitar la hora" onClick={() => { poner({ inicio: '', fin: '' }); setConHora(false) }}>✕</button></div>
              : <button type="button" className="casilla" onClick={() => { poner({ inicio: '09:00', fin: '10:00' }); setConHora(true) }}><Icono nombre="historial" t={20} /><span>Agregar hora</span></button>}
            <div className="casilla nuevo"><Desplegable etiqueta="Se repite" valor={v.repite} alCambiar={(repite) => poner({ repite })} opciones={[{ valor: '', nombre: 'No se repite' }, { valor: 'semana', nombre: 'Cada semana' }, { valor: 'mes', nombre: 'Cada mes' }, { valor: 'anio', nombre: 'Cada año' }]} /></div>
          </div>
          <div className="form-colores" role="radiogroup" aria-label="Color">{NOMBRES_COLOR.map((c) => <button key={c} type="button" role="radio" aria-checked={v.color === c} aria-label={c} title={c} className={`c-${c}`} onClick={() => poner({ color: c })}>{v.color === c && <Palomita t={18} sola />}</button>)}</div>
          {o && (o as Evento).repite && <p className="chico">Se repite: lo que cambiés o eliminés aplica a todas las fechas.</p>}
          {yaPaso ? <button type="button" className="boton borde" onClick={() => {
            const e = o as Evento
            alCerrar()
            anotar({ espacio, titulo: v.titulo, nota: v.nota, fecha: e.repite ? hoy : v.fecha, inicio: v.fin ? v.inicio : null, fin: v.fin || null, deEvento: e.repite ? undefined : e })
          }}>Ya lo hice: pasarlo a la bitácora</button> : null}
        </>}
        {tipo === 'habito' && <CampoColor codigo={v.color} alCambiar={(color) => poner({ color })} />}
        {tipo === 'meta' && <><div className="casillas">{cantidad('objetivo', 'Cantidad', 'Opcional')}{v.objetivo.trim() && cantidad('avance', 'Llevás', '0')}</div><p className="chico">Poné una cantidad si se puede contar, por ejemplo 4 libros. Si no, solo se marca.</p></>}
        {tipo === 'movimiento' && <div className="casillas">
          <div className="casilla"><Desplegable etiqueta="Categoría" valor={v.categoria} alCambiar={(categoria) => poner({ categoria })} opciones={CATEGORIAS[v.tipo as Movimiento['tipo']].map((x) => ({ valor: x, nombre: x }))} /></div>
          <CampoFecha etiqueta="Fecha" hoy={hoy} valor={v.fecha} alCambiar={(fecha) => poner({ fecha })} />
        </div>}
        {tipo === 'ahorro' && <div className="casillas">{cantidad('objetivo', 'Meta', `${signo}0`)}{cantidad('ahorrado', 'Ya tenés', `${signo}0`)}<div className="casilla-ancha"><CampoFecha etiqueta="Para cuándo" vacia="¿Para cuándo?" hoy={hoy} valor={v.fecha} alCambiar={(fecha) => poner({ fecha })} /></div></div>}
        {tipo === 'aporte' && <p>Llevás {dinero(forma.original.ahorrado, todo.perfil?.moneda ?? 'CRC')} de {dinero(forma.original.objetivo, todo.perfil?.moneda ?? 'CRC')}.</p>}
        {tipo === 'tope' && <><div className="casillas"><div className="casilla casilla-ancha"><Desplegable etiqueta="Categoría" valor={v.categoria} alCambiar={(categoria) => poner({ categoria, monto: num(todo.perfil?.topes?.[categoria]) })} opciones={CATEGORIAS.gasto.map((x) => ({ valor: x, nombre: x }))} /></div></div><p className="chico">Es lo máximo que querés gastar al mes en esto. Dejalo vacío para quitarlo.</p></>}
        {tipo === 'perfil' && <><div className="casillas">
          <div className="casilla"><Desplegable etiqueta="Moneda" valor={v.moneda} alCambiar={(moneda) => poner({ moneda })} opciones={[{ valor: 'CRC', nombre: 'Colones (₡)' }, { valor: 'USD', nombre: 'Dólares ($)' }]} /></div>
        </div><p className="chico">Cambiar la moneda cambia solo el signo, no convierte los montos.</p></>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>{ocupado ? 'Guardando…' : tipo === 'aporte' ? 'Aportar' : 'Guardar'}</button>
          {o && tipo !== 'perfil' && <button type="button" className="enlace derecha" onClick={() => void eliminar()}>Eliminar</button>}
        </div>
      </form>
    </Ventana>
  )
}
