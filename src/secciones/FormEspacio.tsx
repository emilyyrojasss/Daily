import { useState, type FormEvent } from 'react'
import { quitarEspacio, soloEspacio } from '../../supabase/functions/_shared/cambios.ts'
import { ICONOS_ESPACIO, type Cambio, type Datos, type EspacioDato } from '../../supabase/functions/_shared/tipos.ts'
import { colorLibre, ErrorSimple, validarEspacio } from '../../supabase/functions/_shared/validar.ts'
import { CampoColor } from '../componentes/CampoColor.tsx'
import { Icono } from '../componentes/Icono.tsx'
import { Ventana } from '../componentes/Ventana.tsx'
import { explicar } from '../datos/errores.ts'
import { codigoDe, leerCodigo } from '../lib/color.ts'

const NOMBRES = { trabajo: 'maletín', u: 'birrete', personal: 'corazón', libro: 'libro', estrella: 'estrella', casa: 'casa', camara: 'cámara', dinero: 'dinero' }
const contar = (n: number, uno: string, varios: string) => (n ? `${n} ${n === 1 ? uno : varios}` : '')

/** Crear, cambiar o eliminar un espacio. Eliminar uno con cosas adentro pide confirmarlo. */
export function FormEspacio({ original, todo, guardar, alCerrar }: { original: EspacioDato | null; todo: Datos; guardar: (c: Cambio[], mensaje?: string) => Promise<void>; alCerrar: () => void }) {
  const [nombre, setNombre] = useState(original?.nombre ?? ''), [detalle, setDetalle] = useState(original?.detalle ?? '')
  const [icono, setIcono] = useState(original?.icono ?? 'estrella'), [codigo, setCodigo] = useState(() => codigoDe(original?.color ?? colorLibre(todo.espacios)))
  const [error, setError] = useState(''), [confirmar, setConfirmar] = useState(false)
  const suyo = original && soloEspacio(todo, original.id)
  const tiene = suyo ? [contar(suyo.actividades.length, 'actividad', 'actividades'), contar(suyo.pendientes.length, 'pendiente', 'pendientes'), contar(suyo.proyectos.length, 'proyecto', 'proyectos'),
    contar(todo.horario.filter((b) => b.espacio === original.id).length, 'bloque de tu horario', 'bloques de tu horario'), todo.cronometro?.espacio === original.id ? 'el cronómetro que está andando' : ''].filter(Boolean) : []

  async function enviar(e: FormEvent) {
    e.preventDefault()
    try {
      const color = leerCodigo(codigo)
      if (!color) throw new ErrorSimple('Ese código de color no está completo. Escribilo así: #1A73E8.')
      const x = validarEspacio({ id: original?.id ?? crypto.randomUUID(), creado: original?.creado ?? new Date().toISOString(), nombre, detalle, icono, color,
        color_horario: original && original.color === color ? original.color_horario : null }, todo.espacios)
      await guardar([{ tabla: 'espacios', antes: original, despues: x }], original ? 'Espacio guardado.' : `${x.nombre} ya está listo.`)
      alCerrar()
    } catch (x) { setError(explicar(x)) }
  }
  async function eliminar() {
    if (todo.espacios.length < 2) return setError('Tiene que quedar por lo menos un espacio. Podés cambiarle el nombre a este.')
    if (tiene.length && !confirmar) return setConfirmar(true)
    try { await guardar(quitarEspacio(todo, original!.id), `Eliminaste ${original!.nombre}.`); alCerrar() } catch (x) { setConfirmar(false); setError(explicar(x)) }
  }

  if (confirmar) return (
    <Ventana key="confirmar" titulo={`¿Eliminar ${original!.nombre}?`} alCerrar={() => setConfirmar(false)}>
      <p>También se elimina lo que tiene adentro: {new Intl.ListFormat('es').format(tiene)}.</p>
      <div className="pie"><button type="button" className="boton baya" onClick={() => void eliminar()}>Eliminar todo</button><button type="button" className="boton borde" onClick={() => setConfirmar(false)}>No, dejarlo</button></div>
    </Ventana>
  )
  return (
    <Ventana titulo={original ? 'Editar espacio' : 'Nuevo espacio'} alCerrar={alCerrar}>
      <form className="ventana sin-margen" noValidate onSubmit={enviar}>
        <label className="campo"><span>Nombre</span><input data-foco maxLength={24} value={nombre} onChange={(e) => { setNombre(e.target.value); setError('') }} /></label>
        <label className="campo"><span>Descripción (opcional)</span><input maxLength={60} value={detalle} onChange={(e) => { setDetalle(e.target.value); setError('') }} /></label>
        <fieldset><legend>Ícono</legend><div className="opciones iconos">
          {ICONOS_ESPACIO.map((i) => <label key={i} className="opcion" title={NOMBRES[i]}><input type="radio" name="icono" aria-label={NOMBRES[i]} checked={icono === i} onChange={() => setIcono(i)} /><span><Icono nombre={i} t={24} /></span></label>)}
        </div></fieldset>
        <CampoColor codigo={codigo} alCambiar={(c) => { setCodigo(c); setError('') }} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pie"><button className="boton">Guardar</button>{original && <button type="button" className="enlace derecha" onClick={() => void eliminar()}>Eliminar</button>}</div>
      </form>
    </Ventana>
  )
}
