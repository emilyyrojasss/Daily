import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { invertir, soloEspacio } from '../supabase/functions/_shared/cambios.ts'
import { fechaDe, fechaLarga, horaDe, mayuscula } from '../supabase/functions/_shared/fechas.ts'
import type { Cambio, Datos, Espacio } from '../supabase/functions/_shared/tipos.ts'
import { Avisos } from './componentes/Avisos.tsx'
import type { Almacen } from './datos/almacen.ts'
import { supabase } from './datos/supabase.ts'
import { explicar } from './datos/errores.ts'
import { ContextoApp, type Aviso, type Borrador, type Contexto } from './lib/contexto.ts'
import { Calendario, MiniCalendario, type Modo } from './secciones/Calendario.tsx'
import { Chat } from './secciones/Chat.tsx'
import { Contar } from './secciones/Contar.tsx'
import { Cronometro } from './secciones/Cronometro.tsx'
import { ElegirEspacio } from './secciones/ElegirEspacio.tsx'
import { FormActividad } from './secciones/FormActividad.tsx'
import { Historial } from './secciones/Historial.tsx'
import { Inicio } from './secciones/Inicio.tsx'
import { Menu, SECCIONES, type Pestana } from './secciones/Menu.tsx'
import { PaginaProyectos } from './secciones/PaginaProyectos.tsx'
import { FormPendiente, TableroPendientes } from './secciones/Pendientes.tsx'
import { HorasPorProyecto } from './secciones/Proyectos.tsx'
import { AvisoDelDia } from './secciones/Recordatorio.tsx'
import { Reporte } from './secciones/Reporte.tsx'

const LLAVE = 'my-daily-espacio'

export function App({ almacen, datos: crudo }: { almacen: Almacen; datos: Datos }) {
  const todo = useMemo(() => ({ ...crudo, espacios: [...crudo.espacios].sort((a, b) => a.creado.localeCompare(b.creado)) }), [crudo])
  // Se recuerda mientras la ventana siga abierta: al abrir la app de nuevo, se vuelve a elegir.
  const [guardado, setEspacio] = useState<Espacio | null>(() => sessionStorage.getItem(LLAVE))
  const esp = todo.espacios.find((e) => e.id === guardado), espacio = esp?.id ?? null // si se eliminó, se vuelve a elegir
  useEffect(() => { if (espacio) sessionStorage.setItem(LLAVE, espacio); else sessionStorage.removeItem(LLAVE) }, [espacio])
  const datos = useMemo(() => (espacio ? soloEspacio(todo, espacio) : todo), [todo, espacio])
  const [hoy, setHoy] = useState(() => fechaDe()), [hora, setHora] = useState(() => horaDe())
  const [pestana, setPestana] = useState<Pestana>('inicio')
  const [filtro, setFiltro] = useState('')
  const [modo, setModo] = useState<Modo>(() => (matchMedia('(max-width: 699px)').matches ? 'dia' : 'semana'))
  const [fecha, setFecha] = useState(hoy), [mes, setMes] = useState(hoy)
  const [borrador, setBorrador] = useState<(Borrador & { llave: number }) | null>(null)
  const [pendienteId, setPendienteId] = useState<string | null>(null)
  const [reporte, setReporte] = useState(false)
  const [avisos, setAvisos] = useState<(Aviso & { id: number })[]>([])
  const [portada, setPortada] = useState<HTMLElement | null>(null)
  const cuenta = useRef(0)

  useEffect(() => { const t = setInterval(() => { setHoy(fechaDe()); setHora(horaDe()) }, 5000); return () => clearInterval(t) }, [])
  // Al cambiar el día con la app abierta, el calendario sigue en «hoy».
  const hoyAntes = useRef(hoy)
  useEffect(() => { if (fecha === hoyAntes.current && hoy !== fecha) { setFecha(hoy); setMes(hoy) } hoyAntes.current = hoy }, [hoy])

  const quitarAviso = useCallback((id: number) => setAvisos((l) => l.filter((a) => a.id !== id)), [])
  const acciones = useMemo(() => {
    const avisar = (a: Aviso) => {
      const id = ++cuenta.current
      setAvisos((l) => [...l.slice(-2), { ...a, id }])
      setTimeout(() => quitarAviso(id), a.accion ? 10000 : 5000)
    }
    const guardar = async (c: Cambio[], mensaje?: string, deshacer = true) => {
      await almacen.guardar(c)
      if (mensaje) avisar({ mensaje, ...(deshacer && { accion: 'Deshacer', alTocar: () => void intentar(invertir(c), 'Quedó como antes.', false) }) })
    }
    const intentar = async (c: Cambio[], mensaje?: string, deshacer = true) => {
      try { await guardar(c, mensaje, deshacer); return true } catch (e) { avisar({ mensaje: explicar(e) }); return false }
    }
    return {
      avisar, guardar, intentar,
      anotar: (b: Borrador = {}) => { if (b.espacio) { setEspacio(b.espacio); setFiltro('') } setBorrador({ ...b, llave: ++cuenta.current }) },
      verPendiente: setPendienteId,
      irA: (f: string, m?: Modo) => { setFecha(f); setMes(f); if (m) setModo(m); setPestana('calendario') },
    }
  }, [almacen, quitarAviso])
  // Si hay una versión nueva, se avisa en lugar de recargar sola.
  useEffect(() => {
    const actualizar = registerSW({ onNeedRefresh: () => acciones.avisar({ mensaje: 'Hay una versión nueva de My Daily.', accion: 'Actualizar', alTocar: () => void actualizar(true) }) })
  }, [acciones])
  const abrir = (e: Espacio | null) => { setFiltro(''); setEspacio(e); scrollTo(0, 0) }
  if (!espacio || !esp) return <><ElegirEspacio todo={todo} hoy={hoy} guardar={acciones.guardar} alElegir={(e) => { setPestana('inicio'); abrir(e) }} /><Avisos avisos={avisos} quitar={quitarAviso} /></>
  const ctx: Contexto = { ...acciones, espacio, esp, datos, todo, portada, hoy, hora }
  const ir = (p: Pestana) => { setFiltro(''); setPestana(p); scrollTo(0, 0) }
  const inicio = pestana === 'inicio'
  const pendiente = datos.pendientes.find((p) => p.id === pendienteId)

  return (
    <ContextoApp value={ctx}>
      <div>
      <div className="marco">
        <Menu actual={pestana} ir={ir} elegir={abrir} alReporte={() => setReporte(true)} alAnotar={() => acciones.anotar(pestana === 'calendario' && modo === 'dia' ? { fecha } : {})} />
        <div className="portada">
          <div><p className="gris">{inicio ? `Tu semana en ${esp.nombre}` : esp.nombre}</p><h1 key={pestana}>{inicio ? mayuscula(fechaLarga(hoy)) : SECCIONES.find((x) => x.id === pestana)!.nombre}</h1></div>
          <div className="portada-extra" ref={setPortada} />
        </div>
        <div className="contenido">
          {/* Oculto, no quitado: así no se pierde lo que ya se había escrito. */}
          <div hidden={!inicio && !todo.cronometro}><Cronometro /></div>
          {inicio && <AvisoDelDia />}
          <main className={`cuerpo ${pestana}`}>
            {pestana === 'inicio' && <Inicio ir={ir} verProyecto={(id) => { setFiltro(id); setPestana('historial') }} />}
            {pestana === 'calendario' && <>
              <div className="lado">
                <MiniCalendario fecha={fecha} modo={modo} mes={mes} setMes={setMes} />
                <HorasPorProyecto modo={modo} fecha={fecha} />
              </div>
              <div className="centro">
                <Calendario modo={modo} fecha={fecha} alReporte={() => setReporte(true)} />
              </div>
            </>}
            {pestana === 'pendientes' && <TableroPendientes />}
            {pestana === 'proyectos' && <PaginaProyectos verProyecto={(id) => { setFiltro(id); setPestana('historial') }} />}
            {pestana === 'historial' && <Historial key={espacio + filtro} proyecto={filtro} />}
          </main>
          {!supabase && <p className="prueba chico"><b>Modo de prueba.</b> Tus datos quedan solo en este navegador.</p>}
        </div>
      </div>
      {borrador && <FormActividad key={borrador.llave} borrador={borrador} alCerrar={() => setBorrador(null)} />}
      {pendiente && <FormPendiente key={pendiente.id} pendiente={pendiente} alCerrar={() => setPendienteId(null)} />}
      {reporte && <Reporte fecha={fecha} tipo={modo === 'mes' ? 'mes' : 'semana'} alCerrar={() => setReporte(false)} />}
      {/* Contar el día funciona sin IA. El chat con Claude es aparte y se prende con VITE_CHAT=si. */}
      {import.meta.env.VITE_CHAT === 'si' ? <Chat /> : <Contar />}
      <Avisos avisos={avisos} quitar={quitarAviso} />
      </div>
    </ContextoApp>
  )
}
