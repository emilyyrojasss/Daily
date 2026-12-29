const TRAZOS = {
  inicio: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
  calendario: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5',
  pendientes: 'M3 6l2 2 3-4M3 14l2 2 3-4M12 6h9M12 14h9M12 20h9M4 21h2',
  proyectos: 'M3 5h6l2 3h10v12H3z',
  semanas: 'M4 21V11M10 21V4M16 21v-7M22 21H2',
  historial: 'M4 12a8 8 0 1 0 2.5-5.8M4 3v4h4M12 8v5l3 2',
  trabajo: 'M3 8h18v12H3zM8 8V4h8v4M3 13h18',
  u: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  personal: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  listo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  reporte: 'M6 2h9l4 4v16H6zM9 11h7M9 15h7M9 7h3',
  lados: 'M3 4h18v16H3zM9 4v16',
  campana: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  salir: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9',
} as const
export type NombreIcono = keyof typeof TRAZOS

export const Icono = ({ nombre, t = 22 }: { nombre: NombreIcono; t?: number }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAZOS[nombre]} /></svg>
)
