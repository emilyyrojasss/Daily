import { soloEspacio } from '../../supabase/functions/_shared/cambios.ts'
import { fechaLarga, semanaDe } from '../../supabase/functions/_shared/fechas.ts'
import { ESPACIOS, NOMBRES_ESPACIO, type Datos, type Espacio } from '../../supabase/functions/_shared/tipos.ts'
import { Icono } from '../componentes/Icono.tsx'
import { enRango, horasCortas, totalMin } from '../lib/horas.ts'

/** Lo primero que se ve: en qué parte se va a trabajar. */
export function ElegirEspacio({ todo, hoy, alElegir }: { todo: Datos; hoy: string; alElegir: (e: Espacio) => void }) {
  const s = semanaDe(hoy), andando = todo.cronometro?.espacio
  return (
    <main className="elegir">
      <header><img src="/icono.svg" alt="" width="44" height="44" /><h1>¿En qué vas a trabajar?</h1><p>Hoy es {fechaLarga(hoy)}</p></header>
      <div className="elegir-lista">
        {NOMBRES_ESPACIO.map((e) => {
          const d = soloEspacio(todo, e), x = ESPACIOS[e], faltan = d.pendientes.filter((p) => !p.hecho)
          const urgentes = faltan.filter((p) => p.fecha_limite && p.fecha_limite <= hoy).length
          return (
            <button key={e} className={`c-${x.color}`} onClick={() => alElegir(e)}>
              <span className="elegir-icono"><Icono nombre={e} t={26} /></span>
              <span><b className="numero">{x.nombre}</b><span>{x.detalle}</span></span>
              <span className="elegir-datos chico">
                <span>{faltan.length} {faltan.length === 1 ? 'pendiente' : 'pendientes'}{urgentes > 0 && `, ${urgentes} para hoy o ${urgentes === 1 ? 'atrasado' : 'atrasados'}`}</span>
                <span>{horasCortas(totalMin(enRango(d.actividades, s[0], s[6])))} esta semana</span>
                {andando === e && <span>Cronómetro andando</span>}
              </span>
            </button>
          )
        })}
      </div>
    </main>
  )
}
