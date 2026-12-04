/**
 * Ressources (module 6) — maquette : maquette/ecrans/Ressources.dc.html
 * Données : GET /patiente/ressources. Lecture simulée dans le lecteur « en cours » (pas encore de fichiers audio).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { apiRessources, couleurs, LIBELLES_TYPE_RESSOURCE, rayons, type Ressource, type TypeRessource } from '@madeline/commun';
import { BoutonIcone, styleCarte } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Icone } from '@/composants/Icone';
import { Lecteur } from '@/composants/ressources/Lecteur';
import { dureeSecondes, STYLE_RESSOURCE } from '@/composants/ressources/styles';
import { Texte, Titre } from '@/composants/typo';
import { useDonnees } from '@/donnees/useDonnees';

type Filtre = 'tout' | TypeRessource;

const FILTRES: [Filtre, string][] = [
  ['tout', 'Tout'],
  ['podcast', 'Podcasts'],
  ['article', 'Articles'],
  ['dietetique', 'Diététique'],
  ['relaxation', 'Relaxation'],
  ['demarches', 'Démarches CAF'],
];

/** Position de démonstration du premier podcast (maquette : 2:10 sur 18 min). */
const POSITION_DEMO = 130;

export default function Ressources() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger } = useDonnees(() => apiRessources.lister());
  const [filtre, setFiltre] = useState<Filtre>('tout');
  const [idEnCours, setIdEnCours] = useState<string | null>(null);
  const [position, setPosition] = useState(POSITION_DEMO);
  const [enLecture, setEnLecture] = useState(false);
  const refFiltres = useRef<ScrollViewInstance>(null);
  const positionsFiltres = useRef<Partial<Record<Filtre, number>>>({});

  // Le filtre choisi depuis une tuile reste visible dans la rangée défilante.
  useEffect(() => {
    const x = positionsFiltres.current[filtre];
    if (x !== undefined) refFiltres.current?.scrollTo({ x: Math.max(0, x - 20), animated: true });
  }, [filtre]);

  const enCours = donnees?.find((r) => r.id === idEnCours) ?? donnees?.find((r) => r.audio) ?? null;
  const total = enCours ? dureeSecondes(enCours.duree) : 0;

  const deplacer = useCallback((delta: number) => setPosition((p) => Math.max(0, Math.min(total, p + delta))), [total]);

  // Fin du contenu : la lecture s'arrête.
  useEffect(() => {
    if (enLecture && total && position >= total) setEnLecture(false);
  }, [enLecture, position, total]);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  const ouvrir = (r: Ressource) => {
    if (!r.audio) return;
    if (r.id !== enCours?.id) {
      setIdEnCours(r.id);
      setPosition(0);
    }
    setEnLecture(true);
  };

  const liste = donnees.filter((r) => filtre === 'tout' || r.type === filtre);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BoutonIcone icone="chevronGauche" libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
          <View style={{ flex: 1 }}>
            <Texte graisse={800} taille={12} couleur={couleurs.mauve}>
              MODULE 6
            </Texte>
            <Titre taille={24} hauteurLigne={30}>
              Ressources
            </Titre>
          </View>
        </View>

        {enCours && (
          <Lecteur
            ressource={enCours}
            position={position}
            enLecture={enLecture}
            surDeplacer={deplacer}
            surBasculer={() => {
              if (!enLecture && position >= total) setPosition(0);
              setEnLecture(!enLecture);
            }}
          />
        )}

        <Espaces choisir={setFiltre} />

        <ScrollView
          ref={refFiltres}
          horizontal
          showsHorizontalScrollIndicator={false}
          role="tablist"
          aria-label="Type de contenu"
          style={{ marginHorizontal: -20, flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {FILTRES.map(([id, libelle]) => {
            const actif = filtre === id;
            return (
              <Pressable
                key={id}
                role="tab"
                aria-selected={actif}
                onPress={() => setFiltre(id)}
                onLayout={(e) => {
                  positionsFiltres.current[id] = e.nativeEvent.layout.x;
                }}
                style={{
                  minHeight: 38,
                  paddingHorizontal: 14,
                  borderRadius: rayons.pilule,
                  justifyContent: 'center',
                  backgroundColor: actif ? couleurs.prune : couleurs.blanc,
                  borderWidth: 1.5,
                  borderColor: actif ? couleurs.prune : couleurs.bordure,
                }}
              >
                <Texte graisse={800} taille={13} couleur={actif ? couleurs.blanc : couleurs.prune}>
                  {libelle}
                </Texte>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ gap: 10 }}>
          {liste.map((r) => (
            <LigneRessource key={r.id} r={r} enLecture={r.id === enCours?.id} surOuvrir={() => ouvrir(r)} />
          ))}
          <Texte graisse={700} taille={12} hauteurLigne={17} couleur={couleurs.mauve}>
            Contenus relus par l'équipe de votre maternité. Ils ne remplacent pas les conseils de vos professionnels de santé.
          </Texte>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Tuiles Espace diététique / Relaxation / Démarches CAF : elles filtrent la liste. */
function Espaces({ choisir }: { choisir: (f: Filtre) => void }) {
  const tuile = (type: TypeRessource, titre: string, sousTitre: string) => {
    const s = STYLE_RESSOURCE[type];
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => choisir(type)}
        style={({ pressed }) => [styleCarte, { flex: 1, minHeight: 120, gap: 8 }, pressed && { boxShadow: `0px 0px 0px 2px ${couleurs.roseDoux}` }]}
      >
        <Pastille d={s.d} fond={s.fond} couleur={s.couleur} />
        <Texte graisse={800} taille={14}>
          {titre}
        </Texte>
        <Texte taille={12} couleur={couleurs.mauve}>
          {sousTitre}
        </Texte>
      </Pressable>
    );
  };
  const caf = STYLE_RESSOURCE.demarches;
  return (
    <View aria-label="Espaces" style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {tuile('dietetique', 'Espace diététique', 'Repas, collations, fer')}
        {tuile('relaxation', 'Relaxation et conseils', 'Respiration, détente')}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => choisir('demarches')}
        style={({ pressed }) => [styleCarte, { flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { boxShadow: `0px 0px 0px 2px ${couleurs.roseDoux}` }]}
      >
        <Pastille d={caf.d} fond={caf.fond} couleur={caf.couleur} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texte graisse={800} taille={14}>
            Démarches CAF et congés
          </Texte>
          <Texte taille={12} couleur={couleurs.mauve}>
            Prime à la naissance, congé maternité, congé parental…
          </Texte>
        </View>
        <Icone nom="chevronDroite" couleur={couleurs.mauve} />
      </Pressable>
    </View>
  );
}

function Pastille({ d, fond, couleur }: { d: string; fond: string; couleur: string }) {
  return (
    <View style={{ width: 44, height: 44, borderRadius: rayons.s, backgroundColor: fond, alignItems: 'center', justifyContent: 'center' }}>
      <Icone d={d} couleur={couleur} />
    </View>
  );
}

function LigneRessource({ r, enLecture, surOuvrir }: { r: Ressource; enLecture: boolean; surOuvrir: () => void }) {
  const s = STYLE_RESSOURCE[r.type];
  const contenu = (
    <>
      <Pastille d={s.d} fond={s.fond} couleur={s.couleur} />
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <Texte graisse={800} taille={14} hauteurLigne={19}>
          {r.titre}
        </Texte>
        <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
          {LIBELLES_TYPE_RESSOURCE[r.type]} · {r.duree}
        </Texte>
      </View>
      {enLecture && (
        <View style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: rayons.pilule, backgroundColor: couleurs.rose }}>
          <Texte graisse={800} taille={11.5} hauteurLigne={16} couleur={couleurs.blanc}>
            En lecture
          </Texte>
        </View>
      )}
    </>
  );
  const style = [styleCarte, { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, padding: 12 }];
  // Seuls les contenus audio / vidéo s'ouvrent dans le lecteur.
  if (!r.audio) return <View style={style}>{contenu}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${r.titre}, ${LIBELLES_TYPE_RESSOURCE[r.type]}, ${r.duree}${enLecture ? ', en cours dans le lecteur' : ''}`}
      accessibilityHint="Lire dans le lecteur"
      onPress={surOuvrir}
      style={({ pressed }) => [...style, { opacity: pressed ? 0.9 : 1 }]}
    >
      {contenu}
    </Pressable>
  );
}
