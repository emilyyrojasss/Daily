import { createClient } from '@supabase/supabase-js'
import type { Actividad, Bloque, Cambio, Cronometro, Datos, EspacioDato, Pendiente, Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import type { Origen } from './almacen.ts'

export const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const supabase = url && clave ? createClient(url, clave) : null

type Fila = Record<string, unknown>
const hora = (h: unknown) => (h ? String(h).slice(0, 5) : null)
const limpiar = {
  espacios: (f: Fila) => ({ id: f.id, nombre: f.nombre, detalle: f.detalle, icono: f.icono, color: f.color, color_horario: f.color_horario ?? null, creado: f.creado }) as EspacioDato,
  proyectos: (f: Fila) => ({ id: f.id, espacio: f.espacio, nombre: f.nombre, color: f.color, creado: f.creado }) as Proyecto,
  actividades: (f: Fila) => ({
    id: f.id, espacio: f.espacio, titulo: f.titulo, proyecto_id: f.proyecto_id, fecha: f.fecha, inicio: hora(f.inicio), fin: hora(f.fin), nota: f.nota, estado: f.estado, creado: f.creado,
  }) as Actividad,
  pendientes: (f: Fila) => ({
    id: f.id, espacio: f.espacio, texto: f.texto, proyecto_id: f.proyecto_id, fecha_limite: f.fecha_limite, prioridad: f.prioridad, hecho: f.hecho, creado: f.creado,
  }) as Pendiente,
  horario: (f: Fila) => ({
    id: f.id, espacio: f.espacio, titulo: f.titulo, color: f.color ?? null, dias: (Array.isArray(f.dias) ? f.dias : String(f.dias ?? '').match(/\d/g) ?? []).map(Number), inicio: hora(f.inicio), fin: hora(f.fin), creado: f.creado,
  }) as Bloque,
  cronometro: (f: Fila) => ({ espacio: f.espacio, titulo: f.titulo, proyecto_id: f.proyecto_id, inicio: f.inicio }) as Cronometro,
}
type Tabla = keyof typeof limpiar

/** Supabase entrega hasta 1000 filas por consulta: se piden todas las páginas. */
async function todas(tabla: 'espacios' | 'proyectos' | 'actividades' | 'pendientes' | 'horario') {
  const filas: Fila[] = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase!.from(tabla).select('*').order('creado').order('id').range(i, i + 999)
    if (error) throw error
    filas.push(...data)
    if (data.length < 1000) return filas
  }
}

export function origenSupabase(): Origen {
  const sb = supabase!
  return {
    async cargar(): Promise<Datos> {
      const [e, p, a, n, h, c] = await Promise.all([todas('espacios'), todas('proyectos'), todas('actividades'), todas('pendientes'), todas('horario'), sb.from('cronometro').select('*').maybeSingle()])
      if (c.error) throw c.error
      return {
        espacios: e.map(limpiar.espacios), proyectos: p.map(limpiar.proyectos), actividades: a.map(limpiar.actividades),
        pendientes: n.map(limpiar.pendientes), cronometro: c.data && limpiar.cronometro(c.data), horario: h.map(limpiar.horario),
      }
    },
    async guardar(cambios: Cambio[]) {
      const { error } = await sb.rpc('aplicar_cambios', { cambios })
      if (error) throw error
    },
    escuchar(alCambiar, alConectar) {
      const canal = sb.channel('mi-bitacora')
      for (const tabla of Object.keys(limpiar) as Tabla[]) {
        canal.on('postgres_changes', { event: '*', schema: 'public', table: tabla }, (e) => {
          const borrado = e.eventType === 'DELETE'
          const fila = (borrado ? e.old : e.new) as Fila
          const valor = tabla === 'cronometro' && borrado ? null : limpiar[tabla](fila)
          alCambiar({ tabla, antes: borrado ? valor : null, despues: borrado ? null : valor } as Cambio)
        })
      }
      canal.subscribe((s) => { if (s === 'SUBSCRIBED') alConectar() })
      return () => { void sb.removeChannel(canal) }
    },
  }
}
