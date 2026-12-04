import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { couleurs, ombres, rayons } from '@madeline/commun';
import { Icone, type NomIcone } from './Icone';
import { Texte } from './typo';

/** Les cinq onglets principaux de la maquette, dans l'ordre. `route` = nom du fichier dans app/(onglets). */
const ONGLETS: { route: string; libelle: string; icone: NomIcone }[] = [
  { route: 'index', libelle: 'Accueil', icone: 'accueil' },
  { route: 'planning', libelle: 'Planning', icone: 'planning' },
  { route: 'dossier', libelle: 'Dossier', icone: 'dossier' },
  { route: 'bebe', libelle: 'Bébé', icone: 'bebe' },
  { route: 'ressources', libelle: 'Ressources', icone: 'ressources' },
];

/**
 * Barre d'onglets personnalisée (maquette : fond blanc, coins hauts arrondis,
 * onglet actif sur fond rose poudré). Les écrans secondaires (diabète, médicaments…)
 * n'ont aucun onglet actif.
 */
export function BarreOnglets({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routeActive = state.routes[state.index]?.name;

  return (
    <View
      role="tablist"
      aria-label="Navigation principale"
      style={{
        flexDirection: 'row',
        gap: 4,
        paddingTop: 8,
        paddingHorizontal: 10,
        paddingBottom: 16 + insets.bottom,
        backgroundColor: couleurs.blanc,
        borderTopLeftRadius: rayons.xl,
        borderTopRightRadius: rayons.xl,
        boxShadow: ombres.barreOnglets,
      }}
    >
      {ONGLETS.map((o) => {
        const actif = o.route === routeActive;
        const couleur = actif ? couleurs.rose : couleurs.mauve;
        return (
          <Pressable
            key={o.route}
            role="tab"
            aria-selected={actif}
            onPress={() => {
              const route = state.routes.find((r) => r.name === o.route);
              if (route && !actif) navigateToTab(route.key);
            }}
            style={{
              flex: 1,
              minHeight: 52,
              borderRadius: rayons.m,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: actif ? couleurs.rosePoudre : 'transparent',
            }}
          >
            <Icone nom={o.icone} taille={22} couleur={couleur} />
            <Texte graisse={800} taille={11} couleur={couleur}>
              {o.libelle}
            </Texte>
          </Pressable>
        );
      })}
    </View>
  );
}
