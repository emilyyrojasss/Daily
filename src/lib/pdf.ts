import { jsPDF } from 'jspdf'
import { COLORES, type ColorProyecto } from '../../supabase/functions/_shared/tipos.ts'
import { codigoDe, letraSobre } from './color.ts'
import { textoHoras } from './horas.ts'
import type { Grupo, Reporte } from './reporte.ts'

type Fuentes = Record<'figtree-400' | 'figtree-700' | 'passion-one-400' | 'passion-one-700', string>

/** Adobe Fonts no entrega los archivos de sus fuentes, así que el PDF usa las de respaldo. */
export async function traerFuentes(): Promise<Fuentes> {
  const nombres = ['figtree-400', 'figtree-700', 'passion-one-400', 'passion-one-700'] as const
  const pares = await Promise.all(nombres.map(async (n) => {
    const r = await fetch(`/fuentes/${n}.ttf`)
    if (!r.ok) throw new Error('fuente')
    let s = ''
    for (const b of new Uint8Array(await r.arrayBuffer())) s += String.fromCharCode(b)
    return [n, btoa(s)] as const
  }))
  return Object.fromEntries(pares) as Fuentes
}

export function crearPDF(r: Reporte, fuentes: Fuentes): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  for (const [n, b64] of Object.entries(fuentes)) {
    doc.addFileToVFS(`${n}.ttf`, b64)
    doc.addFont(`${n}.ttf`, n.startsWith('fig') ? 'Texto' : 'Titulos', n.endsWith('700') ? 'bold' : 'normal')
  }
  doc.setProperties({ title: `My Daily, ${r.espacio}: ${r.periodo}` })
  doc.setLanguage('es')
  const W = 612, H = 792, M = 44, ancho = W - 2 * M, PISO = H - 56
  let y = 0
  const letra = (f: 'Texto' | 'Titulos', peso: 'normal' | 'bold', t: number, c = '#000000') => { doc.setFont(f, peso); doc.setFontSize(t); doc.setTextColor(c) }
  const partir = (s: string, w: number): string[] => doc.splitTextToSize(s, w)
  const caber = (alto: number) => { if (y + alto > PISO) { doc.addPage(); y = M } }

  // Encabezado
  letra('Titulos', 'normal', 20, '#ffffff')
  const per = partir(`${r.espacio} · ${r.periodo}`, ancho)
  const altoCab = 92 + per.length * 22
  doc.setFillColor(COLORES.frambuesa); doc.rect(0, 0, W, altoCab, 'F')
  letra('Titulos', 'bold', 46, '#ffffff'); doc.text('My Daily', M, 66)
  letra('Titulos', 'normal', 20, '#ffffff'); doc.text(per, M, 94)
  y = altoCab + 22

  // Totales
  const cajas: [string, string, ColorProyecto][] = [['Total', textoHoras(r.minutos), 'naranja'], ['Terminadas', String(r.listas), 'oliva'], ['En proceso', String(r.proceso), 'ocre']]
  const w = (ancho - 24) / 3
  cajas.forEach(([t, v, c], i) => {
    const x = M + i * (w + 12)
    doc.setFillColor(codigoDe(c)); doc.roundedRect(x, y, w, 72, 14, 14, 'F')
    letra('Texto', 'bold', 13, '#ffffff'); doc.text(t, x + 14, y + 24)
    letra('Titulos', 'bold', 27, '#ffffff'); doc.text(v, x + 14, y + 56)
  })
  y += 92
  if (r.sinHora) { letra('Texto', 'normal', 11); doc.text(`${r.sinHora === 1 ? 'Hay 1 actividad' : `Hay ${r.sinHora} actividades`} sin hora, que no ${r.sinHora === 1 ? 'suma' : 'suman'} en el total.`, M, y + 4); y += 20 }

  const titulo = (t: string, extra: number) => { caber(40 + extra); letra('Titulos', 'bold', 24); doc.text(t, M, y + 24); y += 40 }

  titulo('Horas por proyecto', 24)
  const mayor = Math.max(1, ...r.proyectos.map((p) => p.minutos))
  for (const p of r.proyectos) {
    letra('Texto', 'bold', 12)
    const n = partir(p.nombre, 130), alto = Math.max(24, n.length * 15 + 9)
    caber(alto)
    letra('Texto', 'bold', 12); doc.text(n, M, y + 13)
    const hueco = p.color === 'ninguno'
    if (hueco) doc.setDrawColor(codigoDe('lavanda')); else doc.setFillColor(codigoDe(p.color))
    doc.roundedRect(M + 142, y + 3, Math.max(12, (p.minutos / mayor) * (ancho - 142 - 86)), 12, 6, 6, hueco ? 'S' : 'F')
    letra('Texto', 'normal', 12); doc.text(textoHoras(p.minutos), W - M, y + 13, { align: 'right' })
    y += alto
  }
  y += 18

  const lista = (nombre: string, grupos: Grupo[]) => {
    titulo(nombre, 60)
    if (!grupos.length) { letra('Texto', 'normal', 12); doc.text('Nada en este periodo.', M, y + 10); y += 32; return }
    for (const g of grupos) {
      g.items.forEach((it, i) => {
        letra('Texto', 'bold', 12); const t = partir(it.titulo, ancho - 112)
        letra('Texto', 'normal', 11); const nota = it.nota ? it.nota.split('\n').flatMap((l) => partir(l || ' ', ancho - 16)) : []
        const cabeza = i === 0 ? 34 : 0, fijo = cabeza + t.length * 15 + 8
        const completo = fijo + nota.length * 14 + 6
        // El bloque va entero; solo una nota más larga que una página se reparte.
        caber(completo <= PISO - M ? completo : fijo + 28)
        if (i === 0) {
          const hueco = g.color === 'ninguno'
          if (hueco) doc.setDrawColor(codigoDe('lavanda')); else doc.setFillColor(codigoDe(g.color))
          doc.roundedRect(M, y, ancho, 24, 12, 12, hueco ? 'S' : 'F')
          letra('Texto', 'bold', 12, hueco ? '#000000' : letraSobre(codigoDe(g.color))); doc.text(partir(g.proyecto, ancho - 30)[0], M + 14, y + 16)
          y += cabeza
        }
        letra('Texto', 'bold', 12); doc.text(t, M + 14, y + 10)
        letra('Texto', 'normal', 11); doc.text(it.detalle, W - M, y + 10, { align: 'right' })
        y += t.length * 15
        for (const l of nota) { if (y + 14 > PISO) { doc.addPage(); y = M; letra('Texto', 'normal', 11) } doc.text(l, M + 14, y + 10); y += 14 }
        y += 6
        if (i < g.items.length - 1) { doc.setDrawColor(COLORES.lavanda); doc.setLineWidth(1); doc.line(M + 14, y, W - M, y); y += 8 }
      })
      y += 10
    }
    y += 12
  }
  lista('Terminado', r.terminado)
  lista('En proceso', r.enProceso)

  const total = doc.getNumberOfPages()
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    letra('Texto', 'normal', 10)
    doc.text('My Daily', M, H - 28); doc.text(`Página ${i} de ${total}`, W - M, H - 28, { align: 'right' })
  }
  return doc
}
