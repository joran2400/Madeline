/** Icônes à trait (24 × 24) des maquettes pro. Passer le tracé `d` repris de la maquette. */
export const icones = {
  vue: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  calendrier: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  coeur: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  document: 'M6 3h8l5 5v13H6zM14 3v5h5',
  documentLignes: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6',
  bulle: 'M4 5h16v11H9l-5 4z',
  telephone: 'M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z',
  envoi: 'M4 12l16-8-6 16-3-7z',
  personne: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  triangle: 'M12 3l10 18H2zM12 10v5M12 18v.01',
  bouclier: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  goutte: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  flacon: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
  gelule: 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 7l7 7',
  cadenas: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  qrcode: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2',
  sortie: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  etincelle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  livre: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
} as const;

export type NomIcone = keyof typeof icones;

export function Icone({ nom, d, taille = 20, className = 'i', epaisseur }: { nom?: NomIcone; d?: string; taille?: number; className?: string; epaisseur?: number }) {
  return (
    <svg className={className} width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true" style={epaisseur ? { strokeWidth: epaisseur } : undefined}>
      <path d={d ?? (nom ? icones[nom] : '')} />
    </svg>
  );
}

/** Étoile des étiquettes IA. */
export function EtincelleIA({ taille = 13 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </svg>
  );
}
