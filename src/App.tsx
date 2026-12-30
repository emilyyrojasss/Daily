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
import { FormPlan, type Forma } from './secciones/FormPlan.tsx'
import { PaginaFinanzas } from './secciones/Finanzas.tsx'
import { PaginaHabitos, Perfil } from './secciones/Perfil.tsx'
import { FormActividad } from './secciones/FormActividad.tsx'
import { Historial } from './secciones/Historial.tsx'
import { Bitacora } from './secciones/Bitacora.tsx'
import { Menu, MenuEspacio, seccionDe, type Pestana } from './secciones/Menu.tsx'
import { MiSemana } from './secciones/MiSemana.tsx'
import { FormPendiente, TableroPendientes } from './secciones/Pendientes.tsx'
import { HorasPorProyecto } from './secciones/Proyectos.tsx'
import { AvisoDelDia } from './secciones/Recordatorio.tsx'
import { Reporte } from './secciones/Reporte.tsx'

const LLAVE = 'my-daily-espacio'

export function App({ almacen, datos: crudo }: { almacen: Almacen; datos: Datos }) {
  const todo = useMemo(() => ({ ...crudo, espacios: [...crudo.espacios].sort((a, b) => a.creado.localeCompare(b.creado)) }), [crudo])
  const [guardado, setEspacio] = useState<Espacio | null>(() => sessionStorage.getItem(LLAVE))
  // Se entra directo al perfil; el espacio se cambia desde la bitácora o la agenda. Si se eliminó, se usa el primero.
  const esp = todo.espacios.find((e) => e.id === guardado) ?? todo.espacios[0], espacio = esp?.id ?? null
  const [gestionando, setGestionando] = useState(false)
  useEffect(() => { if (espacio) sessionStorage.setItem(LLAVE, espacio); else sessionStorage.removeItem(LLAVE) }, [espacio])
  const datos = useMemo(() => (espacio ? soloEspacio(todo, espacio) : todo), [todo, espacio])
  const [hoy, setHoy] = useState(() => fechaDe()), [hora, setHora] = useState(() => horaDe())
  const [pestana, setPestana] = useState<Pestana>('perfil')
  const [filtro, setFiltro] = useState('')
  const [modo, setModo] = useState<Modo>(() => (matchMedia('(max-width: 699px)').matches ? 'dia' : 'semana'))
  const [fecha, setFecha] = useState(hoy), [mes, setMes] = useState(hoy)
  const [borrador, setBorrador] = useState<(Borrador & { llave: number }) | null>(null)
  const [forma, setForma] = useState<{ f: Forma; llave: number } | null>(null)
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
      planear: (f: Forma) => setForma({ f, llave: ++cuenta.current }),
      verPendiente: setPendienteId,
      irA: (f: string, m?: Modo) => { setFecha(f); setMes(f); if (m) setModo(m); setPestana((p) => (seccionDe(p).nombre === 'Bitácora' ? 'hecho' : 'calendario')) },
    }
  }, [almacen, quitarAviso])
  // Si hay una versión nueva, se avisa en lugar de recargar sola.
  useEffect(() => {
    const actualizar = registerSW({ onNeedRefresh: () => acciones.avisar({ mensaje: 'Hay una versión nueva de My Daily.', accion: 'Actualizar', alTocar: () => void actualizar(true) }) })
  }, [acciones])
  const abrir = (e: Espacio | null) => { setFiltro(''); if (e) setEspacio(e); setGestionando(!e); scrollTo(0, 0) }
  if (gestionando || !espacio || !esp) return <><ElegirEspacio todo={todo} hoy={hoy} guardar={acciones.guardar} alElegir={(e) => { setPestana('semana'); abrir(e) }} alVolver={espacio ? () => setGestionando(false) : undefined} /><Avisos avisos={avisos} quitar={quitarAviso} /></>
  const ctx: Contexto = { ...acciones, espacio, esp, datos, todo, portada, hoy, hora }
  // El calendario de la bitácora es el mismo, pero solo con lo que ya se hizo.
  const conCalendario = pestana === 'calendario' || pestana === 'hecho', soloHecho: Contexto = { ...ctx, datos: { ...datos, eventos: [], pendientes: [] } }
  const ir = (p: Pestana) => { setFiltro(''); setPestana(p); scrollTo(0, 0) }
  const seccion = seccionDe(pestana), nombre = todo.perfil?.nombre
  const pendiente = datos.pendientes.find((p) => p.id === pendienteId)

  return (
    <ContextoApp value={ctx}>
      <div>
      <div className="marco">
        <Menu actual={pestana} ir={ir} alReporte={() => setReporte(true)} alAnotar={() => acciones.anotar(conCalendario && modo === 'dia' ? { fecha } : {})} />
        <div className={seccion.partes.length > 1 ? 'portada con-partes' : 'portada'}>
          <div className="portada-titulo">
            <div><p className="gris">{mayuscula(fechaLarga(hoy))}</p><h1 key={seccion.nombre}>{seccion.partes[0].id === 'perfil' && nombre ? `Hola, ${nombre}` : seccion.nombre}</h1></div>
            {seccion.deEspacio && <MenuEspacio elegir={abrir} />}
          </div>
          {seccion.partes.length > 1 && <nav className="partes" aria-label={seccion.nombre}>{seccion.partes.map((x) => <button key={x.id} aria-current={x.id === pestana ? 'page' : undefined} onClick={() => ir(x.id)}>{x.nombre}</button>)}</nav>}
          <div className="portada-extra" ref={setPortada} />
        </div>
        <div className="contenido">
          {/* Oculto, no quitado: así no se pierde lo que ya se había escrito. */}
          <div hidden={pestana !== 'bitacora' && !todo.cronometro}><Cronometro /></div>
          {(pestana === 'perfil' || pestana === 'semana') && <AvisoDelDia />}
          <main className={conCalendario ? 'cuerpo calendario' : 'cuerpo'}>
            {pestana === 'semana' && <MiSemana ir={ir} />}
            {pestana === 'bitacora' && <Bitacora ir={ir} verProyecto={(id) => { ir('historial'); setFiltro(id) }} />}
            {conCalendario && <ContextoApp value={pestana === 'hecho' ? soloHecho : ctx}>
              <div className="lado">
                <MiniCalendario fecha={fecha} modo={modo} mes={mes} setMes={setMes} />
                <HorasPorProyecto modo={modo} fecha={fecha} />
              </div>
              <div className="centro">
                <Calendario modo={modo} fecha={fecha} hecho={pestana === 'hecho'} alReporte={() => setReporte(true)} />
              </div>
            </ContextoApp>}
            {pestana === 'pendientes' && <TableroPendientes />}
            {pestana === 'perfil' && <Perfil ir={ir} abrir={(e) => { if (e) setPestana('bitacora'); abrir(e) }} />}
            {pestana === 'habitos' && <PaginaHabitos />}
            {pestana === 'finanzas' && <PaginaFinanzas />}
            {pestana === 'historial' && <Historial key={espacio + filtro} proyecto={filtro} />}
          </main>
          {!supabase && <p className="prueba chico"><b>Modo de prueba.</b> Tus datos quedan solo en este navegador.</p>}
        </div>
      </div>
      {borrador && <FormActividad key={borrador.llave} borrador={borrador} alCerrar={() => setBorrador(null)} />}
      {forma && <FormPlan key={forma.llave} forma={forma.f} alCerrar={() => setForma(null)} />}
      {pendiente && <FormPendiente key={pendiente.id} pendiente={pendiente} alCerrar={() => setPendienteId(null)} />}
      {reporte && <Reporte fecha={fecha} tipo={modo === 'mes' ? 'mes' : 'semana'} alCerrar={() => setReporte(false)} />}
      {/* Contar el día funciona sin IA. El chat con Claude es aparte y se prende con VITE_CHAT=si. */}
      {import.meta.env.VITE_CHAT === 'si' ? <Chat /> : <Contar />}
      <Avisos avisos={avisos} quitar={quitarAviso} />
      </div>
    </ContextoApp>
  )
}
