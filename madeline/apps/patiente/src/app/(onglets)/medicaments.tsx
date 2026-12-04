/**
 * Mes médicaments — maquette : maquette/ecrans/Medicaments.dc.html
 * Données : GET /patiente/medicaments. Les traitements prescrits ne sont jamais modifiés ici ;
 * les vérifications de l'IA pharmaceutique affichent source et niveau de preuve, la conclusion vient du pharmacien.
 */
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  apiMedicaments,
  cibleTactile,
  couleurs,
  heureFr,
  LIBELLES_ORIGINE_TRAITEMENT,
  ombres,
  rayons,
  statuts,
  URL_CRAT,
  type Medicaments,
  type MedicamentsRappel,
} from '@madeline/commun';
import { BoutonIcone, Carte, Puce, styleCarte } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Icone } from '@/composants/Icone';
import { Texte, Titre } from '@/composants/typo';
import { CarteVerification } from '@/composants/medicaments/CarteVerification';
import { FormulaireAjout } from '@/composants/medicaments/FormulaireAjout';
import { useDonnees } from '@/donnees/useDonnees';

const BORDURE_LIGNE = '#F5E6EC';

export default function EcranMedicaments() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger, muter } = useDonnees(apiMedicaments.lire);
  const [ajout, setAjout] = useState(false);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonIcone icone="chevronGauche" libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
              MODULE 5
            </Texte>
            <Titre taille={24} hauteurLigne={30}>
              Mes médicaments
            </Titre>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ajouter un médicament ou un complément"
            aria-expanded={ajout}
            onPress={() => setAjout((a) => !a)}
            style={({ pressed }) => ({
              width: cibleTactile,
              height: cibleTactile,
              borderRadius: rayons.pilule,
              backgroundColor: couleurs.rose,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: ombres.boutonIcone,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Icone d={ajout ? 'M6 6l12 12M18 6L6 18' : 'M12 5v14M5 12h14'} couleur={couleurs.blanc} />
          </Pressable>
        </View>
        {ajout && (
          <FormulaireAjout
            surAnnuler={() => setAjout(false)}
            surAjoute={() => {
              setAjout(false);
              void recharger();
            }}
          />
        )}
        <Rappels donnees={donnees} muter={muter} />
        <Verifications donnees={donnees} />
        <Traitements donnees={donnees} />
        <HistoriqueTraitements donnees={donnees} />
        <LienCrat />
      </ScrollView>
    </SafeAreaView>
  );
}

type Muter = (f: (d: Medicaments | null) => Medicaments | null) => void;

const cleRappel = (r: MedicamentsRappel) => `${r.traitementId}:${r.heure}`;

function Rappels({ donnees, muter }: { donnees: Medicaments; muter: Muter }) {
  const basculer = (r: MedicamentsRappel) => {
    const faite = !r.faite;
    const appliquer = (valeur: boolean) =>
      muter((d) => (d ? { ...d, rappels: d.rappels.map((x) => (cleRappel(x) === cleRappel(r) ? { ...x, faite: valeur } : x)) } : d));
    appliquer(faite); // mise à jour immédiate, puis enregistrement
    apiMedicaments.basculerPrise(r.traitementId, r.heure, faite).catch(() => appliquer(!faite));
  };

  return (
    <Carte style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Titre>Rappels de prise</Titre>
        <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
          Aujourd'hui
        </Texte>
      </View>
      {donnees.rappels.length === 0 && (
        <Texte taille={13} couleur={couleurs.mauve}>
          Aucune prise prévue aujourd'hui.
        </Texte>
      )}
      {donnees.rappels.map((r, i) => (
        <View
          key={cleRappel(r)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: i < donnees.rappels.length - 1 ? 1 : 0, borderBottomColor: BORDURE_LIGNE }}
        >
          <Texte graisse={800} taille={14} couleur={statuts.prescrit.texte} style={{ width: 52 }}>
            {heureFr(r.heure)}
          </Texte>
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={14} style={{ textDecorationLine: r.faite ? 'line-through' : 'none' }}>
              {r.nom}
            </Texte>
            <Texte taille={12} couleur={couleurs.mauve}>
              {r.detail}
            </Texte>
          </View>
          <Pressable
            role="checkbox"
            aria-checked={r.faite}
            accessibilityLabel={`Marquer comme pris : ${r.nom}, ${heureFr(r.heure)}`}
            onPress={() => basculer(r)}
            style={{ width: cibleTactile, height: cibleTactile, alignItems: 'center', justifyContent: 'center', marginRight: -7 }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: rayons.pilule,
                borderWidth: 2,
                borderColor: r.faite ? statuts.valide.texte : couleurs.anneauInactif,
                backgroundColor: r.faite ? statuts.valide.texte : couleurs.blanc,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icone nom="coche" taille={16} epaisseur={3} couleur={couleurs.blanc} />
            </View>
          </Pressable>
        </View>
      ))}
    </Carte>
  );
}

function Verifications({ donnees }: { donnees: Medicaments }) {
  // Par défaut, le premier point à vérifier est déplié (comme la maquette).
  const [ouvertes, setOuvertes] = useState<Record<string, boolean>>(() => {
    const premier = donnees.verifications.find((v) => v.statut === 'a_verifier') ?? donnees.verifications[0];
    return premier ? { [premier.id]: true } : {};
  });
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Titre>Vérifications</Titre>
        <Puce statut="ia" libelle="IA pharmaceutique" ia centree />
      </View>
      {donnees.verifications.length === 0 && (
        <Carte>
          <Texte taille={13} couleur={couleurs.mauve}>
            Aucun point à vérifier pour vos traitements actuels.
          </Texte>
        </Carte>
      )}
      {donnees.verifications.map((v) => (
        <CarteVerification key={v.id} v={v} ouverte={!!ouvertes[v.id]} surBascule={() => setOuvertes((o) => ({ ...o, [v.id]: !o[v.id] }))} />
      ))}
      <Texte taille={12} hauteurLigne={17} couleur={couleurs.mauveFonce} style={{ backgroundColor: couleurs.fondNote, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
        L'IA s'appuie sur des sources de référence actualisées (CRAT, ANSM) et affiche leur niveau de preuve. Seul un professionnel valide les conclusions. Ne modifiez pas un traitement prescrit sans avis.
      </Texte>
    </View>
  );
}

function Traitements({ donnees }: { donnees: Medicaments }) {
  const [mode, setMode] = useState<'grossesse' | 'allaitement'>('grossesse');
  return (
    <Carte style={{ gap: 10 }}>
      <Titre>Mes traitements</Titre>
      <View role="tablist" aria-label="Informations affichées" style={{ flexDirection: 'row', gap: 4, backgroundColor: couleurs.blush, borderRadius: rayons.pilule, padding: 4 }}>
        {(
          [
            ['grossesse', 'Grossesse'],
            ['allaitement', 'Allaitement'],
          ] as const
        ).map(([id, libelle]) => {
          const actif = mode === id;
          return (
            <Pressable
              key={id}
              role="tab"
              aria-selected={actif}
              onPress={() => setMode(id)}
              hitSlop={{ top: 2, bottom: 2 }}
              style={{ flex: 1, minHeight: 40, borderRadius: rayons.pilule, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? couleurs.rose : 'transparent' }}
            >
              <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.mauveFonce}>
                {libelle}
              </Texte>
            </Pressable>
          );
        })}
      </View>
      {donnees.traitements.map((t, i) => {
        const info = mode === 'grossesse' ? t.infoGrossesse : t.infoAllaitement;
        return (
          <View
            key={t.id}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, borderBottomWidth: i < donnees.traitements.length - 1 ? 1 : 0, borderBottomColor: BORDURE_LIGNE }}
          >
            <View style={{ width: 40, height: 40, borderRadius: rayons.s, backgroundColor: statuts.prescrit.fond, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nom="gelule" couleur={statuts.prescrit.texte} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <Texte graisse={800} taille={14} hauteurLigne={19} style={{ flex: 1 }}>
                  {t.nom}
                </Texte>
                <Puce statut={t.origine === 'prescrit' ? 'prescrit' : 'info'} libelle={LIBELLES_ORIGINE_TRAITEMENT[t.origine]} />
              </View>
              <Texte taille={12} couleur={couleurs.mauve}>
                {t.posologie}
              </Texte>
              <Texte graisse={800} taille={12} couleur={info ? statuts.valide.texte : statuts.alerte.texte}>
                {info ?? 'À vérifier avec votre pharmacien'}
              </Texte>
            </View>
          </View>
        );
      })}
      <Texte graisse={700} taille={11.5} couleur={couleurs.mauve}>
        Informations issues du CRAT, à confirmer avec votre pharmacien ou votre sage-femme.
      </Texte>
    </Carte>
  );
}

function HistoriqueTraitements({ donnees }: { donnees: Medicaments }) {
  if (!donnees.historique.length) return null;
  return (
    <Carte style={{ gap: 6 }}>
      <Titre style={{ marginBottom: 4 }}>Historique des traitements</Titre>
      {donnees.historique.map((h, i) => (
        <View
          key={h.id}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, borderBottomWidth: i < donnees.historique.length - 1 ? 1 : 0, borderBottomColor: BORDURE_LIGNE }}
        >
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={14}>
              {h.nom}
            </Texte>
            <Texte taille={12} couleur={couleurs.mauve}>
              {h.detail}
            </Texte>
          </View>
          <Puce statut="info" libelle={h.etat === 'termine' ? 'Terminé' : 'Ponctuel'} centree />
        </View>
      ))}
    </Carte>
  );
}

function LienCrat() {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="CRAT — Centre de référence sur les agents tératogènes, ressource spécialisée grossesse et allaitement (site externe)"
      onPress={() => Linking.openURL(URL_CRAT)}
      style={({ pressed }) => [styleCarte, { backgroundColor: statuts.ia.fond, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={{ width: 40, height: 40, borderRadius: rayons.s, backgroundColor: couleurs.blanc, alignItems: 'center', justifyContent: 'center' }}>
        <Icone d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" couleur={statuts.ia.texte} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Texte graisse={800} taille={14}>
          CRAT — Centre de référence sur les agents tératogènes
        </Texte>
        <Texte taille={12} couleur={statuts.ia.texte}>
          Ressource spécialisée grossesse et allaitement
        </Texte>
      </View>
      <Icone d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" couleur={statuts.ia.texte} />
    </Pressable>
  );
}
