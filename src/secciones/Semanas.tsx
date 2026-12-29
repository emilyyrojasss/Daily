import { fechaCorta, lunesDe, rangoTexto, sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import { useApp } from '../lib/contexto.ts'
import { enRango, horasCortas, porProyecto, textoHoras, totalMin } from '../lib/horas.ts'

const cambio = (m: number) => (m === 0 ? 'Igual' : `${m > 0 ? '+' : '−'}${textoHoras(Math.abs(m))}`)

export function Semanas() {
  const { datos, hoy, irA } = useApp()
  const lunes = lunesDe(hoy)
  const de = (l: string) => enRango(datos.actividades, l, sumarDias(l, 6))
  const esta = de(lunes), previa = de(sumarDias(lunes, -7))
  const a = totalMin(esta), b = totalMin(previa)
  const fe = porProyecto(esta, datos.proyectos), fp = porProyecto(previa, datos.proyectos)
  const antes = new Map(fp.map((f) => [f.id, f.minutos]))
  const filas = [...fe, ...fp.filter((f) => !f.id && !fe.some((x) => !x.id)).map((f) => ({ ...f, minutos: 0 }))]
  const mayor = Math.max(1, ...fe.map((f) => f.minutos), ...fp.map((f) => f.minutos))
  // Mismo orden de colores en todas las columnas.
  const lugar = (id: string | null) => (id ? datos.proyectos.findIndex((p) => p.id === id) : 999)
  const enOrden = (l: ReturnType<typeof porProyecto>) => l.sort((x, y) => lugar(x.id) - lugar(y.id))
  const seis = Array.from({ length: 6 }, (_, i) => { const l = sumarDias(lunes, (i - 5) * 7), acts = de(l); return { l, total: totalMin(acts), filas: enOrden(porProyecto(acts, datos.proyectos).filter((f) => f.minutos)) } })
  const tope = Math.max(1, ...seis.map((s) => s.total))
  const sinHora = [...esta, ...previa].filter((x) => !x.inicio).length
  return (
    <>
      <section className="tarjetas tres" aria-label="Totales">
        <div className="tarjeta b-ocre"><h3>Esta semana</h3><p className="numero">{textoHoras(a)}</p></div>
        <div className="tarjeta b-frambuesa"><h3>Semana anterior</h3><p className="numero">{textoHoras(b)}</p></div>
        <div className="tarjeta b-naranja"><h3>Diferencia</h3><p className="numero">{cambio(a - b)}</p></div>
      </section>
      <section className="panel" aria-labelledby="t-comparar">
        <div className="panel-cabeza"><h2 id="t-comparar">Por proyecto</h2></div>
        <p className="sub">{rangoTexto(lunes, sumarDias(lunes, 6))}, contra la semana anterior.</p>
        {hoy < sumarDias(lunes, 6) && <p className="sub"><b>Esta semana va en curso,</b> así que la comparación todavía puede cambiar.</p>}
        {sinHora > 0 && <p className="sub"><b>{sinHora === 1 ? 'Hay 1 actividad sin horas que no suma.' : `Hay ${sinHora} actividades sin horas que no suman.`}</b> Agregales las horas desde el Historial.</p>}
        <p className="leyenda chico"><i className="llena" /> Esta semana <i className="hueca" /> Semana anterior</p>
        {!filas.length && <p className="vacio">Todavía no hay proyectos para comparar. Anotá una actividad y elegí «Nuevo proyecto…».</p>}
        <ul className="comparar">
          {filas.map((f) => {
            const p = antes.get(f.id) ?? 0
            return (
              <li key={f.id ?? 'sin'}>
                <span className="proyecto-nombre">{f.nombre}</span>
                <span className="dos-barras">
                  <span><i className={`c-${f.color}`} style={{ width: `${(f.minutos / mayor) * 100}%` }} /><span>{textoHoras(f.minutos)}</span></span>
                  <span><i className={`hueca b-${f.color}`} style={{ width: `${(p / mayor) * 100}%` }} /><span>{textoHoras(p)}</span></span>
                </span>
                <b className="proyecto-horas">{cambio(f.minutos - p)}</b>
              </li>
            )
          })}
        </ul>
      </section>
      <section className="panel" aria-labelledby="t-seis">
        <div className="panel-cabeza"><h2 id="t-seis">Últimas seis semanas</h2></div>
        <p className="sub">Tocá una semana para verla en el calendario.</p>
        <div className="seis">
          {seis.map((s) => (
            <button key={s.l} onClick={() => irA(s.l, 'semana')} aria-label={`Semana del ${rangoTexto(s.l, sumarDias(s.l, 6))}: ${textoHoras(s.total)}${s.filas.length ? `. ${s.filas.map((f) => `${f.nombre} ${textoHoras(f.minutos)}`).join(', ')}` : ''}. Ver semana`}>
              <b>{horasCortas(s.total)}</b>
              <span className="pila" style={{ height: `${(s.total / tope) * 200}px` }}>{s.filas.map((f) => <i key={f.id ?? 'sin'} className={`c-${f.color}`} style={{ flexGrow: f.minutos }} title={`${f.nombre}: ${textoHoras(f.minutos)}`} />)}</span>
              <span className="seis-fecha">{fechaCorta(s.l)}</span>
            </button>
          ))}
        </div>
        <p className="leyenda chico">{enOrden(porProyecto(seis.flatMap((s) => de(s.l)), datos.proyectos)).map((f) => <span key={f.id ?? 'sin'}><i className={`c-${f.color}`} /> {f.nombre}</span>)}</p>
      </section>
    </>
  )
}
