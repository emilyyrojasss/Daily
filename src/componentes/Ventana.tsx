import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Ventana({ titulo, alCerrar, limpia = false, children }: { titulo: string; alCerrar: () => void; limpia?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    ref.current?.showModal()
    // Se empieza en el campo principal; en pantallas táctiles no, para no abrir el teclado de una vez.
    const campo = matchMedia('(pointer: fine)').matches ? ref.current?.querySelector<HTMLElement>('[data-foco]') : null
    ;(campo ?? ref.current?.querySelector('h2'))?.focus()
    return () => antes?.focus?.()
  }, [])
  return (
    <dialog ref={ref} className={limpia ? 'limpia' : undefined} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar() }}
      onMouseDown={(e) => { if (e.target === ref.current) alCerrar() }}>
      <div className="ventana">
        <div className="ventana-cabeza">
          <h2 id={id} tabIndex={-1}>{titulo}</h2>
          <button type="button" className="boton borde redondo" aria-label="Cerrar" onClick={alCerrar}>✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
