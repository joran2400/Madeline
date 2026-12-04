import Svg, { Path } from 'react-native-svg';

/** Tracés des icônes de la maquette (traits 24 × 24). */
export const icones = {
  accueil: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  planning: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  dossier: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  bebe: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  ressources: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z',
  goutte: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  gelule: 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 7l7 7',
  qrcode: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2',
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  bulle: 'M4 5h16v11H9l-5 4z',
  chevronDroite: 'M9 5l7 7-7 7',
  chevronGauche: 'M15 5l-7 7 7 7',
  telephone: 'M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z',
  coche: 'M5 12l5 5 9-10',
} as const;

export type NomIcone = keyof typeof icones;

/** `nom` (icône du jeu ci-dessus) ou `d` (tracé SVG repris directement de la maquette). */
type Props = { nom?: NomIcone; d?: string; taille?: number; couleur: string; epaisseur?: number };

export function Icone({ nom, d, taille = 20, couleur, epaisseur = 1.8 }: Props) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path d={d ?? (nom ? icones[nom] : '')} stroke={couleur} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Étoile pleine utilisée dans les étiquettes IA. */
export function EtincelleIA({ couleur, taille = 14 }: { couleur: string; taille?: number }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 24 24" aria-hidden>
      <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill={couleur} />
    </Svg>
  );
}
