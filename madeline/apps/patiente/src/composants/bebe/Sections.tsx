/** Sections de l'écran « Mon bébé » (Bebe.dc.html) : carrousel, estimations, historique, explications. */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import {
  calculerTerme,
  couleurs,
  dateCourte,
  dateLocale,
  jourMois,
  statuts,
  tailleReferenceCm,
  type EstimationsBebe,
  type ImageEcho,
  type MesureFoetale,
  type ProchaineEchoBebe,
} from '@madeline/commun';
import { Carte, Puce } from '@/composants/elements';
import { Icone } from '@/composants/Icone';
import { Texte, Titre, polices } from '@/composants/typo';
import { BoutonRond, TRACES } from '@/composants/dossier/BoutonRond';

const terme = (m: MesureFoetale) => (m.saJours ? `${m.saSemaines} SA + ${m.saJours} j` : `${m.saSemaines} SA`);
const sansParentheses = (s: string) => s.replace(/\s*\(.*\)\s*$/, '');
const minusculeInitiale = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

// ───── Carrousel d'images ─────

export function CarrouselEchos({ images }: { images: ImageEcho[] }) {
  const [i, setI] = useState(0);
  if (!images.length) {
    return (
      <Carte>
        <Texte taille={13} couleur={couleurs.mauve}>
          Aucune image d'échographie transmise pour le moment.
        </Texte>
      </Carte>
    );
  }
  const n = images.length;
  const img = images[i % n];
  return (
    <Carte style={{ padding: 12, gap: 10 }}>
      <View
        aria-label={`${img.libelle} du ${dateCourte(img.date)}, ${img.terme}`}
        style={{ height: 200, borderRadius: 14, backgroundColor: '#2A1522', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
      >
        {/* Vignette d'illustration : aucune image réelle n'est transmise dans la démonstration. */}
        <Svg width={300} height={190} viewBox="0 0 300 190" aria-hidden>
          <Path d="M150 8L40 182h220z" fill="#4A2E3D" />
          <Path d="M150 8L70 150a90 40 0 0 0 160 0z" fill="#5C3A4C" />
          <Ellipse cx={150} cy={118} rx={46} ry={30} fill="#8C6577" fillOpacity={0.7} />
          <Ellipse cx={128} cy={108} rx={20} ry={18} fill="#B08A9B" fillOpacity={0.7} />
        </Svg>
        <View style={{ position: 'absolute', left: 10, top: 10, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)' }}>
          <Texte graisse={800} taille={11.5} hauteurLigne={16}>
            {img.libelle} · {jourMois(img.date)}
          </Texte>
        </View>
        <Texte graisse={700} taille={11.5} couleur="#F6E3EB" style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center' }}>
          Image transmise par le cabinet d'échographie
        </Texte>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BoutonRond d={TRACES.retour} libelleAccessible="Image précédente" fond={statuts.prescrit.fond} couleur={statuts.prescrit.texte} ombre={false} onPress={() => setI((i - 1 + n) % n)} />
        <Texte graisse={800} taille={13} aria-live="polite">
          Image {(i % n) + 1} / {n} · {img.terme}
        </Texte>
        <BoutonRond d={TRACES.suivant} libelleAccessible="Image suivante" fond={statuts.prescrit.fond} couleur={statuts.prescrit.texte} ombre={false} onPress={() => setI((i + 1) % n)} />
      </View>
    </Carte>
  );
}

// ───── Dernières estimations ─────

export function Estimations({ estimations, prochaineEcho }: { estimations: EstimationsBebe; prochaineEcho: ProchaineEchoBebe | null }) {
  const s = estimations.source;
  const taille = s ? tailleReferenceCm(s.saSemaines, s.saJours) : null;
  return (
    <Carte style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Titre>Dernières estimations</Titre>
        <Puce statut="valide" libelle="Mesures validées" />
      </View>
      {!s ? (
        <Texte taille={13} couleur={couleurs.mauve}>
          Aucune mesure validée pour le moment : elles apparaîtront après votre prochain compte rendu d'échographie.
        </Texte>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stat libelle="Poids fœtal estimé" valeur={estimations.epf !== null ? `${estimations.epf} g` : '—'} />
            <Stat libelle="Taille estimée" valeur={taille !== null ? `${Math.round(taille)} cm` : '—'} />
          </View>
          <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
            Source : compte rendu de l'{minusculeInitiale(s.source.replace(/^Compte rendu — /, ''))} du {dateCourte(s.date)} ({terme(s)}).
            {taille !== null ? ' Taille : repère de la courbe de référence pour ce terme.' : ''}
            {prochaineEcho ? ` Prochaine mesure : ${minusculeInitiale(sansParentheses(prochaineEcho.titre))}.` : ''}
          </Texte>
        </>
      )}
    </Carte>
  );
}

function Stat({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: couleurs.blush, borderRadius: 16, padding: 12, gap: 2 }}>
      <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
        {libelle}
      </Texte>
      <Texte style={{ fontFamily: polices.playfair700, fontSize: 26, color: statuts.prescrit.texte }}>{valeur}</Texte>
    </View>
  );
}

// ───── Historique des mesures ─────

const COLONNES = [
  { titre: 'Écho', flex: 1.25 },
  { titre: 'Terme', flex: 1.1 },
  { titre: 'PC', flex: 1 },
  { titre: 'PA', flex: 1 },
  { titre: 'LF', flex: 0.8 },
  { titre: 'EPF', flex: 1.1 },
];

function Cellule({ i, children, couleur, flex }: { i: number; children: string; couleur?: string; flex?: number }) {
  return (
    <View style={{ flex: flex ?? COLONNES[i].flex, paddingVertical: 9, paddingHorizontal: 4 }}>
      <Texte graisse={700} taille={12.5} couleur={couleur}>
        {children}
      </Texte>
    </View>
  );
}

export function Historique({ mesures, prochaineEcho, dpa }: { mesures: MesureFoetale[]; prochaineEcho: ProchaineEchoBebe | null; dpa: string }) {
  const ligne = { flexDirection: 'row' as const, borderBottomWidth: 1, borderBottomColor: '#F5E6EC' };
  const v = (x: number | null, unite = '') => (x === null ? '—' : `${x}${unite}`);
  const avenir = prochaineEcho?.date ? prochaineEcho : null;
  const moisAvenir = avenir ? jourMois(avenir.date!).split(' ')[1] : '';
  const fenetre = avenir
    ? avenir.dateFin
      ? `${calculerTerme(dpa, dateLocale(avenir.date!)).semaines}–${calculerTerme(dpa, dateLocale(avenir.dateFin)).semaines}`
      : String(calculerTerme(dpa, dateLocale(avenir.date!)).semaines)
    : '';
  return (
    <Carte style={{ gap: 8 }}>
      <Titre>Historique des mesures</Titre>
      <View role="table" aria-label="Historique des mesures">
        <View role="row" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#F0DCE5' }}>
          {COLONNES.map((c) => (
            <View key={c.titre} role="columnheader" style={{ flex: c.flex, paddingVertical: 6, paddingHorizontal: 4 }}>
              <Texte graisse={800} taille={12.5} couleur={couleurs.mauve}>
                {c.titre}
              </Texte>
            </View>
          ))}
        </View>
        {mesures.map((m) => (
          <View key={m.id} role="row" style={ligne}>
            <Cellule i={0}>{jourMois(m.date)}</Cellule>
            <Cellule i={1}>{`${m.saSemaines}+${m.saJours}`}</Cellule>
            <Cellule i={2}>{v(m.pc)}</Cellule>
            <Cellule i={3}>{v(m.pa)}</Cellule>
            <Cellule i={4}>{v(m.lf)}</Cellule>
            <Cellule i={5}>{v(m.epf, ' g')}</Cellule>
          </View>
        ))}
        {avenir && (
          <View role="row" style={ligne}>
            <Cellule i={0} couleur={couleurs.mauve}>
              {moisAvenir.charAt(0).toUpperCase() + moisAvenir.slice(1)}
            </Cellule>
            <Cellule i={1} couleur={couleurs.mauve}>
              {fenetre}
            </Cellule>
            <Cellule i={2} couleur={couleurs.mauve} flex={3.9}>
              {`${sansParentheses(avenir.titre)} à venir`}
            </Cellule>
          </View>
        )}
      </View>
      <Texte graisse={700} taille={11.5} couleur={couleurs.mauve}>
        Mesures en mm, extraites automatiquement des comptes rendus.
      </Texte>
    </Carte>
  );
}

// ───── Comprendre mon compte rendu ─────

const FAQ: [string, string][] = [
  ['PC, PA, LF : que signifient ces mesures ?', "Le périmètre crânien (PC), le périmètre abdominal (PA) et la longueur du fémur (LF) sont mesurés pendant l'échographie. Ensemble, ils permettent de suivre la croissance de votre bébé."],
  ['Comment est calculé le poids fœtal estimé ?', "L'échographiste le calcule à partir des mesures (PC, PA, LF) avec une formule de référence. C'est une estimation, avec une marge d'erreur."],
  ['Que représente la zone rose de la courbe ?', "Elle correspond à l'intervalle habituel pour un terme donné, selon la courbe de référence de votre maternité."],
  ['Mon bébé est-il « dans la norme » ?', 'Seul le professionnel qui suit votre grossesse peut interpréter vos mesures. Madeline vous aide à les visualiser.'],
];

export function ComprendreCompteRendu() {
  const [ouverts, setOuverts] = useState<Record<number, boolean>>({});
  return (
    <Carte style={{ gap: 4 }}>
      <Titre style={{ marginBottom: 4 }}>Comprendre mon compte rendu</Titre>
      <View style={{ marginBottom: 6 }}>
        <Puce statut="ia" libelle="Explications IA · sources validées" />
      </View>
      {FAQ.map(([q, r], i) => {
        const ouvert = !!ouverts[i];
        return (
          <View key={q} style={{ borderBottomWidth: 1, borderBottomColor: '#F5E6EC' }}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={ouvert}
              onPress={() => setOuverts((o) => ({ ...o, [i]: !o[i] }))}
              style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
            >
              <Texte graisse={800} taille={14} style={{ flex: 1 }}>
                {q}
              </Texte>
              <View style={{ transform: [{ rotate: ouvert ? '180deg' : '0deg' }] }}>
                <Icone d={TRACES.chevronBas} couleur={couleurs.prune} />
              </View>
            </Pressable>
            {ouvert && (
              <Texte graisse={600} taille={13} hauteurLigne={19} couleur={couleurs.mauve} style={{ paddingBottom: 12 }}>
                {r}
              </Texte>
            )}
          </View>
        );
      })}
      <Texte graisse={700} taille={11.5} couleur={couleurs.mauve} style={{ marginTop: 8 }}>
        Pour toute question sur votre compte rendu, parlez-en à votre sage-femme ou à votre médecin.
      </Texte>
    </Carte>
  );
}
