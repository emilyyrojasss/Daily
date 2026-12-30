import { Palomita } from './Icono.tsx'
import { NOMBRES_TONO, TONOS } from '../../supabase/functions/_shared/tipos.ts'
import { codigoDe, leerCodigo, letraSobre } from '../lib/color.ts'

/** Los tonos de la paleta o un código propio. Trabaja con el texto del código, aunque esté a medias. */
export function CampoColor({ codigo, alCambiar }: { codigo: string; alCambiar: (c: string) => void }) {
  const color = leerCodigo(codigo), elegido = color && codigoDe(color)
  return (
    <>
      <fieldset><legend>Color</legend><div className="opciones tonos">
        {NOMBRES_TONO.map((t) => <label key={t} className="opcion color" title={t.replace('-', ' ')}><input type="radio" name="color" aria-label={t.replace('-', ' ')} checked={elegido === TONOS[t]} onChange={() => alCambiar(TONOS[t])} /><span style={{ background: TONOS[t], color: letraSobre(TONOS[t]) }}>{elegido === TONOS[t] && <Palomita t={18} sola />}</span></label>)}
      </div></fieldset>
      <div className="codigo-color">
        <input type="color" aria-label="Escoger otro color" title="Escoger otro color" value={(elegido ?? '#000000').toLowerCase()} onChange={(e) => alCambiar(e.target.value.toUpperCase())} />
        <label className="campo"><span>Código de color</span><input maxLength={9} spellCheck={false} autoComplete="off" autoCapitalize="characters" placeholder="#1A73E8" value={codigo} onChange={(e) => alCambiar(e.target.value)} /></label>
      </div>
    </>
  )
}
