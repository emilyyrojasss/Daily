// Genera los íconos. Usa Google Chrome: npm run iconos
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const svg = (radio, escala = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${radio}" fill="#B12556"/><g transform="translate(256 256) scale(${escala})"><circle r="150" fill="#fff"/><path d="M-66 4l44 46 90-94" fill="none" stroke="#B12556" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
writeFileSync('public/icono.svg', svg(112))
const navegador = await chromium.launch({ channel: 'chrome' })
const pagina = await navegador.newPage()
for (const [nombre, t, radio, escala] of [['icono-192', 192, 112, 1], ['icono-512', 512, 112, 1], ['icono-maskable-512', 512, 0, 0.9], ['apple-touch-icon', 180, 0, 1]]) {
  await pagina.setViewportSize({ width: t, height: t })
  await pagina.setContent(`<style>*{margin:0}svg{display:block;width:${t}px}</style>${svg(radio, escala)}`)
  await pagina.screenshot({ path: `public/${nombre}.png`, omitBackground: true })
}
await navegador.close()
