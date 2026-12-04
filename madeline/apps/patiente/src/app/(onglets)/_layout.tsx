import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { couleurs } from '@madeline/commun';
import { BarreOnglets } from '@/composants/BarreOnglets';
import { Chargement } from '@/composants/Etats';
import { useSession } from '@/donnees/session';

/**
 * Tous les écrans patiente partagent la barre d'onglets.
 * Les modules sans onglet propre (diabète, médicaments, assistant, partage) n'apparaissent pas dans BarreOnglets,
 * qui n'affiche que ses 5 onglets. Ne pas utiliser href: null : un onglet masqué redirige vers l'accueil.
 */
export default function OngletsLayout() {
  const { pret, utilisateur } = useSession();
  if (!pret) return <Chargement />;
  if (!utilisateur) return <Redirect href="/connexion" />;

  return (
    <Tabs
      tabBar={(props) => <BarreOnglets {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: couleurs.blush } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil' }} />
      <Tabs.Screen name="planning" options={{ title: 'Planning' }} />
      <Tabs.Screen name="dossier" options={{ title: 'Dossier' }} />
      <Tabs.Screen name="bebe" options={{ title: 'Bébé' }} />
      <Tabs.Screen name="ressources" options={{ title: 'Ressources' }} />
      <Tabs.Screen name="diabete" options={{ title: 'Diabète gestationnel' }} />
      <Tabs.Screen name="medicaments" options={{ title: 'Médicaments' }} />
      <Tabs.Screen name="assistant" options={{ title: 'Assistant' }} />
      <Tabs.Screen name="partage" options={{ title: 'Partager mon dossier' }} />
    </Tabs>
  );
}
