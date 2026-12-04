/**
 * Courbe de croissance (Bebe.dc.html) : zone de référence 10e–90e percentile, médiane, mesures VALIDÉES
 * des comptes rendus et repère « auj. » calculé depuis le terme du jour. Aucune valeur n'est tirée d'une image.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import {
  COURBES_REFERENCE_BEBE,
  SA_REFERENCE_BEBE,
  aujourdhui,
  calculerTerme,
  couleurs,
  type CleCourbeBebe,
  type MesureFoetale,
} from '@madeline/commun';
import { Carte } from '@/composants/elements';
import { Texte, Titre } from '@/composants/typo';
import { Note } from '@/composants/dossier/CarteSynthese';

const CLES: CleCourbeBebe[] = ['PC', 'PA', 'LF', 'EPF'];
const SA_MIN = 12;
const SA_MAX = 40;
const X = (sa: number) => 34 + ((sa - SA_MIN) / (SA_MAX - SA_MIN)) * 274;
const POLICE = 'Nunito_700Bold';

export function CourbeCroissance({ mesures, dpa }: { mesures: MesureFoetale[]; dpa: string }) {
  const [cle, setCle] = useState<CleCourbeBebe>('EPF');
  const c = COURBES_REFERENCE_BEBE[cle];
  const Y = (v: number) => 12 + (1 - v / c.max) * 160;
  const pt = (sa: number, v: number) => `${X(sa).toFixed(1)},${Y(v).toFixed(1)}`;

  const haut = SA_REFERENCE_BEBE.map((sa, i) => pt(sa, c.haut[i]));
  const bas = SA_REFERENCE_BEBE.map((sa, i) => pt(sa, c.bas[i])).reverse();
  const mediane = SA_REFERENCE_BEBE.map((sa, i) => pt(sa, (c.bas[i] + c.haut[i]) / 2)).join(' ');

  const points = mesures
    .filter((m) => m[c.champ] !== null)
    .map((m) => ({ sa: m.saSemaines + m.saJours / 7, v: m[c.champ] as number }))
    .sort((a, b) => a.sa - b.sa);

  const terme = calculerTerme(dpa, aujourdhui());
  const saJour = Math.min(SA_MAX, Math.max(SA_MIN, terme.semaines + terme.jours / 7));
  const xJour = X(saJour);

  return (
    <Carte style={{ gap: 12 }}>
      <Titre>Courbe de croissance</Titre>
      <View role="tablist" aria-label="Mesure" style={{ flexDirection: 'row', gap: 4, backgroundColor: couleurs.blush, borderRadius: 999, padding: 4 }}>
        {CLES.map((k) => {
          const actif = k === cle;
          return (
            <Pressable
              key={k}
              role="tab"
              aria-selected={actif}
              accessibilityLabel={COURBES_REFERENCE_BEBE[k].nom}
              onPress={() => setCle(k)}
              style={{ flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? couleurs.rose : 'transparent' }}
            >
              <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.mauveFonce}>
                {k}
              </Texte>
            </Pressable>
          );
        })}
      </View>
      <Texte graisse={800} taille={13}>
        {c.nom} ({c.unite})
      </Texte>
      <Svg width={318} height={206} viewBox="0 0 318 206" role="img" aria-label={`${c.nom} : mesures de vos échographies placées dans la zone de référence`} style={{ maxWidth: '100%', alignSelf: 'center' }}>
        <Line x1={34} y1={172} x2={308} y2={172} stroke="#EBCFDB" strokeWidth={1} />
        <Line x1={34} y1={92} x2={308} y2={92} stroke="#F5E6EC" strokeWidth={1} strokeDasharray="3 4" />
        <Line x1={34} y1={12} x2={308} y2={12} stroke="#F5E6EC" strokeWidth={1} strokeDasharray="3 4" />
        <Polygon points={[...haut, ...bas].join(' ')} fill="#F8D3E0" fillOpacity={0.75} />
        <Polyline points={mediane} fill="none" stroke="#E89AB8" strokeWidth={1.5} strokeDasharray="4 4" />
        <Line x1={xJour} y1={10} x2={xJour} y2={172} stroke="#553A99" strokeWidth={1.5} strokeDasharray="2 3" />
        <SvgText x={xJour} y={200} textAnchor="middle" fontSize={10} fontFamily="Nunito_800ExtraBold" fill="#553A99">
          auj.
        </SvgText>
        {points.length > 1 && <Polyline points={points.map((p) => pt(p.sa, p.v)).join(' ')} fill="none" stroke={couleurs.rose} strokeWidth={2.5} />}
        {points.length > 0 && (
          <Path
            d={points.map((p) => `M${X(p.sa) - 5} ${Y(p.v)}a5 5 0 1 0 10 0a5 5 0 1 0 -10 0`).join('')}
            fill={couleurs.rose}
            stroke={couleurs.blanc}
            strokeWidth={2}
          />
        )}
        <SvgText x={30} y={16} textAnchor="end" fontSize={10} fill={couleurs.mauve} fontFamily={POLICE}>
          {String(c.max)}
        </SvgText>
        <SvgText x={30} y={96} textAnchor="end" fontSize={10} fill={couleurs.mauve} fontFamily={POLICE}>
          {String(c.max / 2)}
        </SvgText>
        <SvgText x={30} y={175} textAnchor="end" fontSize={10} fill={couleurs.mauve} fontFamily={POLICE}>
          0
        </SvgText>
        {[12, 20, 28, 36].map((sa) => (
          <SvgText key={sa} x={X(sa)} y={188} textAnchor="middle" fontSize={10} fill={couleurs.mauve} fontFamily={POLICE}>
            {String(sa)}
          </SvgText>
        ))}
        <SvgText x={308} y={188} textAnchor="middle" fontSize={10} fill={couleurs.mauve} fontFamily={POLICE}>
          SA
        </SvgText>
      </Svg>
      <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 14, height: 10, borderRadius: 3, backgroundColor: '#F8D3E0' }} />
          <Texte graisse={700} taille={11.5}>
            Zone de référence (10e–90e perc.)
          </Texte>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: couleurs.rose }} />
          <Texte graisse={700} taille={11.5}>
            Mesures de vos échos
          </Texte>
        </View>
      </View>
      {points.length === 0 && (
        <Texte taille={12} couleur={couleurs.mauve}>
          Aucune mesure validée pour cette courbe pour le moment.
        </Texte>
      )}
      <Note>
        Courbes de référence utilisées par votre maternité. Aucune estimation n'est calculée à partir d'une image : seules les mesures validées des comptes rendus sont affichées.
      </Note>
    </Carte>
  );
}
