import { useEffect, useState, type FormEvent } from 'react'
import { horaDe } from '../../supabase/functions/_shared/fechas.ts'
import type { Cronometro as Dato } from '../../supabase/functions/_shared/tipos.ts'
import { validarActividad } from '../../supabase/functions/_shared/validar.ts'
import { CampoProyecto, resolverProyecto, type ValorProyecto } from '../componentes/CampoProyecto.tsx'
import { explicar } from '../datos/errores.ts'
import { useApp } from '../lib/contexto.ts'
import { espacioDe } from '../lib/espacios.ts'
import { terminar, textoTiempo } from '../lib/cronometro.ts'

export function Cronometro() {
  const { datos } = useApp()
  return datos.cronometro ? <Andando c={datos.cronometro} /> : <Quieto />
}

function Quieto() {
  const { datos, espacio, guardar } = useApp()
  const [titulo, setTitulo] = useState(''), [proyecto, setProyecto] = useState<ValorProyecto>({ id: null, nuevo: null })
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  // Al cambiar de espacio, el proyecto elegido ya no aplica.
  const valor = proyecto.id && !datos.proyectos.some((p) => p.id === proyecto.id) ? { id: null, nuevo: null } : proyecto
  async function empezar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    try {
      const p = resolverProyecto(valor, datos, espacio)
      await guardar([...p.cambios, { tabla: 'cronometro', antes: null, despues: { espacio, titulo: titulo.trim(), proyecto_id: p.id, inicio: new Date().toISOString() } }])
    } catch (x) { setError(explicar(x)); setOcupado(false) }
  }
  return (
    <section className="cronometro" aria-label="Cronómetro">
      <form className="cronometro-dentro" onSubmit={empezar}>
        <label className="campo crece"><span className="solo-lector">¿En qué vas a trabajar?</span><input maxLength={200} placeholder="¿En qué vas a trabajar?" value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
        <CampoProyecto oculta valor={valor} alCambiar={(p) => { setProyecto(p); setError('') }} />
        <button className="boton" disabled={ocupado}>Empezar</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </section>
  )
}

function Andando({ c }: { c: Dato }) {
  const { todo, espacio, intentar, anotar } = useApp()
  const [ahora, setAhora] = useState(Date.now), [ocupado, setOcupado] = useState(false)
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t) }, [])
  const nombre = [c.espacio !== espacio && espacioDe(todo, c.espacio).nombre, todo.proyectos.find((p) => p.id === c.proyecto_id)?.nombre].filter(Boolean).join(' · ')

  async function fin() {
    const r = terminar(c, new Date())
    const base = { espacio: c.espacio, titulo: c.titulo, proyecto_id: c.proyecto_id, fecha: r.fecha, inicio: r.inicio, fin: r.fin, nota: '', estado: 'listo' as const }
    if (r.completar) return anotar({ ...base, deCronometro: true, aviso: r.aviso })
    setOcupado(true)
    try {
      const a = validarActividad({ ...base, id: crypto.randomUUID(), creado: new Date().toISOString() }, todo)
      await intentar([{ tabla: 'actividades', antes: null, despues: a }, { tabla: 'cronometro', antes: c, despues: null }], `Anotado de ${r.inicio} a ${r.fin}.`)
    } catch { anotar({ ...base, deCronometro: true }) }
    setOcupado(false)
  }
  return (
    <section className="cronometro c-naranja" aria-label="Cronómetro andando">
      <div className="cronometro-dentro">
        <span className="numero tiempo" role="timer">{textoTiempo(ahora - Date.parse(c.inicio))}</span>
        <p className="crece"><b>{c.titulo || 'Sin título'}</b><br /><span className="chico">{nombre ? `${nombre} · ` : ''}Desde las {horaDe(new Date(c.inicio))}</span></p>
        <button className="boton baya" disabled={ocupado} onClick={fin}>Terminar</button>
        <button className="enlace blanco" onClick={() => intentar([{ tabla: 'cronometro', antes: c, despues: null }], 'Cronómetro descartado.')}>Descartar</button>
      </div>
    </section>
  )
}
