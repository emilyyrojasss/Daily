import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './estilos/base.css'
import './estilos/app.css'
import { App } from './App.tsx'
import { Almacen, useDatos, useErrorDatos } from './datos/almacen.ts'
import { origenPrueba } from './datos/prueba.ts'
import { origenSupabase, supabase } from './datos/supabase.ts'
import { Sesion } from './secciones/Sesion.tsx'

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

function Raiz() {
  // undefined: todavía no se sabe; null: sin sesión
  const [persona, setPersona] = useState<string | null | undefined>(supabase ? undefined : 'prueba')
  const [almacen, setAlmacen] = useState<Almacen | null>(null)
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setPersona(s?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!persona) { setAlmacen(null); return }
    const a = new Almacen(supabase ? origenSupabase() : origenPrueba())
    setAlmacen(a)
    return () => a.terminar()
  }, [persona])
  if (persona === null) return <Sesion />
  return almacen ? <ConDatos almacen={almacen} /> : null
}

createRoot(document.getElementById('raiz')!).render(<StrictMode><Raiz /></StrictMode>)
