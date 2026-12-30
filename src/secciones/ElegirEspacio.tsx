import { useState, type CSSProperties } from 'react'
import { soloEspacio } from '../../supabase/functions/_shared/cambios.ts'
import { fechaLarga, mayuscula, semanaDe } from '../../supabase/functions/_shared/fechas.ts'
import type { Cambio, Datos, Espacio, EspacioDato } from '../../supabase/functions/_shared/tipos.ts'
import { Icono } from '../componentes/Icono.tsx'
import { pintura } from '../lib/color.ts'
import { enRango, horasCortas, totalMin } from '../lib/horas.ts'
import { FormEspacio } from './FormEspacio.tsx'

/** Los espacios: se entra a uno, o se crean, cambian y eliminan. */
export function ElegirEspacio({ todo, hoy, alElegir, alVolver, guardar }: { todo: Datos; hoy: string; alVolver?: () => void; alElegir: (e: Espacio) => void; guardar: (c: Cambio[], mensaje?: string) => Promise<void> }) {
  const [editando, setEditando] = useState<EspacioDato | 'nuevo' | null>(null)
  const s = semanaDe(hoy), andando = todo.cronometro?.espacio, n = todo.espacios.length
  return (
    <main className="elegir">
      <header><div><p className="gris">{mayuscula(fechaLarga(hoy))}</p><h1>Tus espacios</h1></div><div className="elegir-botones"><button className="boton borde elegir-nuevo" onClick={() => setEditando('nuevo')}>+ Nuevo espacio</button>{alVolver && <button className="boton" onClick={alVolver}>Volver</button>}</div></header>
      <div className={`elegir-lista${n > 3 ? ' muchos' : ''}`} style={{ '--n': n === 4 ? 2 : Math.min(n, 3) } as CSSProperties}>
        {todo.espacios.map((x) => {
          const d = soloEspacio(todo, x.id), faltan = d.pendientes.filter((p) => !p.hecho)
          const urgentes = faltan.filter((p) => p.fecha_limite && p.fecha_limite <= hoy).length
          return (
            <div key={x.id} className="elegir-caja">
              <button className={`elegir-uno c-${x.color}`} style={pintura(x.color)} onClick={() => alElegir(x.id)}>
                <Icono nombre={x.icono} t={52} />
                <span className="elegir-nombre"><b className="numero">{x.nombre}</b>{x.detalle && <span>{x.detalle}</span>}</span>
                <span className="elegir-datos">
                  <span><b>{faltan.length}</b> {faltan.length === 1 ? 'pendiente' : 'pendientes'}{urgentes > 0 && `, ${urgentes} para hoy o ${urgentes === 1 ? 'atrasado' : 'atrasados'}`}</span>
                  <span><b>{horasCortas(totalMin(enRango(d.actividades, s[0], s[6])))}</b> esta semana</span>
                  {andando === x.id && <span>Cronómetro andando</span>}
                </span>
              </button>
              <button className="carpeta-editar" style={{ color: pintura(x.color)?.color }} title="Editar o eliminar" aria-label={`Editar o eliminar ${x.nombre}`} onClick={() => setEditando(x)}><Icono nombre="editar" t={22} /></button>
            </div>
          )
        })}
      </div>
      {editando && <FormEspacio original={editando === 'nuevo' ? null : editando} todo={todo} guardar={guardar} alCerrar={() => setEditando(null)} />}
    </main>
  )
}
