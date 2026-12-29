import { useState, type FormEvent } from 'react'
import { supabase } from '../datos/supabase.ts'

export function Sesion() {
  const [correo, setCorreo] = useState(''), [clave, setClave] = useState('')
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  async function entrar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true); setError('')
    const { error } = await supabase!.auth.signInWithPassword({ email: correo.trim(), password: clave })
    setOcupado(false)
    if (!error) return
    setError(error.code === 'invalid_credentials' ? 'El correo o la contraseña no coinciden. Revisalos y probá de nuevo.'
      : error.status === 429 ? 'Hubo muchos intentos seguidos. Esperá unos minutos y probá de nuevo.'
      : 'No se pudo entrar. Revisá tu conexión y probá de nuevo.')
  }
  return (
    <main className="sesion">
      <form className="panel ventana" onSubmit={entrar}>
        <h1>My Daily</h1>
        <p>Entrá con tu correo para ver tu bitácora.</p>
        <label className="campo"><span>Correo</span><input type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>
        <label className="campo"><span>Contraseña</span><input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
