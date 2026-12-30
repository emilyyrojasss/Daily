import { useState, type FormEvent } from 'react'
import { supabase } from '../datos/supabase.ts'

const LARGO = 10
type Paso = 'entrar' | 'olvido' | 'nueva'
const TEXTOS: Record<Paso, [titulo: string, detalle: string, boton: string, ocupado: string]> = {
  entrar: ['My Daily', 'Esta bitácora es privada. Entrá con tu cuenta.', 'Entrar', 'Entrando…'],
  olvido: ['Recuperar acceso', 'Te mandamos un enlace para poner una contraseña nueva.', 'Mandar enlace', 'Mandando…'],
  nueva: ['Contraseña nueva', `Usá por lo menos ${LARGO} caracteres.`, 'Guardar y entrar', 'Guardando…'],
}

/** La puerta de la app. No hay registro abierto: la cuenta se crea una sola vez, desde Supabase. */
export function Sesion({ nueva = false, alTerminar }: { nueva?: boolean; alTerminar?: () => void }) {
  const [paso, setPaso] = useState<Paso>(nueva ? 'nueva' : 'entrar')
  const [correo, setCorreo] = useState(''), [clave, setClave] = useState(''), [ver, setVer] = useState(false)
  const [error, setError] = useState(''), [aviso, setAviso] = useState(''), [ocupado, setOcupado] = useState(false)
  const [titulo, detalle, boton, ocupandose] = TEXTOS[paso]
  const cambiar = (p: Paso) => { setPaso(p); setError(''); setAviso(''); setClave('') }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError(''); setAviso('')
    if (!supabase) return setError('El acceso todavía no está activado: falta conectar Supabase.')
    if (paso === 'nueva' && clave.length < LARGO) return setError(`La contraseña tiene que tener por lo menos ${LARGO} caracteres.`)
    setOcupado(true)
    const { error } = paso === 'entrar' ? await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave })
      : paso === 'olvido' ? await supabase.auth.resetPasswordForEmail(correo.trim(), { redirectTo: location.origin })
      : await supabase.auth.updateUser({ password: clave })
    setOcupado(false)
    if (error) return setError(error.code === 'invalid_credentials' ? 'El correo o la contraseña no coinciden. Revisalos y probá de nuevo.'
      : error.code === 'same_password' ? 'Esa ya es tu contraseña. Escribí una distinta.'
      : error.code === 'weak_password' ? 'Esa contraseña es muy fácil de adivinar. Probá con una más larga.'
      : error.status === 429 ? 'Hubo muchos intentos seguidos. Esperá unos minutos y probá de nuevo.'
      : 'No se pudo completar. Revisá tu conexión y probá de nuevo.')
    // No se dice si el correo existe, para no darle pistas a nadie.
    if (paso === 'olvido') setAviso('Si ese correo tiene cuenta, en unos minutos te llega el enlace.')
    if (paso === 'nueva') alTerminar?.()
  }
  return (
    <main className="sesion">
      <form className="hoja-blanca" onSubmit={enviar}>
        <img src="/marca/isotipo.svg" alt="" width="44" height="44" />
        <div><h1>{titulo}</h1><p className="gris">{detalle}</p></div>
        {paso !== 'nueva' && <label className="campo"><span>Correo</span><input type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>}
        {paso !== 'olvido' && <div className="campo"><label htmlFor="clave">Contraseña</label><div className="clave">
          <input id="clave" type={ver ? 'text' : 'password'} autoComplete={paso === 'nueva' ? 'new-password' : 'current-password'} required value={clave} onChange={(e) => setClave(e.target.value)} />
          <button type="button" className="enlace" aria-pressed={ver} aria-label="Mostrar la contraseña" onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Ver'}</button></div></div>}
        {error && <p className="error" role="alert">{error}</p>}
        {aviso && <p className="listo-aviso" role="status">{aviso}</p>}
        <button className="boton" disabled={ocupado}>{ocupado ? ocupandose : boton}</button>
        {paso === 'entrar' && <button type="button" className="enlace" onClick={() => cambiar('olvido')}>Olvidé mi contraseña</button>}
        {paso === 'olvido' && <button type="button" className="enlace" onClick={() => cambiar('entrar')}>Volver a entrar</button>}
      </form>
    </main>
  )
}

/** Publicada sin Supabase no hay forma de revisar quién entra, así que no abre. */
export const Cerrada = () => (
  <main className="sesion">
    <div className="hoja-blanca">
      <img src="/marca/isotipo.svg" alt="" width="44" height="44" />
      <div><h1>My Daily</h1><p className="gris">Esta bitácora es privada y el acceso todavía no está activado.</p></div>
    </div>
  </main>
)
