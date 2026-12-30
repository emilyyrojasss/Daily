import { esFecha, esHora } from './fechas.ts'
import { ICONOS_ESPACIO, NOMBRES_COLOR, NOMBRES_TONO, type Actividad, type Ahorro, type Bloque, type Color, type Datos, type Espacio, type EspacioDato, type Evento, type Habito, type Meta, type Movimiento, type Pendiente, type Perfil, type Proyecto } from './tipos.ts'

/** Error con un mensaje pensado para mostrarse tal cual. */
export class ErrorSimple extends Error {}

const falla = (m: string): never => { throw new ErrorSimple(m) }

type Con = Pick<Datos, 'proyectos'> & Partial<Pick<Datos, 'espacios'>>
const espacioValido = (e: Espacio, l?: EspacioDato[]) => { if (!e || (l && !l.some((x) => x.id === e))) falla('Ese espacio ya no existe. Elegí otro.') }
const colorValido = (c: string) => { if (!(NOMBRES_COLOR as string[]).includes(c) && !/^#[0-9A-F]{6}$/.test(c)) falla('Elegí un color o escribí su código así: #1A73E8.') }

function proyectoValido(id: string | null, espacio: Espacio, d: Con) {
  espacioValido(espacio, d.espacios)
  if (id && !d.proyectos.some((p) => p.id === id && p.espacio === espacio)) falla('Ese proyecto ya no existe. Elegí otro.')
}

export function validarActividad(a: Actividad, d: Con): Actividad {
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

export function validarPendiente(p: Pendiente, d: Con): Pendiente {
  const texto = p.texto.trim()
  if (!texto) falla('Escribí el pendiente.')
  if (texto.length > 200) falla('El pendiente puede tener hasta 200 caracteres.')
  if (p.fecha_limite && !esFecha(p.fecha_limite)) falla('Elegí una fecha límite válida.')
  if (p.prioridad && !['alta', 'media', 'baja'].includes(p.prioridad)) falla('La prioridad puede ser alta, media o baja.')
  proyectoValido(p.proyecto_id, p.espacio, d)
  return { ...p, texto, fecha_limite: p.fecha_limite || null, prioridad: p.prioridad || null, proyecto_id: p.proyecto_id || null }
}

export function validarBloque(b: Bloque, espacios?: EspacioDato[]): Bloque {
  const titulo = b.titulo.trim(), dias = [...new Set(b.dias)].sort()
  if (!titulo) falla('Escribí qué es: una clase, el trabajo, el gimnasio…')
  if (titulo.length > 80) falla('El nombre puede tener hasta 80 caracteres.')
  espacioValido(b.espacio, espacios)
  if (b.color && !NOMBRES_TONO.includes(b.color)) falla('Elegí un color de la lista.')
  if (!dias.length) falla('Elegí por lo menos un día.')
  if (dias.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) falla('Alguno de los días no es válido.')
  if (!esHora(b.inicio) || !esHora(b.fin)) falla('Poné la hora en que empieza y en la que termina.')
  if (b.fin <= b.inicio) falla('La hora de «Hasta» tiene que ser después de «Desde».')
  return { ...b, titulo, dias, color: b.color || null }
}

export function validarProyecto(p: Proyecto, d: Con): Proyecto {
  const nombre = p.nombre.trim()
  if (!nombre) falla('Escribí el nombre del proyecto.')
  if (nombre.length > 60) falla('El nombre puede tener hasta 60 caracteres.')
  if (d.proyectos.some((x) => x.id !== p.id && x.espacio === p.espacio && x.nombre.toLowerCase() === nombre.toLowerCase())) falla(`Ya tenés un proyecto que se llama ${nombre}.`)
  proyectoValido(null, p.espacio, d)
  colorValido(p.color)
  return { ...p, nombre }
}

export function validarEspacio(e: EspacioDato, espacios: EspacioDato[]): EspacioDato {
  const nombre = e.nombre.trim(), detalle = e.detalle.trim()
  if (!nombre) falla('Escribí el nombre del espacio.')
  if (nombre.length > 24) falla('El nombre puede tener hasta 24 caracteres.')
  if (detalle.length > 60) falla('La descripción puede tener hasta 60 caracteres.')
  if (espacios.some((x) => x.id !== e.id && x.nombre.toLowerCase() === nombre.toLowerCase())) falla(`Ya tenés un espacio que se llama ${nombre}.`)
  if (!ICONOS_ESPACIO.includes(e.icono)) falla('Elegí un ícono de la lista.')
  colorValido(e.color)
  return { ...e, nombre, detalle }
}

/** El color de la paleta que menos se ha usado. */
export function colorLibre(proyectos: Pick<Proyecto, 'color'>[]): Color {
  const orden: Color[] = ['lavanda', 'frambuesa', 'naranja', 'baya', 'ocre', 'oliva']
  const usos = (c: Color) => proyectos.filter((p) => p.color === c).length
  return orden.reduce((mejor, c) => (usos(c) < usos(mejor) ? c : mejor))
}

const texto = (t: string, vacio: string, max: number) => { const x = t.trim(); if (!x) falla(vacio); if (x.length > max) falla(`Puede tener hasta ${max} caracteres.`); return x }
const MONTO_MAX = 1e12
const monto = (n: number, m: string) => { if (!Number.isFinite(n) || n <= 0 || n >= MONTO_MAX) falla(m); return Math.round(n * 100) / 100 }

export function validarEvento(e: Evento): Evento {
  const titulo = texto(e.titulo, 'Escribí qué vas a agendar.', 200), inicio = e.inicio || null, fin = e.fin || null
  if (!NOMBRES_COLOR.includes(e.color)) falla('Elegí un color de la lista.')
  if (!esFecha(e.fecha)) falla('Elegí una fecha válida.')
  if (fin && !inicio) falla('Poné también la hora en que empieza.')
  if ((inicio && !esHora(inicio)) || (fin && !esHora(fin))) falla('Revisá las horas: alguna no es válida.')
  if (inicio && fin && fin <= inicio) falla('La hora de «Hasta» tiene que ser después de «Desde».')
  if (e.nota.length > 5000) falla('La nota es muy larga: puede tener hasta 5000 caracteres.')
  return { ...e, titulo, inicio, fin, repite: e.repite || null, nota: e.nota.trim() }
}
export function validarHabito(h: Habito): Habito {
  colorValido(h.color)
  return { ...h, nombre: texto(h.nombre, 'Escribí el hábito.', 60), hechos: [...new Set(h.hechos)].filter(esFecha).sort() }
}
export function validarMeta(m: Meta): Meta {
  const t = texto(m.texto, 'Escribí la meta.', 200)
  if (!esFecha(`${m.mes}-01`)) falla('Ese mes no es válido.')
  if (m.objetivo === null) return { ...m, texto: t, avance: 0 }
  const objetivo = monto(m.objetivo, 'La cantidad tiene que ser un número mayor que cero.')
  if (!Number.isFinite(m.avance) || m.avance < 0 || m.avance >= MONTO_MAX) falla('Revisá cuánto llevás: tiene que ser un número.')
  return { ...m, texto: t, objetivo, hecha: m.avance >= objetivo }
}
export const validarMonto = (n: number) => monto(n, 'Escribí el monto, por ejemplo 12 500.')
export function validarMovimiento(m: Movimiento): Movimiento {
  if (!esFecha(m.fecha)) falla('Elegí una fecha válida.')
  if (m.detalle.trim().length > 200) falla('El detalle puede tener hasta 200 caracteres.')
  return { ...m, monto: monto(m.monto, 'Escribí el monto, por ejemplo 12 500.'), categoria: texto(m.categoria, 'Elegí una categoría.', 40), detalle: m.detalle.trim() }
}
export function validarAhorro(a: Ahorro): Ahorro {
  const nombre = texto(a.nombre, 'Escribí para qué estás ahorrando.', 80)
  if (!Number.isFinite(a.ahorrado) || a.ahorrado < 0 || a.ahorrado >= MONTO_MAX) falla('Revisá cuánto llevás: tiene que ser un número.')
  if (a.fecha_meta && !esFecha(a.fecha_meta)) falla('Elegí una fecha válida.')
  return { ...a, nombre, objetivo: monto(a.objetivo, 'Escribí cuánto querés juntar.'), fecha_meta: a.fecha_meta || null }
}
export function validarPerfil(p: Perfil): Perfil {
  const nombre = p.nombre.trim()
  if (nombre.length > 40) falla('El nombre puede tener hasta 40 caracteres.')
  if (p.presupuesto !== null) monto(p.presupuesto, 'El presupuesto tiene que ser un número mayor que cero.')
  for (const t of Object.values(p.topes ?? {})) monto(t, 'El tope tiene que ser un número mayor que cero.')
  return { ...p, nombre }
}
