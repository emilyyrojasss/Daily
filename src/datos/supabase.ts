import { createClient } from '@supabase/supabase-js'
import type { Actividad, Ahorro, Bloque, Cambio, Cronometro, Datos, EspacioDato, Evento, Habito, Meta, Movimiento, Pendiente, Perfil, Proyecto } from '../../supabase/functions/_shared/tipos.ts'
import type { Origen } from './almacen.ts'

export const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
// Si Google no dejó entrar, el motivo viene en la dirección: se lee antes de que el cliente la limpie.
const vuelta = new URLSearchParams(location.hash.slice(1) || location.search)
export const errorAlVolver = vuelta.get('error_code') ?? vuelta.get('error')
if (errorAlVolver) history.replaceState(null, '', location.pathname)
export const supabase = url && clave ? createClient(url, clave) : null

/** La app es de una sola persona: solo se puede crear cuenta mientras no exista ninguna. */
export async function faltaCuenta(): Promise<boolean> {
  const { data } = await supabase!.rpc('falta_cuenta')
  return data === true
}

/** Google se activa desde el panel de Supabase; mientras tanto no se ofrece. */
export async function hayGoogle(): Promise<boolean> {
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: clave ?? '' } })
    return Boolean((await r.json()).external?.google)
  } catch { return false }
}

type Fila = Record<string, unknown>
const hora = (h: unknown) => (h ? String(h).slice(0, 5) : null)
const numero = (n: unknown) => (n === null || n === undefined ? null : Number(n))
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
  eventos: (f: Fila) => ({ id: f.id, titulo: f.titulo, color: f.color, fecha: f.fecha, inicio: hora(f.inicio), fin: hora(f.fin), repite: f.repite ?? null, nota: f.nota, creado: f.creado }) as Evento,
  habitos: (f: Fila) => ({ id: f.id, nombre: f.nombre, color: f.color, hechos: Array.isArray(f.hechos) ? f.hechos : String(f.hechos ?? '').match(/\d{4}-\d\d-\d\d/g) ?? [], creado: f.creado }) as Habito,
  metas: (f: Fila) => ({ id: f.id, mes: f.mes, texto: f.texto, objetivo: numero(f.objetivo), avance: Number(f.avance), hecha: f.hecha, creado: f.creado }) as Meta,
  movimientos: (f: Fila) => ({ id: f.id, tipo: f.tipo, monto: Number(f.monto), categoria: f.categoria, detalle: f.detalle, fecha: f.fecha, creado: f.creado }) as Movimiento,
  ahorros: (f: Fila) => ({ id: f.id, nombre: f.nombre, objetivo: Number(f.objetivo), ahorrado: Number(f.ahorrado), fecha_meta: f.fecha_meta ?? null, creado: f.creado }) as Ahorro,
  perfil: (f: Fila) => ({ nombre: f.nombre, moneda: f.moneda, presupuesto: numero(f.presupuesto), topes: f.topes ?? {} }) as Perfil,
  cronometro: (f: Fila) => ({ espacio: f.espacio, titulo: f.titulo, proyecto_id: f.proyecto_id, inicio: f.inicio }) as Cronometro,
}
type Tabla = keyof typeof limpiar

/** Supabase entrega hasta 1000 filas por consulta: se piden todas las páginas. */
async function todas(tabla: Exclude<Tabla, 'cronometro' | 'perfil'>) {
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
      const [e, p, a, n, h, ev, ha, me, mo, ah, pe, c] = await Promise.all([todas('espacios'), todas('proyectos'), todas('actividades'), todas('pendientes'), todas('horario'), todas('eventos'), todas('habitos'), todas('metas'), todas('movimientos'), todas('ahorros'), sb.from('perfil').select('*').maybeSingle(), sb.from('cronometro').select('*').maybeSingle()])
      if (c.error) throw c.error
      if (pe.error) throw pe.error
      return {
        espacios: e.map(limpiar.espacios), proyectos: p.map(limpiar.proyectos), actividades: a.map(limpiar.actividades),
        pendientes: n.map(limpiar.pendientes), cronometro: c.data && limpiar.cronometro(c.data), horario: h.map(limpiar.horario),
        eventos: ev.map(limpiar.eventos), habitos: ha.map(limpiar.habitos), metas: me.map(limpiar.metas), movimientos: mo.map(limpiar.movimientos), ahorros: ah.map(limpiar.ahorros), perfil: pe.data && limpiar.perfil(pe.data),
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
          const valor = (tabla === 'cronometro' || tabla === 'perfil') && borrado ? null : limpiar[tabla](fila)
          alCambiar({ tabla, antes: borrado ? valor : null, despues: borrado ? null : valor } as Cambio)
        })
      }
      canal.subscribe((s) => { if (s === 'SUBSCRIBED') alConectar() })
      return () => { void sb.removeChannel(canal) }
    },
  }
}
