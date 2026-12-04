/** Bulles de conversation de l'assistant (maquette Assistant.dc.html). */
import { View } from 'react-native';
import { couleurs, ombres, rayons, statuts } from '@madeline/commun';
import { Puce } from '@/composants/elements';
import { Texte } from '@/composants/typo';

/** Question de la patiente (bulle rose, à droite). */
export function BulleQuestion({ texte }: { texte: string }) {
  return (
    <View
      style={{
        alignSelf: 'flex-end',
        maxWidth: '80%',
        backgroundColor: couleurs.rose,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderBottomRightRadius: 6,
        borderBottomLeftRadius: 20,
        paddingVertical: 12,
        paddingHorizontal: 14,
      }}
    >
      <Texte graisse={700} taille={14} hauteurLigne={20} couleur={couleurs.blanc}>
        {texte}
      </Texte>
    </View>
  );
}

type PropsReponse = { texte: string; sources?: string[]; orientation?: string | null; urgent?: boolean };

/**
 * Réponse de l'assistant : toujours étiquetée IA, avec ses sources et l'orientation vers un professionnel.
 * Une réponse urgente porte la puce ambre « À signaler sans attendre ».
 */
export function BulleReponse({ texte, sources = [], orientation, urgent = false }: PropsReponse) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        maxWidth: '86%',
        backgroundColor: couleurs.blanc,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderBottomRightRadius: 20,
        borderBottomLeftRadius: 6,
        padding: 14,
        gap: 8,
        boxShadow: ombres.carte,
      }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Puce statut="ia" libelle="IA · Madeline" ia />
        {urgent && <Puce statut="alerte" libelle="À signaler sans attendre" />}
      </View>
      <Texte graisse={600} taille={14} hauteurLigne={20}>
        {texte}
      </Texte>
      {sources.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <Texte graisse={800} taille={11.5} couleur={couleurs.mauve}>
            Sources :
          </Texte>
          {sources.map((s) => (
            <Puce key={s} statut="info" libelle={s} />
          ))}
        </View>
      )}
      {!!orientation && (
        <View style={{ backgroundColor: statuts.prescrit.fond, borderRadius: rayons.s - 2, paddingVertical: 8, paddingHorizontal: 10 }}>
          <Texte graisse={800} taille={12.5} hauteurLigne={18} couleur={statuts.prescrit.texte}>
            {orientation}
          </Texte>
        </View>
      )}
    </View>
  );
}
