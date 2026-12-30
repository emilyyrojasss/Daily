import { useEffect, useState } from 'react'
import { diaSemana } from '../../supabase/functions/_shared/fechas.ts'
import { activar, desactivar, puedeNotificar, suscrita } from '../datos/notificaciones.ts'
import { Icono } from '../componentes/Icono.tsx'
import { useApp } from '../lib/contexto.ts'

const LLAVE = 'my-daily-ahora-no'

/** Desde las 5 p. m., entre semana, si no se ha anotado nada. */
export function AvisoDelDia() {
  const { todo, hoy, hora, anotar } = useApp()
  const [no, setNo] = useState(() => localStorage.getItem(LLAVE))
  if (hora < '17:00' || diaSemana(hoy) > 4 || no === hoy || todo.actividades.some((a) => a.fecha === hoy)) return null
  return (
    <section className="recordar" aria-label="Recordatorio">
      <div>
        <p><b>Hoy no anotaste nada.</b> Tomate un minuto para dejarlo listo.</p>
        <button className="boton borde" onClick={() => anotar()}>Anotar el día</button>
        <button className="enlace" onClick={() => { localStorage.setItem(LLAVE, hoy); setNo(hoy) }}>Ahora no</button>
      </div>
    </section>
  )
}

export function BotonRecordatorio() {
  const { avisar } = useApp()
  const [activa, setActiva] = useState<boolean | null>(null)
  useEffect(() => { void suscrita().then(setActiva) }, [])
  if (!puedeNotificar || activa === null) return null
  async function tocar() {
    try {
      if (activa) { await desactivar(); setActiva(false); avisar({ mensaje: 'Recordatorio desactivado en esta computadora.' }); return }
      const falla = await activar()
      if (!falla) setActiva(true)
      avisar({ mensaje: falla ?? 'Listo: te aviso de lunes a viernes a las 5:05 p. m.' })
    } catch { avisar({ mensaje: 'No se pudo cambiar el recordatorio. Probá de nuevo.' }) }
  }
  const texto = activa ? 'Quitar recordatorio' : 'Recordatorio'
  return <button className={`menu-icono${activa ? ' c-frambuesa' : ''}`} aria-pressed={activa} aria-label={activa ? texto : 'Activar recordatorio de las 5:05 p. m.'} title={activa ? texto : 'Activar recordatorio de las 5:05 p. m.'} onClick={tocar}><Icono nombre="campana" t={20} /></button>
}
