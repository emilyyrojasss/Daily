import { esFecha, sumarMeses } from '../../supabase/functions/_shared/fechas.ts'
import type { Ahorro, Moneda, Movimiento } from '../../supabase/functions/_shared/tipos.ts'
import { CATEGORIAS, leerMonto, type resumenMes } from './plan.ts'

/** El repaso se hace cada 4, sobre el mes anterior. */
export const DIA_REPASO = 4
export function proximoRepaso(hoy: string, conDatos: (mes: string) => boolean) {
  const d = Number(hoy.slice(8)), este = `${hoy.slice(0, 7)}-0${DIA_REPASO}`, anterior = sumarMeses(este, -1).slice(0, 7)
  // Si ya pasó el 4 y no se ha hecho, se recuerda por unos días; después espera al siguiente.
  if (d >= DIA_REPASO && d <= 20 && !conDatos(anterior)) return { fecha: este, mes: anterior, toca: true }
  const fecha = d < DIA_REPASO ? este : sumarMeses(este, 1)
  return { fecha, mes: sumarMeses(fecha, -1).slice(0, 7), toca: false }
}

/** Al programar puede haber cosas inventadas: en cuanto hay algo propio, no se mezclan. */
export function propios<T extends { id: string }>(l: T[]) { const p = l.filter((x) => !x.id.startsWith('ejemplo-')); return p.length ? p : l }

/** Cuánto hay que apartar cada mes para llegar a tiempo; null si no tiene fecha o ya se cumplió. */
export function porMes(a: Ahorro, hoy: string) {
  const falta = a.objetivo - a.ahorrado
  if (falta <= 0 || !a.fecha_meta) return null
  const [y, m, d] = a.fecha_meta.split('-').map(Number), [hy, hm, hd] = hoy.split('-').map(Number)
  return Math.ceil(falta / Math.max(1, (y - hy) * 12 + m - hm + (d > hd ? 1 : 0)))
}

// ---- Leer lo exportado ----

const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Separa un CSV respetando las comillas. El separador se reconoce solo. */
function tabla(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim(), lineas = t.split('\n').slice(0, 40)
  const veces = (s: string) => lineas.filter((l) => l.replace(/"[^"]*"/g, '').includes(s)).length
  const sep = ['\t', ';', '|', ','].reduce((a, b) => (veces(b) > veces(a) ? b : a))
  const filas: string[][] = []
  let fila: string[] = [], campo = '', dentro = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (dentro) { if (c !== '"') campo += c; else if (t[i + 1] === '"') { campo += '"'; i++ } else dentro = false }
    else if (c === '"' && !campo.trim()) { dentro = true; campo = '' }
    else if (c === sep) { fila.push(campo.trim()); campo = '' }
    else if (c === '\n') { filas.push([...fila, campo.trim()]); fila = []; campo = '' }
    else campo += c
  }
  return [...filas, [...fila, campo.trim()]].filter((f) => f.some(Boolean))
}

const MESES: Record<string, number> = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 }
/** Las lecturas posibles de una fecha: [día/mes, mes/día]. */
function leerFecha(t: string): [string, string] | null {
  const s = plano(t), f = (y: number, m: number, d: number) => { const x = `${y < 100 ? 2000 + y : y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return esFecha(x) ? x : '' }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/)
  if (m) { const x = f(+m[1], +m[2], +m[3]); return x ? [x, x] : null }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/)
  if (m) { const a = f(+m[3], +m[2], +m[1]), b = f(+m[3], +m[1], +m[2]); return a || b ? [a, b] : null }
  m = s.match(/^(\d{1,2})[\s-]+(?:de )?([a-z]{3})[a-z]*\.?,?[\s-]+(?:de )?(\d{4}|\d{2})(?!\d)/)
  if (m && MESES[m[2]]) { const x = f(+m[3], MESES[m[2]], +m[1]); return x ? [x, x] : null }
  m = s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/)
  if (m && MESES[m[1]]) { const x = f(+m[3], MESES[m[1]], +m[2]); return x ? [x, x] : null }
  return null
}
/** El monto con su signo: acepta −, paréntesis y el nombre de la moneda. */
function conSigno(t: string) {
  const s = t.replace(/[−–]/g, '-').replace(/crc|usd|colones|d[oó]lares/gi, '').trim()
  const n = leerMonto(s.replace(/[-+()]/g, ''))
  return /^\(.*\)$/.test(s) || s.includes('-') ? -n : n
}
const monedaDe = (t: string): Moneda | null => (/usd|\$|dolar/i.test(plano(t)) ? 'USD' : /crc|₡|colon/i.test(plano(t)) ? 'CRC' : null)

const COLUMNAS = {
  fecha: /^(fecha|date|dia|day|when)\b/,
  debito: /^(debito|debit|cargo|egreso|gasto|retiro|withdrawal|salida)/,
  credito: /^(credito|credit|abono|ingreso|deposito|deposit|entrada)/,
  monto: /^(monto|amount|importe|total|valor|value|precio|price)/,
  categoria: /^(categoria|category|rubro)/,
  tipo: /^(tipo|type)/,
  moneda: /^(moneda|currency|divisa)/,
  detalle: /^(descripcion|description|detalle|concepto|comercio|merchant|nombre|name|title|titulo|payee)/,
  nota: /^(nota|notas|note|notes|memo|comentario|referencia)/,
}
type Columna = keyof typeof COLUMNAS

// Lo primero que calce manda: «Uber Eats» es comida antes que transporte.
const PISTAS: [string, RegExp][] = [
  ['No contar', /\b(pago (de )?(la )?tarjeta|credit card payment|card payment|transferencia entre cuentas|internal transfer)\b/],
  ['Comida', /\b(uber ?eats|didi food|rappi|super|supermercado|automercado|auto mercado|walmart|maxi ?pali|pali|mas x menos|masxmenos|megasuper|pricesmart|fresh market|am ?pm|rest|restaurante?|soda|cafe|cafeteria|coffee|starbucks|pizza|pizzeria|mcdonald'?s|kfc|burger|taco bell|subway|panaderia|almuerzo|cena|desayuno|comida|food|groceries|grocery|dining|feria)\b/],
  ['Suscripciones', /\b(netflix|spotify|disney|hbo|max\.com|youtube|icloud|apple\.com|adobe|canva|figma|google|openai|chatgpt|claude|anthropic|suscripcion|suscripciones|subscriptions?|prime video|notion)\b/],
  ['Transporte', /\b(uber|didi|indrive|taxi|bus|tren|gasolina|gasolinera|servicentro|estacion de servicio|combustible|peaje|ruta 27|parqueo|parking|gas|fuel|transporte?|transportation|marchamo|taller mecanico)\b/],
  ['Casa', /\b(alquiler|renta|rent|ice|cnfl|esph|jasec|aya|acueductos|kolbi|claro|liberty|tigo|telecable|cabletica|internet|luz|agua|electricidad|utilities|bills|housing|home|casa|hogar|epa|condominio|muebles)\b/],
  ['Salud', /\b(farmacia|fischel|la bomba|sucre|clinica|hospital|doctora?|dentista|dental|laboratorio|gym|gimnasio|smart ?fit|health|healthcare|medical|salud|fitness|psicolog[ao]|optica)\b/],
  ['Estudios', /\b(universidad|u de costa rica|ucr|tec|una|veritas|colegio|matricula|curso|cursos|udemy|domestika|platzi|libreria|libros?|books?|education|estudios?|educacion)\b/],
  ['Ahorro', /\b(ahorros?|savings?|inversion|inversiones|investments?)\b/],
  ['Salidas', /\b(cine|cinepolis|cinemark|novacinemas|bar|concierto|eticket|hotel|airbnb|booking|fiesta|entertainment|entretenimiento|salidas?|ocio|travel|viajes?|eventos?|going out)\b/],
  ['Compras', /\b(amazon|shein|temu|zara|h&m|tienda|mall|ropa|clothes|clothing|shopping|compras?|aliexpress|ebay|ekono|gollo|monge|universal|gifts?|regalos?)\b/],
]
const adivinar = (t: string) => PISTAS.find(([, r]) => r.test(plano(t)))?.[0]
const ES_INGRESO = /\b(ingresos?|income|salario|salary|planilla|sueldo|freelance|paycheck)\b/

export const NO_CONTAR = 'No contar', INGRESO = 'Ingreso'
export const OPCIONES = [...CATEGORIAS.gasto, INGRESO, NO_CONTAR]
export interface Leido { fecha: string; detalle: string; monto: number; categoria: string }
export interface Lectura { filas: Leido[]; repetidos: number; otraMoneda: number; sinLeer: number }

/** Convierte lo exportado en movimientos ordenados. `antes` sirve para no repetir y para recordar las categorías ya corregidas. */
export function leerMovimientos(texto: string, antes: Movimiento[], moneda: Moneda, hoy: string): Lectura {
  const filas = texto.trim() ? tabla(texto) : [], nada = { filas: [], repetidos: 0, otraMoneda: 0, sinLeer: 0 }
  if (!filas.length) return nada
  const col: Partial<Record<Columna, number>> = {}
  // Los bancos ponen datos de la cuenta antes de los títulos: se busca la fila que tiene fecha y monto.
  const cab = filas.slice(0, 40).findIndex((f) => { const p = f.map(plano); return p.some((x) => COLUMNAS.fecha.test(x)) && p.some((x) => COLUMNAS.monto.test(x) || COLUMNAS.debito.test(x)) })
  if (cab >= 0) filas[cab].map(plano).forEach((x, i) => { for (const c of Object.keys(COLUMNAS) as Columna[]) if (COLUMNAS[c].test(x)) { col[c] ??= i; break } })
  const cuerpo = filas.slice(cab + 1)
  if (cab < 0) {
    const ancho = Math.max(...cuerpo.map((f) => f.length)), cols = Array.from({ length: ancho }, (_, i) => i), cuantas = (i: number, ok: (t: string) => boolean) => cuerpo.filter((f) => f[i] && ok(f[i])).length
    const mejor = (ok: (t: string) => boolean, libres: number[]) => { const b = libres.map((i) => [cuantas(i, ok), i]).sort((a, z) => z[0] - a[0])[0]; return b && b[0] > cuerpo.length / 3 ? b[1] : undefined }
    col.fecha = mejor((t) => !!leerFecha(t), cols)
    col.monto = mejor((t) => !Number.isNaN(conSigno(t)) && !leerFecha(t), cols.filter((i) => i !== col.fecha))
    col.detalle = mejor((t) => /[a-z]{2}/i.test(t), cols.filter((i) => i !== col.fecha && i !== col.monto))
  }
  if (col.fecha === undefined || (col.monto === undefined && col.debito === undefined && col.credito === undefined)) return { ...nada, sinLeer: cuerpo.length }

  const de = (f: string[], c: Columna) => (col[c] === undefined ? '' : (f[col[c]!] ?? ''))
  let sinLeer = 0, otraMoneda = 0
  const crudas = cuerpo.flatMap((f) => {
    const fechas = leerFecha(de(f, 'fecha')), deb = conSigno(de(f, 'debito')), cre = conSigno(de(f, 'credito'))
    const separado = col.debito !== undefined || col.credito !== undefined
    const n = separado && (deb || cre) ? (deb ? -Math.abs(deb) : Math.abs(cre)) : conSigno(de(f, 'monto'))
    if (!fechas || !n) { sinLeer++; return [] }
    const m = monedaDe(de(f, 'moneda')) ?? monedaDe(de(f, 'monto') || de(f, 'debito') || de(f, 'credito'))
    if (m && m !== moneda) { otraMoneda++; return [] }
    return [{ fechas, n, separado: separado && !!(deb || cre), detalle: (de(f, 'detalle') || de(f, 'nota') || de(f, 'categoria')).replace(/\s+/g, ' ').slice(0, 200), cat: de(f, 'categoria'), tipo: plano(de(f, 'tipo')) }]
  })
  // 05/12 puede ser 5 de diciembre o 12 de mayo: se escoge la lectura que calza en todas y no cae en el futuro.
  const malas = (i: 0 | 1) => crudas.filter((c) => !c.fechas[i] || c.fechas[i] > hoy).length, orden = malas(1) < malas(0) ? 1 : 0
  const negativas = crudas.filter((c) => c.n < 0).length, gastoNegativo = negativas * 2 >= crudas.length
  const recordada = new Map(antes.map((m) => [plano(m.detalle), m.tipo === 'ingreso' ? INGRESO : m.categoria]))
  const llave = (fecha: string, monto: number, detalle: string) => `${fecha}|${monto}|${plano(detalle)}`
  const ya = new Map<string, number>()
  for (const m of antes) { const k = llave(m.fecha, m.monto, m.detalle); ya.set(k, (ya.get(k) ?? 0) + 1) }
  let repetidos = 0
  const listas = crudas.flatMap((c): Leido[] => {
    const fecha = c.fechas[orden] || c.fechas[1 - orden], monto = Math.round(Math.abs(c.n) * 100) / 100, k = llave(fecha, monto, c.detalle), van = ya.get(k) ?? 0
    // Dos cafés iguales el mismo día sí cuentan; solo se salta lo que ya estaba guardado.
    if (van) { ya.set(k, van - 1); repetidos++; return [] }
    const entra = /^(ingreso|income|credito|credit|deposito|deposit|abono)/.test(c.tipo) ? true : /^(gasto|expense|debito|debit|cargo|egreso|compra)/.test(c.tipo) ? false
      : c.separado ? c.n > 0 : negativas ? (gastoNegativo ? c.n > 0 : c.n < 0) : ES_INGRESO.test(plano(c.cat))
    const propia = CATEGORIAS.gasto.find((x) => plano(x) === plano(c.cat))
    const cual = (c.detalle && recordada.get(plano(c.detalle))) || (adivinar(c.detalle) === NO_CONTAR ? NO_CONTAR : entra ? INGRESO : propia ?? adivinar(c.cat) ?? adivinar(c.detalle) ?? 'Otros')
    return [{ fecha, detalle: c.detalle, monto, categoria: OPCIONES.includes(cual) ? cual : 'Otros' }]
  })
  return { filas: listas.sort((a, b) => b.fecha.localeCompare(a.fecha)), repetidos, otraMoneda, sinLeer }
}

// ---- Consejos ----

export interface Consejo { titulo: string; detalle: string; tope?: { categoria: string; monto: number } }
type Resumen = ReturnType<typeof resumenMes>
/** Un número fácil de recordar, un 10 % menor. */
const redondo = (n: number) => { const x = n * 0.9, paso = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1); return Math.floor(x / paso) * paso }
const FIJAS = ['Casa', 'Ahorro', 'Estudios', 'Salud', 'Otros']

/** Hasta cuatro cosas concretas, de la más importante a la menos. Son cuentas simples, no inventa nada. */
export function consejos(r: Resumen, previo: Resumen, topes: Record<string, number>, metas: number, plata: (n: number) => string, mesAnterior: string): Consejo[] {
  const l: Consejo[] = [], ahorro = r.categorias.find((c) => c.nombre === 'Ahorro')?.total ?? 0, libre = r.queda + ahorro
  if (!r.lista.length) return l
  if (r.entro && metas) l.push(libre >= metas
    ? { titulo: 'Te alcanza para tus metas', detalle: `Te quedaron ${plata(libre)} y ocupás apartar ${plata(metas)} al mes.` }
    : { titulo: `Para tus metas faltan ${plata(metas - Math.max(0, libre))} al mes`, detalle: `Ocupás ${plata(metas)} y ${libre > 0 ? `te quedaron ${plata(libre)}` : 'este mes no quedó nada'}. Podés bajar un tope o darle más tiempo a una meta.` })
  for (const c of r.categorias) if (topes[c.nombre] && c.total > topes[c.nombre]) l.push({ titulo: `Te pasaste en ${c.nombre}`, detalle: `Fueron ${plata(c.total - topes[c.nombre])} más que tu tope de ${plata(topes[c.nombre])}.` })
  const otros = r.categorias.find((c) => c.nombre === 'Otros')
  if (otros && otros.total > r.salio * 0.15) l.push({ titulo: `Hay ${plata(otros.total)} en Otros`, detalle: 'Ponele categoría a esos movimientos, abajo, para saber en qué se fueron.' })
  if (previo.salio) for (const c of r.categorias) {
    const a = previo.categorias.find((x) => x.nombre === c.nombre)?.total ?? 0
    if (a && c.nombre !== 'Ahorro' && c.total > a * 1.2 && c.total - a > r.salio * 0.03) l.push({ titulo: `${c.nombre} subió ${plata(c.total - a)}`, detalle: `En ${mesAnterior} fueron ${plata(a)}.` })
  }
  const sin = r.categorias.find((c) => !topes[c.nombre] && !FIJAS.includes(c.nombre))
  if (sin) { const t = redondo(sin.total); if (t > 0) l.push({ titulo: `Ponele un tope a ${sin.nombre}`, detalle: `Se fueron ${plata(sin.total)}. Con un tope de ${plata(t)} te quedan ${plata(sin.total - t)} para tus metas.`, tope: { categoria: sin.nombre, monto: t } }) }
  return l.slice(0, 4)
}
