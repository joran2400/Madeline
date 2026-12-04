/**
 * Feuille de détail d'un document (Dossier.dc.html) : aperçu, catégorie proposée par l'IA (corrigeable),
 * informations extraites (le document original fait foi), ouverture du document original.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  apiDossier,
  CATEGORIES_DOCUMENT,
  couleurs,
  dateCourte,
  libelleCategorieDocument,
  statuts,
  type CategorieDocument,
  type DetailDocumentDossier,
} from '@madeline/commun';
import { Bouton, Carte } from '@/composants/elements';
import { EtincelleIA } from '@/composants/Icone';
import { Texte } from '@/composants/typo';
import { BoutonRond, TRACES } from './BoutonRond';
import { Note } from './CarteSynthese';

type Props = {
  documentId: string | null;
  surFermer: () => void;
  /** Appelé après une correction de catégorie (pour recharger la liste). */
  surCorrige: (doc: DetailDocumentDossier) => void;
};

export function FeuilleDocument({ documentId, surFermer, surCorrige }: Props) {
  const [doc, setDoc] = useState<DetailDocumentDossier | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [correction, setCorrection] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [messageOriginal, setMessageOriginal] = useState(false);

  useEffect(() => {
    setDoc(null);
    setErreur(null);
    setCorrection(false);
    setMessageOriginal(false);
    if (!documentId) return;
    let actif = true;
    apiDossier
      .document(documentId)
      .then((d) => actif && setDoc(d))
      .catch((e: unknown) => actif && setErreur(e instanceof Error ? e.message : 'Erreur inconnue'));
    return () => {
      actif = false;
    };
  }, [documentId]);

  const corriger = async (categorie: CategorieDocument) => {
    if (!doc) return;
    if (categorie === doc.categorie) return setCorrection(false);
    setEnregistrement(true);
    try {
      const d = await apiDossier.corrigerCategorie(doc.id, categorie);
      setDoc(d);
      setCorrection(false);
      surCorrige(d);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Erreur inconnue');
    } finally {
      setEnregistrement(false);
    }
  };

  return (
    <Modal visible={!!documentId} transparent animationType="slide" onRequestClose={surFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(61,31,51,0.38)', justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={surFermer} accessibilityLabel="Fermer le document" />
        <View
          role="dialog"
          aria-label={doc?.titre ?? 'Document'}
          style={{ maxHeight: '92%', backgroundColor: couleurs.blush, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
        >
          <ScrollView contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Texte graisse={800} taille={16} hauteurLigne={21}>
                  {doc?.titre ?? ''}
                </Texte>
                {doc && (
                  <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
                    {dateCourte(doc.date)} · {doc.auteur}
                  </Texte>
                )}
              </View>
              <BoutonRond d={TRACES.fermer} libelleAccessible="Fermer" onPress={surFermer} />
            </View>

            {!doc && !erreur && <ActivityIndicator color={couleurs.rose} accessibilityLabel="Chargement du document" style={{ paddingVertical: 40 }} />}
            {erreur && (
              <Texte taille={13} couleur={couleurs.lien} role="alert">
                {erreur}
              </Texte>
            )}

            {doc && (
              <>
                <Apercu />

                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <PuceCategorie doc={doc} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Corriger la catégorie"
                    aria-expanded={correction}
                    onPress={() => setCorrection((c) => !c)}
                    hitSlop={8}
                    style={{ minHeight: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: statuts.info.fond, justifyContent: 'center' }}
                  >
                    <Texte graisse={800} taille={11.5} couleur={statuts.info.texte}>
                      Corriger
                    </Texte>
                  </Pressable>
                </View>

                {correction && (
                  <Carte style={{ gap: 8 }}>
                    <Texte graisse={800} taille={14}>
                      Choisir la bonne catégorie
                    </Texte>
                    <View role="radiogroup" aria-label="Catégorie du document" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {CATEGORIES_DOCUMENT.map((c) => {
                        const actif = c.id === doc.categorie;
                        return (
                          <Pressable
                            key={c.id}
                            role="radio"
                            aria-checked={actif}
                            disabled={enregistrement}
                            onPress={() => void corriger(c.id)}
                            style={{
                              minHeight: 44,
                              paddingHorizontal: 14,
                              borderRadius: 999,
                              justifyContent: 'center',
                              backgroundColor: actif ? couleurs.prune : couleurs.blanc,
                              borderWidth: 1.5,
                              borderColor: actif ? couleurs.prune : couleurs.bordure,
                            }}
                          >
                            <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.prune}>
                              {c.libelle}
                            </Texte>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Carte>
                )}

                <Carte style={{ gap: 8 }}>
                  <Texte graisse={800} taille={14}>
                    Informations extraites
                  </Texte>
                  {doc.infos.map((it) => (
                    <View
                      key={it.cle}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F5E6EC' }}
                    >
                      <Texte graisse={700} taille={13} couleur={couleurs.mauve}>
                        {it.cle}
                      </Texte>
                      <Texte graisse={800} taille={13} style={{ textAlign: 'right', flexShrink: 1 }}>
                        {it.valeur}
                      </Texte>
                    </View>
                  ))}
                  <Texte graisse={700} taille={11.5} hauteurLigne={16} couleur={couleurs.mauve}>
                    Extraction automatique : en cas de doute, le document original fait foi.
                  </Texte>
                </Carte>

                <Bouton variante="contour" libelle="Ouvrir le document original" onPress={() => setMessageOriginal(true)} />
                {messageOriginal && (
                  <View role="alert">
                    <Note>
                      {doc.originalDisponible
                        ? "L'ouverture des fichiers originaux n'est pas encore disponible dans l'application."
                        : "Le fichier original de ce document n'a pas été transmis à Madeline (démonstration). Demandez-le au professionnel qui l'a émis : c'est lui qui fait foi."}
                    </Note>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function PuceCategorie({ doc }: { doc: DetailDocumentDossier }) {
  const libelle = libelleCategorieDocument(doc.categorie);
  if (doc.categorieCorrigee) {
    return (
      <View style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: statuts.info.fond }}>
        <Texte graisse={800} taille={11.5} hauteurLigne={16} couleur={statuts.info.texte}>
          Catégorie corrigée par vous : {libelle}
        </Texte>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: statuts.ia.fond }}>
      <EtincelleIA couleur={statuts.ia.texte} />
      <Texte graisse={800} taille={11.5} hauteurLigne={16} couleur={statuts.ia.texte}>
        Classé par l'IA : {libelle}
      </Texte>
    </View>
  );
}

/** Emplacement de l'aperçu du document original (aucun fichier réel dans la démonstration). */
function Apercu() {
  return (
    <View
      style={{
        height: 180,
        borderRadius: 18,
        backgroundColor: couleurs.blanc,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: '#E6C3D2',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
      }}
    >
      <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" aria-hidden>
        <Path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6" stroke={couleurs.mauve} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
        Aperçu du document original (PDF / image)
      </Texte>
    </View>
  );
}
