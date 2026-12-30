const c = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

/** Íconos rellenos: primero la figura (lo que queda adentro de otra se recorta) y después, si hace falta, un trazo grueso. */
const FIGURAS = {
  inicio: ['M12 2.8L2.2 11.2H5V21h5v-6h4v6h5v-9.8h2.8z'],
  calendario: ['M4 5.5h16V9H4zM4 11.6h16V20.5H4z', 'M8 3v3M16 3v3'],
  pendientes: [`${c(5, 5.5, 1.9)}${c(5, 12, 1.9)}${c(5, 18.5, 1.9)}M10.5 4.6h10v1.8h-10zM10.5 11.1h10v1.8h-10zM10.5 17.6h10v1.8h-10z`],
  proyectos: ['M3 5h6.5l2.2 2.8H21V19.5H3z'],
  historial: [`${c(12, 12, 9.3)}M10.7 6.2h2.6v5l3.6 2.1-1.3 2.3-4.9-2.9z`],
  trabajo: ['M3 8h18v4.2H3zM3 14.8h6.8v1.9h4.4v-1.9H21V20.3H3z', 'M8.5 7.5V4.5h7v3'],
  u: ['M12 4.2L1.8 9 12 13.8 22.2 9zM6 13.6l6 2.8 6-2.8v3.6c-3 2.6-9 2.6-12 0z', 'M21.6 10v5.5'],
  personal: ['M12 20.5s-9-5.4-9-11.7A4.9 4.9 0 0 1 12 6.2 4.9 4.9 0 0 1 21 8.8c0 6.3-9 11.7-9 11.7z'],
  libro: ['M10.9 6.2C9 4.8 6 4.2 2.7 4.2v14c3.3 0 6.3.6 8.2 2zM13.1 6.2c1.9-1.4 4.9-2 8.2-2v14c-3.3 0-6.3.6-8.2 2z'],
  estrella: ['M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z'],
  casa: ['M12 2.8L2.2 11.2H5V21h14v-9.8h2.8zM9.5 12h5v5h-5z'],
  camara: [`M3 7h5l2-3h4l2 3h5v13H3z${c(12, 13.2, 4.5)}${c(12, 13.2, 2)}`],
  dinero: [`M2.5 6h19v12h-19z${c(12, 12, 3.3)}${c(5.8, 12, 1.2)}${c(18.2, 12, 1.2)}`],
  listo: [`${c(12, 12, 9.3)}M6.6 12.3l1.9-1.9 2.6 2.6 4.7-5 2 1.9-6.7 7.1z`],
  microfono: ['M12 2.5a3.2 3.2 0 0 0-3.2 3.2V11a3.2 3.2 0 0 0 6.4 0V5.7A3.2 3.2 0 0 0 12 2.5z', 'M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6'],
  parar: ['M7 7h10v10H7z'],
  editar: ['M3.5 20.5l1-4.8L13.8 6.4l3.8 3.8-9.3 9.3zM15.7 4.5l1.1-1.1a1.2 1.2 0 0 1 1.7 0l2.1 2.1a1.2 1.2 0 0 1 0 1.7l-1.1 1.1z'],
  ir: ['', 'M7 17L17 7M8 7h9v9'],
  reporte: ['M5 2.5h9.5L19 7v14.5H5zM8.3 9.8h7.4v2.4H8.3zM8.3 14.8h7.4v2.4H8.3z'],
  campana: ['M4.8 17.3c1.4-1.3 1.7-2.6 1.7-6.5a5.5 5.5 0 0 1 11 0c0 3.9.3 5.2 1.7 6.5zM9.7 20h4.6a2.3 1.8 0 0 1-4.6 0z', 'M12 3.5v1'],
  empezar: ['M8 5l11 7-11 7z'],
  chat: [`M4 4h16v12.5h-8l-5 4v-4H4z${c(8, 10.2, 1.5)}${c(12, 10.2, 1.5)}${c(16, 10.2, 1.5)}`],
  salir: ['M4 3.5h7.5v17H4z', 'M15 12h6M18.5 8.5L22 12l-3.5 3.5'],
} as const satisfies Record<string, readonly [string, string?]>
export type NombreIcono = keyof typeof FIGURAS

export function Icono({ nombre, t = 22 }: { nombre: NombreIcono; t?: number }) {
  const [figura, trazo] = FIGURAS[nombre] as readonly [string, string?]
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {figura && <path d={figura} fill="currentColor" fillRule="evenodd" />}
      {trazo && <path d={trazo} fill="none" strokeWidth="2.2" />}
    </svg>
  )
}

const PALOMITA = 'M8.31 11.46L10.63 13.71L15.72 8.03A1.45 1.45 0 0 1 17.88 9.97L11.78 16.77A1.45 1.45 0 0 1 9.69 16.84L6.29 13.54A1.45 1.45 0 0 1 8.31 11.46z'
/** Lo hecho: un círculo relleno con la palomita recortada, que deja ver el color de atrás. `sola` es sin círculo. */
export const Palomita = ({ t, sola }: { t: number; sola?: boolean }) => (
  <svg className="palomita" width={t} height={t} viewBox={sola ? '5 5 14 14' : '0 0 24 24'} aria-hidden="true"><path d={sola ? PALOMITA : c(12, 12, 12) + PALOMITA} fill="currentColor" fillRule="evenodd" /></svg>
)
