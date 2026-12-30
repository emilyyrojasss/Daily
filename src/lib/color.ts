import type { CSSProperties } from 'react'
import { COLORES, NOMBRES_COLOR, type ColorProyecto } from '../../supabase/functions/_shared/tipos.ts'

/** El código de un color: el de la paleta o el propio de un proyecto. */
export const codigoDe = (c: ColorProyecto | 'ninguno'): string => (c === 'ninguno' ? '#000000' : c.startsWith('#') ? c : COLORES[c as keyof typeof COLORES])

/** Lo que se escribió, como color: acepta 1a73e8, #1A73E8 o #18e. Si es uno de la paleta, usa su nombre. */
export function leerCodigo(texto: string): ColorProyecto | null {
  let h = texto.trim().replace(/^#/, '').toUpperCase()
  if (/^[0-9A-F]{3}$/.test(h)) h = [...h].map((x) => x + x).join('')
  if (!/^[0-9A-F]{6}$/.test(h)) return null
  return NOMBRES_COLOR.find((c) => COLORES[c] === `#${h}`) ?? `#${h}`
}

/** Letra blanca, salvo sobre un color tan pálido que no se leería. */
export function letraSobre(codigo: string): '#ffffff' | '#000000' {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(codigo.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 1.75 ? '#000000' : '#ffffff'
}

/** Los colores de la paleta se pintan con su clase; un código propio va directo en el elemento. */
export const pintura = (c: ColorProyecto | 'ninguno'): CSSProperties | undefined => (c.startsWith('#') ? { background: c, color: letraSobre(c) } : undefined)
