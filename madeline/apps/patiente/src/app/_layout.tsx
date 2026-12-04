import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { PlayfairDisplay_500Medium_Italic, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { couleurs } from '@madeline/commun';
import { CadreEcran } from '@/composants/CadreEcran';
import { FournisseurSession } from '@/donnees/session';

export default function RacineLayout() {
  const [policesChargees] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    PlayfairDisplay_500Medium_Italic,
    PlayfairDisplay_700Bold,
  });

  if (!policesChargees) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <FournisseurSession>
        <CadreEcran>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: couleurs.blush } }} />
        </CadreEcran>
      </FournisseurSession>
    </SafeAreaProvider>
  );
}
