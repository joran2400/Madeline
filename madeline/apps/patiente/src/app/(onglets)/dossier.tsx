/**
 * Mon dossier (module 2) — maquette : maquette/ecrans/Dossier.dc.html
 * Données : GET /patiente/dossier (filtre catégorie + recherche), GET/PATCH /patiente/documents/:id,
 * POST /patiente/dossier/synthese (IA documentaire, déterministe, sourcée).
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  apiDossier,
  CATEGORIES_DOCUMENT,
  couleurs,
  dateCourte,
  libelleCategorieDocument,
  statuts,
  type CategorieDocument,
  type DocumentDossier,
} from '@madeline/commun';
import { styleCarte } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Icone } from '@/composants/Icone';
import { Texte, Titre, polices } from '@/composants/typo';
import { BoutonRond, TRACES } from '@/composants/dossier/BoutonRond';
import { CarteSynthese, Note } from '@/composants/dossier/CarteSynthese';
import { FeuilleDocument } from '@/composants/dossier/FeuilleDocument';
import { useDonnees } from '@/donnees/useDonnees';

/** Couleurs des pastilles par catégorie (maquette). */
const COULEURS_CATEGORIE: Record<CategorieDocument, { fond: string; texte: string }> = {
  comptes_rendus: statuts.prescrit,
  analyses: statuts.ia,
  echographies: couleurs.peche,
  ordonnances: statuts.valide,
  consultations: statuts.info,
};

export default function Dossier() {
  const router = useRouter();
  const [categorie, setCategorie] = useState<CategorieDocument | null>(null);
  const [saisie, setSaisie] = useState('');
  const [recherche, setRecherche] = useState('');
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [generation, setGeneration] = useState(false);
  const [erreurSynthese, setErreurSynthese] = useState<string | null>(null);
  const [infoAjout, setInfoAjout] = useState(false);

  const { donnees, erreur, chargement, recharger, muter } = useDonnees(() => apiDossier.lire({ categorie, recherche }));

  // Recherche : attend une courte pause dans la saisie.
  useEffect(() => {
    const t = setTimeout(() => setRecherche(saisie), 250);
    return () => clearTimeout(t);
  }, [saisie]);

  // Recharge quand le filtre ou la recherche change (le premier chargement est fait par useDonnees).
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    void recharger();
  }, [categorie, recherche, recharger]);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  const generer = async () => {
    setGeneration(true);
    setErreurSynthese(null);
    try {
      const synthese = await apiDossier.genererSynthese();
      muter((d) => (d ? { ...d, synthese } : d));
    } catch (e) {
      setErreurSynthese(e instanceof Error ? e.message : 'Erreur inconnue');
    } finally {
      setGeneration(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonRond d={TRACES.retour} libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
              MODULE 2
            </Texte>
            <Titre taille={24} hauteurLigne={30}>
              Mon dossier
            </Titre>
          </View>
          <BoutonRond
            d={TRACES.plus}
            libelleAccessible="Ajouter un document"
            fond={couleurs.rose}
            couleur={couleurs.blanc}
            aria-expanded={infoAjout}
            onPress={() => setInfoAjout((v) => !v)}
          />
        </View>
        {infoAjout && (
          <View role="alert">
            <Note>L'import de documents n'est pas disponible dans cette démonstration. Vos professionnels de santé transmettent les comptes rendus directement à votre dossier.</Note>
          </View>
        )}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: couleurs.blanc,
            borderWidth: 1.5,
            borderColor: couleurs.bordure,
            borderRadius: 999,
            paddingHorizontal: 16,
            minHeight: 48,
          }}
        >
          <Icone d={TRACES.loupe} couleur={couleurs.mauve} />
          <TextInput
            value={saisie}
            onChangeText={setSaisie}
            placeholder="Rechercher : hémoglobine, écho T2…"
            placeholderTextColor={couleurs.mauve}
            accessibilityLabel="Rechercher dans mon dossier"
            inputMode="search"
            returnKeyType="search"
            style={{ flex: 1, minHeight: 44, fontFamily: polices.nunito600, fontSize: 14, color: couleurs.prune, outlineStyle: 'none' as never }}
          />
          {saisie.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche" onPress={() => setSaisie('')} hitSlop={10}>
              <Icone d={TRACES.fermer} taille={16} couleur={couleurs.mauve} />
            </Pressable>
          )}
        </View>

        <CarteSynthese total={donnees.total} synthese={donnees.synthese} enCours={generation} erreur={erreurSynthese} surGenerer={() => void generer()} />

        <View style={{ gap: 10 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            role="tablist"
            aria-label="Type de document"
            style={{ marginHorizontal: -20 }}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
          >
            {[{ id: null, libelle: 'Tous' }, ...CATEGORIES_DOCUMENT].map((f) => {
              const actif = categorie === f.id;
              return (
                <Pressable
                  key={f.libelle}
                  role="tab"
                  aria-selected={actif}
                  onPress={() => setCategorie(f.id)}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    justifyContent: 'center',
                    backgroundColor: actif ? couleurs.prune : couleurs.blanc,
                    borderWidth: 1.5,
                    borderColor: actif ? couleurs.prune : couleurs.bordure,
                  }}
                >
                  <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.prune}>
                    {f.libelle}
                  </Texte>
                </Pressable>
              );
            })}
          </ScrollView>

          {donnees.documents.length === 0 && (
            <Texte taille={13} couleur={couleurs.mauve} style={{ paddingVertical: 8 }}>
              {recherche ? `Aucun document ne correspond à « ${recherche} ».` : 'Aucun document dans cette catégorie.'}
            </Texte>
          )}
          {donnees.documents.map((d) => (
            <LigneDocument key={d.id} doc={d} surOuvrir={() => setOuvert(d.id)} />
          ))}
          <Note>Chaque document importé est classé automatiquement par l'IA. Vous pouvez corriger la catégorie à tout moment.</Note>
        </View>
      </ScrollView>

      <FeuilleDocument documentId={ouvert} surFermer={() => setOuvert(null)} surCorrige={() => void recharger()} />
    </SafeAreaView>
  );
}

function LigneDocument({ doc, surOuvrir }: { doc: DocumentDossier; surOuvrir: () => void }) {
  const c = COULEURS_CATEGORIE[doc.categorie];
  const cat = libelleCategorieDocument(doc.categorie);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${doc.titre}, ${dateCourte(doc.date)}, ${cat}. ${doc.resume}`}
      onPress={surOuvrir}
      style={({ pressed }) => [styleCarte, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: c.fond, alignItems: 'center', justifyContent: 'center' }}>
        <Icone d={TRACES.document} couleur={c.texte} />
      </View>
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <Texte graisse={800} taille={14} hauteurLigne={19}>
          {doc.titre}
        </Texte>
        <Texte graisse={600} taille={12} couleur={couleurs.mauve}>
          {dateCourte(doc.date)} · {cat}
        </Texte>
        <Texte graisse={700} taille={12} couleur={statuts.ia.texte}>
          {doc.resume}
        </Texte>
      </View>
      <Icone d={TRACES.suivant} couleur={couleurs.mauve} />
    </Pressable>
  );
}
