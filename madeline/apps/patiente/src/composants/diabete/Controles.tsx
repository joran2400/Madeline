/** Petits contrôles de l'écran diabète : puce de choix (moment, filtre) et interrupteur. */
import { Pressable, View } from 'react-native';
import { couleurs, rayons } from '@madeline/commun';
import { Texte } from '../typo';

type CouleursPuce = { fond: string; texte: string; bordure: string };

/** Puce « mchip » de la maquette : 40 px de haut (zone tactile étendue à 44 px). */
export function PuceChoix({
  libelle,
  actif,
  role,
  surAppui,
  actifCouleurs,
  inactifCouleurs,
}: {
  libelle: string;
  actif: boolean;
  role: 'radio' | 'bouton';
  surAppui: () => void;
  actifCouleurs: CouleursPuce;
  inactifCouleurs: CouleursPuce;
}) {
  const c = actif ? actifCouleurs : inactifCouleurs;
  return (
    <Pressable
      {...(role === 'radio' ? { role: 'radio' as const, 'aria-checked': actif } : { role: 'button' as const, 'aria-pressed': actif })}
      accessibilityLabel={libelle}
      onPress={surAppui}
      hitSlop={{ top: 2, bottom: 2 }}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 12,
        borderRadius: rayons.pilule,
        borderWidth: 1.5,
        borderColor: c.bordure,
        backgroundColor: c.fond,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Texte graisse={800} taille={12.5} couleur={c.texte}>
        {libelle}
      </Texte>
    </Pressable>
  );
}

/** Interrupteur 48 × 28 (zone tactile 48 × 44). */
export function Interrupteur({ actif, libelle, surBascule }: { actif: boolean; libelle: string; surBascule: () => void }) {
  return (
    <Pressable
      role="switch"
      aria-checked={actif}
      accessibilityLabel={libelle}
      onPress={surBascule}
      hitSlop={{ top: 8, bottom: 8 }}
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
