import type { ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { cibleTactile, couleurs, ombres, rayons, statuts, type Statut } from '@madeline/commun';
import { Icone, EtincelleIA, type NomIcone } from './Icone';
import { Texte } from './typo';

/** Carte blanche arrondie avec ombre douce. */
export function Carte({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[styleCarte, style]}>{children}</View>;
}

export const styleCarte: ViewStyle = {
  backgroundColor: couleurs.blanc,
  borderRadius: rayons.l,
  padding: 16,
  boxShadow: ombres.carte,
};

/** Puce de statut — toujours le même code couleur par statut. */
export function Puce({ statut, libelle, ia = false, centree = false }: { statut: Statut; libelle: string; ia?: boolean; centree?: boolean }) {
  const c = statuts[statut];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: centree ? 'center' : 'flex-start',
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: rayons.pilule,
        backgroundColor: c.fond,
      }}
    >
      {ia && <EtincelleIA couleur={c.texte} />}
      <Texte graisse={800} taille={11.5} hauteurLigne={16} couleur={c.texte} numberOfLines={1}>
        {libelle}
      </Texte>
    </View>
  );
}

/** Pastille carrée arrondie contenant une icône. */
export function PastilleIcone({ nom, fond, couleur }: { nom: NomIcone; fond: string; couleur: string }) {
  return (
    <View style={{ width: 40, height: 40, borderRadius: rayons.s, backgroundColor: fond, alignItems: 'center', justifyContent: 'center' }}>
      <Icone nom={nom} couleur={couleur} />
    </View>
  );
}

type VarianteBouton = 'principal' | 'secondaire' | 'contour';

const variantes: Record<VarianteBouton, { fond: string; texte: string; bordure?: string }> = {
  principal: { fond: couleurs.rose, texte: couleurs.blanc },
  secondaire: { fond: couleurs.rosePoudre, texte: statuts.prescrit.texte },
  contour: { fond: couleurs.blanc, texte: couleurs.prune, bordure: couleurs.bordure },
};

type PropsBouton = Omit<PressableProps, 'style' | 'children'> & {
  libelle: string;
  variante?: VarianteBouton;
  /** Couleurs personnalisées (ex. carte urgence sur fond prune). */
  fond?: string;
  couleurTexte?: string;
  style?: StyleProp<ViewStyle>;
};

/** Bouton pilule, hauteur minimale 44 px. */
export function Bouton({ libelle, variante = 'principal', fond, couleurTexte, style, ...rest }: PropsBouton) {
  const v = variantes[variante];
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        {
          minHeight: cibleTactile,
          paddingHorizontal: 18,
          borderRadius: rayons.pilule,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: fond ?? v.fond,
          borderWidth: v.bordure ? 1.5 : 0,
          borderColor: v.bordure,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Texte graisse={800} taille={14} couleur={couleurTexte ?? v.texte}>
        {libelle}
      </Texte>
    </Pressable>
  );
}

/** Bouton rond 44 × 44 avec icône (en-têtes). */
export function BoutonIcone({ icone, libelleAccessible, pastille = false, ...rest }: Omit<PressableProps, 'style' | 'children'> & { icone: NomIcone; libelleAccessible: string; pastille?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelleAccessible}
      {...rest}
      style={({ pressed }) => ({
        width: cibleTactile,
        height: cibleTactile,
        borderRadius: rayons.pilule,
        backgroundColor: couleurs.blanc,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: ombres.boutonIcone,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icone nom={icone} couleur={couleurs.prune} />
      {pastille && (
        <View
          style={{
            position: 'absolute',
            top: 9,
            right: 10,
            // 9 px + bordure de 2 px de chaque côté (box-sizing content-box dans la maquette)
            width: 13,
            height: 13,
            borderRadius: rayons.pilule,
            backgroundColor: couleurs.rose,
            borderWidth: 2,
            borderColor: couleurs.blanc,
          }}
        />
      )}
    </Pressable>
  );
}
