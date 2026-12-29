import { useSyncExternalStore } from 'react'
import { aplicarCambios } from '../../supabase/functions/_shared/cambios.ts'
import type { Cambio, Datos } from '../../supabase/functions/_shared/tipos.ts'
import { explicar } from './errores.ts'

export interface Origen {
  cargar(): Promise<Datos>
  guardar(cambios: Cambio[]): Promise<void>
  escuchar(alCambiar: (c: Cambio) => void, alConectar: () => void): () => void
}

/** Datos en memoria, al día con el origen. Todo lo que se guarda pasa por `guardar`. */
export class Almacen {
  datos: Datos | null = null
  error: string | null = null
  private oyentes = new Set<() => void>()
  private version = 0
  private cerrar: () => void
  constructor(private origen: Origen) {
    this.cerrar = origen.escuchar((c) => this.aplicar([c]), () => void this.recargar())
    void this.recargar() // no depende de que abra la conexión en tiempo real
    document.addEventListener('visibilitychange', this.alVolver)
    window.addEventListener('online', this.alVolver)
  }
  private alVolver = () => { if (!document.hidden) void this.recargar() }
  private avisar() { this.oyentes.forEach((f) => f()) }
  private aplicar(cambios: Cambio[]) {
    this.version++
    if (this.datos) this.datos = aplicarCambios(this.datos, cambios)
    this.avisar()
  }
  recargar = async (): Promise<void> => {
    const v = this.version
    try {
      const d = await this.origen.cargar()
      if (v !== this.version) return this.recargar() // cambió algo mientras cargaba
      this.datos = d
      this.error = null
    } catch (e) {
      if (!this.datos) this.error = explicar(e).replace('No se pudo guardar', 'No se pudieron cargar tus datos').replace(' Lo que escribiste sigue aquí: probá', ' Probá')
    }
    this.avisar()
  }
  guardar = async (cambios: Cambio[]) => {
    if (!cambios.length) return
    await this.origen.guardar(cambios)
    this.aplicar(cambios)
  }
  suscribir = (f: () => void) => { this.oyentes.add(f); return () => { this.oyentes.delete(f) } }
  terminar() {
    this.cerrar()
    document.removeEventListener('visibilitychange', this.alVolver)
    window.removeEventListener('online', this.alVolver)
  }
}

export const useDatos = (a: Almacen) => useSyncExternalStore(a.suscribir, () => a.datos)
export const useErrorDatos = (a: Almacen) => useSyncExternalStore(a.suscribir, () => a.error)
