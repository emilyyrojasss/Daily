import type { Cambio, Datos, Espacio } from './tipos.ts'

/** Aplica cambios a los datos en memoria. Repetir uno ya aplicado no hace daño. */
export function aplicarCambios(datos: Datos, cambios: Cambio[]): Datos {
  let d = datos
  for (const c of cambios) {
    if (c.tabla === 'cronometro') { d = { ...d, cronometro: c.despues }; continue }
    if (c.tabla === 'perfil') { d = { ...d, perfil: c.despues }; continue }
    const id = (c.despues ?? c.antes)!.id
    const lista = d[c.tabla] as { id: string }[]
    const nueva = !c.despues ? lista.filter((x) => x.id !== id)
      : lista.some((x) => x.id === id) ? lista.map((x) => (x.id === id ? c.despues! : x))
      : [...lista, c.despues]
    d = { ...d, [c.tabla]: nueva }
  }
  return d
}

/** Solo lo de un espacio. El cronómetro, el horario y lo del perfil son de todos, así que siempre van. */
export const soloEspacio = (d: Datos, e: Espacio): Datos => ({
  ...d,
  proyectos: d.proyectos.filter((x) => x.espacio === e),
  actividades: d.actividades.filter((x) => x.espacio === e),
  pendientes: d.pendientes.filter((x) => x.espacio === e),
})

/** Los cambios contrarios, en orden inverso: sirve para «Deshacer». */
export const invertir = (cambios: Cambio[]): Cambio[] =>
  cambios.map((c) => ({ tabla: c.tabla, antes: c.despues, despues: c.antes }) as Cambio).reverse()

/** Quitar un proyecto conserva sus actividades y pendientes, y se puede deshacer completo. */
export function quitarProyecto(d: Datos, id: string): Cambio[] {
  const p = d.proyectos.find((x) => x.id === id)
  if (!p) return []
  return [
    ...d.actividades.filter((a) => a.proyecto_id === id).map((a): Cambio => ({ tabla: 'actividades', antes: a, despues: { ...a, proyecto_id: null } })),
    ...d.pendientes.filter((a) => a.proyecto_id === id).map((a): Cambio => ({ tabla: 'pendientes', antes: a, despues: { ...a, proyecto_id: null } })),
    ...(d.cronometro?.proyecto_id === id ? [{ tabla: 'cronometro', antes: d.cronometro, despues: { ...d.cronometro, proyecto_id: null } } as Cambio] : []),
    { tabla: 'proyectos', antes: p, despues: null },
  ]
}

/** Eliminar un espacio se lleva todo lo que tiene adentro. Se puede deshacer completo. */
export function quitarEspacio(d: Datos, id: Espacio): Cambio[] {
  const e = d.espacios.find((x) => x.id === id)
  if (!e) return []
  const borrar = <T extends 'actividades' | 'pendientes' | 'horario' | 'proyectos'>(tabla: T) =>
    (d[tabla] as { espacio: Espacio }[]).filter((x) => x.espacio === id).map((x) => ({ tabla, antes: x, despues: null }) as unknown as Cambio)
  return [
    ...borrar('actividades'), ...borrar('pendientes'), ...borrar('horario'),
    ...(d.cronometro?.espacio === id ? [{ tabla: 'cronometro', antes: d.cronometro, despues: null } as Cambio] : []),
    ...borrar('proyectos'), { tabla: 'espacios', antes: e, despues: null },
  ]
}
