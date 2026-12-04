/** Lecteur « en cours » (lecture simulée : aucune piste audio n'est encore branchée). */
import { useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { couleurs, LIBELLES_TYPE_RESSOURCE, rayons, type Ressource } from '@madeline/commun';
import { Icone } from '@/composants/Icone';
import { Texte } from '@/composants/typo';
import { dureeSecondes, minutesSecondes, STYLE_RESSOURCE } from './styles';

type Props = {
  ressource: Ressource;
  position: number;
  enLecture: boolean;
  /** Avance (ou recule) la lecture de `delta` secondes ; le parent borne la position. */
  surDeplacer: (delta: number) => void;
  surBasculer: () => void;
};

export function Lecteur({ ressource, position, enLecture, surDeplacer, surBasculer }: Props) {
  const total = dureeSecondes(ressource.duree);
  const progression = total ? Math.min(1, position / total) : 0;

  // Avance d'une seconde par seconde tant que la lecture est active.
  useEffect(() => {
    if (!enLecture) return;
    const minuterie = setInterval(() => surDeplacer(1), 1000);
    return () => clearInterval(minuterie);
  }, [enLecture, surDeplacer]);

  return (
    <View
      aria-label="Lecteur audio"
      style={{ backgroundColor: couleurs.prune, borderRadius: rayons.l, padding: 16, gap: 12, boxShadow: '0px 1px 2px rgba(61,31,51,0.05), 0px 6px 18px rgba(194,51,106,0.08)' }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: couleurs.rose, alignItems: 'center', justifyContent: 'center' }}>
          <Icone d={STYLE_RESSOURCE[ressource.type].d} taille={26} couleur={couleurs.blanc} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texte graisse={800} taille={12} couleur={couleurs.roseDoux}>
            {LIBELLES_TYPE_RESSOURCE[ressource.type]}
          </Texte>
          <Texte graisse={800} taille={15} hauteurLigne={20} couleur={couleurs.blanc}>
            {ressource.titre}
          </Texte>
        </View>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Progression de la lecture"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progression * 100) }}
        style={{ height: 6, borderRadius: rayons.pilule, backgroundColor: 'rgba(255,255,255,0.2)' }}
      >
        <View style={{ height: 6, borderRadius: rayons.pilule, backgroundColor: couleurs.roseDoux, width: `${progression * 100}%` }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Texte graisse={700} taille={12} couleur={couleurs.roseClairSurPrune}>
          {minutesSecondes(position)}
        </Texte>
        <Texte graisse={700} taille={12} couleur={couleurs.roseClairSurPrune}>
          {ressource.duree}
        </Texte>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 18 }}>
        <BoutonLecteur libelle="Reculer de 15 secondes" onPress={() => surDeplacer(-15)}>
          <Icone d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" couleur={couleurs.blanc} />
        </BoutonLecteur>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={enLecture ? 'Pause' : 'Lecture'}
          onPress={surBasculer}
          style={({ pressed }) => ({
            width: 60,
            height: 60,
            borderRadius: rayons.pilule,
            backgroundColor: couleurs.blanc,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Svg width={26} height={26} viewBox="0 0 24 24" aria-hidden>
            <Path d={enLecture ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5l11 7-11 7z'} fill={couleurs.rose} />
          </Svg>
        </Pressable>
        <BoutonLecteur libelle="Avancer de 15 secondes" onPress={() => surDeplacer(15)}>
          <Icone d="M20 12a8 8 0 1 1-3-6.2M20 4v4h-4" couleur={couleurs.blanc} />
        </BoutonLecteur>
      </View>
    </View>
  );
}

function BoutonLecteur({ libelle, onPress, children }: { libelle: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: rayons.pilule,
        backgroundColor: 'rgba(255,255,255,0.12)',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {children}
    </Pressable>
  );
}
