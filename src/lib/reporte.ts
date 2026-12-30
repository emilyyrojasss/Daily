import { fechaCorta, mesLargo, rangoMes, rangoTexto, semanaDe } from '../../supabase/functions/_shared/fechas.ts'
import type { Actividad, ColorProyecto, Datos } from '../../supabase/functions/_shared/tipos.ts'
import { duracion, enRango, ordenDia, porProyecto, textoHoras, totalMin, type FilaProyecto } from './horas.ts'

export interface Grupo { proyecto: string; color: ColorProyecto | 'ninguno'; items: { titulo: string; detalle: string; cuando: string; horas: string; nota: string }[] }
export interface Reporte {
  espacio: string
  periodo: string; tipo: 'semana' | 'mes'; desde: string; hasta: string
  minutos: number; listas: number; proceso: number; sinHora: number
  proyectos: FilaProyecto[]; terminado: Grupo[]; enProceso: Grupo[]
}

export function armarReporte(d: Datos, tipo: 'semana' | 'mes', fecha: string, espacio: string): Reporte {
  const s = semanaDe(fecha), [desde, hasta] = tipo === 'semana' ? [s[0], s[6]] : rangoMes(fecha)
  const lista = enRango(d.actividades, desde, hasta).sort((a, b) => a.fecha.localeCompare(b.fecha) || ordenDia(a, b))
  const agrupar = (l: Actividad[]): Grupo[] => [...d.proyectos.map((p) => ({ id: p.id as string | null, nombre: p.nombre, color: p.color as ColorProyecto | 'ninguno' })), { id: null, nombre: 'Sin proyecto', color: 'ninguno' as const }]
    .map((p) => ({ proyecto: p.nombre, color: p.color, items: l.filter((a) => a.proyecto_id === p.id).map((a) => ({ titulo: a.titulo, nota: a.nota, cuando: fechaCorta(a.fecha), horas: a.inicio ? textoHoras(duracion(a)) : 'Sin hora', detalle: `${fechaCorta(a.fecha)} · ${a.inicio ? textoHoras(duracion(a)) : 'Sin hora'}` })) }))
    .filter((g) => g.items.length)
  const listas = lista.filter((a) => a.estado === 'listo'), proceso = lista.filter((a) => a.estado === 'proceso')
  return {
    espacio, tipo, desde, hasta, periodo: tipo === 'semana' ? rangoTexto(desde, hasta) : mesLargo(fecha),
    minutos: totalMin(lista), listas: listas.length, proceso: proceso.length, sinHora: lista.filter((a) => !a.inicio).length,
    proyectos: porProyecto(lista, d.proyectos), terminado: agrupar(listas), enProceso: agrupar(proceso),
  }
}

export function textoReporte(r: Reporte): string {
  const lista = (t: string, g: Grupo[]) => [`${t.toUpperCase()}`, ...(g.length ? g.flatMap((x) => ['', x.proyecto, ...x.items.flatMap((i) => [`- ${i.titulo} (${i.detalle})`, ...(i.nota ? [`  ${i.nota.replace(/\n/g, '\n  ')}`] : [])])]) : ['Nada en este periodo.'])]
  return [
    `My Daily: reporte de ${r.espacio}`, r.periodo, '',
    `Total: ${textoHoras(r.minutos)}`, `Terminadas: ${r.listas}`, `En proceso: ${r.proceso}`, ...(r.sinHora ? [`Sin hora (no suman): ${r.sinHora}`] : []), '',
    'HORAS POR PROYECTO', ...r.proyectos.map((p) => `- ${p.nombre}: ${textoHoras(p.minutos)}`), '',
    ...lista('Terminado', r.terminado), '', ...lista('En proceso', r.enProceso), '',
  ].join('\n')
}
