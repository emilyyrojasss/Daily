import { useState, type FormEvent } from 'react'
import { ESPACIOS, type Actividad, type Cambio, type Estado } from '../../supabase/functions/_shared/tipos.ts'
import { validarActividad } from '../../supabase/functions/_shared/validar.ts'
import { CampoProyecto, resolverProyecto, type ValorProyecto } from '../componentes/CampoProyecto.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp, type Borrador } from '../lib/contexto.ts'
import { proponerHoras } from '../lib/horas.ts'

export function FormActividad({ borrador, alCerrar }: { borrador: Borrador; alCerrar: () => void }) {
  const { datos, todo, espacio, hoy, hora, guardar, intentar, anotar, avisar } = useApp()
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

  return (
    <Ventana titulo={o ? 'Editar actividad' : `Anotar en ${ESPACIOS[espacio].nombre}`} alCerrar={cerrar}>
      <form className="ventana sin-margen" onSubmit={enviar} noValidate>
        {borrador.aviso && <p className="nota-aviso c-baya">{borrador.aviso}</p>}
        <label className="campo"><span>¿Qué hiciste?</span>
          <input autoFocus maxLength={200} value={v.titulo} onChange={(e) => poner({ titulo: e.target.value })} /></label>
        <CampoProyecto valor={proyecto} alCambiar={(p) => { setProyecto(p); setError('') }} />
        <div className="fila">
          <label className="campo"><span>Fecha</span><input type="date" value={v.fecha} onChange={(e) => poner({ fecha: e.target.value })} /></label>
          <label className="campo"><span>Desde</span><input type="time" value={v.inicio} onChange={(e) => poner({ inicio: e.target.value })} /></label>
          <label className="campo"><span>Hasta</span><input type="time" value={v.fin} onChange={(e) => poner({ fin: e.target.value })} /></label>
        </div>
        <fieldset>
          <legend>Estado</legend>
          <div className="opciones">
            {([['listo', 'Terminado'], ['proceso', 'En proceso']] as const).map(([k, t]) => (
              <label key={k} className="opcion"><input type="radio" name="estado" checked={v.estado === k} onChange={() => poner({ estado: k })} /><span>{t}</span></label>
            ))}
          </div>
        </fieldset>
        <label className="campo"><span>Notas</span><textarea maxLength={5000} value={v.nota} onChange={(e) => poner({ nota: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" className="boton borde" onClick={cerrar}>Cancelar</button>
          {o && <button type="button" className="enlace derecha" onClick={async () => { if (await intentar([{ tabla: 'actividades', antes: o, despues: null }], 'Actividad eliminada.')) alCerrar() }}>Eliminar</button>}
        </div>
      </form>
    </Ventana>
  )
}
