/** Connexion de la patiente (pas d'écran dans la maquette : style repris du design system). */
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { apiAuth, couleurs, rayons } from '@madeline/commun';
import { Bouton, Carte } from '@/composants/elements';
import { Marque, Texte, Titre, polices } from '@/composants/typo';
import { useSession } from '@/donnees/session';

export default function Connexion() {
  const { utilisateur, connecter } = useSession();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [demo, setDemo] = useState<{ email: string; motDePasse: string } | null>(null);

  useEffect(() => {
    apiAuth
      .comptesDemo()
      .then((d) => setDemo({ email: d.comptes.patiente, motDePasse: d.motDePasse }))
      .catch(() => setDemo(null));
  }, []);

  if (utilisateur) return <Redirect href="/" />;

  const valider = async () => {
    setEnvoi(true);
    setErreur(null);
    try {
      await connecter(email, motDePasse);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  const champ = {
    minHeight: 48,
    borderRadius: rayons.s,
    borderWidth: 1.5,
    borderColor: couleurs.bordure,
    backgroundColor: couleurs.blanc,
    paddingHorizontal: 14,
    fontFamily: polices.nunito600,
    fontSize: 15,
    color: couleurs.prune,
  } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: couleurs.blush }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, gap: 18 }}>
          <View>
            <Marque taille={22} />
            <Titre taille={28} hauteurLigne={34}>
              Bienvenue
            </Titre>
            <Texte taille={14} hauteurLigne={20} couleur={couleurs.mauve}>
              Votre suivi de grossesse, au même endroit.
            </Texte>
          </View>
          <Carte style={{ gap: 12 }}>
            <Texte graisse={800} taille={13}>
              Adresse e-mail
            </Texte>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              accessibilityLabel="Adresse e-mail"
              style={champ}
            />
            <Texte graisse={800} taille={13}>
              Mot de passe
            </Texte>
            <TextInput
              value={motDePasse}
              onChangeText={setMotDePasse}
              secureTextEntry
              autoComplete="password"
              accessibilityLabel="Mot de passe"
              onSubmitEditing={valider}
              style={champ}
            />
            {erreur && (
              <Texte taille={13} hauteurLigne={18} couleur="#9C2356" accessibilityRole="alert">
                {erreur}
              </Texte>
            )}
            <Bouton libelle={envoi ? 'Connexion…' : 'Se connecter'} onPress={valider} disabled={envoi} />
          </Carte>
          {demo && (
            <Carte style={{ gap: 8, backgroundColor: couleurs.fondNote, boxShadow: 'none' }}>
              <Texte graisse={800} taille={13}>
                Compte de démonstration (données fictives)
              </Texte>
              <Texte taille={12} couleur={couleurs.mauveFonce}>
                {demo.email} · {demo.motDePasse}
              </Texte>
              <Bouton
                variante="contour"
                libelle="Utiliser le compte de démo"
                onPress={() => {
                  setEmail(demo.email);
                  setMotDePasse(demo.motDePasse);
                }}
              />
            </Carte>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
