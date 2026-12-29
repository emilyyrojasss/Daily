import { useState } from 'react'
import { quitarProyecto } from '../../supabase/functions/_shared/cambios.ts'
import { rangoMes, rangoTexto, semanaDe } from '../../supabase/functions/_shared/fechas.ts'
import { useApp } from '../lib/contexto.ts'
import { enRango, horasCortas, porProyecto, textoHoras, totalMin } from '../lib/horas.ts'
import type { Modo } from './Calendario.tsx'

export function TarjetasHoras() {
  const { datos, hoy } = useApp()
  const s = semanaDe(hoy)
  return (
    <section className="tarjetas" aria-label="Horas anotadas">
      <div className="tarjeta b-oliva"><h3>Hoy</h3><p className="numero">{horasCortas(totalMin(enRango(datos.actividades, hoy, hoy)))}</p></div>
      <div className="tarjeta b-ocre"><h3>Esta semana</h3><p className="numero">{horasCortas(totalMin(enRango(datos.actividades, s[0], s[6])))}</p></div>
    </section>
  )
}

export function HorasPorProyecto({ modo, fecha }: { modo: Modo; fecha: string }) {
  const { datos, intentar } = useApp()
  const [editando, setEditando] = useState(false)
  const s = semanaDe(fecha)
  const [a, b] = modo === 'dia' ? [fecha, fecha] : modo === 'semana' ? [s[0], s[6]] : rangoMes(fecha)
  const lista = enRango(datos.actividades, a, b), filas = porProyecto(lista, datos.proyectos)
  const mayor = Math.max(1, ...filas.map((f) => f.minutos))
  return (
    <section className="panel" aria-labelledby="t-proyectos">
      <div className="panel-cabeza">
        <h2 id="t-proyectos">Horas por proyecto</h2>
        {datos.proyectos.length > 0 && <button className="enlace" aria-pressed={editando} onClick={() => setEditando(!editando)}>{editando ? 'Listo' : 'Editar'}</button>}
      </div>
      <p className="sub">{rangoTexto(a, b)} · <b>{textoHoras(totalMin(lista))} en total</b></p>
      {!filas.length && <p className="vacio">Todavía no tenés proyectos. Creá uno al anotar una actividad, con «Nuevo proyecto…».</p>}
      <ul className="proyectos">
        {filas.map((f) => (
          <li key={f.id ?? 'sin'}>
            <span className="proyecto-nombre">{f.nombre}</span>
            <span className="riel" aria-hidden="true"><span className={`c-${f.color}`} style={{ width: `${(f.minutos / mayor) * 100}%` }} /><i className={`c-${f.color}`} /></span>
            <span className="proyecto-horas">{textoHoras(f.minutos)}</span>
            {editando && f.id && <button className="enlace" aria-label={`Quitar ${f.nombre}`} onClick={() => intentar(quitarProyecto(datos, f.id!), `Quitaste ${f.nombre}. Sus actividades y pendientes se conservan.`)}>Quitar</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
