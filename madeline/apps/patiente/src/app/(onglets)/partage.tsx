/**
 * Partage par QR code — maquette : maquette/ecrans/Partage.dc.html
 * Données : apiPartage (POST/GET/DELETE /patiente/partages).
 * Règle CLAUDE.md : code valable 24 h, limité aux catégories cochées. Quand la patiente change sa sélection,
 * un nouveau code est généré et l'ancien, s'il n'a pas encore été utilisé, est révoqué.
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  apiPartage,
  CATEGORIES_PAR_DEFAUT,
  CATEGORIES_PARTAGE,
  couleurs,
  DUREE_ACCES_HEURES,
  heureFr,
  LIBELLES_PRO,
  rayons,
  statuts,
  type CategoriePartage,
  type Partage as PartageQr,
  type TypePro,
} from '@madeline/commun';
import { BoutonIcone, Carte, styleCarte } from '@/composants/elements';
import { Icone } from '@/composants/Icone';
import { QrCode } from '@/composants/partage/QrCode';
import { Texte, Titre } from '@/composants/typo';

const PROS: TypePro[] = ['sage_femme', 'biologiste', 'pharmacien'];

const NOM_PRO: Record<TypePro, string> = {
  sage_femme: 'Votre sage-femme',
  biologiste: 'Le biologiste',
  pharmacien: 'Le pharmacien',
};

const memesCategories = (a: CategoriePartage[], b: CategoriePartage[]) => a.length === b.length && a.every((c) => b.includes(c));

/** « Valable 24 h · jusqu'à demain 9 h 38 ». */
function libelleExpiration(expireLe: string): string {
  const fin = new Date(expireLe);
  const maintenant = new Date();
  const demain = new Date(maintenant);
  demain.setDate(demain.getDate() + 1);
  const heure = heureFr(`${String(fin.getHours()).padStart(2, '0')}:${String(fin.getMinutes()).padStart(2, '0')}`);
  const jour =
    fin.toDateString() === maintenant.toDateString()
      ? "aujourd'hui"
      : fin.toDateString() === demain.toDateString()
        ? 'demain'
        : `le ${fin.getDate()}/${String(fin.getMonth() + 1).padStart(2, '0')}`;
  return `Valable ${DUREE_ACCES_HEURES} h · jusqu'à ${jour} ${heure}`;
}

export default function Partage() {
  const router = useRouter();
  const [pro, setPro] = useState<TypePro>('sage_femme');
  const [selection, setSelection] = useState<CategoriePartage[]>(CATEGORIES_PAR_DEFAUT.sage_femme);
  const [demandeNouveau, setDemandeNouveau] = useState(0);
  const [partage, setPartage] = useState<PartageQr | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const refPartage = useRef<PartageQr | null>(null);
  refPartage.current = partage;
  const refActifs = useRef<PartageQr[] | null>(null);
  const refDemande = useRef(0);
  const premier = useRef(true);

  const cle = [...selection].sort().join(',');

  useEffect(() => {
    let annule = false;
    const forcer = demandeNouveau !== refDemande.current;
    refDemande.current = demandeNouveau;
    const delai = premier.current || forcer ? 0 : 400; // regroupe les coches successives
    premier.current = false;

    const t = setTimeout(async () => {
      setEnCours(true);
      setErreur(null);
      try {
        const actifs = (refActifs.current ??= await apiPartage.actifs());
        const precedent = refPartage.current;
        let nouveau: PartageQr | null = null;
        if (selection.length) {
          const existant = forcer ? undefined : actifs.find((a) => a.typePro === pro && !a.utilise && memesCategories(a.categories, selection));
          nouveau = existant ?? (await apiPartage.creer(pro, selection));
          if (!existant && annule) {
            // Sélection modifiée pendant la génération : ce code ne sera jamais affiché, on le révoque.
            await apiPartage.revoquer(nouveau.id);
            return;
          }
          if (!existant) actifs.unshift(nouveau);
        }
        if (annule) return;
        setPartage(nouveau);
        // L'ancien code du même professionnel, jamais scanné, ne doit plus donner accès à l'ancienne sélection.
        if (precedent && precedent.typePro === pro && precedent.id !== nouveau?.id) {
          const frais = await apiPartage.actifs();
          if (frais.find((a) => a.id === precedent.id && !a.utilise)) await apiPartage.revoquer(precedent.id);
          refActifs.current = frais.filter((a) => a.id !== precedent.id || a.utilise);
        }
      } catch (e) {
        if (!annule) setErreur(e instanceof Error ? e.message : 'Génération impossible');
      } finally {
        if (!annule) setEnCours(false);
      }
    }, delai);
    return () => {
      annule = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro, cle, demandeNouveau]);

  const choisirPro = (p: TypePro) => {
    if (p === pro) return;
    setPro(p);
    setSelection(CATEGORIES_PAR_DEFAUT[p]);
  };

  const basculer = (c: CategoriePartage) => setSelection((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));

  const nomPro = NOM_PRO[pro];
  const n = selection.length;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonIcone icone="chevronGauche" libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Titre taille={24} hauteurLigne={30}>
              Partager mon dossier
            </Titre>
            <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
              Le professionnel scanne le QR code
            </Texte>
          </View>
        </View>

        <View role="tablist" aria-label="Professionnel" style={{ flexDirection: 'row', gap: 4, backgroundColor: couleurs.blanc, borderRadius: rayons.pilule, padding: 4 }}>
          {PROS.map((p) => {
            const actif = p === pro;
            return (
              <Pressable
                key={p}
                role="tab"
                aria-selected={actif}
                onPress={() => choisirPro(p)}
                style={{ flex: 1, minHeight: 44, borderRadius: rayons.pilule, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? couleurs.rose : 'transparent' }}
              >
                <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.mauveFonce}>
                  {LIBELLES_PRO[p]}
                </Texte>
              </Pressable>
            );
          })}
        </View>

        <Carte style={{ alignItems: 'center', gap: 12, padding: 20 }}>
          <View style={{ padding: 14, borderRadius: rayons.l, backgroundColor: couleurs.blanc, boxShadow: `0px 0px 0px 2px ${couleurs.roseDoux}` }}>
            <View style={{ width: 200, height: 200, alignItems: 'center', justifyContent: 'center', opacity: enCours ? 0.35 : 1 }}>
              {partage ? (
                <QrCode valeur={partage.code} libelle={`QR code de partage pour : ${nomPro}`} />
              ) : (
                !enCours && (
                  <Texte graisse={700} taille={13} hauteurLigne={18} couleur={couleurs.mauve} style={{ textAlign: 'center' }}>
                    Cochez au moins une catégorie pour générer un QR code.
                  </Texte>
                )
              )}
            </View>
            {enCours && <ActivityIndicator color={couleurs.rose} style={{ position: 'absolute', top: 100, alignSelf: 'center' }} accessibilityLabel="Génération du code" />}
          </View>
          {partage && (
            <Texte graisse={800} taille={18} style={{ letterSpacing: 2.2 }} accessibilityLabel={`Code : ${partage.code.split('').join(' ')}`} selectable>
              {partage.code}
            </Texte>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingHorizontal: 10, borderRadius: rayons.pilule, backgroundColor: statuts.valide.fond }}>
              <Icone d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4" taille={13} epaisseur={2.2} couleur={statuts.valide.texte} />
              <Texte graisse={800} taille={11.5} hauteurLigne={16} couleur={statuts.valide.texte}>
                Accès sécurisé
              </Texte>
            </View>
            <View style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: rayons.pilule, backgroundColor: statuts.prescrit.fond }}>
              <Texte graisse={800} taille={11.5} hauteurLigne={16} couleur={statuts.prescrit.texte}>
                {partage ? libelleExpiration(partage.expireLe) : `Valable ${DUREE_ACCES_HEURES} h`}
              </Texte>
            </View>
          </View>
          <Texte graisse={700} taille={12.5} hauteurLigne={18} couleur={couleurs.mauve} style={{ textAlign: 'center' }}>
            {nomPro} verra uniquement {n > 1 ? `les ${n} catégories cochées` : n === 1 ? 'la catégorie cochée' : 'les catégories cochées'} ci-dessous. Le QR code est valable {DUREE_ACCES_HEURES} h.
          </Texte>
          {erreur && (
            <Texte graisse={700} taille={12.5} couleur={statuts.prescrit.texte} role="alert" style={{ textAlign: 'center' }}>
              {erreur}
            </Texte>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={enCours || n === 0}
            onPress={() => setDemandeNouveau((x) => x + 1)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              paddingHorizontal: 18,
              borderRadius: rayons.pilule,
              backgroundColor: couleurs.rosePoudre,
              opacity: pressed || enCours || n === 0 ? 0.7 : 1,
            })}
          >
            <Icone d="M20 12a8 8 0 1 1-3-6.2M20 4v4h-4" couleur={statuts.prescrit.texte} />
            <Texte graisse={800} taille={14} couleur={statuts.prescrit.texte}>
              Générer un nouveau code
            </Texte>
          </Pressable>
        </Carte>

        <View style={[styleCarte, { gap: 4 }]}>
          <Titre style={{ marginBottom: 6 }}>Informations partagées</Titre>
          {CATEGORIES_PARTAGE.map((c, i) => {
            const coche = selection.includes(c.id);
            return (
              <Pressable
                key={c.id}
                role="checkbox"
                aria-checked={coche}
                accessibilityLabel={`${c.titre}, ${c.sousTitre}`}
                onPress={() => basculer(c.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 48,
                  borderBottomWidth: i < CATEGORIES_PARTAGE.length - 1 ? 1 : 0,
                  borderBottomColor: '#F5E6EC',
                }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: coche ? couleurs.rose : couleurs.anneauInactif,
                    backgroundColor: coche ? couleurs.rose : couleurs.blanc,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icone nom="coche" taille={14} epaisseur={3.2} couleur={couleurs.blanc} />
                </View>
                <View style={{ flex: 1 }}>
                  <Texte graisse={800} taille={14}>
                    {c.titre}
                  </Texte>
                  <Texte taille={12} couleur={couleurs.mauve}>
                    {c.sousTitre}
                  </Texte>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
