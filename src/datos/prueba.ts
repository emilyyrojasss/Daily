// Modo de prueba: se usa solo cuando no hay claves de Supabase. Guarda en este navegador.
import { aplicarCambios } from '../../supabase/functions/_shared/cambios.ts'
import { ESPACIOS_INICIALES, PLAN_VACIO, type Datos } from '../../supabase/functions/_shared/tipos.ts'
import type { Origen } from './almacen.ts'

const LLAVE = 'my-daily-prueba'

// Vacía a propósito: esto se publica y lo puede ver cualquiera que abra la web.
const iniciales = (): Datos => ({ espacios: ESPACIOS_INICIALES, proyectos: [], actividades: [], pendientes: [], cronometro: null, horario: [], ...PLAN_VACIO })

/** Lo que hay en este navegador, si hay algo. */
export const leerLocal = () => (localStorage.getItem(LLAVE) ? leer() : null)

function leer(): Datos {
  const s = localStorage.getItem(LLAVE)
  if (s) {
    // Lo que se anotó antes de que hubiera espacios es de Trabajo.
    const d: Datos = JSON.parse(s), con = <T extends object>(x: T): T => ({ espacio: 'trabajo', ...x })
    return { ...PLAN_VACIO, ...d, espacios: d.espacios?.length ? d.espacios : ESPACIOS_INICIALES, proyectos: d.proyectos.map(con), actividades: d.actividades.map(con), pendientes: d.pendientes.map(con), cronometro: d.cronometro && con(d.cronometro), eventos: (d.eventos ?? []).map((e) => ({ ...e, color: e.color ?? 'naranja' })), horario: (d.horario ?? []).map((b) => ({ ...b, color: b.color ?? null })) }
  }
  const d = iniciales()
  localStorage.setItem(LLAVE, JSON.stringify(d))
  return d
}

export const origenPrueba = (): Origen => ({
  async cargar() { return leer() },
  async guardar(cambios) { localStorage.setItem(LLAVE, JSON.stringify(aplicarCambios(leer(), cambios))) },
  escuchar(_alCambiar, alConectar) {
    const f = (e: StorageEvent) => { if (e.key === LLAVE) alConectar() }
    window.addEventListener('storage', f)
    return () => window.removeEventListener('storage', f)
  },
})
