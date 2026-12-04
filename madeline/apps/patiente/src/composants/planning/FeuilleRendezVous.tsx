/**
 * Feuille « Prendre rendez-vous » : trois créneaux proposés d'après la fenêtre de l'étape.
 * La demande est envoyée au cabinet ; le rendez-vous n'est ajouté qu'après sa confirmation.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { apiPlanning, cibleTactile, couleurs, ombres, rayons, statuts, type CreneauPlanning, type DemandeRdvPlanning, type EtapePlanning } from '@madeline/commun';
import { Bouton, Puce } from '@/composants/elements';
import { Icone } from '@/composants/Icone';
import { Texte, Titre } from '@/composants/typo';
import { libelleCreneau } from './format';

type Props = {
  etape: EtapePlanning | null;
  surFermer: () => void;
  surEnvoyee: (etapeId: string, demande: DemandeRdvPlanning) => void;
};

export function FeuilleRendezVous({ etape, surFermer, surEnvoyee }: Props) {
  const [creneaux, setCreneaux] = useState<CreneauPlanning[] | null>(null);
  const [choix, setChoix] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!etape) return;
    setCreneaux(null);
    setChoix(0);
    setMessage(null);
    setErreur(null);
    let actif = true;
    apiPlanning
      .creneaux(etape.id)
      .then((r) => actif && setCreneaux(r.creneaux))
      .catch((e: Error) => actif && setErreur(e.message));
    return () => {
      actif = false;
    };
  }, [etape]);

  const envoyer = async () => {
    if (!etape || !creneaux) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await apiPlanning.demanderRdv(etape.id, creneaux[choix]);
      setMessage(r.message);
      surEnvoyee(etape.id, r.demande);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Envoi impossible');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Modal visible={!!etape} transparent animationType="fade" onRequestClose={surFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(61,31,51,0.38)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Fermer" style={{ flex: 1 }} onPress={surFermer} />
        <View
          role="dialog"
          aria-label="Prendre rendez-vous"
          style={{ backgroundColor: couleurs.blush, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 12 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Titre>Prendre rendez-vous</Titre>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fermer"
              onPress={surFermer}
              style={{ width: cibleTactile, height: cibleTactile, borderRadius: rayons.pilule, backgroundColor: couleurs.blanc, alignItems: 'center', justifyContent: 'center', boxShadow: ombres.boutonIcone }}
            >
              <Icone d="M6 6l12 12M18 6L6 18" couleur={couleurs.prune} />
            </Pressable>
          </View>
          <Texte graisse={800} taille={15}>
            {etape?.titre}
          </Texte>
          <Puce statut="ia" libelle="Créneaux proposés selon votre planning" />
          {!creneaux && !erreur && <ActivityIndicator color={couleurs.rose} accessibilityLabel="Chargement des créneaux" />}
          {creneaux?.map((c, i) => {
            const actif = i === choix;
            return (
              <Pressable
                key={c.creneau}
                role="radio"
                aria-checked={actif}
                accessibilityLabel={`${libelleCreneau(c.creneau)}, ${c.lieu}`}
                onPress={() => {
                  setChoix(i);
                  setMessage(null);
                }}
                style={{
                  minHeight: 52,
                  borderRadius: rayons.m,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  backgroundColor: actif ? couleurs.rose : couleurs.blanc,
                  borderWidth: 1.5,
                  borderColor: actif ? couleurs.rose : couleurs.bordure,
                }}
              >
                <Texte graisse={800} taille={14} couleur={actif ? couleurs.blanc : couleurs.prune}>
                  {libelleCreneau(c.creneau)}
                </Texte>
                <Texte graisse={800} taille={12} couleur={actif ? couleurs.blanc : couleurs.prune}>
                  {c.lieu}
                </Texte>
              </Pressable>
            );
          })}
          {message && (
            <Texte
              graisse={700}
              taille={12}
              hauteurLigne={17}
              couleur={statuts.valide.texte}
              accessibilityLiveRegion="polite"
              style={{ backgroundColor: statuts.valide.fond, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}
            >
              {message}
            </Texte>
          )}
          {erreur && (
            <Texte graisse={700} taille={12} hauteurLigne={17} couleur={statuts.alerte.texte} style={{ backgroundColor: statuts.alerte.fond, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
              {erreur}
            </Texte>
          )}
          <Bouton libelle="Envoyer la demande" onPress={envoyer} disabled={!creneaux || envoi} />
        </View>
      </View>
    </Modal>
  );
}
