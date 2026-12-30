import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './estilos/base.css'
import './estilos/app.css'
import { App } from './App.tsx'
import { Almacen, useDatos, useErrorDatos } from './datos/almacen.ts'
import { origenPrueba } from './datos/prueba.ts'
import { origenSupabase, supabase } from './datos/supabase.ts'
import { Cerrada, Sesion } from './secciones/Sesion.tsx'

function ConDatos({ almacen }: { almacen: Almacen }) {
  const datos = useDatos(almacen), error = useErrorDatos(almacen)
  if (datos) return <App almacen={almacen} datos={datos} />
  return (
    <main className="sesion">
      <div className="panel ventana">
        <h1>My Daily</h1>
        {error ? <><p className="error" role="alert">{error}</p><button className="boton" onClick={almacen.recargar}>Probar de nuevo</button></> : <p role="status">Cargando tu bitácora…</p>}
      </div>
    </main>
  )
}

// El modo de prueba no pide cuenta: existe solo al programar, nunca en la web publicada.
const deprueba = import.meta.env.DEV && !supabase
// En la computadora, /?entrada muestra cómo se ve la pantalla para entrar.
const verEntrada = deprueba && new URLSearchParams(location.search).has('entrada')

// Mientras se decide el diseño, un horario vacío se ve con uno inventado (/?vacio lo quita).
let origenLocal = origenPrueba

function Raiz() {
  // undefined: todavía no se sabe; null: sin sesión
  const [persona, setPersona] = useState<string | null | undefined>(deprueba && !verEntrada ? 'prueba' : undefined)
  const [recuperando, setRecuperando] = useState(false)
  const [almacen, setAlmacen] = useState<Almacen | null>(null)
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecuperando(true); setPersona(s?.user.id ?? null) })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!persona) { setAlmacen(null); return }
    const a = new Almacen(supabase ? origenSupabase() : origenLocal())
    setAlmacen(a)
    return () => a.terminar()
  }, [persona])
  if (!supabase && !deprueba) return <Cerrada />
  if (recuperando && persona) return <Sesion key="nueva" nueva alTerminar={() => setRecuperando(false)} />
  if (persona === null || verEntrada) return <Sesion />
  return almacen ? <ConDatos almacen={almacen} /> : null
}

if (import.meta.env.DEV && deprueba && new URLSearchParams(location.search).has('agregar')) {
  const { agregarPrivado } = await import('./datos/agregar.ts')
  await agregarPrivado(origenPrueba()).catch((e) => console.error('No se pudo agregar', e))
  history.replaceState(null, '', '/')
}
if (import.meta.env.DEV && deprueba && !new URLSearchParams(location.search).has('vacio')) {
  const { conEjemplo } = await import('./datos/ejemplo.ts')
  origenLocal = () => conEjemplo(origenPrueba())
}
createRoot(document.getElementById('raiz')!).render(<StrictMode><Raiz /></StrictMode>)
