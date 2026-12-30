import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { errorAlVolver, faltaCuenta, hayGoogle, supabase } from '../datos/supabase.ts'

const LARGO = 10
type Paso = 'entrar' | 'crear' | 'olvido' | 'nueva'
const TEXTOS: Record<Paso, [titulo: string, detalle: string, boton: string, ocupado: string]> = {
  entrar: ['¡Hola de nuevo!', 'Qué bueno verte por acá.', 'Entrar', 'Entrando…'],
  crear: ['¡Hola!', `Creá tu cuenta. La contraseña lleva por lo menos ${LARGO} caracteres.`, 'Crear mi cuenta', 'Creando…'],
  olvido: ['Recuperar acceso', 'Te mandamos un enlace para poner una contraseña nueva.', 'Mandar enlace', 'Mandando…'],
  nueva: ['Contraseña nueva', `Usá por lo menos ${LARGO} caracteres.`, 'Guardar y entrar', 'Guardando…'],
}

/** La hoja blanca sobre las flores de la marca. */
export const Puerta = ({ titulo, detalle, children }: { titulo: string; detalle: string; children?: ReactNode }) => (
  <main className="sesion puerta"><div className="sesion-hoja"><header className="c-oliva"><span className="sesion-marca" role="img" aria-label="My Daily" /><h1>{titulo}</h1></header><div><p>{detalle}</p>{children}</div></div></main>
)

const Google = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

/** La puerta de la app. La cuenta se crea una sola vez; después el registro queda cerrado (lo cuida la base de datos). */
export function Sesion({ nueva = false, alTerminar }: { nueva?: boolean; alTerminar?: () => void }) {
  const [paso, setPaso] = useState<Paso>(nueva ? 'nueva' : 'entrar')
  const [correo, setCorreo] = useState(''), [clave, setClave] = useState(''), [ver, setVer] = useState(false)
  // Al programar se muestra siempre, para ver el diseño; publicada, solo cuando Google está activado.
  const [google, setGoogle] = useState(import.meta.env.DEV)
  useEffect(() => { if (supabase) void hayGoogle().then((si) => { if (si) setGoogle(true) }) }, [])
  const [error, setError] = useState(() => (!errorAlVolver || nueva ? '' : errorAlVolver === 'signup_disabled' ? 'Esa cuenta de Google no tiene acceso. Usá el mismo correo de tu cuenta.' : errorAlVolver === 'access_denied' ? '' : errorAlVolver === 'otp_expired' ? 'Ese enlace ya venció. Pedí uno nuevo.' : 'No se pudo entrar con Google. Probá de nuevo.')), [aviso, setAviso] = useState(''), [ocupado, setOcupado] = useState(false)
  const [titulo, detalle, boton, ocupandose] = TEXTOS[paso]
  const [sinCuenta, setSinCuenta] = useState(false)
  useEffect(() => { if (supabase && !nueva) void faltaCuenta().then((si) => { if (si) { setSinCuenta(true); if (!errorAlVolver) setPaso((p) => (p === 'entrar' ? 'crear' : p)) } }) }, [nueva])
  const cambiar = (p: Paso) => { setPaso(p); setError(''); setAviso(''); setClave('') }

  async function conGoogle() {
    if (ocupado) return
    setError(''); setAviso('')
    if (!supabase) return setError('El acceso todavía no está activado: falta conectar Supabase.')
    setOcupado(true)
    if (await hayGoogle()) {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin, queryParams: { prompt: 'select_account' } } })
      if (!error) return // se abre Google
      setError('No se pudo abrir Google. Revisá tu conexión y probá de nuevo.')
    } else setError(navigator.onLine ? 'Falta activar Google en Supabase. Por ahora entrá con tu correo.' : 'No hay conexión a internet.')
    setOcupado(false)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError(''); setAviso('')
    if (!supabase) return setError('El acceso todavía no está activado: falta conectar Supabase.')
    if ((paso === 'nueva' || paso === 'crear') && clave.length < LARGO) return setError(`La contraseña tiene que tener por lo menos ${LARGO} caracteres.`)
    setOcupado(true)
    const { error } = paso === 'entrar' ? await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave })
      : paso === 'crear' ? await supabase.auth.signUp({ email: correo.trim(), password: clave })
      : paso === 'olvido' ? await supabase.auth.resetPasswordForEmail(correo.trim(), { redirectTo: location.origin })
      : await supabase.auth.updateUser({ password: clave })
    setOcupado(false)
    if (error && paso === 'crear' && (error.code === 'signup_disabled' || error.code === 'user_already_exists' || /database error/i.test(error.message))) { setSinCuenta(false); cambiar('entrar'); return setError('Ya existe una cuenta. Entrá con ella.') }
    if (error) return setError(error.code === 'invalid_credentials' ? 'El correo o la contraseña no coinciden. Revisalos y probá de nuevo.'
      : error.code === 'email_address_invalid' || error.code === 'validation_failed' ? 'Ese correo no es válido. Revisalo.'
      : error.code === 'same_password' ? 'Esa ya es tu contraseña. Escribí una distinta.'
      : error.code === 'weak_password' ? 'Esa contraseña es muy fácil de adivinar. Probá con una más larga.'
      : error.status === 429 ? 'Hubo muchos intentos seguidos. Esperá unos minutos y probá de nuevo.'
      : 'No se pudo completar. Revisá tu conexión y probá de nuevo.')
    // No se dice si el correo existe, para no darle pistas a nadie.
    if (paso === 'olvido') setAviso('Si ese correo tiene cuenta, en unos minutos te llega el enlace.')
    if (paso === 'nueva') alTerminar?.()
  }
  return (
    <Puerta titulo={titulo} detalle={detalle}>
      <form onSubmit={enviar}>
        {google && (paso === 'entrar' || paso === 'crear') && <><button type="button" className="boton con-google" disabled={ocupado} onClick={() => void conGoogle()}><Google />Continuar con Google</button><p className="o-bien">o con tu correo</p></>}
        {paso !== 'nueva' && <label className="campo"><span>Correo</span><input type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>}
        {paso !== 'olvido' && <div className="campo"><label htmlFor="clave">Contraseña</label><div className="clave">
          <input id="clave" type={ver ? 'text' : 'password'} autoComplete={paso === 'nueva' || paso === 'crear' ? 'new-password' : 'current-password'} required value={clave} onChange={(e) => setClave(e.target.value)} />
          <button type="button" className="enlace" aria-pressed={ver} aria-label="Mostrar la contraseña" onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Ver'}</button></div></div>}
        {error && <p className="error" role="alert">{error}</p>}
        {aviso && <p className="listo-aviso" role="status">{aviso}</p>}
        <button className="boton" disabled={ocupado}>{ocupado ? ocupandose : boton}</button>
        {paso === 'entrar' && <button type="button" className="enlace" onClick={() => cambiar('olvido')}>Olvidé mi contraseña</button>}
        {paso === 'entrar' && sinCuenta && <button type="button" className="enlace" onClick={() => cambiar('crear')}>Crear mi cuenta</button>}
        {paso === 'crear' && <button type="button" className="enlace" onClick={() => cambiar('entrar')}>Ya tengo cuenta</button>}
        {paso === 'olvido' && <button type="button" className="enlace" onClick={() => cambiar('entrar')}>Volver a entrar</button>}
      </form>
    </Puerta>
  )
}

/** Publicada sin Supabase no hay forma de revisar quién entra, así que no abre. */
export const Cerrada = () => (
  <Puerta titulo="Ya casi" detalle="Este espacio es privado. Pronto vas a poder entrar con tu cuenta." />
)
