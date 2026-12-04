/** Carte « IA documentaire » : synthèse chronologique du suivi, chaque ligne sourcée (Dossier.dc.html). */
import { View } from 'react-native';
import { couleurs, type LigneSyntheseDossier, type SyntheseDossier } from '@madeline/commun';
import { Bouton, Carte, Puce } from '@/composants/elements';
import { Texte } from '@/composants/typo';

const PASTILLE: Record<LigneSyntheseDossier['type'], string> = {
  important: '#C2336A',
  evenement: '#E89AB8',
  a_venir: '#B9A2E3',
};

type Props = {
  total: number;
  synthese: SyntheseDossier | null;
  enCours: boolean;
  erreur: string | null;
  surGenerer: () => void;
};

export function CarteSynthese({ total, synthese, enCours, erreur, surGenerer }: Props) {
  return (
    <Carte style={{ gap: 12, boxShadow: `0px 0px 0px 1.5px ${couleurs.bordureIA}` }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Puce statut="ia" libelle="IA documentaire" ia />
        <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
          {total} document{total > 1 ? 's' : ''}
        </Texte>
      </View>
      <Texte graisse={800} taille={15}>
        Synthèse chronologique de mon suivi
      </Texte>
      {!synthese ? (
        <>
          <Bouton libelle={enCours ? 'Génération…' : 'Générer la synthèse'} onPress={surGenerer} disabled={enCours} />
          {erreur && (
            <Texte taille={12} couleur={couleurs.lien} role="alert">
              {erreur}
            </Texte>
          )}
        </>
      ) : (
        <>
          <View aria-label="Synthèse chronologique">
            {synthese.lignes.map((l, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ width: 14, alignItems: 'center' }}>
                  <View style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: PASTILLE[l.type], marginTop: 4 }} />
                  <View style={{ flex: 1, width: 2, backgroundColor: '#F3D9E4' }} />
                </View>
                <View style={{ flex: 1, paddingBottom: 12, gap: 3 }}>
                  <Texte graisse={800} taille={12} couleur="#9C2356">
                    {l.quand}
                  </Texte>
                  <Texte graisse={600} taille={13} hauteurLigne={18}>
                    {l.texte}
                  </Texte>
                  <Texte graisse={700} taille={11.5} couleur={couleurs.mauve}>
                    Source : {l.source}
                  </Texte>
                </View>
              </View>
            ))}
          </View>
          <Note>Synthèse générée par l'IA à partir de vos documents. Elle ne remplace pas les comptes rendus originaux.</Note>
        </>
      )}
    </Carte>
  );
}

/** Encadré de note (`.note` de la maquette). */
export function Note({ children }: { children: string }) {
  return (
    <View style={{ backgroundColor: couleurs.fondNote, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Texte graisse={400} taille={12} hauteurLigne={17} couleur={couleurs.mauveFonce}>
        {children}
      </Texte>
    </View>
  );
}
