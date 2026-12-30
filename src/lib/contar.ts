import { aHora, diaSemana, mayuscula, sumarDias } from '../../supabase/functions/_shared/fechas.ts'
import type { Estado, Proyecto } from '../../supabase/functions/_shared/tipos.ts'

/** Una tarea sacada de lo que se contó, todavía sin guardar. */
export interface Tarea { tipo: 'actividad' | 'pendiente'; titulo: string; proyecto_id: string | null; fecha: string | null; inicio: string; fin: string; estado: Estado; nota: string; aprox?: boolean; /** No dijo el proyecto: se le puso el único que se nombró. */ supuesto?: boolean }

const NUMEROS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce']
const DIAS = ['lunes', 'martes', 'mi[eé]rcoles', 'jueves', 'viernes', 's[aá]bado', 'domingo']
const FINAL = '(?![\\p{L}\\d]|:\\d)'
const HORA = `(?:las?\\s+)?(mediod[ií]a|\\d{1,2}|${NUMEROS.slice(1).join('|')})(?::(\\d{2})|\\s+y\\s+(media|cuarto|quince|treinta))?(?:\\s*(am|pm|de la mañana|de la tarde|de la noche))?${FINAL}`
const RANGO = `(?<![\\p{L}\\d])(?:desde|de|entre)\\s+${HORA}\\s+(?:a|hasta|y)\\s+${HORA}`
const HASTA = `(?<![\\p{L}\\d])hasta\\s+${HORA}`
const VERBO = '(?:(?:me|le|les|lo|la|los|las)\\s+)?(?!(?:qu[eé]|caf[eé]|as[ií]|aqu[ií]|ah[ií]|all[ií])(?!\\p{L}))(?:\\p{L}+[éí]|hice|fui|tuve|puse|estuve|vi|di|tengo que|hay que|debo|necesito|me falta|falta|estoy|sigo)' + FINAL
const PENDIENTE = /^(?:(?:pero|aún|todavía|mañana|hoy)\s+)*(?:tengo que|hay que|debo|necesito|me (?:falta|queda)(?: por)?|falta(?: por)?|queda pendiente|pendiente:?)\s+/iu
const re = (s: string, f = 'iu') => new RegExp(s, f)

function hora(m: (string | undefined)[], i: number) {
  const [h, min, frac, mer] = m.slice(i, i + 4)
  if (/^mediod/i.test(h!)) return { min: 720, mer: 'pm' }
  const n = /^\d/.test(h!) ? Number(h) : NUMEROS.indexOf(h!.toLowerCase())
  const extra = min ? Number(min) : /media|treinta/i.test(frac ?? '') ? 30 : frac ? 15 : 0
  if (n > 23 || extra > 59) return null
  return { min: n * 60 + extra, mer: n > 12 || (/^0/.test(h!) && !mer) ? 'fijo' : !mer ? '' : /am|mañana/i.test(mer) ? 'am' : 'pm' }
}
type Hora = NonNullable<ReturnType<typeof hora>>
const conMeridiano = (h: Hora, mer: string) => (mer === 'pm' && h.min < 720 ? h.min + 720 : mer === 'am' && h.min >= 720 && h.mer !== 'fijo' ? h.min - 720 : h.min)

/** Sin «a. m.» ni «p. m.» se supone un día normal: de 1 a 6 es la tarde, y lo que sigue va después de lo anterior. */
function rango(a: Hora, b: Hora, previo: number): [number, number] | null {
  let ini: number
  if (a.mer) ini = conMeridiano(a, a.mer)
  else if (b.mer && b.mer !== 'fijo') { ini = conMeridiano(a, b.mer); if (ini >= conMeridiano(b, b.mer)) ini = a.min }
  else ini = a.min < 420 || (a.min < previo && a.min < 720) ? a.min + 720 : a.min
  let fin = b.mer ? conMeridiano(b, b.mer) : b.min
  if ((!b.mer || (b.mer === 'fijo' && fin < 720)) && fin <= ini) fin += 720
  return fin > ini && fin < 1440 ? [ini, fin] : null
}

const simple = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
function distancia(a: string, b: string): number {
  let f = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) f = f.reduce<number[]>((n, _, j) => [...n, j ? Math.min(f[j] + 1, n[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], [])
  return f[b.length]
}
/** Busca el proyecto que se nombró, aunque el dictado lo haya escrito un poco distinto. */
function buscarProyecto(t: string, proyectos: Proyecto[]): { p: Proyecto; dicho: string } | null {
  const palabras = t.split(/\s+/)
  let mejor: { p: Proyecto; dicho: string; d: number } | null = null
  for (const p of proyectos) {
    const n = simple(p.nombre), margen = n.length >= 6 ? 2 : n.length === 5 ? 1 : 0
    for (let i = 0; i < palabras.length; i++) for (let k = 1; k <= 4 && i + k <= palabras.length; k++) {
      const w = palabras.slice(i, i + k), junto = simple(w.map((x) => { const j = NUMEROS.indexOf(x.toLowerCase()); return j > 0 ? j : x }).join(''))
      if (junto[0] !== n[0]) continue
      const d = junto === n ? 0 : margen ? distancia(junto, n) : 9
      if (d <= margen && (!mejor || d < mejor.d)) mejor = { p, dicho: w.join(' ').replace(/[,.:;]+$/, ''), d }
    }
  }
  return mejor
}

/** Separa lo contado en frases, una por cada cosa. */
function frases(texto: string): string[] {
  const t = texto.replace(/([ap])\.\s?m\.?(?=\s|,|$)/giu, '$1m').replace(/\b(o sea|digamos|eh+|mmm+)\b,?\s*/giu, '').replace(/[ \t]+/g, ' ')
  const partes = t.split(/[.;]+(?:\s+|$)|\n+/u)
    .flatMap((x) => x.split(/(?:^|,|\s)\s*(?:y\s+)?(?:después|despues|luego|más tarde|además|también|por último|al final)(?:\s+de eso)?(?!\s+de\s)(?=\s|,)/iu))
    .flatMap((x) => x.split(re(`(?:\\s*,\\s*(?:y\\s+)?|\\s+(?:y|e|pero)\\s+)(?=(?:mañana\\s+|hoy\\s+)?${VERBO})`)))
    .flatMap((x) => (re(`(?<!\\p{L})${VERBO}`).test(x) ? [x] : x.split(/\s*,\s*/)))
    .flatMap((x) => { // «a las 9 tal cosa, a las 11 tal otra»
      const c = re(RANGO).test(x) ? [] : [...x.matchAll(re(`(?<![\\p{L}\\d])(?:y\\s+)?a\\s+${HORA}`, 'giu'))].map((m) => m.index)
      return c.length > 1 && !x.slice(0, c[0]).trim() ? c.map((i, n) => x.slice(i, c[n + 1])) : [x]
    })
    .flatMap((x) => {
      const r = [...x.matchAll(re(RANGO, 'giu'))]
      if (r.length < 2) return [x]
      // Con la hora adelante se corta antes de cada una; con la hora al final, después.
      const antes = !x.slice(0, r[0].index).trim(), cortes = r.slice(antes ? 1 : 0, antes ? undefined : -1).map((m) => (antes ? m.index : m.index + m[0].length))
      return [0, ...cortes].map((c, i, l) => x.slice(c, l[i + 1]))
    })
    .map((x) => x.replace(/^[\s,]+|[\s,]+$/g, '')).filter(Boolean)
  // Una hora suelta («de 9 a 11, …») se junta con lo que sigue.
  const juntas: string[] = []
  let suelta = ''
  for (const p of partes) {
    if (!p.replace(re(RANGO, 'giu'), '').replace(/\b(hoy|ayer|y)\b|[\s,]/giu, '')) { suelta += `${p} `; continue }
    juntas.push(suelta + p); suelta = ''
  }
  if (suelta && juntas.length) juntas[juntas.length - 1] += ` ${suelta.trim()}`
  return juntas
}

const MAX = 60, SUELTAS = /\s+(?:de|del|la|el|los|las|y|e|o|en|para|con|a|que|un|una|por|al)$/iu
function resumir(t: string): string {
  if (t.length <= MAX) return t
  const idea = t.split(/\s*,\s*|\s+(?:porque|para que|donde|ya que|pero|incluid[oa]s?|sobre todo)\s+/iu)[0]
  let c = idea.length <= MAX ? idea : idea.slice(0, MAX + 1).replace(/\s+\S*$/, '')
  while (SUELTAS.test(c)) c = c.replace(SUELTAS, '')
  return c
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'sep?tiembre', 'octubre', 'noviembre', 'diciembre']
const CLOCK = '\\d{1,2}(?::\\d{2})?(?:\\s*(?:am|pm))?(?![\\d/]|:\\d)'
/** Deja las horas escritas de cualquier forma («9:00 - 11:00», «9-11») como «de 9:00 a 11:00». */
function normalizar(x: string): string {
  return x.replace(/([ap])\.\s?m\.?(?=[\s,)–—:-]|$)/giu, '$1m')
    .replace(re(`(?<![\\p{L}\\d/:.,-])(?:de\\s+|desde\\s+)?(?:las?\\s+)?(${CLOCK})\\s*([-–—]|a|hasta)\\s*(?:las?\\s+)?(${CLOCK})(?!\\s*(?:%|de\\s+(?:${MESES.join('|')})))`, 'giu'), (todo, a: string, _s, b: string, i: number, entero: string) => {
      const clara = /:|m$/i.test(a + b) || !entero.slice(0, i).trim() || (entero[i - 1] === '(' && entero[i + todo.length] === ')')
      return clara && parseInt(a) < 24 && parseInt(b) < 24 ? ` de ${a} a ${b} ` : todo
    })
    .replace(re(`\\(\\s*(${RANGO})\\s*\\)`, 'giu'), ' $1 ').replace(re(`^(\\s*${RANGO})\\s*[-–—:|.)]+\\s*`), '$1 ').replace(re(`\\s*[-–—:|(]+\\s*(${RANGO})\\s*$`), ' $1')
}

const CANTIDAD = `(?:(\\d+(?:[.,]\\d+)?|una|dos|tres|cuatro|cinco|seis)\\s*(?:horas?|hrs?|hs|h)(?:\\s*(?:y\\s+)?(?:(media|cuarto)|(\\d{1,2})\\s*(?:minutos?|mins?|m)?))?|(media)\\s+hora|(\\d{1,3})\\s*(?:minutos?|mins?))${FINAL}`
const DURACIONES = [
  re(`(?:\\s*[(,:–—-]\\s*|(?<!\\sde)\\s+(?:(?:durante|por|en)\\s+)?(?:(?:como|unas?|unos)\\s+)*)${CANTIDAD}\\s*\\)?\\s*$`),
  re(`^${CANTIDAD}\\s*(?:de|en|[:,–—-])?\\s+`), re(`\\s+(?:durante|por)\\s+${CANTIDAD}`), re(`(?<=^(?:trabajé|estuve|estudié|pasé|dediqué))\\s+${CANTIDAD}`)]
const minutos = (m: (string | undefined)[]) => {
  const n = m[1] ? (NUMEROS.indexOf(m[1].toLowerCase()) > 0 ? NUMEROS.indexOf(m[1].toLowerCase()) : Number(m[1].replace(',', '.'))) : 0
  return Math.round(m[4] ? 30 : m[5] ? Number(m[5]) : n * 60 + (/media/i.test(m[2] ?? '') ? 30 : m[2] ? 15 : Number(m[3] ?? 0)))
}

/** Lee una fecha sola: «lunes», «28 de diciembre», «lunes 28», «28/12». */
function leerFecha(x: string, hoy: string): string | null {
  const t = x.trim().replace(/^el\s+/iu, '')
  if (/^hoy$/i.test(t)) return hoy
  if (/^ayer$/i.test(t)) return sumarDias(hoy, -1)
  if (/^(anteayer|antier)$/i.test(t)) return sumarDias(hoy, -2)
  const m = re(`^(?:hoy,?\\s+)?(${DIAS.join('|')})?,?\\s*(?:(\\d{1,2})(?:\\s+de\\s+(${MESES.join('|')})|[/-](\\d{1,2}))?(?:(?:\\s+de[l]?|[/-])?\\s*(\\d{4}|\\d{2}))?)?$`).exec(t)
  if (!m || (!m[1] && !m[3] && !m[4])) return null
  if (!m[2]) return sumarDias(hoy, -((diaSemana(hoy) - DIAS.findIndex((d) => re(`^${d}$`).test(m[1])) + 7) % 7))
  const mes = m[4] ? Number(m[4]) : m[3] ? MESES.findIndex((y) => re(`^${y}$`).test(m[3])) + 1 : Number(hoy.slice(5, 7)), dos = (n: number) => String(n).padStart(2, '0')
  const anio = m[5] ? Number(m[5].length === 2 ? `20${m[5]}` : m[5]) : Number(hoy.slice(0, 4)), f = (a: number) => `${a}-${dos(mes)}-${dos(Number(m[2]))}`
  if (mes < 1 || mes > 12 || Number(m[2]) < 1 || Number(m[2]) > new Date(Date.UTC(anio, mes, 0)).getUTCDate()) return null
  // Sin año: en enero, «28 de diciembre» es del año pasado.
  return !m[5] && f(anio) > sumarDias(hoy, 180) ? f(anio - 1) : f(anio)
}

type Modo = 'pendiente' | 'proceso' | 'listo' | null
interface Pieza { frase: string; fecha: string | null; modo: Modo; proyecto: Proyecto | null; dur: number; nota: string }
const modoDe = (x: string): Modo => (/^(pendientes?|por hacer|(?:me )?faltan?|to ?do)$/iu.test(x) ? 'pendiente' : /^(en proceso|en curso|a medias)$/iu.test(x) ? 'proceso' : /^(terminad[oa]s?|list[oa]s?|hech[oa]s?|completad[oa]s?|lo que hice)$/iu.test(x) ? 'listo' : null)
const COLUMNAS = /^(#|n[.º°]?|horas?|horario|actividad(es)?|tareas?|duración|duracion|tiempo|proyecto|estado|notas?|detalles?|fecha|día|dia|inicio|fin|desde|hasta|descripción|descripcion|qué hice|total)$/iu
const VINETA = /^\s*(?:[-*•·▪◦‣–—]\s*(?=\D)|[-*•·▪◦‣]\s+|\d{1,2}[.)]\s+(?=\D|\d{1,2}(?::|\s*-|\s*a\s)))(?:\[( |x)\]\s*)?|^\s*\[( |x)\]\s*/iu

/** Separa el texto en cosas. Entiende párrafos, listas, tablas copiadas y encabezados con la fecha, el proyecto o «Pendientes». */
function piezas(texto: string, hoy: string, proyectos: Proyecto[]): Pieza[] {
  const lineas = texto.split(/\r?\n/).filter((l) => l.trim()), l: Pieza[] = []
  const lista = lineas.length > 2 || lineas.filter((x) => VINETA.test(x) || x.includes('\t') || /^\s*\d{1,2}(:\d\d|\s*[ap]\.?m)/i.test(x)).length > 1
  let fecha: string | null = null, modo: Modo = null, proyecto: Proyecto | null = null, ultima: Pieza | null = null, sangria = 0
  const esProyecto = (x: string) => proyectos.find((p) => simple(p.nombre) === simple(x)) ?? null
  const poner = (frase: string, x: Partial<Pieza> = {}) => { ultima = { frase, fecha, modo, proyecto, dur: 0, nota: '', ...x }; l.push(ultima) }

  for (const cruda of lineas) {
    let linea = cruda.replace(/^\s*\|(.*)\|\s*$/, (_, c: string) => c.replace(/\|/g, '\t')).replace(/[✅✔☑]\uFE0F?/gu, '').replace(/[*_]{2}/g, '').replace(/^#+\s+/, '')
    if (linea.includes('\t') && linea.trim().includes('\t')) {
      const celdas = linea.split('\t').map((c) => c.trim()).filter((c) => c && !/^:?-{2,}:?$/.test(c))
      if (!celdas.length || celdas.every((c) => COLUMNAS.test(c))) continue
      const x: Partial<Pieza> = {}, tiempos: string[] = [], textos: string[] = []
      for (const c of celdas) {
        const d = re(`^${CANTIDAD}$`).exec(c), f = leerFecha(c, hoy), m = modoDe(c), p = esProyecto(c)
        if (re(`^(?:${CLOCK})(?:\\s*(?:[-–—]|a|hasta)\\s*${CLOCK})?$`).test(c.replace(/([ap])\.\s?m\.?/giu, '$1m')) && /\d/.test(c) && (/:|m\.?$|[-–—a]/i.test(c))) tiempos.push(c)
        else if (d) x.dur = minutos(d); else if (f) x.fecha = f; else if (m) x.modo = m; else if (p) x.proyecto = p; else textos.push(c)
      }
      if (textos.length) poner(normalizar(`${tiempos.slice(0, 2).join(' - ')} ${textos[0]}`), { ...x, nota: textos.slice(1).join('. ') })
      continue
    }
    const v = VINETA.exec(linea), espacio = /^\s*/.exec(linea)![0].length
    linea = linea.replace(VINETA, '').trim()
    const solo = linea.replace(/\s*:$/, ''), f = leerFecha(solo, hoy) ?? leerFecha(linea.replace(TOTAL, ''), hoy) // «Lunes 28 de diciembre: 6 horas»
    if (!linea || /^total\b/i.test(linea)) continue
    if (f) { fecha = f; modo = proyecto = ultima = null; continue }
    if (modoDe(solo)) { modo = modoDe(solo); ultima = null; continue }
    if (esProyecto(solo) && (!v || linea !== solo)) { proyecto = esProyecto(solo); ultima = null; continue }
    // «Lunes: diseñé tal cosa»
    const pre = /^([^:]{3,40}):\s+(\D.*)$/u.exec(linea), fp = pre && leerFecha(pre[1], hoy)
    if (fp) { fecha = fp; modo = proyecto = null; linea = pre[2] }
    const conHora = re(`^(?:a\\s+las?\\s+)?${CLOCK}`).test(linea) && /^(a\s|\d{1,2}(:|\s*[ap]\.?m|\s*[-–—a]))/i.test(linea)
    // Una viñeta metida debajo de otra es un detalle, no otra tarea.
    if (v && ultima && espacio > sangria && !conHora) { const u: Pieza = ultima; u.nota += `${u.nota && '. '}${linea}`; continue }
    sangria = espacio
    const casilla = v?.[1] ?? v?.[2], x: Partial<Pieza> = casilla ? { modo: casilla === ' ' ? 'pendiente' : 'listo' } : {}
    linea = normalizar(linea)
    const rangos = [...linea.matchAll(re(RANGO, 'giu'))].length
    // Un renglón con su hora es una sola tarea. Un párrafo («Diseñé esto. Revisé aquello») sí se divide.
    const deUna = rangos < 2 && (conHora && /^\d/.test(cruda.trim().replace(VINETA, '')) ? (lista || rangos === 1 && /:\d/.test(linea)) && !re(HASTA).test(linea)
      : lista && (!/[.;]\s+\S/.test(linea) ? linea.length < 160 : !re(`[.;]\\s+${VERBO}`).test(linea)))
    if (deUna) { const c = (x.modo ?? modo) === 'pendiente' || PENDIENTE.test(linea) ? { frase: linea, nota: '' } : conNota(linea, proyectos); poner(c.frase, { ...x, nota: c.nota }) }
    else for (const q of frases(linea)) poner(q, x)
  }
  return l
}

const TOTAL = re(`\\s*[:(,–—-]+\\s*(?:total:?\\s*)?${CANTIDAD}(?:\\s+en total)?\\s*\\)?\\.?\\s*$`)
/** En «Ajustes visuales: dock y tarjetas» o «Diseño de posts. Se empezó la grilla», lo primero es la tarea y el resto, su nota. */
function conNota(linea: string, proyectos: Proyecto[]): { frase: string; nota: string } {
  const r = re(`^\\s*${RANGO}\\s*`).exec(linea)?.[0] ?? '', t = linea.slice(r.length)
  const m = /^([^:.]{3,80}):\s+(\S.*)$/su.exec(t) ?? /^(.{3,}?)\.\s+(\S.*)$/su.exec(t) ?? /^(.{12,}?),\s+((?:para|porque|donde|incluid[oa]s?|sobre todo)\s.*)$/su.exec(t)
  return m && !proyectos.some((p) => simple(p.nombre) === simple(m[1])) ? { frase: r + m[1], nota: m[2] } : { frase: linea, nota: '' }
}

const DESCANSO = /^(?:descanso|receso|pausa|break|libre|sin nada|nada)(?!\p{L})/iu, CIERRE = /^(?:fin|salida|salí|terminé|cierre)(?: del? (?:día|trabajo|brete))?$/iu

/** Convierte lo que se contó, hablado, escrito o pegado, en tareas para revisar. Lo que no se dijo queda vacío; las horas calculadas se marcan como aproximadas. */
export function dividir(texto: string, hoy: string, proyectos: Proyecto[], ultimaHora: (fecha: string) => string | null = () => null): Tarea[] {
  let previo = 0, fecha = hoy
  const aMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), salida: (Tarea & { fuera?: boolean; dur: number })[] = []
  for (const z of piezas(texto, hoy, proyectos)) {
    let t = z.frase, horas: [number, number] | null = null, inicio: number | null = null, dur = z.dur
    if (z.fecha && z.fecha !== fecha) { fecha = z.fecha; previo = 0 }
    const r = re(RANGO).exec(t), h = !r && re(HASTA).exec(t)
    if (r) { const a = hora(r, 1), b = hora(r, 5); horas = a && b && rango(a, b, previo); if (horas) t = t.replace(r[0], ' ') }
    else if (h && previo) { const b = hora(h, 1); horas = b && rango({ min: previo, mer: 'fijo' }, b, 0); if (horas) t = t.replace(h[0], ' ') }
    const dicha = /(?<!\p{L})ayer(?!\p{L})/iu.test(t) ? sumarDias(hoy, -1) : /(?<!\p{L})hoy(?!\p{L})/iu.test(t) ? hoy : fecha
    if (dicha !== fecha) { fecha = dicha; previo = horas ? previo : 0 }

    const limpiar = (x: string) => {
      let antes
      x = x.replace(/\s+/g, ' ').trim()
      do { antes = x; x = x.replace(/^[\s,:–—-]+|[\s,:–—-]+$/g, '').replace(/^(?:y|e|bueno|ok|pues|entonces|primero|hoy|ayer|yo|en la (?:mañana|tarde|noche)|estuve (?:trabajando|haciendo)(?: (?:en|con))?|estuve|me puse a|tambi[eé]n)(?!\p{L})\s*/iu, '') } while (x !== antes)
      return x
    }
    t = limpiar(t)
    const pendiente = z.modo === 'pendiente' || PENDIENTE.test(t)
    if (!pendiente) {
      const a = !horas && re(`^(a\\s+)?${HORA}[\\s:–—.)-]*`).exec(t)
      if (a && (a[1] || a[3] || a[5])) { const x = hora(a, 2); if (x) { inicio = x.mer ? conMeridiano(x, x.mer) : x.min < 420 || (x.min < previo && x.min < 720) ? x.min + 720 : x.min; t = t.slice(a[0].length) } }
      for (const d of DURACIONES) { const m = d.exec(t), n = m && minutos(m); if (m && n && t.length > m[0].length) { if (!dur) dur = n; t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`; break } }
      t = limpiar(t)
    }
    let limite: string | null = null
    if (pendiente) {
      if (/(?<!la )(?<!\p{L})mañana(?!\p{L})/iu.test(t)) { limite = sumarDias(hoy, 1); t = t.replace(/\s*(?:para\s+)?(?<!la )(?<!\p{L})mañana(?!\p{L})/iu, '') }
      else if (/(?<!\p{L})hoy(?!\p{L})/iu.test(z.frase)) { limite = hoy; t = t.replace(/\s*(?<!\p{L})hoy(?!\p{L})/iu, '') }
      else DIAS.forEach((d, i) => { const m = re(`\\s*(?:para\\s+)?el\\s+(?:pr[oó]ximo\\s+)?${d}${FINAL}`); if (!limite && m.test(t)) { limite = sumarDias(hoy, (i - diaSemana(hoy) + 7) % 7 || 7); t = t.replace(m, '') } })
      t = limpiar(t.trim().replace(PENDIENTE, ''))
      if (horas) t += `, de ${aHora(horas[0])} a ${aHora(horas[1])}`
    }
    const pr = buscarProyecto(t, proyectos), proyecto = pr?.p ?? z.proyecto ?? buscarProyecto(z.nota, proyectos)?.p
    if (pr) {
      t = t.replace(pr.dicho, pr.p.nombre)
      const sinPrefijo = t.startsWith(pr.p.nombre) && /^\s*[:–—-]\s*(\S.*)$/u.exec(t.slice(pr.p.nombre.length)) // «A3Sports: diseño de posts»
      if (sinPrefijo) t = sinPrefijo[1]
    }
    const proceso = z.modo === 'proceso' || (!z.modo && /(?<!\p{L})(?:todavía|sigo|estoy|en proceso|empecé|a medias|no (?:lo |la |los |las )?terminé|avancé)(?!\p{L})/iu.test(t))
    t = limpiar(t.replace(/[\s,(–—-]*(?:y\s+)?(?:todavía\s+)?(?:está\s+)?(?:en proceso|a medias)\)?$/iu, '').replace(/\s*[(–—-]+\s*(?:terminad|list|hech)[oa]\)?$/iu, '').replace(/\s*\.+$/, ''))
    if (!t) continue
    const titulo = mayuscula(resumir(t)), detalle = titulo.length < t.length ? mayuscula(t) : ''
    if (horas && !pendiente) previo = horas[1]
    else if (inicio !== null) previo = inicio + (dur || 1)
    salida.push({ tipo: pendiente ? 'pendiente' : 'actividad', titulo, proyecto_id: proyecto?.id ?? null, fecha: pendiente ? limite : fecha, dur,
      inicio: pendiente ? '' : horas ? aHora(horas[0]) : inicio !== null ? aHora(inicio) : '', fin: horas && !pendiente ? aHora(horas[1]) : '', estado: proceso ? 'proceso' : 'listo',
      nota: pendiente ? '' : [detalle, mayuscula(z.nota)].filter(Boolean).join('. '), fuera: !pendiente && (DESCANSO.test(t) || CIERRE.test(t)) })
  }

  // Completa lo que se puede calcular: termina cuando empieza lo siguiente, o según lo que duró.
  const fines = new Map<string, number>()
  salida.forEach((x, i) => {
    if (x.tipo === 'pendiente' || !x.fecha) return
    if (!x.inicio && x.dur) { const u = ultimaHora(x.fecha), ini = fines.get(x.fecha) ?? (u ? aMin(u) : 480); if (ini + x.dur < 1440) { x.inicio = aHora(ini); x.aprox = true } }
    if (x.inicio && !x.fin) {
      const sig = salida.slice(i + 1).find((y) => y.tipo === 'actividad' && y.fecha === x.fecha && y.inicio > x.inicio)
      if (x.dur && aMin(x.inicio) + x.dur < 1440) x.fin = aHora(aMin(x.inicio) + x.dur)
      else if (sig && !x.fuera) { x.fin = sig.inicio; x.aprox = true }
    }
    if (x.fin) fines.set(x.fecha, aMin(x.fin))
  })
  const lista: Tarea[] = salida.filter((x) => !x.fuera).map(({ fuera: _f, dur: _d, ...x }) => x), nombrados = new Set(lista.flatMap((x) => x.proyecto_id ?? []))
  // En una lista pegada que nombra un solo proyecto, lo demás casi siempre es de ese mismo. Se avisa para poder quitarlo.
  const unico = lista.length > 2 && texto.split('\n').filter((x) => x.trim()).length > 2 && nombrados.size === 1 ? [...nombrados][0] : null
  return unico ? lista.map((x) => (x.proyecto_id || x.tipo === 'pendiente' ? x : { ...x, proyecto_id: unico, supuesto: true })) : lista
}
