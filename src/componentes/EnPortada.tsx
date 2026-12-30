import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../lib/contexto.ts'

/** Pone algo de la sección dentro de la portada de color. */
export function EnPortada({ children }: { children: ReactNode }) {
  const { portada } = useApp()
  return portada && createPortal(children, portada)
}
