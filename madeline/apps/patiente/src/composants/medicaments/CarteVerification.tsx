/**
 * Vérification de l'IA pharmaceutique (maquette Medicaments.dc.html) : texte patiente, et sur demande
 * la source, le niveau de preuve, la date de mise à jour et la conclusion du pharmacien.
 * Aucune conclusion n'est affichée tant que le pharmacien ne l'a pas validée.
 */
import { Linking, View } from 'react-native';
import { couleurs, jourMois, rayons, URL_CRAT, type MedicamentsVerification } from '@madeline/commun';
import { Bouton, Carte, Puce } from '../elements';
import { Texte } from '../typo';

export function CarteVerification({ v, ouverte, surBascule }: { v: MedicamentsVerification; ouverte: boolean; surBascule: () => void }) {
  const validee = v.statut === 'validee';
  const conclusion =
    validee && v.conclusion
      ? `${v.conclusion.replace(/\.$/, '')} — validé${v.valideLe ? ` le ${jourMois(v.valideLe)}` : ''}${v.validePar ? ` par ${v.validePar}` : ''}`
      :"En attente de l'avis de votre pharmacien";
  const lignes: [string, string][] = [
    ['Source', v.source],
    ['Niveau de preuve', v.niveauPreuve],
    ['Mise à jour', v.miseAJour],
    ['Conclusion', conclusion],
  ];

  return (
    <Carte style={{ gap: 10, boxShadow: `0px 0px 0px 1.5px ${validee ? '#BFE3D8' : '#F6D9B0'}` }}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Puce statut={validee ? 'valide' : 'alerte'} libelle={validee ? 'Validé par votre pharmacien' : 'À vérifier par un professionnel'} />
        <Puce statut="info" libelle={v.type} />
      </View>
      <Texte graisse={800} taille={15} hauteurLigne={20}>
        {v.titre}
      </Texte>
      <Texte taille={13} hauteurLigne={19} couleur={couleurs.mauve}>
        {v.texte}
      </Texte>
      {ouverte && (
        <View style={{ backgroundColor: '#FFF8FA', borderRadius: rayons.s, padding: 12, gap: 4 }}>
          {lignes.map(([cle, valeur]) => (
            <View key={cle} style={{ flexDirection: 'row', gap: 10 }}>
              <Texte graisse={700} taille={12.5} hauteurLigne={17} couleur={couleurs.mauve} style={{ width: 112 }}>
                {cle}
              </Texte>
              <Texte graisse={700} taille={12.5} hauteurLigne={17} style={{ flex: 1 }}>
                {valeur}
              </Texte>
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Bouton
          variante="contour"
          libelle={ouverte ? 'Masquer les sources' : 'Voir sources et niveau de preuve'}
          aria-expanded={ouverte}
          onPress={surBascule}
        />
        <Bouton variante="secondaire" libelle="Fiche CRAT" accessibilityRole="link" onPress={() => Linking.openURL(URL_CRAT)} />
      </View>
    </Carte>
  );
}
