/** Carte « Date prévue d'accouchement » + frise des trois trimestres (Planning.dc.html). */
import { useState } from 'react';
import { View } from 'react-native';
import { aujourdhui, calculerTerme, couleurs, dateLocale, dateLongue, ordinal, rayons } from '@madeline/commun';
import { Bouton, Carte } from '@/composants/elements';
import { Texte } from '@/composants/typo';

/** Bornes de la frise en SA (comme la maquette : 14 + 14 + 13 semaines sur 41). */
const SEGMENTS = [14, 14, 13];
const TOTAL_SA = 41;

export function CarteDpa({ dpa }: { dpa: string }) {
  const [info, setInfo] = useState(false);
  const terme = calculerTerme(dpa, aujourdhui());
  const position = Math.min(1, Math.max(0, (terme.semaines + terme.jours / 7) / TOTAL_SA));
  const couleurSegment = (i: number) => (i + 1 < terme.trimestre ? couleurs.roseDoux : i + 1 === terme.trimestre ? '#E89AB8' : couleurs.fondNote);

  return (
    <Carte style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
            Date prévue d'accouchement
          </Texte>
          <Texte graisse={800} taille={17}>
            {dateLongue(dateLocale(dpa))}
          </Texte>
        </View>
        <Bouton
          variante="contour"
          libelle="Modifier"
          aria-expanded={info}
          onPress={() => setInfo((v) => !v)}
          style={{ minHeight: 40 }}
        />
      </View>
      {info && (
        <Texte taille={12} hauteurLigne={17} couleur={couleurs.mauveFonce} style={{ backgroundColor: couleurs.fondNote, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
          La date prévue d'accouchement est fixée par votre équipe soignante (échographie de datation). Pour la corriger,
          parlez-en à votre sage-femme : votre calendrier sera alors recalculé.
        </Texte>
      )}
      <View
        accessibilityLabel={`Frise de la grossesse : ${terme.semaines} semaines sur ${TOTAL_SA}`}
        accessibilityRole="image"
        style={{ height: 30 }}
      >
        <View style={{ position: 'absolute', left: 0, right: 0, top: 12, height: 8, flexDirection: 'row', gap: 3 }}>
          {SEGMENTS.map((n, i) => (
            <View
              key={i}
              style={{
                flex: n,
                backgroundColor: couleurSegment(i),
                borderTopLeftRadius: i === 0 ? rayons.pilule : 0,
                borderBottomLeftRadius: i === 0 ? rayons.pilule : 0,
                borderTopRightRadius: i === 2 ? rayons.pilule : 0,
                borderBottomRightRadius: i === 2 ? rayons.pilule : 0,
              }}
            />
          ))}
        </View>
        <View
          style={{
            position: 'absolute',
            left: `${position * 100}%`,
            top: 4,
            width: 22,
            height: 22,
            marginLeft: -11,
            borderRadius: rayons.pilule,
            backgroundColor: couleurs.rose,
            borderWidth: 3,
            borderColor: couleurs.blanc,
            boxShadow: '0px 2px 6px rgba(194,51,106,0.35)',
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
        {[1, 2, 3].map((t) => (
          <Texte key={t} graisse={800} taille={11} couleur={couleurs.mauve}>
            {ordinal(t)} trim.{t === terme.trimestre ? ` · vous êtes ici (${terme.semaines} SA)` : ''}
          </Texte>
        ))}
      </View>
    </Carte>
  );
}
