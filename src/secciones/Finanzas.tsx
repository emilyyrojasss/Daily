import { useState, type ChangeEvent } from 'react'
import { fechaCorta, mayuscula, nombreMes, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import type { Ahorro, Cambio, Color, Movimiento } from '../../supabase/functions/_shared/tipos.ts'
import { validarMovimiento } from '../../supabase/functions/_shared/validar.ts'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp } from '../lib/contexto.ts'
import { consejos, INGRESO, leerMovimientos, NO_CONTAR, OPCIONES, porMes, propios, proximoRepaso } from '../lib/finanzas.ts'
import { dinero, resumenMes } from '../lib/plan.ts'
import { NotaEjemplo } from './Perfil.tsx'

const COLOR_CATEGORIA: Record<string, Color> = { Comida: 'naranja', Casa: 'baya', Transporte: 'ocre', Estudios: 'lavanda', Salud: 'oliva', Salidas: 'frambuesa', Compras: 'naranja', Suscripciones: 'lavanda', Ahorro: 'oliva', Otros: 'baya' }
const COLORES_META: Color[] = ['oliva', 'naranja', 'lavanda', 'baya', 'ocre']
const colorDe = (c: string) => `c-${COLOR_CATEGORIA[c] ?? 'lavanda'}`
const VACIO: Borrador = { texto: '', cambios: {} }
/** Lo pegado y las categorías corregidas. Vive en la página: si se cierra la ventana, no se pierde. */
interface Borrador { texto: string; cambios: Record<string, string> }

/** Metas primero; una vez al mes se suben los movimientos para revisar cómo va el plan. */
export function PaginaFinanzas() {
  const { todo, hoy, planear } = useApp()
  const plata = (n: number) => dinero(n, todo.perfil?.moneda ?? 'CRC')
  const movs = propios(todo.movimientos), metas = propios(todo.ahorros), topes = todo.perfil?.topes ?? {}
  const repaso = proximoRepaso(hoy, (m) => movs.some((x) => x.fecha.startsWith(m)))
  const ultimo = movs.reduce((a, m) => (m.fecha > a ? m.fecha : a), '').slice(0, 7)
  const [elegido, setMes] = useState(''), [subir, setSubir] = useState(false), [borrador, setBorrador] = useState(VACIO), [ver, setVer] = useState(false)
  const mes = elegido || ultimo, uno = `${mes}-01`, previo = mes && sumarMeses(uno, -1)
  const aparte = metas.reduce((s, a) => s + (porMes(a, hoy) ?? 0), 0)
  const r = resumenMes(movs, mes || '-'), ideas = mes ? consejos(r, resumenMes(movs, previo.slice(0, 7)), topes, aparte, plata, nombreMes(previo)) : []
  const filas = [...r.categorias, ...Object.keys(topes).filter((t) => !r.categorias.some((c) => c.nombre === t)).map((nombre) => ({ nombre, total: 0 }))]
  const tope = (categoria: string, monto = topes[categoria]) => planear({ tipo: 'tope', original: todo.perfil ?? undefined, v: { categoria, monto: monto ? String(monto) : '' } })
  return (
    <div className="pf">
      <section aria-labelledby="f-metas">
        <div className="panel-cabeza"><h2 id="f-metas">Tus metas{aparte > 0 && <span className="gris"> {plata(aparte)} al mes</span>}</h2><button className="boton borde" onClick={() => planear({ tipo: 'ahorro' })}>+ Meta</button></div>
        {!metas.length && <p className="hoja-blanca">¿Para qué querés juntar plata? Un viaje, una compu, un fondo de emergencia. Poné cuánto y para cuándo, y te digo cuánto apartar por mes.</p>}
        <div className="fin-metas">{metas.map((a, i) => <Meta key={a.id} a={a} color={COLORES_META[i % COLORES_META.length]} />)}</div>
      </section>

      <section className="fin-repaso c-frambuesa" aria-labelledby="f-rep">
        <b className="numero" aria-hidden="true">4</b>
        <div><h2 id="f-rep">{repaso.toca ? `Te toca el repaso de ${nombreMes(`${repaso.mes}-01`)}` : `Próximo repaso: ${fechaCorta(repaso.fecha)}`}</h2>
          <p>Cada 4 del mes, exportá tus movimientos y subilos aquí. Yo los ordeno y te digo qué ajustar.</p></div>
        <button className="boton blanco" onClick={() => setSubir(true)}>Subir movimientos</button>
      </section>

      <div className="fin-mes">
        <section className="hoja-blanca" aria-labelledby="f-topes">
          <div className="panel-cabeza"><h2 id="f-topes">{mes ? mayuscula(nombreMes(uno)) : 'Topes al mes'}{mes && <span className="gris"> {plata(r.salio)}</span>}</h2>
            {mes && <div className="fin-mover"><button className="enlace" aria-label="Mes anterior" onClick={() => setMes(previo.slice(0, 7))}>←</button><button className="enlace" aria-label="Mes siguiente" disabled={mes >= hoy.slice(0, 7)} onClick={() => setMes(sumarMeses(uno, 1).slice(0, 7))}>→</button></div>}</div>
          {!filas.length && <p className="vacio">{mes ? `No hay movimientos de ${nombreMes(uno)}.` : 'Poné lo máximo que querés gastar en comida, salidas o lo que más te cueste.'}</p>}
          <ul className="fin-topes">{filas.map((c) => {
            const t = topes[c.nombre], pasa = t ? c.total > t : false
            return (
              <li key={c.nombre}><button onClick={() => tope(c.nombre)} aria-label={`${c.nombre}: ${plata(c.total)}${t ? ` de ${plata(t)}` : ', sin tope'}. Cambiar tope`}>
                <span>{c.nombre}</span><span>{plata(c.total)}{t ? ` de ${plata(t)}` : ''}</span>
                <span className="fin-barra"><i className={colorDe(c.nombre)} style={{ width: `${Math.min(100, (c.total / (t || r.salio || 1)) * 100)}%` }} /></span>
                <span className={pasa ? 'chico pasa' : 'chico'}>{!t ? 'Poner tope' : pasa ? `Te pasaste por ${plata(c.total - t)}` : `Quedan ${plata(t - c.total)}`}</span>
              </button></li>
            )
          })}</ul>
          <button className="enlace" onClick={() => tope('Comida')}>+ Tope</button>
        </section>
        <section className="hoja-blanca" aria-labelledby="f-ideas">
          <div className="panel-cabeza"><h2 id="f-ideas">Para acomodarte mejor</h2></div>
          {!ideas.length && <p className="vacio">{r.lista.length ? 'Todo va bien este mes: no te pasaste de ningún tope.' : 'Cuando subás tus movimientos, aquí salen consejos según tus números.'}</p>}
          <ul className="fin-ideas">{ideas.map((x) => <li key={x.titulo}><b>{x.titulo}</b><p>{x.detalle}</p>{x.tope && <button className="boton borde" onClick={() => tope(x.tope!.categoria, x.tope!.monto)}>Poner tope</button>}</li>)}</ul>
        </section>
      </div>

      {r.lista.length > 0 && <section className="hoja-blanca" aria-labelledby="f-mov">
        <div className="panel-cabeza sin-margen"><h2 id="f-mov">Movimientos<span className="gris"> {r.lista.length}</span></h2><button className="enlace" aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Ver lista'}</button></div>
        {ver && <ul className="pf-movs">{r.lista.map((m) => <li key={m.id}><button aria-label={`Editar ${m.detalle || m.categoria}, ${plata(m.monto)}`} onClick={() => planear({ tipo: 'movimiento', original: m })}>
          <span><span>{m.detalle || m.categoria}</span><span className="chico">{fechaCorta(m.fecha)} · {m.tipo === 'ingreso' ? INGRESO : m.categoria}</span></span><span>{m.tipo === 'gasto' ? '−' : '+'}{plata(m.monto)}</span></button></li>)}</ul>}
      </section>}
      <NotaEjemplo />
      {subir && <Subir borrador={borrador} poner={setBorrador} alCerrar={() => setSubir(false)} alGuardar={(m) => { setMes(m); setBorrador(VACIO); setSubir(false) }} />}
    </div>
  )
}

function Meta({ a, color }: { a: Ahorro; color: Color }) {
  const { todo, hoy, planear } = useApp()
  const plata = (n: number) => dinero(n, todo.perfil?.moneda ?? 'CRC'), lista = a.ahorrado >= a.objetivo, pct = Math.min(100, Math.floor((a.ahorrado / a.objetivo) * 100)), cada = porMes(a, hoy)
  return (
    <div className={`fin-meta c-${color}`}>
      <button aria-label={`Editar ${a.nombre}`} onClick={() => planear({ tipo: 'ahorro', original: a })}><span className="fin-nombre">{a.nombre}</span><b className="numero">{pct}<small>%</small></b></button>
      <span className="via-plan"><i style={{ width: `${pct}%` }} /></span>
      <div><p><b>{plata(a.ahorrado)} de {plata(a.objetivo)}</b><br />{lista ? '¡Meta cumplida!' : cada ? `${plata(cada)} al mes, para el ${fechaCorta(a.fecha_meta!)} ${a.fecha_meta!.slice(0, 4)}` : 'Poné una fecha para saber cuánto apartar'}</p>
        {!lista && <button className="boton blanco" aria-label={`Aportar a ${a.nombre}`} onClick={() => planear({ tipo: 'aporte', original: a })}>Aportar</button>}</div>
    </div>
  )
}

/** Se pega o se sube lo exportado, se revisa y se guarda. Todo pasa en el navegador. */
function Subir({ borrador, poner, alCerrar, alGuardar }: { borrador: Borrador; poner: (b: Borrador) => void; alCerrar: () => void; alGuardar: (mes: string) => void }) {
  const { todo, hoy, guardar } = useApp()
  const moneda = todo.perfil?.moneda ?? 'CRC', plata = (n: number) => dinero(n, moneda)
  const [l, setL] = useState<ReturnType<typeof leerMovimientos> | null>(null), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  // Corregir un comercio corrige todos los del mismo nombre.
  const llave = (d: string) => d.toLowerCase(), cat = (f: { detalle: string; categoria: string }) => borrador.cambios[llave(f.detalle)] ?? f.categoria
  const cuentan = l?.filas.filter((f) => cat(f) !== NO_CONTAR) ?? []
  const s = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

  function revisar(texto: string) {
    const x = leerMovimientos(texto, todo.movimientos.filter((m) => !m.id.startsWith('ejemplo-')), moneda, hoy)
    poner({ texto, cambios: texto === borrador.texto ? borrador.cambios : {} })
    if (x.filas.length) { setError(''); setL(x); return }
    setError(!texto.trim() ? 'Escogé un archivo o pegá tus movimientos.' : x.repetidos ? 'Esos movimientos ya estaban guardados.' : x.otraMoneda ? `Esos movimientos están en ${moneda === 'CRC' ? 'dólares' : 'colones'}. Cambiá la moneda en Mi perfil > Editar perfil.` : 'No pude encontrar la fecha y el monto. Revisá que el archivo tenga esas columnas.')
  }
  async function archivo(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (/\.(xlsx?|pdf|numbers)$/i.test(f.name)) return setError('Ese archivo no lo puedo leer. Exportalo como CSV, o copiá la tabla y pegala abajo.')
    if (f.size > 5e6) return setError('Ese archivo es muy grande. Exportá solo un mes.')
    try {
      const b = await f.arrayBuffer()
      let t: string
      try { t = new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { t = new TextDecoder('windows-1252').decode(b) } // así vienen las tildes de algunos bancos
      revisar(t)
    } catch { setError('No se pudo abrir el archivo. Probá de nuevo.') }
  }
  async function aceptar() {
    if (ocupado) return
    setOcupado(true)
    try {
      const creado = new Date().toISOString()
      const nuevos = cuentan.map((f): Movimiento => validarMovimiento({ id: crypto.randomUUID(), creado, tipo: cat(f) === INGRESO ? 'ingreso' : 'gasto', monto: f.monto, categoria: cat(f) === INGRESO ? 'Otros' : cat(f), detalle: f.detalle, fecha: f.fecha }))
      await guardar(nuevos.map((m): Cambio => ({ tabla: 'movimientos', antes: null, despues: m })), `${s(nuevos.length, 'movimiento guardado', 'movimientos guardados')}.`)
      // Se abre el mes que más trae.
      const por = new Map<string, number>()
      for (const m of nuevos) por.set(m.fecha.slice(0, 7), (por.get(m.fecha.slice(0, 7)) ?? 0) + 1)
      alGuardar([...por].sort((a, b) => b[1] - a[1])[0][0])
    } catch (x) { setError(explicar(x)); setOcupado(false) }
  }
  const notas = l && [l.repetidos && s(l.repetidos, 'ya estaba guardado', 'ya estaban guardados'), l.otraMoneda && s(l.otraMoneda, 'está en otra moneda y no se cuenta', 'están en otra moneda y no se cuentan'), l.sinLeer && s(l.sinLeer, 'renglón no se pudo leer', 'renglones no se pudieron leer')].filter(Boolean)
  return (
    <Ventana titulo={l ? 'Revisá antes de guardar' : 'Subir movimientos'} alCerrar={alCerrar}>
      {!l ? <>
        <p>Exportá el mes desde tu app o tu banco como CSV. También podés copiar la tabla y pegarla.</p>
        <label className="boton borde fin-archivo">Escoger archivo<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={(e) => void archivo(e)} /></label>
        <label className="campo"><span>O pegalo aquí</span><textarea rows={7} placeholder={'Fecha, Detalle, Monto\n03/12/2026, Súper, 25 000'} value={borrador.texto} onChange={(e) => { poner({ texto: e.target.value, cambios: {} }); setError('') }} /></label>
        <p className="chico">El archivo se lee en tu computadora y no se manda a ningún lado.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie"><button className="boton" onClick={() => revisar(borrador.texto)}>Ordenar</button></div>
      </> : <>
        <p>{s(l.filas.length, 'movimiento', 'movimientos')}, del {fechaCorta(l.filas.at(-1)!.fecha)} al {fechaCorta(l.filas[0].fecha)}. Si una categoría no calza, cambiala; aplica a todos los del mismo nombre.{notas!.length > 0 && ` ${mayuscula(notas!.join('; '))}.`}</p>
        <ul className="fin-revisar">{l.filas.map((f, i) => (
          <li key={i} className={cat(f) === NO_CONTAR ? 'fuera' : undefined}>
            <span><span>{f.detalle || 'Sin detalle'}</span><span className="chico">{fechaCorta(f.fecha)} · {plata(f.monto)}</span></span>
            <Desplegable etiqueta={`Categoría de ${f.detalle || 'este movimiento'}`} valor={cat(f)} opciones={OPCIONES.map((x) => ({ valor: x, nombre: x }))} alCambiar={(x) => poner({ ...borrador, cambios: { ...borrador.cambios, [llave(f.detalle)]: x } })} />
          </li>
        ))}</ul>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie"><button className="boton" disabled={ocupado || !cuentan.length} onClick={() => void aceptar()}>{ocupado ? 'Guardando…' : `Guardar ${cuentan.length}`}</button><button className="enlace" onClick={() => { setError(''); setL(null) }}>Volver</button></div>
      </>}
    </Ventana>
  )
}
