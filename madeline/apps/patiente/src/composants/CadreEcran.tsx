import type { ReactNode } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { couleurs, ecranReference } from '@madeline/commun';

/**
 * Sur un navigateur de bureau, affiche l'application dans un cadre 390 × 844
 * (écran de référence de la maquette) pour faciliter la comparaison.
 * Sur téléphone (natif ou web mobile), l'application occupe tout l'écran.
 */
export function CadreEcran({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const cadre = Platform.OS === 'web' && width > ecranReference.largeur + 40;

  if (!cadre) return <View style={{ flex: 1, backgroundColor: couleurs.blush }}>{children}</View>;

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EDE3E8' }}>
      <View
        style={{
          width: ecranReference.largeur,
          height: Math.min(ecranReference.hauteur, height - 32),
          backgroundColor: couleurs.blush,
          borderRadius: 32,
          overflow: 'hidden',
          boxShadow: '0px 20px 60px rgba(61,31,51,0.18)',
        }}
      >
        {children}
      </View>
    </View>
  );
}
