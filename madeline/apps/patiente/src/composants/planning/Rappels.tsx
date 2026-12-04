/** « Rappels et notifications » : un interrupteur par catégorie de rappel. */
import { Pressable, View } from 'react-native';
import { couleurs, rayons, type PreferencesNotifications } from '@madeline/commun';
import { Carte } from '@/composants/elements';
import { Texte, Titre } from '@/composants/typo';

const LIBELLES: [keyof PreferencesNotifications, string][] = [
  ['consultations', 'Consultations'],
  ['echographies', 'Échographies'],
  ['biologie', 'Examens biologiques'],
  ['vaccinations', 'Vaccinations et examens recommandés'],
];

export function Rappels({ preferences, surBasculer }: { preferences: PreferencesNotifications; surBasculer: (cle: keyof PreferencesNotifications) => void }) {
  return (
    <Carte style={{ gap: 4 }}>
      <Titre style={{ marginBottom: 6 }}>Rappels et notifications</Titre>
      {LIBELLES.map(([cle, libelle]) => (
        <View key={cle} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48 }}>
          <Texte graisse={700} taille={14} style={{ flex: 1 }}>
            {libelle}
          </Texte>
          <Interrupteur libelle={libelle} actif={preferences[cle]} surBasculer={() => surBasculer(cle)} />
        </View>
      ))}
    </Carte>
  );
}

function Interrupteur({ libelle, actif, surBasculer }: { libelle: string; actif: boolean; surBasculer: () => void }) {
  return (
    <Pressable
      role="switch"
      aria-checked={actif}
      accessibilityLabel={libelle}
      onPress={surBasculer}
      hitSlop={8}
      style={{
        width: 48,
        height: 28,
        borderRadius: rayons.pilule,
        padding: 3,
        flexDirection: 'row',
        justifyContent: actif ? 'flex-end' : 'flex-start',
        backgroundColor: actif ? couleurs.rose : '#E5D3DB',
      }}
    >
      <View style={{ width: 22, height: 22, borderRadius: rayons.pilule, backgroundColor: couleurs.blanc, boxShadow: '0px 1px 3px rgba(0,0,0,0.2)' }} />
    </Pressable>
  );
}
