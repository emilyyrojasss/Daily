import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { invertir, soloEspacio } from '../supabase/functions/_shared/cambios.ts'
import { fechaDe, horaDe } from '../supabase/functions/_shared/fechas.ts'
import { ESPACIOS, NOMBRES_ESPACIO, type Cambio, type Datos, type Espacio } from '../supabase/functions/_shared/tipos.ts'
import { Icono } from './componentes/Icono.tsx'
import { Avisos } from './componentes/Avisos.tsx'
import type { Almacen } from './datos/almacen.ts'
import { supabase } from './datos/supabase.ts'
import { explicar } from './datos/errores.ts'
import { ContextoApp, type Aviso, type Borrador, type Contexto } from './lib/contexto.ts'
import { Calendario, MiniCalendario, type Modo } from './secciones/Calendario.tsx'
import { Chat } from './secciones/Chat.tsx'
import { Cronometro } from './secciones/Cronometro.tsx'
import { ElegirEspacio } from './secciones/ElegirEspacio.tsx'
import { FormActividad } from './secciones/FormActividad.tsx'
import { Historial } from './secciones/Historial.tsx'
import { Inicio } from './secciones/Inicio.tsx'
import { Menu, SECCIONES, type Pestana } from './secciones/Menu.tsx'
import { PaginaProyectos } from './secciones/PaginaProyectos.tsx'
import { FormPendiente, Pendientes, TableroPendientes } from './secciones/Pendientes.tsx'
import { HorasPorProyecto, TarjetasHoras } from './secciones/Proyectos.tsx'
import { AvisoDelDia } from './secciones/Recordatorio.tsx'
import { Reporte } from './secciones/Reporte.tsx'
import { Semanas } from './secciones/Semanas.tsx'

const LLAVE = 'my-daily-espacio'

export function App({ almacen, datos: todo }: { almacen: Almacen; datos: Datos }) {
  // Se recuerda mientras la ventana siga abierta: al abrir la app de nuevo, se vuelve a elegir.
  const [espacio, setEspacio] = useState<Espacio | null>(() => { const e = sessionStorage.getItem(LLAVE) as Espacio; return NOMBRES_ESPACIO.includes(e) ? e : null })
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
  const [pedido, setPedido] = useState<{ texto: string; llave: number } | null>(null)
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
      contarle: (texto: string) => setPedido({ texto, llave: ++cuenta.current }),
      verPendiente: setPendienteId,
      irA: (f: string, m?: Modo) => { setFecha(f); setMes(f); if (m) setModo(m); setPestana('calendario') },
    }
  }, [almacen, quitarAviso])
  // Si hay una versión nueva, se avisa en lugar de recargar sola.
  useEffect(() => {
    const actualizar = registerSW({ onNeedRefresh: () => acciones.avisar({ mensaje: 'Hay una versión nueva de My Daily.', accion: 'Actualizar', alTocar: () => void actualizar(true) }) })
  }, [acciones])
  const abrir = (e: Espacio | null) => { setFiltro(''); setEspacio(e); scrollTo(0, 0) }
  if (!espacio) return <><ElegirEspacio todo={todo} hoy={hoy} alElegir={(e) => { setPestana('inicio'); abrir(e) }} /><Avisos avisos={avisos} quitar={quitarAviso} /></>
  const ctx: Contexto = { ...acciones, espacio, datos, todo, hoy, hora }
  const ir = (p: Pestana) => { setFiltro(''); setPestana(p); scrollTo(0, 0) }
  const pendiente = datos.pendientes.find((p) => p.id === pendienteId)

  return (
    <ContextoApp value={ctx}>
      <div className="marco">
        <Menu actual={pestana} ir={ir} elegir={abrir} />
        <div className="contenido">
          <div className="encabezado">
            <h1>{pestana === 'inicio' ? ESPACIOS[espacio].nombre : SECCIONES.find((x) => x.id === pestana)!.nombre}</h1>
            <Cronometro />
            <div className="encabezado-acciones">
              <button className="boton borde redondo" title="Buscar" aria-label="Buscar en el historial" onClick={() => ir('historial')}><Icono nombre="buscar" t={20} /></button>
              {pestana !== 'calendario' && <button className="boton borde" onClick={() => setReporte(true)}><Icono nombre="reporte" t={18} />Reporte</button>}
              <button className="boton naranja" onClick={() => acciones.anotar(pestana === 'calendario' && modo === 'dia' ? { fecha } : {})}>+ Anotar</button>
            </div>
          </div>
          <AvisoDelDia />
          <main className={`cuerpo ${pestana}`}>
            {pestana === 'inicio' && <Inicio ir={ir} verProyecto={(id) => { setFiltro(id); setPestana('historial') }} />}
            {pestana === 'calendario' && <>
              <div className="lado">
                <TarjetasHoras />
                <MiniCalendario fecha={fecha} modo={modo} mes={mes} setMes={setMes} />
                <Pendientes />
              </div>
              <div className="centro">
                <Calendario modo={modo} fecha={fecha} alReporte={() => setReporte(true)} />
                <HorasPorProyecto modo={modo} fecha={fecha} />
              </div>
            </>}
            {pestana === 'pendientes' && <TableroPendientes />}
            {pestana === 'proyectos' && <PaginaProyectos verProyecto={(id) => { setFiltro(id); setPestana('historial') }} />}
            {pestana === 'semanas' && <Semanas />}
            {pestana === 'historial' && <Historial key={espacio + filtro} proyecto={filtro} />}
          </main>
          {!supabase && <p className="prueba chico"><b>Modo de prueba.</b> Tus datos quedan solo en este navegador.</p>}
        </div>
      </div>
      {borrador && <FormActividad key={borrador.llave} borrador={borrador} alCerrar={() => setBorrador(null)} />}
      {pendiente && <FormPendiente key={pendiente.id} pendiente={pendiente} alCerrar={() => setPendienteId(null)} />}
      {reporte && <Reporte fecha={fecha} tipo={modo === 'mes' ? 'mes' : 'semana'} alCerrar={() => setReporte(false)} />}
      <Chat pedido={pedido} boton={pestana !== 'inicio'} />
      <Avisos avisos={avisos} quitar={quitarAviso} />
    </ContextoApp>
  )
}
