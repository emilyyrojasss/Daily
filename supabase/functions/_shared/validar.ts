import { esFecha, esHora } from './fechas.ts'
import { NOMBRES_COLOR, NOMBRES_ESPACIO, type Actividad, type Color, type Datos, type Espacio, type Pendiente, type Proyecto } from './tipos.ts'

/** Error con un mensaje pensado para mostrarse tal cual. */
export class ErrorSimple extends Error {}

const falla = (m: string): never => { throw new ErrorSimple(m) }

function proyectoValido(id: string | null, espacio: Espacio, d: Pick<Datos, 'proyectos'>) {
  if (!NOMBRES_ESPACIO.includes(espacio)) falla('Elegí un espacio: Trabajo, La U o Personal.')
  if (id && !d.proyectos.some((p) => p.id === id && p.espacio === espacio)) falla('Ese proyecto ya no existe. Elegí otro.')
}

export function validarActividad(a: Actividad, d: Pick<Datos, 'proyectos'>): Actividad {
  const titulo = a.titulo.trim(), inicio = a.inicio || null, fin = a.fin || null
  if (!titulo) falla('Escribí qué hiciste.')
  if (titulo.length > 200) falla('El título puede tener hasta 200 caracteres. Pasá los detalles a las notas.')
  if (!esFecha(a.fecha)) falla('Elegí una fecha válida.')
  if (!inicio !== !fin) falla('Llená las dos horas o dejá las dos vacías.')
  if (inicio && fin) {
    if (!esHora(inicio) || !esHora(fin)) falla('Revisá las horas: alguna no es válida.')
    if (fin <= inicio) falla('La hora de «Hasta» tiene que ser después de «Desde».')
  }
  if (a.nota.length > 5000) falla('La nota es muy larga: puede tener hasta 5000 caracteres.')
  if (a.estado !== 'listo' && a.estado !== 'proceso') falla('Elegí un estado: Terminado o En proceso.')
  proyectoValido(a.proyecto_id, a.espacio, d)
  return { ...a, titulo, inicio, fin, nota: a.nota.trim(), proyecto_id: a.proyecto_id || null }
}

export function validarPendiente(p: Pendiente, d: Pick<Datos, 'proyectos'>): Pendiente {
  const texto = p.texto.trim()
  if (!texto) falla('Escribí el pendiente.')
  if (texto.length > 200) falla('El pendiente puede tener hasta 200 caracteres.')
  if (p.fecha_limite && !esFecha(p.fecha_limite)) falla('Elegí una fecha límite válida.')
  if (p.prioridad && !['alta', 'media', 'baja'].includes(p.prioridad)) falla('La prioridad puede ser alta, media o baja.')
  proyectoValido(p.proyecto_id, p.espacio, d)
  return { ...p, texto, fecha_limite: p.fecha_limite || null, prioridad: p.prioridad || null, proyecto_id: p.proyecto_id || null }
}

export function validarProyecto(p: Proyecto, d: Pick<Datos, 'proyectos'>): Proyecto {
  const nombre = p.nombre.trim()
  if (!nombre) falla('Escribí el nombre del proyecto.')
  if (nombre.length > 60) falla('El nombre puede tener hasta 60 caracteres.')
  if (d.proyectos.some((x) => x.id !== p.id && x.espacio === p.espacio && x.nombre.toLowerCase() === nombre.toLowerCase())) falla(`Ya tenés un proyecto que se llama ${nombre}.`)
  proyectoValido(null, p.espacio, d)
  if (!NOMBRES_COLOR.includes(p.color)) falla('Elegí un color de la paleta.')
  return { ...p, nombre }
}

/** El color de la paleta que menos se ha usado. */
export function colorLibre(proyectos: Proyecto[]): Color {
  const orden: Color[] = ['lavanda', 'frambuesa', 'naranja', 'baya', 'ocre', 'oliva']
  const usos = (c: Color) => proyectos.filter((p) => p.color === c).length
  return orden.reduce((mejor, c) => (usos(c) < usos(mejor) ? c : mejor))
}
