import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Ventana({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    ref.current?.showModal()
    return () => antes?.focus?.()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar() }}
      onMouseDown={(e) => { if (e.target === ref.current) alCerrar() }}>
      <div className="ventana">
        <div className="ventana-cabeza">
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="boton borde redondo" aria-label="Cerrar" onClick={alCerrar}>✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
