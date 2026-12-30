import { useEffect, useRef, useState } from 'react'

interface Reconocedor { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const w = window as unknown as Record<string, unknown>
const Dictado = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Reconocedor) | undefined
export const hayDictado = !!Dictado

/** Pasa la voz a texto y lo agrega a lo que ya estaba escrito. */
export function useDictado(texto: string, poner: (t: string) => void, fallo: (m: string) => void) {
  const [oyendo, setOyendo] = useState(false), voz = useRef<Reconocedor | null>(null)
  useEffect(() => () => voz.current?.abort(), [])
  return {
    oyendo,
    parar: () => voz.current?.stop(),
    /** Corta sin esperar lo último que se oyó. */
    cortar: () => { const v = voz.current; voz.current = null; v?.abort() },
    dictar: () => {
      if (oyendo) { voz.current?.stop(); return }
      const v = new Dictado!(), base = texto ? `${texto.trimEnd()} ` : ''
      Object.assign(v, { lang: 'es-CR', continuous: true, interimResults: true })
      v.onresult = (e) => { if (voz.current === v) poner(base + Array.from(e.results, (r) => r[0].transcript.trim()).join(' ')) }
      v.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') fallo('El navegador no tiene permiso para usar el micrófono. Activalo en la configuración del sitio.'); else if (e.error !== 'no-speech' && e.error !== 'aborted') fallo('El dictado se cortó. Probá de nuevo o escribilo.') }
      v.onend = () => { if (voz.current === v) voz.current = null; setOyendo(false) }
      voz.current = v
      fallo('')
      try { v.start(); setOyendo(true) } catch { fallo('No se pudo empezar el dictado. Probá de nuevo.') }
    },
  }
}
