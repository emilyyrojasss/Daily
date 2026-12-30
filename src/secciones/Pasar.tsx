import { useState } from 'react'
import type { Cambio, Datos } from '../../supabase/functions/_shared/tipos.ts'
import { explicar } from '../datos/errores.ts'
import { cuantas } from '../datos/pasar.ts'
import { Puerta } from './Sesion.tsx'

/** Una sola vez, al entrar: pasa a la cuenta lo que ya estaba en este navegador. */
export function Pasar({ local, cambios, guardar, seguir }: { local: Datos; cambios: Cambio[]; guardar: (c: Cambio[]) => Promise<void>; seguir: () => void }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  async function pasar() {
    if (ocupado) return
    setOcupado(true); setError('')
    try { await guardar(cambios); seguir() } catch (e) { setError(explicar(e)); setOcupado(false) }
  }
  const n = cuantas(local)
  return (
    <Puerta titulo="Traé lo tuyo" detalle={`En este navegador hay ${n === 1 ? 'una cosa anotada' : `${n} cosas anotadas`}. Pasalas a tu cuenta para verlas en cualquier computadora.`}><div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton" disabled={ocupado} onClick={() => void pasar()}>{ocupado ? 'Pasando…' : 'Pasar a mi cuenta'}</button>
      <button className="enlace" disabled={ocupado} onClick={seguir}>Ahora no</button>
    </div></Puerta>
  )
}
