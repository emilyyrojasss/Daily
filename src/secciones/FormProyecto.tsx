import { useState, type FormEvent } from 'react'
import { quitarProyecto } from '../../supabase/functions/_shared/cambios.ts'
import type { Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import { colorLibre, ErrorSimple, validarProyecto } from '../../supabase/functions/_shared/validar.ts'
import { CampoColor } from '../componentes/CampoColor.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { codigoDe, leerCodigo } from '../lib/color.ts'
import { useApp } from '../lib/contexto.ts'

export function FormProyecto({ original, alCerrar }: { original: Proyecto | null; alCerrar: () => void }) {
  const { datos, espacio, guardar, intentar } = useApp()
  const [nombre, setNombre] = useState(original?.nombre ?? '')
  const [codigo, setCodigo] = useState(() => codigoDe(original?.color ?? colorLibre(datos.proyectos)))
  const [error, setError] = useState('')
  const color = leerCodigo(codigo)
  const poner = (c: string) => { setCodigo(c); setError('') }
  async function enviar(e: FormEvent) {
    e.preventDefault()
    try {
      if (!color) throw new ErrorSimple('Ese código de color no está completo. Escribilo así: #1A73E8.')
      const p = validarProyecto({ espacio, id: original?.id ?? crypto.randomUUID(), creado: original?.creado ?? new Date().toISOString(), nombre, color }, datos)
      await guardar([{ tabla: 'proyectos', antes: original, despues: p }], original ? 'Proyecto guardado.' : 'Proyecto creado.')
      alCerrar()
    } catch (x) { setError(explicar(x)) }
  }
  return (
    <Ventana titulo={original ? 'Editar proyecto' : 'Nuevo proyecto'} alCerrar={alCerrar}>
      <form className="ventana sin-margen" noValidate onSubmit={enviar}>
        <label className="campo"><span>Nombre</span><input data-foco maxLength={60} value={nombre} onChange={(e) => { setNombre(e.target.value); setError('') }} /></label>
        <CampoColor codigo={codigo} alCambiar={poner} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie"><button className="boton">Guardar</button><button type="button" className="boton borde" onClick={alCerrar}>Cancelar</button>
          {original && <button type="button" className="enlace derecha" onClick={async () => { if (await intentar(quitarProyecto(datos, original.id), `Quitaste ${original.nombre}. Sus actividades y pendientes se conservan.`)) alCerrar() }}>Eliminar</button>}</div>
      </form>
    </Ventana>
  )
}
