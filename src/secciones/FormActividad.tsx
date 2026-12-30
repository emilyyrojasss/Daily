import { useState, type FormEvent } from 'react'
import { type Actividad, type Cambio, type Estado } from '../../supabase/functions/_shared/tipos.ts'
import { validarActividad } from '../../supabase/functions/_shared/validar.ts'
import { CampoProyecto, resolverProyecto, type ValorProyecto } from '../componentes/CampoProyecto.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp, type Borrador } from '../lib/contexto.ts'
import { duracion, proponerHoras, textoHoras } from '../lib/horas.ts'

export function FormActividad({ borrador, alCerrar }: { borrador: Borrador; alCerrar: () => void }) {
  const { datos, todo, espacio, esp, hoy, hora, guardar, intentar, anotar, avisar } = useApp()
  const o = borrador.original
  const [inicial] = useState(() => {
    const fecha = borrador.fecha ?? hoy
    const horas = borrador.inicio === undefined ? proponerHoras(todo, fecha, hoy, hora) : { inicio: borrador.inicio ?? '', fin: borrador.fin ?? '' }
    return { titulo: borrador.titulo ?? '', fecha, ...horas, nota: borrador.nota ?? '', estado: borrador.estado ?? ('listo' as Estado) }
  })
  const [v, setV] = useState(inicial)
  const [proyecto, setProyecto] = useState<ValorProyecto>({ id: borrador.proyecto_id ?? null, nuevo: borrador.nuevoProyecto ?? null })
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  const poner = (x: Partial<typeof v>) => { setV({ ...v, ...x }); setError('') }

  function cerrar() {
    const cambio = borrador.recuperado || JSON.stringify(v) !== JSON.stringify(inicial) || proyecto.nuevo || proyecto.id !== (borrador.proyecto_id ?? null)
    alCerrar()
    if (cambio) avisar({ mensaje: 'Cerraste sin guardar.', accion: 'Seguir editando', alTocar: () => anotar({ ...borrador, ...v, espacio, proyecto_id: proyecto.id, nuevoProyecto: proyecto.nuevo, recuperado: true }) })
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setOcupado(true)
    try {
      const p = resolverProyecto(proyecto, datos, espacio)
      const a: Actividad = validarActividad({ espacio, id: o?.id ?? crypto.randomUUID(), creado: o?.creado ?? new Date().toISOString(), ...v, proyecto_id: p.id }, { proyectos: p.proyectos })
      const cambios: Cambio[] = [...p.cambios, { tabla: 'actividades', antes: o ?? null, despues: a }]
      if (borrador.deCronometro && datos.cronometro) cambios.push({ tabla: 'cronometro', antes: datos.cronometro, despues: null })
      await guardar(cambios, o ? 'Cambios guardados.' : 'Actividad anotada.', false)
      alCerrar()
    } catch (x) { setError(explicar(x)); setOcupado(false) }
  }

  const dura = duracion(v)
  return (
    <Ventana titulo={o ? 'Editar actividad' : `Anotar en ${esp.nombre}`} alCerrar={cerrar}>
      <form className="ventana sin-margen" onSubmit={enviar} noValidate>
        {borrador.aviso && <p className="nota-aviso c-baya">{borrador.aviso}</p>}
        <input className="form-titulo" aria-label="¿Qué hiciste?" placeholder="¿Qué hiciste?" data-foco maxLength={200} value={v.titulo} onChange={(e) => poner({ titulo: e.target.value })} />
        <div className="renglones">
          <CampoProyecto clase="renglon" valor={proyecto} alCambiar={(p) => { setProyecto(p); setError('') }} />
          <label className="renglon"><span>Fecha</span><input type="date" value={v.fecha} onChange={(e) => poner({ fecha: e.target.value })} /></label>
          <div className="renglon"><span>Hora{dura > 0 && <span className="chico"> {textoHoras(dura)}</span>}</span>
            <span className="de-a"><input type="time" aria-label="Desde" value={v.inicio} onChange={(e) => poner({ inicio: e.target.value })} /><span aria-hidden="true">a</span><input type="time" aria-label="Hasta" value={v.fin} onChange={(e) => poner({ fin: e.target.value })} /></span></div>
          <div className="renglon" role="radiogroup" aria-label="Estado"><span>Estado</span>
            <span className="opciones">
              {([['listo', 'Terminado'], ['proceso', 'En proceso']] as const).map(([k, t]) => (
                <label key={k} className="opcion"><input type="radio" name="estado" checked={v.estado === k} onChange={() => poner({ estado: k })} /><span>{t}</span></label>
              ))}
            </span></div>
        </div>
        <textarea className="form-nota" aria-label="Notas" placeholder="Notas" rows={2} maxLength={5000} value={v.nota} onChange={(e) => poner({ nota: e.target.value })} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          {o && <button type="button" className="enlace derecha" onClick={async () => { if (await intentar([{ tabla: 'actividades', antes: o, despues: null }], 'Actividad eliminada.')) alCerrar() }}>Eliminar</button>}
        </div>
      </form>
    </Ventana>
  )
}
