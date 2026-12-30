import { ESPACIOS_INICIALES, PLAN_VACIO } from '../supabase/functions/_shared/tipos.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { Datos } from '../supabase/functions/_shared/tipos.ts'
import { crearPDF } from '../src/lib/pdf.ts'
import { armarReporte, textoReporte } from '../src/lib/reporte.ts'

const f = (n: string) => readFileSync(`public/fuentes/${n}.ttf`).toString('base64')
const fuentes = { 'figtree-400': f('figtree-400'), 'figtree-700': f('figtree-700'), 'passion-one-400': f('passion-one-400'), 'passion-one-700': f('passion-one-700') }
const datos = (n: number, nota = 'Corrección y diseño: ¿ñandú, pingüino?'): Datos => ({
  proyectos: [{ id: 'p', espacio: 'trabajo', nombre: 'A3Sports', color: 'naranja', creado: '' }, { id: 'q', espacio: 'trabajo', nombre: 'Kiriux', color: 'baya', creado: '' }], pendientes: [], cronometro: null, horario: [], espacios: ESPACIOS_INICIALES, ...PLAN_VACIO,
  actividades: Array.from({ length: n }, (_, i) => ({ id: String(i), espacio: 'trabajo' as const, titulo: `Revisión ${i} de la grilla de publicaciones`, proyecto_id: i % 3 ? 'p' : null, fecha: `2026-12-${String(1 + (i % 28)).padStart(2, '0')}`, inicio: i % 5 ? '09:00' : null, fin: i % 5 ? '10:30' : null, nota: i % 2 ? nota : '', estado: i % 4 ? 'listo' : 'proceso', creado: String(i) })),
})

test('reporte: totales y texto', () => {
  const r = armarReporte(datos(10), 'mes', '2026-12-15', 'Trabajo')
  expect([r.minutos, r.listas, r.proceso, r.sinHora]).toEqual([720, 7, 3, 2])
  const t = textoReporte(r)
  expect(t).toContain('Diciembre 2026'); expect(t).toContain('Total: 12 h'); expect(t).toContain('- Kiriux: 0 h'); expect(t).toContain('¿ñandú, pingüino?')
  expect(textoReporte(armarReporte(datos(0), 'semana', '2027-01-01', 'Trabajo'))).toContain('28 de diciembre de 2026 al 3 de enero de 2027')
})

test('PDF: tamaño carta, varias páginas y notas larguísimas', () => {
  const doc = crearPDF(armarReporte(datos(60), 'mes', '2026-12-01', 'Trabajo'), fuentes)
  expect([doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight()]).toEqual([612, 792])
  expect(doc.getNumberOfPages()).toBeGreaterThan(2)
  if (process.env.VER_PDF) writeFileSync(process.env.VER_PDF, Buffer.from(doc.output('arraybuffer')))
  expect(crearPDF(armarReporte(datos(3, 'palabra '.repeat(600)), 'mes', '2026-12-01', 'Trabajo'), fuentes).getNumberOfPages()).toBeGreaterThan(1)
})
