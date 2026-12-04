import { ActivityIndicator, View } from 'react-native';
import { couleurs } from '@madeline/commun';
import { Bouton, Carte } from './elements';
import { Texte } from './typo';

/** Indicateur de chargement plein écran. */
export function Chargement() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: couleurs.blush }}>
      <ActivityIndicator color={couleurs.rose} size="large" accessibilityLabel="Chargement" />
    </View>
  );
}

/** Erreur de chargement avec bouton « Réessayer ». */
export function ErreurChargement({ message, surReessayer }: { message: string; surReessayer: () => void }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: couleurs.blush }}>
      <Carte style={{ gap: 12 }}>
        <Texte graisse={800} taille={15}>
          Impossible de charger les données
        </Texte>
        <Texte taille={13} hauteurLigne={19} couleur={couleurs.mauve}>
          {message}. Vérifiez que le serveur Madeline est démarré (npm run api).
        </Texte>
        <Bouton libelle="Réessayer" onPress={surReessayer} />
      </Carte>
    </View>
  );
}
