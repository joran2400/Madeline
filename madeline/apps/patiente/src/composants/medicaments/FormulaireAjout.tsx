/**
 * Ajout d'un médicament ou complément pris sans ordonnance (bouton « + » de la maquette).
 * Rien n'est déduit automatiquement : l'information grossesse / allaitement reste à vérifier avec le pharmacien.
 */
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { apiMedicaments, couleurs, rayons, statuts } from '@madeline/commun';
import { Bouton, Carte } from '../elements';
import { polices, Texte, Titre } from '../typo';

const styleChamp = {
  borderWidth: 1.5,
  borderColor: couleurs.bordure,
  borderRadius: rayons.m,
  paddingHorizontal: 14,
  minHeight: 48,
  fontFamily: polices.nunito700,
  fontSize: 15,
  color: couleurs.prune,
  backgroundColor: couleurs.blanc,
};

export function FormulaireAjout({ surAjoute, surAnnuler }: { surAjoute: () => void; surAnnuler: () => void }) {
  const [nom, setNom] = useState('');
  const [posologie, setPosologie] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const ajouter = async () => {
    if (nom.trim().length < 2) {
      setErreur('Indiquez le nom du médicament ou du complément.');
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      await apiMedicaments.ajouter(nom.trim(), posologie.trim());
      surAjoute();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Ajout impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Carte style={{ gap: 10 }}>
      <Titre>Ajouter un médicament ou un complément</Titre>
      <TextInput accessibilityLabel="Nom du médicament ou du complément" placeholder="Nom (ex. magnésium)" placeholderTextColor="#B9A3AF" value={nom} onChangeText={setNom} style={styleChamp} autoFocus />
      <TextInput accessibilityLabel="Comment vous le prenez" placeholder="Comment vous le prenez (ex. si besoin)" placeholderTextColor="#B9A3AF" value={posologie} onChangeText={setPosologie} style={styleChamp} />
      <Texte taille={12} hauteurLigne={17} couleur={couleurs.mauveFonce} style={{ backgroundColor: couleurs.fondNote, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
        Il apparaîtra comme automédication, à vérifier avec votre pharmacien. Ne modifiez pas un traitement prescrit sans avis.
      </Texte>
      {erreur && (
        <Texte graisse={700} taille={12} couleur={statuts.prescrit.texte}>
          {erreur}
        </Texte>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Bouton variante="contour" libelle="Annuler" onPress={surAnnuler} style={{ flex: 1 }} />
        <Bouton libelle="Ajouter" onPress={ajouter} disabled={envoi} style={{ flex: 1 }} />
      </View>
    </Carte>
  );
}
