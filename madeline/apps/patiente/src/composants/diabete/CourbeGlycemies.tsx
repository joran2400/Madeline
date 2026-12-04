/**
 * Courbe des glycémies des 7 derniers jours (maquette Diabete.dc.html, carte « Mes courbes ») :
 * seuils fixés par l'équipe en pointillés, points roses dans l'objectif, points ambre foncé au-dessus.
 */
import Svg, { Circle, Line, Rect, Text as TexteSvg } from 'react-native-svg';
import { ajouterJours, dateLocale, decimal, MOMENTS_GLYCEMIE, versIso, type DiabeteMesure, type DiabeteObjectifs } from '@madeline/commun';
import { polices } from '../typo';

export type VueCourbe = 'toutes' | 'a_jeun' | 'apres_repas';

const LARGEUR = 318;
const HAUTEUR = 210;
const HAUT = 12; // haut de la zone de tracé
const HAUTEUR_TRACE = 150;
const MAX = 1.6;
const MIN = 0.6;
const COULEUR_DANS = '#E89AB8';
const COULEUR_HORS = '#A04E00';

const y = (v: number) => HAUT + ((MAX - Math.min(MAX, Math.max(MIN, v))) / (MAX - MIN)) * HAUTEUR_TRACE;

type Props = { mesures: DiabeteMesure[]; objectifs: DiabeteObjectifs | null; debut: string; vue: VueCourbe };

export function CourbeGlycemies({ mesures, objectifs, debut, vue }: Props) {
  const jours = Array.from({ length: 7 }, (_, i) => versIso(ajouterJours(dateLocale(debut), i)));
  const ordre = MOMENTS_GLYCEMIE.map((m) => m.id);
  const visibles = mesures.filter((m) => (vue === 'toutes' ? true : vue === 'a_jeun' ? m.moment === 'a_jeun' : m.moment !== 'a_jeun'));
  const nbHors = visibles.filter((m) => m.horsObjectif).length;
  const texteSvg = { fontSize: 10, fontFamily: polices.nunito700 } as const;

  return (
    <Svg
      width="100%"
      height={HAUTEUR}
      viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
      role="img"
      aria-label={`Glycémies des 7 derniers jours avec les seuils fixés par l'équipe : ${visibles.length} mesures, dont ${nbHors} au-dessus de l'objectif`}
      style={{ maxWidth: LARGEUR }}
    >
      <Rect x={30} y={HAUT} width={282} height={HAUTEUR_TRACE} rx={10} fill="#FFF8FA" />
      {objectifs && (
        <>
          <Line x1={30} y1={y(objectifs.apresRepasMax)} x2={312} y2={y(objectifs.apresRepasMax)} stroke="#C2336A" strokeWidth={1.5} strokeDasharray="5 4" />
          <TexteSvg x={312} y={y(objectifs.apresRepasMax) - 5} textAnchor="end" fill="#9C2356" {...texteSvg} fontFamily={polices.nunito800}>
            {`${decimal(objectifs.apresRepasMax)} après repas`}
          </TexteSvg>
          <Line x1={30} y1={y(objectifs.aJeunMax)} x2={312} y2={y(objectifs.aJeunMax)} stroke="#553A99" strokeWidth={1.5} strokeDasharray="5 4" />
          <TexteSvg x={312} y={y(objectifs.aJeunMax) + 13} textAnchor="end" fill="#553A99" {...texteSvg} fontFamily={polices.nunito800}>
            {`${decimal(objectifs.aJeunMax)} à jeun`}
          </TexteSvg>
        </>
      )}
      {visibles.map((m) => {
        const i = jours.indexOf(m.date);
        if (i < 0) return null;
        const x = 46 + i * 42 + (ordre.indexOf(m.moment) - 1.5) * 7;
        return <Circle key={m.id} cx={x} cy={y(m.valeur)} r={4.5} fill={m.horsObjectif ? COULEUR_HORS : COULEUR_DANS} stroke="#FFFFFF" strokeWidth={1.5} />;
      })}
      <TexteSvg x={26} y={16} textAnchor="end" fill="#7A5A6C" {...texteSvg}>1,6</TexteSvg>
      <TexteSvg x={26} y={91} textAnchor="end" fill="#7A5A6C" {...texteSvg}>1,1</TexteSvg>
      <TexteSvg x={26} y={165} textAnchor="end" fill="#7A5A6C" {...texteSvg}>0,6</TexteSvg>
      {jours.map((j, i) => (
        <TexteSvg
          key={j}
          x={46 + i * 42}
          y={180}
          textAnchor="middle"
          fill={i === 6 ? '#C2336A' : '#7A5A6C'}
          {...texteSvg}
          fontFamily={i === 6 ? polices.nunito800 : polices.nunito700}
        >
          {i === 6 ? 'auj.' : String(Number(j.slice(8, 10)))}
        </TexteSvg>
      ))}
      <Circle cx={40} cy={198} r={5} fill={COULEUR_DANS} />
      <TexteSvg x={50} y={202} fill="#3D1F33" {...texteSvg} fontSize={10.5}>
        Dans l'objectif
      </TexteSvg>
      <Circle cx={150} cy={198} r={5} fill={COULEUR_HORS} />
      <TexteSvg x={160} y={202} fill="#3D1F33" {...texteSvg} fontSize={10.5}>
        Au-dessus de l'objectif
      </TexteSvg>
    </Svg>
  );
}
