/**
 * Planning de grossesse (module 1) — maquette : maquette/ecrans/Planning.dc.html
 * Données : GET /patiente/planning. Le trimestre courant et le terme sont recalculés chaque jour depuis la DPA.
 * Les propositions de l'IA d'organisation ne modifient jamais le calendrier prescrit.
 */
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { apiPlanning, couleurs, type DemandeRdvPlanning, type EtapePlanning, type Planning, type PreferencesNotifications, type SuggestionIA } from '@madeline/commun';
import { BoutonIcone } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Texte, Titre } from '@/composants/typo';
import { CarteDpa } from '@/composants/planning/CarteDpa';
import { CarteSuggestions } from '@/composants/planning/CarteSuggestions';
import { FeuilleRendezVous } from '@/composants/planning/FeuilleRendezVous';
import { ListeEtapes } from '@/composants/planning/ListeEtapes';
import { Rappels } from '@/composants/planning/Rappels';
import { useDonnees } from '@/donnees/useDonnees';

export default function EcranPlanning() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger, muter } = useDonnees(apiPlanning.lire);
  const [trimestre, setTrimestre] = useState<1 | 2 | 3 | null>(null);
  const [reservation, setReservation] = useState<EtapePlanning | null>(null);

  // Trimestre affiché par défaut : le trimestre en cours.
  useEffect(() => {
    if (donnees && trimestre === null) setTrimestre(donnees.trimestreCourant);
  }, [donnees, trimestre]);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  const modifier = (f: (p: Planning) => Planning) => muter((p) => (p ? f(p) : p));

  /** Mise à jour optimiste du statut d'une proposition, annulée si l'enregistrement échoue. */
  const traiterSuggestion = (s: SuggestionIA, statut: 'acceptee' | 'ignoree') => {
    const changer = (st: SuggestionIA['statut']) =>
      modifier((p) => ({ ...p, suggestions: p.suggestions.map((x) => (x.id === s.id ? { ...x, statut: st } : x)) }));
    changer(statut);
    (statut === 'acceptee' ? apiPlanning.accepterSuggestion(s.id) : apiPlanning.ignorerSuggestion(s.id)).catch(() => changer('en_attente'));
  };

  const basculerPreference = (cle: keyof PreferencesNotifications) => {
    const valeur = !donnees.preferences[cle];
    const changer = (v: boolean) => modifier((p) => ({ ...p, preferences: { ...p.preferences, [cle]: v } }));
    changer(valeur);
    apiPlanning.modifierPreferences({ [cle]: valeur }).catch(() => changer(!valeur));
  };

  const demandeEnvoyee = (etapeId: string, demande: DemandeRdvPlanning) =>
    modifier((p) => ({ ...p, etapes: p.etapes.map((e) => (e.id === etapeId ? { ...e, demande } : e)) }));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonIcone icone="chevronGauche" libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
              MODULE 1
            </Texte>
            <Titre taille={24} hauteurLigne={30}>
              Mon planning
            </Titre>
          </View>
        </View>

        <CarteDpa dpa={donnees.dpa} />

        {donnees.suggestions.length > 0 && (
          <CarteSuggestions
            suggestions={donnees.suggestions}
            contexte={donnees.contexteIA}
            surAccepter={(s) => traiterSuggestion(s, 'acceptee')}
            surIgnorer={(s) => traiterSuggestion(s, 'ignoree')}
          />
        )}

        <ListeEtapes
          etapes={donnees.etapes}
          dpa={donnees.dpa}
          trimestre={trimestre ?? donnees.trimestreCourant}
          surTrimestre={setTrimestre}
          surReserver={setReservation}
        />

        <Rappels preferences={donnees.preferences} surBasculer={basculerPreference} />
      </ScrollView>

      <FeuilleRendezVous etape={reservation} surFermer={() => setReservation(null)} surEnvoyee={demandeEnvoyee} />
    </SafeAreaView>
  );
}
