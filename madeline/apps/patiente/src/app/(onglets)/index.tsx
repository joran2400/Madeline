/**
 * Accueil patiente — maquette : maquette/ecrans/Main.dc.html
 * Données : GET /patiente/accueil. Le terme est recalculé chaque jour depuis la date prévue d'accouchement.
 */
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  apiAccueil,
  aujourdhui,
  blocDate,
  calculerTerme,
  couleurs,
  dateLocale,
  dateLongue,
  formaterTerme,
  heureFr,
  jourMois,
  jourSemaine,
  ordinal,
  rayons,
  statuts,
  type ContactUrgence,
  type RendezVousAccueil,
  type Statut,
  type SuggestionIA,
  type TacheAccueil,
} from '@madeline/commun';
import { Bouton, BoutonIcone, Carte, PastilleIcone, Puce, styleCarte } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Icone, type NomIcone } from '@/composants/Icone';
import { Marque, Texte, Titre } from '@/composants/typo';
import { useDonnees } from '@/donnees/useDonnees';

export default function Accueil() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger } = useDonnees(apiAccueil.lire);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 18 }}
      >
        <EnTete
          prenom={donnees.patiente.prenom}
          notifications={donnees.notificationsNonLues}
          surPartage={() => router.push('/partage')}
        />
        <CarteTerme dpa={donnees.patiente.dpa} />
        <Aujourdhui taches={donnees.taches} />
        <ProchainsRendezVous rdv={donnees.prochainsRendezVous} dpa={donnees.patiente.dpa} surPlanning={() => router.push('/planning')} />
        {donnees.suggestion && (
          <SuggestionOrganisation
            suggestion={donnees.suggestion}
            surPlanning={() => router.push('/planning')}
            surDossier={() => router.push('/dossier')}
          />
        )}
        <MonSuivi pointsAVerifier={donnees.medicamentsPointsAVerifier} aller={(href) => router.push(href)} />
        <LienAssistant surOuvrir={() => router.push('/assistant')} />
        <CarteUrgence contact={donnees.contact} />
      </ScrollView>
    </SafeAreaView>
  );
}

function EnTete({ prenom, notifications, surPartage }: { prenom: string; notifications: number; surPartage: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View>
        <Marque />
        <Titre taille={28} hauteurLigne={34}>
          Bonjour {prenom}
        </Titre>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <BoutonIcone icone="qrcode" libelleAccessible="Partager mon dossier par QR code" onPress={surPartage} />
        <BoutonIcone
          icone="cloche"
          libelleAccessible={`Notifications, ${notifications} non lues`}
          pastille={notifications > 0}
        />
      </View>
    </View>
  );
}

function CarteTerme({ dpa }: { dpa: string }) {
  const terme = calculerTerme(dpa, aujourdhui());
  return (
    <View style={[styleCarte, { backgroundColor: couleurs.rose, padding: 20, gap: 14 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texte graisse={700} taille={13} couleur={couleurs.blanc}>
            {ordinal(terme.mois)} mois · {ordinal(terme.trimestre)} trimestre
          </Texte>
          <Titre taille={36} hauteurLigne={42} couleur={couleurs.blanc}>
            {formaterTerme(terme)}
          </Titre>
          <Texte taille={13} couleur={couleurs.blanc}>
            Calendrier calculé depuis votre date prévue d'accouchement
          </Texte>
        </View>
        <Svg width={64} height={64} viewBox="0 0 64 64" aria-hidden>
          <Circle cx={32} cy={32} r={30} fill="#FFFFFF" fillOpacity={0.16} />
          <Circle cx={32} cy={32} r={20} fill="#FFFFFF" fillOpacity={0.22} />
          <Path d="M32 42s-9-5.6-9-12.6a5 5 0 0 1 9-3 5 5 0 0 1 9 3C41 36.4 32 42 32 42z" fill="#FFFFFF" />
        </Svg>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Avancement de la grossesse"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(terme.progression * 100) }}
        style={{ height: 8, borderRadius: rayons.pilule, backgroundColor: 'rgba(255,255,255,0.28)' }}
      >
        <View style={{ width: `${Math.round(terme.progression * 100)}%`, height: 8, borderRadius: rayons.pilule, backgroundColor: couleurs.blanc }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Texte graisse={800} taille={13} couleur={couleurs.blanc}>
          Terme prévu : {dateLongue(dateLocale(dpa))}
        </Texte>
        <Texte graisse={800} taille={13} couleur={couleurs.blanc}>
          J-{terme.joursRestants}
        </Texte>
      </View>
    </View>
  );
}

const STYLE_TACHE: Record<TacheAccueil['type'], { icone: NomIcone; fond: string; couleur: string }> = {
  glycemie: { icone: 'goutte', fond: statuts.valide.fond, couleur: statuts.valide.texte },
  medicament: { icone: 'gelule', fond: statuts.prescrit.fond, couleur: statuts.prescrit.texte },
};

function Aujourdhui({ taches }: { taches: TacheAccueil[] }) {
  const [faites, setFaites] = useState<Record<string, boolean>>(() => Object.fromEntries(taches.map((t) => [t.cle, t.faite])));

  const basculer = (cle: string) => {
    const faite = !faites[cle];
    setFaites((f) => ({ ...f, [cle]: faite })); // mise à jour immédiate, puis enregistrement
    apiAccueil.basculerTache(cle, faite).catch(() => setFaites((f) => ({ ...f, [cle]: !faite })));
  };

  return (
    <View style={{ gap: 10 }} aria-label="Aujourd'hui">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Titre>Aujourd'hui</Titre>
        <Texte graisse={700} taille={13} couleur={couleurs.mauve}>
          {jourSemaine(aujourdhui())}
        </Texte>
      </View>
      {taches.map((t) => {
        const faite = faites[t.cle];
        const s = STYLE_TACHE[t.type];
        return (
          <Pressable
            key={t.cle}
            role="checkbox"
            aria-checked={faite}
            accessibilityLabel={`${t.libelle}, ${t.detail}`}
            onPress={() => basculer(t.cle)}
            style={({ pressed }) => [
              styleCarte,
              { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <PastilleIcone nom={s.icone} fond={s.fond} couleur={s.couleur} />
            <View style={{ flex: 1, gap: 1 }}>
              <Texte graisse={800} taille={14} style={{ textDecorationLine: faite ? 'line-through' : 'none' }}>
                {t.libelle}
              </Texte>
              <Texte taille={12} couleur={couleurs.mauve}>
                {t.detail}
              </Texte>
            </View>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: rayons.pilule,
                borderWidth: 2,
                borderColor: faite ? statuts.valide.texte : couleurs.anneauInactif,
                backgroundColor: faite ? statuts.valide.texte : couleurs.blanc,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icone nom="coche" taille={16} epaisseur={3} couleur={couleurs.blanc} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const STATUT_RDV: Partial<Record<RendezVousAccueil['statut'], { type: Statut; libelle: string }>> = {
  confirme: { type: 'valide', libelle: 'Confirmé' },
  prescrit: { type: 'prescrit', libelle: 'Prescrit' },
  a_planifier: { type: 'alerte', libelle: 'À planifier' },
};

/** Fenêtre en SA d'un rendez-vous à planifier (ex. « 32–34 »). */
function fenetreSA(r: RendezVousAccueil, dpa: string): string {
  const debut = calculerTerme(dpa, dateLocale(r.date!)).semaines;
  const fin = calculerTerme(dpa, dateLocale(r.dateFin!)).semaines;
  return `${debut}–${fin}`;
}

function detailRdv(r: RendezVousAccueil): string {
  if (r.dateFin && r.date) {
    const memeMois = r.date.slice(0, 7) === r.dateFin.slice(0, 7);
    const debut = memeMois ? jourMois(r.date).split(' ')[0] : jourMois(r.date);
    return `Du ${debut} au ${jourMois(r.dateFin)} ${r.dateFin.slice(0, 4)}`;
  }
  return [r.professionnel, r.heure ? heureFr(r.heure) : null].filter(Boolean).join(' · ');
}

function BlocDate({ r, dpa }: { r: RendezVousAccueil; dpa: string }) {
  const fenetre = !!r.dateFin;
  const c = fenetre ? statuts.info : statuts.prescrit;
  const b = blocDate(r.date!);
  return (
    <View style={{ width: 48, height: 52, borderRadius: rayons.s, backgroundColor: c.fond, alignItems: 'center', justifyContent: 'center' }}>
      <Texte graisse={800} taille={fenetre ? 13 : 18} hauteurLigne={fenetre ? 16 : 20} couleur={c.texte}>
        {fenetre ? fenetreSA(r, dpa) : b.jour}
      </Texte>
      <Texte graisse={800} taille={11} couleur={c.texte}>
        {fenetre ? 'SA' : b.mois}
      </Texte>
    </View>
  );
}

function ProchainsRendezVous({ rdv, dpa, surPlanning }: { rdv: RendezVousAccueil[]; dpa: string; surPlanning: () => void }) {
  return (
    <Carte style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Titre>Prochains rendez-vous</Titre>
        <Pressable accessibilityRole="link" onPress={surPlanning} hitSlop={12}>
          <Texte graisse={800} taille={13} couleur={couleurs.lien}>
            Planning
          </Texte>
        </Pressable>
      </View>
      {rdv.length === 0 && (
        <Texte taille={13} couleur={couleurs.mauve}>
          Aucun rendez-vous à venir.
        </Texte>
      )}
      {rdv.map((r) => {
        const st = STATUT_RDV[r.statut];
        return (
          <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <BlocDate r={r} dpa={dpa} />
            <View style={{ flex: 1, gap: 3 }}>
              <Texte graisse={800} taille={14}>
                {r.titre.replace(/ \(.*\)$/, '')}
              </Texte>
              <Texte taille={12} couleur={couleurs.mauve}>
                {detailRdv(r)}
              </Texte>
            </View>
            {st && <Puce statut={st.type} libelle={st.libelle} centree />}
          </View>
        );
      })}
    </Carte>
  );
}

/** Carte IA : étiquetée « IA d'organisation » + « À vérifier ». Ne modifie rien d'elle-même. */
function SuggestionOrganisation({ suggestion, surPlanning, surDossier }: { suggestion: SuggestionIA; surPlanning: () => void; surDossier: () => void }) {
  return (
    <Carte style={{ gap: 10, boxShadow: `0px 0px 0px 1.5px ${couleurs.bordureIA}` }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Puce statut="ia" libelle="IA d'organisation" ia />
        <Puce statut="alerte" libelle="À vérifier" />
      </View>
      <Texte graisse={800} taille={15}>
        {suggestion.titre}
      </Texte>
      <Texte taille={13} hauteurLigne={19} couleur={couleurs.mauve}>
        {suggestion.explication}
      </Texte>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Bouton variante="secondaire" libelle="Voir le planning" onPress={surPlanning} />
        <Bouton variante="contour" libelle="Ajouter le résultat" onPress={surDossier} />
      </View>
    </Carte>
  );
}

type Tuile = { titre: string; sousTitre?: string; puceAlerte?: string; icone: NomIcone; fond: string; couleur: string; href: Href };

const tuiles = (pointsAVerifier: number): Tuile[] => [
  { titre: 'Planning', sousTitre: 'Calendrier et rappels', icone: 'planning', fond: statuts.prescrit.fond, couleur: statuts.prescrit.texte, href: '/planning' },
  { titre: 'Dossier médical', sousTitre: 'Comptes rendus, analyses', icone: 'dossier', fond: statuts.ia.fond, couleur: statuts.ia.texte, href: '/dossier' },
  { titre: 'Mon bébé', sousTitre: 'Échos et croissance', icone: 'bebe', fond: couleurs.peche.fond, couleur: couleurs.peche.texte, href: '/bebe' },
  { titre: 'Diabète gestationnel', sousTitre: 'Glycémies', icone: 'goutte', fond: statuts.valide.fond, couleur: statuts.valide.texte, href: '/diabete' },
  {
    titre: 'Médicaments',
    puceAlerte: pointsAVerifier > 0 ? `${pointsAVerifier} point${pointsAVerifier > 1 ? 's' : ''} à vérifier` : undefined,
    sousTitre: pointsAVerifier > 0 ? undefined : 'Traitements et rappels',
    icone: 'gelule',
    fond: statuts.prescrit.fond,
    couleur: statuts.prescrit.texte,
    href: '/medicaments',
  },
  { titre: 'Ressources', sousTitre: 'Podcasts, diététique, relaxation', icone: 'ressources', fond: statuts.ia.fond, couleur: statuts.ia.texte, href: '/ressources' },
];

function MonSuivi({ pointsAVerifier, aller }: { pointsAVerifier: number; aller: (href: Href) => void }) {
  const liste = tuiles(pointsAVerifier);
  const lignes: Tuile[][] = [];
  for (let i = 0; i < liste.length; i += 2) lignes.push(liste.slice(i, i + 2));

  return (
    <View style={{ gap: 10 }} aria-label="Mes modules">
      <Titre>Mon suivi</Titre>
      {lignes.map((ligne, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          {ligne.map((t) => (
            <Pressable
              key={t.titre}
              accessibilityRole="link"
              onPress={() => aller(t.href)}
              style={({ pressed }) => [
                styleCarte,
                { flex: 1, minHeight: 118, gap: 10 },
                pressed && { boxShadow: `0px 0px 0px 2px ${couleurs.roseDoux}` },
              ]}
            >
              <PastilleIcone nom={t.icone} fond={t.fond} couleur={t.couleur} />
              <View style={{ gap: 4 }}>
                <Texte graisse={800} taille={14}>
                  {t.titre}
                </Texte>
                {t.sousTitre && (
                  <Texte taille={12} couleur={couleurs.mauve}>
                    {t.sousTitre}
                  </Texte>
                )}
                {t.puceAlerte && <Puce statut="alerte" libelle={t.puceAlerte} />}
              </View>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

function LienAssistant({ surOuvrir }: { surOuvrir: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={surOuvrir}
      style={({ pressed }) => [styleCarte, { backgroundColor: statuts.ia.fond, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.9 : 1 }]}
    >
      <PastilleIcone nom="bulle" fond={couleurs.blanc} couleur={statuts.ia.texte} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texte graisse={800} taille={14}>
          Une question ? Demandez à Madeline
        </Texte>
        <Texte taille={12} couleur={statuts.ia.texte}>
          Réponses issues de sources médicales fiables
        </Texte>
      </View>
      <Icone nom="chevronDroite" couleur={statuts.ia.texte} />
    </Pressable>
  );
}

function CarteUrgence({ contact }: { contact: ContactUrgence }) {
  const { messageAlerte, numeroUrgence, numeroInformation } = contact;
  return (
    <Carte style={{ backgroundColor: couleurs.prune, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <PastilleIcone nom="telephone" fond="rgba(255,255,255,0.14)" couleur={couleurs.blanc} />
        <Texte graisse={800} taille={15} couleur={couleurs.blanc} style={{ flex: 1 }}>
          Numéro d'information et d'urgence
        </Texte>
      </View>
      <Texte taille={13} hauteurLigne={19} couleur={couleurs.roseClairSurPrune}>
        {messageAlerte}
      </Texte>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Bouton
          libelle={`Urgence · ${numeroUrgence}`}
          fond={couleurs.blanc}
          couleurTexte={couleurs.prune}
          accessibilityRole="link"
          onPress={() => Linking.openURL(`tel:${numeroUrgence}`)}
          style={{ flex: 1 }}
        />
        <Bouton
          libelle="Maternité"
          fond="rgba(255,255,255,0.14)"
          couleurTexte={couleurs.blanc}
          accessibilityRole="link"
          onPress={() => Linking.openURL(`tel:${numeroInformation}`)}
          style={{ flex: 1 }}
        />
      </View>
    </Carte>
  );
}
