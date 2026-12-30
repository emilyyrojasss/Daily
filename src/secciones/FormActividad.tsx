import { useState, type FormEvent } from 'react'
import { type Actividad, type Cambio, type Estado } from '../../supabase/functions/_shared/tipos.ts'
import { validarActividad } from '../../supabase/functions/_shared/validar.ts'
import { CampoProyecto, resolverProyecto, type ValorProyecto } from '../componentes/CampoProyecto.tsx'
import { CampoFecha } from '../componentes/CampoFecha.tsx'
import { Desplegable } from '../componentes/Desplegable.tsx'
import { Icono } from '../componentes/Icono.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp, type Borrador } from '../lib/contexto.ts'
import { duracion, proponerHoras, sugerirHoras, textoHoras } from '../lib/horas.ts'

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
  const [conHora, setConHora] = useState(false)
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
      const ev = borrador.deEvento && todo.eventos.find((x) => x.id === borrador.deEvento!.id)
      if (ev) cambios.push({ tabla: 'eventos', antes: ev, despues: null })
      await guardar(cambios, o ? 'Cambios guardados.' : 'Actividad anotada.', false)
      alCerrar()
    } catch (x) { setError(explicar(x)); setOcupado(false) }
  }

  const dura = duracion(v)
  return (
    <Ventana titulo={o ? 'Editar actividad' : `Anotar en ${esp.nombre}`} alCerrar={cerrar} limpia>
      <form className="ventana sin-margen" onSubmit={enviar} noValidate>
        {borrador.aviso && <p className="nota-aviso c-baya">{borrador.aviso}</p>}
        <div className="form-texto">
          <input className="form-titulo" aria-label="¿Qué hiciste?" placeholder="¿Qué hiciste?" data-foco maxLength={200} value={v.titulo} onChange={(e) => poner({ titulo: e.target.value })} />
          <textarea className="form-nota" aria-label="Notas" placeholder="Agregar una nota" rows={1} maxLength={5000} value={v.nota} onChange={(e) => poner({ nota: e.target.value })} />
        </div>
        <div className="casillas">
          <CampoProyecto clase="casilla" oculta valor={proyecto} alCambiar={(p) => { setProyecto(p); setError('') }} />
          <div className="casilla"><Desplegable etiqueta="Estado" valor={v.estado} alCambiar={(x) => poner({ estado: x as Estado })} opciones={[{ valor: 'listo', nombre: 'Terminado', icono: 'listo' }, { valor: 'proceso', nombre: 'En proceso', icono: 'historial' }]} /></div>
          <CampoFecha etiqueta="Fecha" hoy={hoy} valor={v.fecha} alCambiar={(fecha) => poner({ fecha })} />
          {v.inicio || v.fin || conHora ? (
            <div className="casilla casilla-hora"><input type="time" aria-label="Desde" autoFocus={conHora} value={v.inicio} onChange={(e) => poner({ inicio: e.target.value })} /><span aria-hidden="true">a</span><input type="time" aria-label="Hasta" value={v.fin} onChange={(e) => poner({ fin: e.target.value })} />
              <button type="button" aria-label="Quitar la hora" title="Quitar la hora" onClick={() => { poner({ inicio: '', fin: '' }); setConHora(false) }}>✕</button></div>
          ) : <button type="button" className="casilla" onClick={() => { poner(sugerirHoras(todo, v.fecha, hoy, hora)); setConHora(true) }}><Icono nombre="historial" t={20} /><span>Agregar hora</span></button>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie">
          <button className="boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
          {dura > 0 && <span className="form-dura">{textoHoras(dura)}</span>}
          {o && <button type="button" className="enlace derecha" onClick={async () => { if (await intentar([{ tabla: 'actividades', antes: o, despues: null }], 'Actividad eliminada.')) alCerrar() }}>Eliminar</button>}
        </div>
      </form>
    </Ventana>
  )
}
