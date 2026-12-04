/**
 * Mon bébé (module 3) — maquette : maquette/ecrans/Bebe.dc.html
 * Données : GET /patiente/bebe. Uniquement les mesures validées des comptes rendus et les courbes de référence ;
 * aucune estimation n'est calculée à partir d'une image. Le repère « auj. » suit le terme du jour.
 */
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { apiBebe, couleurs } from '@madeline/commun';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Texte, Titre } from '@/composants/typo';
import { BoutonRond, TRACES } from '@/composants/dossier/BoutonRond';
import { CourbeCroissance } from '@/composants/bebe/CourbeCroissance';
import { CarrouselEchos, ComprendreCompteRendu, Estimations, Historique } from '@/composants/bebe/Sections';
import { useDonnees } from '@/donnees/useDonnees';

export default function Bebe() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger } = useDonnees(apiBebe.lire);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonRond d={TRACES.retour} libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
              MODULE 3
            </Texte>
            <Titre taille={24} hauteurLigne={30}>
              Mon bébé
            </Titre>
          </View>
        </View>
        <CarrouselEchos images={donnees.images} />
        <Estimations estimations={donnees.estimations} prochaineEcho={donnees.prochaineEcho} />
        <CourbeCroissance mesures={donnees.mesures} dpa={donnees.dpa} />
        <Historique mesures={donnees.mesures} prochaineEcho={donnees.prochaineEcho} dpa={donnees.dpa} />
        <ComprendreCompteRendu />
      </ScrollView>
    </SafeAreaView>
  );
}
