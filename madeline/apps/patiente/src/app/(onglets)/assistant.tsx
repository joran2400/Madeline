/**
 * Assistant « Demander à Madeline » — maquette : maquette/ecrans/Assistant.dc.html
 * Données : GET /patiente/assistant, POST /patiente/assistant/questions.
 * Les réponses viennent exclusivement de la base sourcée du serveur (règle CLAUDE.md n° 5) :
 * l'écran ne fabrique aucune réponse.
 */
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { apiAssistant, couleurs, rayons, statuts, type MessageAssistant } from '@madeline/commun';
import { BulleQuestion, BulleReponse } from '@/composants/assistant/Bulle';
import { BoutonIcone } from '@/composants/elements';
import { Chargement, ErreurChargement } from '@/composants/Etats';
import { Icone } from '@/composants/Icone';
import { polices, Texte, Titre } from '@/composants/typo';
import { useDonnees } from '@/donnees/useDonnees';

export default function Assistant() {
  const router = useRouter();
  const { donnees, erreur, chargement, recharger, muter } = useDonnees(apiAssistant.lire);
  const [brouillon, setBrouillon] = useState('');
  const [enAttente, setEnAttente] = useState<string | null>(null);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const defilement = useRef<ScrollViewInstance>(null);

  const nbMessages = donnees?.messages.length ?? 0;
  useEffect(() => {
    const t = setTimeout(() => defilement.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [nbMessages, enAttente]);

  if (chargement) return <Chargement />;
  if (!donnees) return <ErreurChargement message={erreur ?? 'Erreur inconnue'} surReessayer={recharger} />;

  const demander = async (question: string) => {
    const q = question.trim();
    if (!q || enAttente) return;
    setBrouillon('');
    setErreurEnvoi(null);
    setEnAttente(q);
    try {
      const { question: mq, reponse } = await apiAssistant.demander(q);
      muter((d) => (d ? { ...d, messages: [...d.messages, mq, reponse] } : d));
    } catch (e) {
      setBrouillon(q);
      setErreurEnvoi(e instanceof Error ? e.message : 'Envoi impossible');
    } finally {
      setEnAttente(null);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 12 }}>
        <BoutonIcone icone="chevronGauche" libelleAccessible="Retour à l'accueil" onPress={() => router.navigate('/')} />
        <View style={{ flex: 1 }}>
          <Titre taille={22} hauteurLigne={28}>
            Demander à Madeline
          </Titre>
          <Texte graisse={700} taille={12} couleur={couleurs.mauve}>
            Questions générales · sources médicales fiables
          </Texte>
        </View>
      </View>

      <BandeauUrgence />

      <ScrollView
        ref={defilement}
        aria-live="polite"
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 16, gap: 12 }}
      >
        <BulleReponse texte={`Bonjour ${donnees.prenom}. Je réponds à vos questions générales à partir de sources médicales fiables, et je vous oriente vers un professionnel si nécessaire.`} />
        {donnees.messages.map((m) => (
          <Message key={m.id} m={m} />
        ))}
        {enAttente && (
          <>
            <BulleQuestion texte={enAttente} />
            <Texte graisse={700} taille={12} couleur={couleurs.mauve} accessibilityLabel="Madeline recherche une réponse sourcée">
              Madeline recherche dans ses sources…
            </Texte>
          </>
        )}
      </ScrollView>

      <View style={{ paddingTop: 10, paddingHorizontal: 20, paddingBottom: 20, gap: 10, backgroundColor: couleurs.blush, boxShadow: '0px -6px 14px rgba(194,51,106,0.06)' }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {donnees.suggestions.map((q) => (
            <Pressable
              key={q}
              accessibilityRole="button"
              onPress={() => demander(q)}
              disabled={!!enAttente}
              style={({ pressed }) => ({
                minHeight: 40,
                paddingHorizontal: 14,
                justifyContent: 'center',
                borderRadius: rayons.pilule,
                borderWidth: 1.5,
                borderColor: couleurs.bordureIA,
                backgroundColor: couleurs.blanc,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Texte graisse={800} taille={12.5} couleur={statuts.ia.texte}>
                {q}
              </Texte>
            </Pressable>
          ))}
        </ScrollView>
        {erreurEnvoi && (
          <Texte graisse={700} taille={12} couleur={statuts.prescrit.texte} role="alert">
            {erreurEnvoi}
          </Texte>
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: couleurs.blanc,
            borderRadius: rayons.pilule,
            paddingVertical: 4,
            paddingRight: 4,
            paddingLeft: 16,
            borderWidth: 1.5,
            borderColor: couleurs.bordure,
          }}
        >
          <TextInput
            accessibilityLabel="Votre question"
            placeholder="Posez votre question…"
            placeholderTextColor={couleurs.mauve}
            value={brouillon}
            onChangeText={setBrouillon}
            onSubmitEditing={() => demander(brouillon)}
            returnKeyType="send"
            maxLength={500}
            style={{ flex: 1, minHeight: 44, fontFamily: polices.nunito600, fontSize: 14, color: couleurs.prune, outlineStyle: 'none' } as object}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Envoyer"
            onPress={() => demander(brouillon)}
            disabled={!!enAttente}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: rayons.pilule,
              backgroundColor: couleurs.rose,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed || enAttente ? 0.8 : 1,
            })}
          >
            <Icone d="M4 12l16-8-6 16-3-7z" couleur={couleurs.blanc} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function Message({ m }: { m: MessageAssistant }) {
  if (m.auteur === 'patiente') return <BulleQuestion texte={m.texte} />;
  return <BulleReponse texte={m.texte} sources={m.sources} orientation={m.orientation} urgent={m.urgent} />;
}

function BandeauUrgence() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 8, backgroundColor: statuts.alerte.fond, borderRadius: rayons.s, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Icone nom="telephone" couleur={statuts.alerte.texte} />
      <Texte graisse={700} taille={12} hauteurLigne={16} couleur={statuts.alerte.texte} style={{ flex: 1 }}>
        Urgence : appelez le{' '}
        <Texte
          graisse={700}
          taille={12}
          couleur={statuts.alerte.texte}
          accessibilityRole="link"
          onPress={() => Linking.openURL('tel:15')}
          style={{ textDecorationLine: 'underline' }}
        >
          15
        </Texte>{' '}
        ou votre maternité. Madeline ne pose pas de diagnostic.
      </Texte>
    </View>
  );
}
