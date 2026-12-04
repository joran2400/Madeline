/**
 * Diabète gestationnel — maquette : maquette/ecrans/Diabete.dc.html
 * Données : GET /patiente/diabete. Les objectifs sont fixés par l'équipe soignante (lecture seule).
 * L'« IA de suivi » ne produit qu'une alerte de surveillance : ni diagnostic, ni décision thérapeutique.
 */
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ajouterJours,
  apiDiabete,
  aujourdhui,
  couleurs,
  decimal,
  GLYCEMIE_MAX,
  GLYCEMIE_MIN,
  heureFr,
  jourMois,
  jourSemaine,
  MOMENTS_GLYCEMIE,
  rayons,
  statuts,
  versIso,
  type DiabeteMesure,
  type DiabeteSuivi,
  type MomentGlycemie,
} from '@madeline/commun';
import { Bouton, BoutonIcone, Carte, Puce } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Icone } from '@/composants/Icone';
import { Texte, Titre } from '@/composants/typo';
import { CourbeGlycemies, type VueCourbe } from '@/composants/diabete/CourbeGlycemies';
import { Interrupteur, PuceChoix } from '@/composants/diabete/Controles';
import { useDonnees } from '@/donnees/useDonnees';

const BORDURE_LIGNE = '#F5E6EC';

export default function Diabete() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger, muter } = useDonnees(apiDiabete.lire);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonIcone icone="chevronGauche" libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
              MODULE 4
            </Texte>
            <Titre taille={24} hauteurLigne={30} accessibilityRole="header">
              Diabète gestationnel
            </Titre>
          </View>
        </View>
        <Objectifs suivi={donnees} />
        <NouvelleMesure suivi={donnees} surEnregistre={muter} />
        <MesCourbes suivi={donnees} />
        <AnalyseSuivi suivi={donnees} />
        <Historique mesures={donnees.mesures} suivi={donnees} />
        <RendezVous suivi={donnees} surRessources={() => router.push('/ressources')} />
        <Partage suivi={donnees} muter={muter} />
      </ScrollView>
    </SafeAreaView>
  );
}

type Muter = (f: (s: DiabeteSuivi | null) => DiabeteSuivi | null) => void;

function Objectifs({ suivi }: { suivi: DiabeteSuivi }) {
  const o = suivi.objectifs;
  return (
    <View style={{ backgroundColor: statuts.valide.fond, borderRadius: rayons.l, padding: 16, gap: 8 }}>
      <Texte graisse={800} taille={12} couleur={statuts.valide.texte}>
        OBJECTIFS DÉFINIS PAR VOTRE ÉQUIPE SOIGNANTE
      </Texte>
      {o ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              ['À jeun', o.aJeunMax],
              ['2 h après repas', o.apresRepasMax],
            ].map(([libelle, v]) => (
              <View key={libelle} style={{ flex: 1, backgroundColor: couleurs.blanc, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
                <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
                  {libelle}
                </Texte>
                <Texte graisse={800} taille={18}>
                  {`< ${decimal(v as number)} g/L`}
                </Texte>
              </View>
            ))}
          </View>
          <Texte graisse={700} taille={12} couleur={statuts.valide.texte}>
            Fixés par {o.fixePar} le {jourMois(o.fixeLe)} · modifiables uniquement par l'équipe
          </Texte>
        </>
      ) : (
        <Texte graisse={700} taille={13} couleur={statuts.valide.texte}>
          Votre équipe soignante n'a pas encore défini vos objectifs.
        </Texte>
      )}
    </View>
  );
}

const MESSAGES = {
  ok: { fond: statuts.valide.fond, texte: statuts.valide.texte },
  hors_objectif: { fond: statuts.alerte.fond, texte: statuts.alerte.texte },
  erreur: { fond: statuts.prescrit.fond, texte: statuts.prescrit.texte },
} as const;

function NouvelleMesure({ suivi, surEnregistre }: { suivi: DiabeteSuivi; surEnregistre: Muter }) {
  const auj = suivi.periode.fin;
  // Par défaut : le premier moment de la journée sans mesure.
  const [moment, setMoment] = useState<MomentGlycemie>(
    () => MOMENTS_GLYCEMIE.find((m) => !suivi.mesures.some((x) => x.date === auj && x.moment === m.id))?.id ?? 'a_jeun',
  );
  const [valeur, setValeur] = useState('');
  const [message, setMessage] = useState<{ type: keyof typeof MESSAGES; texte: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const enregistrer = async () => {
    const v = Number(valeur.trim().replace(',', '.'));
    if (!valeur.trim() || !Number.isFinite(v) || v < GLYCEMIE_MIN || v > GLYCEMIE_MAX) {
      setMessage({ type: 'erreur', texte: 'Saisissez une valeur en g/L, par exemple 1,05.' });
      return;
    }
    setEnvoi(true);
    try {
      const r = await apiDiabete.enregistrerMesure(moment, v);
      setValeur('');
      setMessage(r.message);
      surEnregistre(() => r.suivi);
    } catch (e) {
      setMessage({ type: 'erreur', texte: e instanceof Error ? e.message : 'Enregistrement impossible.' });
    } finally {
      setEnvoi(false);
    }
  };

  const m = message ? MESSAGES[message.type] : null;
  return (
    <Carte style={{ gap: 12 }}>
      <Titre>Nouvelle mesure</Titre>
      <View role="radiogroup" aria-label="Moment de la mesure" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {MOMENTS_GLYCEMIE.map((x) => (
          <PuceChoix
            key={x.id}
            libelle={x.court}
            role="radio"
            actif={moment === x.id}
            surAppui={() => {
              setMoment(x.id);
              setMessage(null);
            }}
            actifCouleurs={{ fond: couleurs.prune, texte: couleurs.blanc, bordure: couleurs.prune }}
            inactifCouleurs={{ fond: couleurs.blanc, texte: couleurs.prune, bordure: couleurs.bordure }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            borderWidth: 1.5,
            borderColor: couleurs.bordure,
            borderRadius: rayons.m,
            paddingHorizontal: 14,
            minHeight: 52,
            backgroundColor: couleurs.blanc,
          }}
        >
          <TextInput
            accessibilityLabel="Glycémie en g/L"
            inputMode="decimal"
            keyboardType="decimal-pad"
            placeholder="1,05"
            placeholderTextColor="#B9A3AF"
            value={valeur}
            onChangeText={(t) => {
              setValeur(t);
              setMessage(null);
            }}
            onSubmitEditing={enregistrer}
            style={{ flex: 1, minWidth: 0, fontFamily: 'Nunito_800ExtraBold', fontSize: 22, color: couleurs.prune, paddingVertical: 10, outlineStyle: 'none' } as object}
          />
          <Texte graisse={800} couleur={couleurs.mauve}>
            g/L
          </Texte>
        </View>
        <Bouton libelle="Enregistrer" onPress={enregistrer} disabled={envoi} style={{ minHeight: 52 }} />
      </View>
      {message && m && (
        <View aria-live="polite" style={{ backgroundColor: m.fond, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
          <Texte graisse={700} taille={12} hauteurLigne={17} couleur={m.texte}>
            {message.texte}
          </Texte>
        </View>
      )}
    </Carte>
  );
}

const VUES: { id: VueCourbe; libelle: string }[] = [
  { id: 'toutes', libelle: 'Toutes' },
  { id: 'a_jeun', libelle: 'À jeun' },
  { id: 'apres_repas', libelle: 'Après repas' },
];

function MesCourbes({ suivi }: { suivi: DiabeteSuivi }) {
  const [vue, setVue] = useState<VueCourbe>('toutes');
  const { debut, fin } = suivi.periode;
  const memeMois = debut.slice(0, 7) === fin.slice(0, 7);
  return (
    <Carte style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Titre>Mes courbes</Titre>
        <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
          {memeMois ? jourMois(debut).split(' ')[0] : jourMois(debut)} → {jourMois(fin)}
        </Texte>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {VUES.map((v) => (
          <PuceChoix
            key={v.id}
            libelle={v.libelle}
            role="bouton"
            actif={vue === v.id}
            surAppui={() => setVue(v.id)}
            actifCouleurs={{ fond: statuts.prescrit.fond, texte: statuts.prescrit.texte, bordure: couleurs.roseDoux }}
            inactifCouleurs={{ fond: couleurs.blanc, texte: couleurs.mauveFonce, bordure: couleurs.bordure }}
          />
        ))}
      </View>
      <CourbeGlycemies mesures={suivi.mesures} objectifs={suivi.objectifs} debut={debut} vue={vue} />
    </Carte>
  );
}

/** Carte « IA de suivi » : alerte de surveillance, explicitement distinguée d'un diagnostic. */
function AnalyseSuivi({ suivi }: { suivi: DiabeteSuivi }) {
  const a = suivi.analyse;
  return (
    <Carte style={[{ gap: 10 }, a.aSignaler && { boxShadow: '0px 0px 0px 1.5px #F6D9B0' }]}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Puce statut="ia" libelle="IA de suivi" ia />
        {a.aSignaler && <Puce statut="alerte" libelle="Alerte de surveillance" />}
      </View>
      <Texte graisse={800} taille={15}>
        {a.titre}
      </Texte>
      <Texte taille={13} hauteurLigne={19} couleur={couleurs.mauve}>
        {a.texte}
      </Texte>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: a.aSignaler ? '#FFF7EC' : couleurs.fondNote, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
        <Icone d="M12 3l10 18H2zM12 10v5M12 18v.01" couleur={a.aSignaler ? statuts.alerte.texte : couleurs.mauveFonce} />
        <Texte graisse={700} taille={12} hauteurLigne={17} couleur={a.aSignaler ? statuts.alerte.texte : couleurs.mauveFonce} style={{ flex: 1 }}>
          {!a.aSignaler
            ? "Cette analyse n'est pas un diagnostic. Seule votre équipe soignante interprète vos mesures et décide de la conduite à tenir."
            : suivi.partage
              ? "Ceci n'est ni un diagnostic ni une décision de traitement. Votre équipe soignante a été informée et décidera de la conduite à tenir."
              : "Ceci n'est ni un diagnostic ni une décision de traitement. Le partage avec votre équipe est désactivé : parlez-en à votre équipe soignante, qui décidera de la conduite à tenir."}
        </Texte>
      </View>
      {a.aSignaler && a.alerte && (
        <Puce
          statut="valide"
          libelle={a.alerte.statut === 'verifiee' ? `Vérifié par votre équipe · ${jourMois(a.alerte.le)}` : `Signalé à l'équipe pour vérification · ${jourMois(a.alerte.le)}`}
        />
      )}
    </Carte>
  );
}

function quand(date: string, auj: string): string {
  if (date === auj) return 'Aujourd’hui';
  if (date === versIso(ajouterJours(aujourdhui(), -1))) return 'Hier';
  return jourSemaine(date);
}

function Historique({ mesures, suivi }: { mesures: DiabeteMesure[]; suivi: DiabeteSuivi }) {
  const ordre = MOMENTS_GLYCEMIE.map((m) => m.id);
  const recentes = [...mesures].sort((a, b) => b.date.localeCompare(a.date) || ordre.indexOf(b.moment) - ordre.indexOf(a.moment)).slice(0, 6);
  return (
    <Carte style={{ gap: 4 }}>
      <Titre style={{ marginBottom: 6 }}>Historique</Titre>
      {recentes.length === 0 && (
        <Texte taille={13} couleur={couleurs.mauve}>
          Aucune mesure sur les 7 derniers jours.
        </Texte>
      )}
      {recentes.map((m, i) => (
        <View
          key={m.id}
          accessibilityLabel={`${quand(m.date, suivi.periode.fin)}, ${MOMENTS_GLYCEMIE.find((x) => x.id === m.moment)!.court}, ${decimal(m.valeur)} g/L, ${m.horsObjectif ? "au-dessus de l'objectif" : "dans l'objectif"}`}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, borderBottomWidth: i < recentes.length - 1 ? 1 : 0, borderBottomColor: BORDURE_LIGNE }}
        >
          <View>
            <Texte graisse={800} taille={14}>
              {quand(m.date, suivi.periode.fin)}
            </Texte>
            <Texte taille={12} couleur={couleurs.mauve}>
              {MOMENTS_GLYCEMIE.find((x) => x.id === m.moment)!.court}
            </Texte>
          </View>
          <Puce statut={m.horsObjectif ? 'alerte' : 'valide'} libelle={`${decimal(m.valeur)} g/L`} centree />
        </View>
      ))}
    </Carte>
  );
}

function RendezVous({ suivi, surRessources }: { suivi: DiabeteSuivi; surRessources: () => void }) {
  return (
    <Carte style={{ gap: 10 }}>
      <Titre>Rendez-vous et examens</Titre>
      {suivi.rendezVous.length === 0 && (
        <Texte taille={13} couleur={couleurs.mauve}>
          Aucun rendez-vous à venir.
        </Texte>
      )}
      {suivi.rendezVous.map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={14}>
              {r.titre}
            </Texte>
            <Texte taille={12} couleur={couleurs.mauve}>
              {[jourSemaine(r.date), r.heure ? heureFr(r.heure) : null].filter(Boolean).join(' · ')}
            </Texte>
          </View>
          <Puce statut={r.statut === 'confirme' ? 'valide' : 'alerte'} libelle={r.statut === 'confirme' ? 'Confirmé' : 'À planifier'} centree />
        </View>
      ))}
      <Pressable accessibilityRole="link" onPress={surRessources} hitSlop={12} style={{ alignSelf: 'flex-start' }}>
        <Texte graisse={800} taille={13} couleur={couleurs.lien}>
          Conseils diététiques adaptés →
        </Texte>
      </Pressable>
    </Carte>
  );
}

function Partage({ suivi, muter }: { suivi: DiabeteSuivi; muter: Muter }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const s = suivi.synthese;

  const basculerPartage = () => {
    const partage = !suivi.partage;
    setErreur(null);
    muter((d) => (d ? { ...d, partage } : d)); // mise à jour immédiate, puis enregistrement
    apiDiabete
      .modifierPartage(partage)
      .then((d) => muter(() => d))
      .catch(() => {
        muter((d) => (d ? { ...d, partage: !partage } : d));
        setErreur("Le partage n'a pas pu être modifié. Réessayez.");
      });
  };

  const action = async (f: () => Promise<DiabeteSuivi['synthese']>) => {
    setEnvoi(true);
    setErreur(null);
    try {
      const synthese = await f();
      muter((d) => (d ? { ...d, synthese } : d));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Action impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Carte style={{ gap: 12 }}>
      <Titre>Partage avec l'équipe</Titre>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Texte graisse={700} taille={14} style={{ flex: 1 }}>
          Transmettre mes glycémies à l'équipe soignante
        </Texte>
        <Interrupteur actif={suivi.partage} libelle="Transmettre mes glycémies" surBascule={basculerPartage} />
      </View>
      {!s && <Bouton variante="secondaire" libelle="Préparer la synthèse pour ma consultation" onPress={() => action(apiDiabete.preparerSynthese)} disabled={envoi} style={{ paddingHorizontal: 12 }} />}
      {s && (
        <>
          <View style={{ backgroundColor: '#FBF8FE', borderRadius: rayons.m, padding: 12, gap: 6 }}>
            <Puce statut="ia" libelle="Synthèse générée par l'IA" />
            <Texte taille={13} hauteurLigne={19}>
              {s.texte}
            </Texte>
            <Texte graisse={700} taille={11.5} hauteurLigne={16} couleur={statuts.ia.texte}>
              Source : {s.source}
            </Texte>
          </View>
          <Bouton
            libelle={s.statut === 'envoyee' ? 'Envoyée à votre équipe ✓' : 'Envoyer à mon équipe'}
            onPress={() => s.statut !== 'envoyee' && action(() => apiDiabete.envoyerSynthese(s.id))}
            disabled={envoi || s.statut === 'envoyee'}
          />
        </>
      )}
      {erreur && (
        <Texte graisse={700} taille={12} couleur={statuts.prescrit.texte}>
          {erreur}
        </Texte>
      )}
    </Carte>
  );
}
