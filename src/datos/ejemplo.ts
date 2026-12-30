// Solo al programar: mientras el horario esté vacío, la Agenda muestra uno inventado. Lo inventado nunca se guarda; lo que agregue la persona, sí.
import { fechaDe, sumarDias, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import { aplicarCambios } from '../../supabase/functions/_shared/cambios.ts'
import { PLAN_VACIO, type Bloque, Cambio, Datos, Espacio } from '../../supabase/functions/_shared/tipos.ts'
import type { Origen } from './almacen.ts'

const FILAS: [Espacio, string, number[], string, string][] = [
  ['trabajo', 'Trabajo', [0, 2, 4], '08:00', '12:00'],
  ['trabajo', 'Trabajo', [0, 2, 4], '13:00', '16:00'],
  ['personal', 'Almuerzo', [0, 1, 2, 3, 4], '12:00', '13:00'],
  ['u', 'Tipografía', [1], '08:00', '11:00'],
  ['u', 'Diseño editorial', [3], '08:00', '11:00'],
  ['u', 'Taller de marca', [1, 3], '13:00', '16:00'],
  ['personal', 'Gimnasio', [0, 2, 4], '17:00', '18:30'],
  ['u', 'Estudiar', [1, 3], '17:00', '19:00'],
  ['u', 'Proyecto final', [5], '09:00', '12:00'],
  ['personal', 'Vueltas', [5], '13:00', '15:00'],
  ['personal', 'Familia', [6], '11:00', '16:00'],
]

type Plan = Pick<Datos, keyof typeof PLAN_VACIO>
function inventar(): Plan {
  const hoy = fechaDe(), mes = hoy.slice(0, 7), d = (n: number) => sumarDias(hoy, n), base = (i: number) => ({ id: `ejemplo-${crypto.randomUUID()}`, creado: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() })
  const hechos = (salta: number[]) => Array.from({ length: 175 }, (_, i) => i).filter((i) => !salta.includes(i % 7) && (i < 30 || (i * 5) % 11 >= Math.floor(i / 30) + (salta.length % 2))).map((i) => d(-i)).sort()
  return {
    perfil: { nombre: '', moneda: 'CRC', presupuesto: null, topes: { Comida: 70000, Transporte: 30000, Salidas: 15000 } },
    eventos: ([['Entrega de grilla', 0, '18:00', '19:00', null, 'naranja'], ['Llamar al banco', 0, '19:30', null, null, 'baya'], ['Dentista', 1, '09:30', '10:30', null, 'oliva'], ['Pagar internet', 2, null, null, 'mes', 'frambuesa'], ['Reunión de equipo', -22, '10:00', '11:00', 'semana', 'lavanda'], ['Cumpleaños de Sofía', 9, null, null, 'anio', 'ocre'], ['Examen final', -12, '08:00', '10:00', null, 'baya'], ['Cena familiar', -5, '19:00', null, null, 'oliva'], ['Entrega de logo', -18, null, null, null, 'naranja'], ['Yoga', -26, '18:00', '19:00', null, 'ocre'], ['Matrícula', 14, null, null, null, 'baya']] as const).map(([titulo, n, inicio, fin, repite, color], i) => ({ ...base(i), titulo, color, fecha: d(n), inicio, fin, repite, nota: '' })),
    habitos: ([['Tomar agua', 'lavanda', [5]], ['Entrenar', 'naranja', [2, 4, 6]], ['Leer', 'oliva', [3]], ['Dormir 8 horas', 'baya', [1, 2, 5]]] as const).map(([nombre, color, s], i) => ({ ...base(i), nombre, color, hechos: hechos([...s]) })),
    metas: ([['Terminar el libro de marca', null, 0, false], ['Leer 4 libros', 4, 3, false], ['Entrenar 12 veces', 12, 12, true], ['Ordenar el portafolio', null, 0, false]] as const).map(([texto, objetivo, avance, hecha], i) => ({ ...base(i), mes, texto, objetivo, avance, hecha })),
    movimientos: ([['ingreso', 650000, 'Otros', 'Salario', 0, 1], ['ingreso', 85000, 'Otros', 'Logo', 0, 18], ['gasto', 145000, 'Casa', 'Alquiler', 0, 2], ['gasto', 62500, 'Comida', 'Súper', 0, 9], ['gasto', 24000, 'Transporte', 'Gasolina', 0, 12], ['gasto', 28900, 'Salidas', 'Cine y cena', 0, 19], ['gasto', 9500, 'Suscripciones', 'Música', 0, 5], ['gasto', 22750, 'Comida', 'Almuerzos', 0, 22], ['gasto', 145000, 'Casa', 'Alquiler', 1, 2], ['gasto', 66000, 'Comida', 'Súper', 1, 10], ['gasto', 27000, 'Transporte', 'Gasolina', 1, 14], ['gasto', 12000, 'Salidas', 'Cine', 1, 20], ['gasto', 9500, 'Suscripciones', 'Música', 1, 5]] as const).map(([tipo, monto, categoria, detalle, atras, n], i) => ({ ...base(i), tipo, monto, categoria, detalle, fecha: `${sumarMeses(hoy, -1 - atras).slice(0, 7)}-${String(n).padStart(2, '0')}` })),
    ahorros: ([['Viaje', 600000, 390000, d(120)], ['Compu nueva', 1200000, 240000, null]] as const).map(([nombre, objetivo, ahorrado, fecha_meta], i) => ({ ...base(i), nombre, objetivo, ahorrado, fecha_meta })),
  }
}

export function conEjemplo(real: Origen): Origen {
  // Mientras el perfil esté vacío, también sale con cosas inventadas. /?ejemplo las muestra siempre.
  const siempre = new URLSearchParams(location.search).has('ejemplo')
  let plan = inventar()
  const DEL_PLAN = Object.keys(PLAN_VACIO)
  let horario: Bloque[] = FILAS.map(([espacio, titulo, dias, inicio, fin]) => ({ id: `ejemplo-${crypto.randomUUID()}`, espacio, titulo, color: null, dias, inicio, fin, creado: '' }))
  return {
    ...real,
    async cargar() { const r = await real.cargar(), vacio = DEL_PLAN.every((t) => { if (t === 'perfil') return true; const x = r[t as keyof Datos]; return !x || (Array.isArray(x) && !x.length) }), d = siempre || vacio ? { ...r, ...plan, perfil: r.perfil && Object.keys(r.perfil.topes ?? {}).length ? r.perfil : { ...plan.perfil!, ...r.perfil, topes: plan.perfil!.topes } } : r; return d.horario.length ? d : { ...d, horario: horario.filter((b) => d.espacios.some((e) => e.id === b.espacio)) } },
    async guardar(todos) {
      // Los topes inventados no se guardan como si fueran de la persona.
      const inventado = (k: string, n: number, a: Cambio) => a.tabla === 'perfil' && a.antes?.topes?.[k] === n && inventar().perfil!.topes![k] === n
      const cambios = todos.map((c): Cambio => (c.tabla === 'perfil' && c.despues ? { ...c, despues: { ...c.despues, topes: Object.fromEntries(Object.entries(c.despues.topes ?? {}).filter(([k, n]) => !inventado(k, n, c))) } } : c))
      const deEjemplo = (c: Cambio) => { const x = c.antes ?? c.despues; return !!x && 'id' in x && x.id.startsWith('ejemplo-') }
      const copiada = (c: Cambio) => c.tabla === 'metas' && !c.antes && plan.metas.some((m) => m.texto === c.despues!.texto)
      // Si un grupo toca algo inventado, nada de ese grupo se guarda: así no queda un gasto de una meta que no existe.
      if (!(siempre && cambios.some((c) => c.tabla !== 'perfil' && DEL_PLAN.includes(c.tabla))) && !cambios.some((c) => deEjemplo(c) || copiada(c))) return real.guardar(cambios)
      const deHorario = cambios.filter((c) => c.tabla === 'horario' || DEL_PLAN.includes(c.tabla))
      const d = aplicarCambios({ espacios: [], proyectos: [], actividades: [], pendientes: [], cronometro: null, ...PLAN_VACIO, ...plan, horario } as Datos, deHorario)
      horario = d.horario
      plan = { eventos: d.eventos, habitos: d.habitos, metas: d.metas, movimientos: d.movimientos, ahorros: d.ahorros, perfil: d.perfil }
    },
  }
}
