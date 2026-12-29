import type { Aviso } from '../lib/contexto.ts'

export function Avisos({ avisos, quitar }: { avisos: (Aviso & { id: number })[]; quitar: (id: number) => void }) {
  return (
    <div className="avisos" role="status" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id} className="aviso c-baya">
          <span>{a.mensaje}</span>
          {a.accion && <button className="enlace blanco" onClick={() => { quitar(a.id); a.alTocar?.() }}>{a.accion}</button>}
          <button className="enlace blanco" aria-label="Cerrar aviso" onClick={() => quitar(a.id)}>✕</button>
        </div>
      ))}
    </div>
  )
}
