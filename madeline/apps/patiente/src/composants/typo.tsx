import { Text, type TextProps, type TextStyle } from 'react-native';
import { couleurs } from '@madeline/commun';

/**
 * En React Native, chaque graisse correspond à un fichier de police distinct :
 * on choisit donc la famille plutôt que fontWeight.
 */
export const polices = {
  nunito400: 'Nunito_400Regular',
  nunito600: 'Nunito_600SemiBold',
  nunito700: 'Nunito_700Bold',
  nunito800: 'Nunito_800ExtraBold',
  playfair700: 'PlayfairDisplay_700Bold',
  playfairItalique500: 'PlayfairDisplay_500Medium_Italic',
} as const;

type Graisse = 400 | 600 | 700 | 800;

type Props = TextProps & {
  graisse?: Graisse;
  taille?: number;
  hauteurLigne?: number;
  couleur?: string;
};

/** Texte courant (Nunito). */
export function Texte({ graisse = 600, taille = 14, hauteurLigne, couleur = couleurs.prune, style, ...rest }: Props) {
  const base: TextStyle = {
    fontFamily: polices[`nunito${graisse}`],
    fontSize: taille,
    lineHeight: hauteurLigne,
    color: couleur,
  };
  return <Text {...rest} style={[base, style]} />;
}

/** Titre (Playfair Display 700). Titre de section par défaut : 20 px. */
export function Titre({ taille = 20, hauteurLigne, couleur = couleurs.prune, style, ...rest }: Omit<Props, 'graisse'>) {
  return (
    <Text
      accessibilityRole="header"
      {...rest}
      style={[{ fontFamily: polices.playfair700, fontSize: taille, lineHeight: hauteurLigne, color: couleur }, style]}
    />
  );
}

/** Marque « Madeline » en Playfair italique. */
export function Marque({ taille = 16, style, ...rest }: Omit<Props, 'graisse' | 'couleur'>) {
  return (
    <Text {...rest} style={[{ fontFamily: polices.playfairItalique500, fontSize: taille, color: couleurs.rose }, style]}>
      Madeline
    </Text>
  );
}
