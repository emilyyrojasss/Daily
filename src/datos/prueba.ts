// Modo de prueba: se usa solo cuando no hay claves de Supabase. Guarda en este navegador.
import { aplicarCambios } from '../../supabase/functions/_shared/cambios.ts'
import type { Datos } from '../../supabase/functions/_shared/tipos.ts'
import type { Origen } from './almacen.ts'

const LLAVE = 'my-daily-prueba'

// Vacía a propósito: esto se publica y lo puede ver cualquiera que abra la web.
const iniciales = (): Datos => ({ proyectos: [], actividades: [], pendientes: [], cronometro: null })

function leer(): Datos {
  const s = localStorage.getItem(LLAVE)
  if (s) {
    // Lo que se anotó antes de que hubiera espacios es de Trabajo.
    const d: Datos = JSON.parse(s), con = <T extends object>(x: T): T => ({ espacio: 'trabajo', ...x })
    return { proyectos: d.proyectos.map(con), actividades: d.actividades.map(con), pendientes: d.pendientes.map(con), cronometro: d.cronometro && con(d.cronometro) }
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
