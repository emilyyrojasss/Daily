import { useState, type FormEvent } from 'react'
import { quitarProyecto } from '../../supabase/functions/_shared/cambios.ts'
import { NOMBRES_COLOR, type Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { colorLibre, validarProyecto } from '../../supabase/functions/_shared/validar.ts'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp } from '../lib/contexto.ts'
import { textoHoras } from '../lib/horas.ts'
import { Carpetas, datosProyecto } from './Inicio.tsx'

export function PaginaProyectos({ verProyecto }: { verProyecto: (id: string) => void }) {
  const { datos } = useApp()
  const [editar, setEditar] = useState<Proyecto | 'nuevo' | null>(null)
  return (
    <>
      <section className="panel" aria-labelledby="p-carpetas">
        <div className="panel-cabeza"><h2 id="p-carpetas">Tus carpetas</h2><button className="boton" onClick={() => setEditar('nuevo')}>+ Proyecto</button></div>
        <Carpetas verProyecto={verProyecto} />
      </section>
      {datos.proyectos.length > 0 && (
        <section className="panel" aria-labelledby="p-detalle">
          <div className="panel-cabeza"><h2 id="p-detalle">Detalle</h2></div>
          <ul className="tabla">
            {datos.proyectos.map((p) => { const x = datosProyecto(datos, p); return (
              <li key={p.id}><i className={`punto c-${p.color}`} aria-hidden="true" /><b>{p.nombre}</b>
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

function FormProyecto({ original, alCerrar }: { original: Proyecto | null; alCerrar: () => void }) {
  const { datos, espacio, guardar, intentar } = useApp()
  const [nombre, setNombre] = useState(original?.nombre ?? ''), [color, setColor] = useState(original?.color ?? colorLibre(datos.proyectos))
  const [error, setError] = useState('')
  async function enviar(e: FormEvent) {
    e.preventDefault()
    try {
      const p = validarProyecto({ espacio, id: original?.id ?? crypto.randomUUID(), creado: original?.creado ?? new Date().toISOString(), nombre, color }, datos)
      await guardar([{ tabla: 'proyectos', antes: original, despues: p }], original ? 'Proyecto guardado.' : 'Proyecto creado.')
      alCerrar()
    } catch (x) { setError(explicar(x)) }
  }
  return (
    <Ventana titulo={original ? 'Editar proyecto' : 'Nuevo proyecto'} alCerrar={alCerrar}>
      <form className="ventana sin-margen" noValidate onSubmit={enviar}>
        <label className="campo"><span>Nombre</span><input autoFocus maxLength={60} value={nombre} onChange={(e) => { setNombre(e.target.value); setError('') }} /></label>
        <fieldset><legend>Color</legend><div className="opciones">
          {NOMBRES_COLOR.map((c) => <label key={c} className="opcion color"><input type="radio" name="color" aria-label={c} checked={color === c} onChange={() => setColor(c)} /><span className={`c-${c}`}>{color === c ? '✓' : ''}</span></label>)}
        </div></fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie"><button className="boton">Guardar</button><button type="button" className="boton borde" onClick={alCerrar}>Cancelar</button>
          {original && <button type="button" className="enlace derecha" onClick={async () => { if (await intentar(quitarProyecto(datos, original.id), `Quitaste ${original.nombre}. Sus actividades y pendientes se conservan.`)) alCerrar() }}>Eliminar</button>}</div>
      </form>
    </Ventana>
  )
}
