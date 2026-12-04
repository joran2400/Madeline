import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { couleurs } from '@madeline/commun';
import { Carte } from './elements';
import { Marque, Texte, Titre } from './typo';

/** Écran provisoire pour les modules pas encore réalisés. */
export function EcranAVenir({ module, titre, maquette }: { module?: string; titre: string; maquette: string }) {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }}>
        <View>
          {module ? (
            <Texte graisse={800} taille={12} couleur={couleurs.mauve} style={{ letterSpacing: 0.7 }}>
              {module}
            </Texte>
          ) : (
            <Marque />
          )}
          <Titre taille={28} hauteurLigne={34}>
            {titre}
          </Titre>
        </View>
        <Carte style={{ gap: 6 }}>
          <Texte graisse={800} taille={15}>
            Écran en préparation
          </Texte>
          <Texte taille={13} hauteurLigne={19} couleur={couleurs.mauve}>
            Il sera réalisé d'après la maquette {maquette}.
          </Texte>
        </Carte>
      </ScrollView>
    </SafeAreaView>
  );
}
