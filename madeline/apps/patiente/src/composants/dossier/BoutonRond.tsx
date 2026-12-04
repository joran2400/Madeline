/** Bouton rond 44 × 44 avec tracé SVG de la maquette (`.ib`), couleurs personnalisables. */
import { Pressable, type PressableProps } from 'react-native';
import { cibleTactile, couleurs, ombres, rayons } from '@madeline/commun';
import { Icone } from '@/composants/Icone';

export const TRACES = {
  retour: 'M15 5l-7 7 7 7',
  suivant: 'M9 5l7 7-7 7',
  fermer: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  document: 'M6 3h8l5 5v13H6zM14 3v5h5',
  chevronBas: 'M6 9l6 6 6-6',
} as const;

type Props = Omit<PressableProps, 'style' | 'children'> & {
  d: string;
  libelleAccessible: string;
  fond?: string;
  couleur?: string;
  ombre?: boolean;
};

export function BoutonRond({ d, libelleAccessible, fond = couleurs.blanc, couleur = couleurs.prune, ombre = true, ...rest }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelleAccessible}
      {...rest}
      style={({ pressed }) => ({
        width: cibleTactile,
        height: cibleTactile,
        borderRadius: rayons.pilule,
        backgroundColor: fond,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: ombre ? ombres.boutonIcone : undefined,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icone d={d} couleur={couleur} />
    </Pressable>
  );
}
