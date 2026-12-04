/**
 * Planning proposé par l'IA d'organisation : chaque proposition est étiquetée, sourcée et sans effet
 * sur le calendrier prescrit (elle s'ajoute à l'agenda personnel ou aux questions pour la consultation).
 */
import { View } from 'react-native';
import { couleurs, rayons, type SuggestionIA } from '@madeline/commun';
import { Bouton, Carte, Puce } from '@/composants/elements';
import { Texte } from '@/composants/typo';

type Props = {
  suggestions: SuggestionIA[];
  contexte: string[];
  surAccepter: (s: SuggestionIA) => void;
  surIgnorer: (s: SuggestionIA) => void;
};

export function CarteSuggestions({ suggestions, contexte, surAccepter, surIgnorer }: Props) {
  return (
    <Carte style={{ gap: 10, boxShadow: `0px 0px 0px 1.5px ${couleurs.bordureIA}` }}>
      <Puce statut="ia" libelle="Planning proposé par l'IA" ia />
      <Texte taille={13} hauteurLigne={19} couleur={couleurs.mauve}>
        D'après votre dossier{contexte.length ? ` (${contexte.join(', ')})` : ''} et les recommandations applicables :
      </Texte>
      {suggestions.map((s) => (
        <View key={s.id} style={{ backgroundColor: '#FBF8FE', borderRadius: rayons.m, padding: 12, gap: 8 }}>
          <Texte graisse={800} taille={14}>
            {s.titre}
          </Texte>
          <Texte taille={12} hauteurLigne={17} couleur={couleurs.mauve}>
            {s.explication}
          </Texte>
          <Texte taille={11} hauteurLigne={15} couleur={couleurs.mauve}>
            Source : {s.source}
          </Texte>
          {s.statut === 'en_attente' && (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Bouton libelle={s.libelleAction ?? 'Accepter'} onPress={() => surAccepter(s)} style={{ minHeight: 40 }} />
              <Bouton variante="contour" libelle="Ignorer" onPress={() => surIgnorer(s)} style={{ minHeight: 40 }} />
            </View>
          )}
          {s.statut === 'acceptee' && <Puce statut="valide" libelle={s.libelleResultat ?? 'Accepté'} />}
          {s.statut === 'ignoree' && <Puce statut="info" libelle="Ignoré · reste visible par votre sage-femme" />}
        </View>
      ))}
      <Texte taille={12} hauteurLigne={17} couleur={couleurs.mauveFonce} style={{ backgroundColor: couleurs.fondNote, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
        Le calendrier prescrit par votre équipe n'est jamais modifié automatiquement : ces propositions sont à valider avec votre sage-femme.
      </Texte>
    </Carte>
  );
}
