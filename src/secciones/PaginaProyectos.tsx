import { useState } from 'react'
import type { Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { EnPortada } from '../componentes/EnPortada.tsx'
import { pintura } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'
import { textoHoras } from '../lib/horas.ts'
import { FormProyecto } from './FormProyecto.tsx'
import { Carpetas, datosProyecto } from './Inicio.tsx'

export function PaginaProyectos({ verProyecto }: { verProyecto: (id: string) => void }) {
  const { datos } = useApp()
  const [editar, setEditar] = useState<Proyecto | 'nuevo' | null>(null)
  return (
    <>
      <section className="panel" aria-labelledby="p-carpetas">
        <h2 id="p-carpetas" className="solo-lector">Proyectos</h2><EnPortada><button className="boton" onClick={() => setEditar('nuevo')}>+ Proyecto</button></EnPortada>
        <Carpetas verProyecto={verProyecto} />
      </section>
      {datos.proyectos.length > 0 && (
        <section className="panel hoja-blanca" aria-labelledby="p-detalle">
          <div className="panel-cabeza"><h2 id="p-detalle">Detalle</h2></div>
          <ul className="tabla">
            {datos.proyectos.map((p) => { const x = datosProyecto(datos, p); return (
              <li key={p.id}><i className={`punto c-${p.color}`} style={pintura(p.color)} aria-hidden="true" /><b>{p.nombre}</b>
                <span>{textoHoras(x.minutos)} en total</span><span>{x.total} {x.total === 1 ? 'actividad' : 'actividades'}</span><span>{x.faltan} {x.faltan === 1 ? 'pendiente' : 'pendientes'}</span>
                <button className="enlace" aria-label={`Editar ${p.nombre}`} onClick={() => setEditar(p)}>Editar</button></li>
            ) })}
          </ul>
        </section>
      )}
      {editar && <FormProyecto original={editar === 'nuevo' ? null : editar} alCerrar={() => setEditar(null)} />}
    </>
  )
}
