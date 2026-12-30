// Solo al programar: /?agregar suma a este navegador lo que haya en privado/agregar.json, sin repetir.
import type { Cambio, Estado } from '../../supabase/functions/_shared/tipos.ts'
import { validarActividad } from '../../supabase/functions/_shared/validar.ts'
import type { Origen } from './almacen.ts'

interface Fila { fecha: string; inicio: string; fin: string; titulo: string; estado: Estado; proyecto?: string }

export async function agregarPrivado(origen: Origen) {
  const filas: Fila[] = await (await fetch('/privado/agregar.json', { cache: 'no-store' })).json(), d = await origen.cargar()
  const cambios = filas
    .filter((f) => !d.actividades.some((a) => a.fecha === f.fecha && a.inicio === f.inicio && a.titulo === f.titulo))
    .map(({ proyecto, ...f }): Cambio => ({
      tabla: 'actividades', antes: null,
      despues: validarActividad({ ...f, espacio: 'trabajo', id: crypto.randomUUID(), creado: new Date().toISOString(), nota: '', proyecto_id: d.proyectos.find((p) => p.espacio === 'trabajo' && p.nombre === proyecto)?.id ?? null }, d),
    }))
  if (cambios.length) await origen.guardar(cambios)
}
