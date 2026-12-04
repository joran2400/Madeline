/** « Étapes du suivi » : sélecteur de trimestre + liste des étapes avec type et statut colorés. */
import { Pressable, View } from 'react-native';
import { couleurs, ordinal, rayons, statuts, type EtapePlanning, type TypeEtapePlanning } from '@madeline/commun';
import { Bouton, Carte, Puce } from '@/composants/elements';
import { Icone } from '@/composants/Icone';
import { Texte, Titre } from '@/composants/typo';
import { libelleCreneau, quandEtape, STATUT_ETAPE } from './format';

/** Type d'étape → libellé, icône (tracé de la maquette) et couleurs. */
const TYPE_ETAPE: Record<TypeEtapePlanning, { libelle: string; d: string; fond: string; couleur: string }> = {
  consultation: { libelle: 'Consultation', d: 'M5 21v-1a7 7 0 0 1 14 0v1M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', ...couleursDe(statuts.prescrit) },
  echographie: { libelle: 'Échographie', d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', ...couleursDe(couleurs.peche) },
  biologie: { libelle: 'Biologie', d: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3', ...couleursDe(statuts.ia) },
  vaccination: { libelle: 'Vaccination', d: 'M18 2l4 4M15 5l4 4M17 7l-9 9-4 1 1-4 9-9M8 16l-3 3', ...couleursDe(statuts.valide) },
};

function couleursDe(c: { fond: string; texte: string }) {
  return { fond: c.fond, couleur: c.texte };
}

type Props = {
  etapes: EtapePlanning[];
  dpa: string;
  trimestre: 1 | 2 | 3;
  surTrimestre: (t: 1 | 2 | 3) => void;
  surReserver: (e: EtapePlanning) => void;
};

export function ListeEtapes({ etapes, dpa, trimestre, surTrimestre, surReserver }: Props) {
  const liste = etapes.filter((e) => e.trimestre === trimestre);
  return (
    <View style={{ gap: 10 }}>
      <Titre>Étapes du suivi</Titre>
      <View role="tablist" aria-label="Trimestre" style={{ flexDirection: 'row', gap: 6, backgroundColor: couleurs.blanc, borderRadius: rayons.pilule, padding: 4 }}>
        {([1, 2, 3] as const).map((t) => {
          const actif = t === trimestre;
          return (
            <Pressable
              key={t}
              role="tab"
              aria-selected={actif}
              onPress={() => surTrimestre(t)}
              style={{ flex: 1, minHeight: 40, borderRadius: rayons.pilule, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? couleurs.rose : 'transparent' }}
            >
              <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.mauveFonce}>
                {ordinal(t)} trim.
              </Texte>
            </Pressable>
          );
        })}
      </View>
      <Carte style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {liste.length === 0 && (
          <Texte taille={13} couleur={couleurs.mauve} style={{ paddingVertical: 12 }}>
            Aucune étape pour ce trimestre.
          </Texte>
        )}
        {liste.map((e, i) => (
          <LigneEtape key={e.id} etape={e} dpa={dpa} derniere={i === liste.length - 1} surReserver={() => surReserver(e)} />
        ))}
      </Carte>
    </View>
  );
}

function LigneEtape({ etape: e, dpa, derniere, surReserver }: { etape: EtapePlanning; dpa: string; derniere: boolean; surReserver: () => void }) {
  const type = TYPE_ETAPE[e.type];
  const st = STATUT_ETAPE[e.statut];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        paddingVertical: 12,
        borderBottomWidth: derniere ? 0 : 1,
        borderBottomColor: '#F5E6EC',
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: rayons.s, backgroundColor: type.fond, alignItems: 'center', justifyContent: 'center' }}>
        <Icone d={type.d} couleur={type.couleur} />
      </View>
      <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <Texte graisse={800} taille={14} hauteurLigne={19}>
          {e.titre}
        </Texte>
        <Texte taille={12} couleur={couleurs.mauve}>
          {quandEtape(e, dpa)}
        </Texte>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Puce statut={st.statut} libelle={st.libelle} />
          <Puce statut="info" libelle={type.libelle} />
        </View>
        {e.demande && (
          <Texte taille={12} hauteurLigne={17} couleur={statuts.valide.texte} graisse={700}>
            Demande envoyée : {libelleCreneau(e.demande.creneau)} · {e.demande.lieu}. En attente de confirmation par le cabinet.
          </Texte>
        )}
        {e.reservable && (
          <Bouton variante="secondaire" libelle="Prendre rendez-vous" onPress={surReserver} style={{ minHeight: 40, alignSelf: 'flex-start', marginTop: 4 }} />
        )}
      </View>
    </View>
  );
}
