/** Espace sage-femme — maquette : maquette/ecrans/SageFemme.dc.html. */
import { apiSageFemme, aujourdhui, calculerTerme, formaterTerme, heureFr, jjmm, jjmmaaaa, type PatienteListe } from '@madeline/commun';
import { EspacePro, type LienNav } from '@/composants/EspacePro';
import { EnTetePatiente, PuceAcces, finAcces } from '@/composants/EnTetePatiente';
import { CarteAlertes, CarteCoordination, CarteExamens, CarteMesures, CarteResultats, CarteSynthese, CarteUrgence } from './Sections';
import { EtatSection, NonPartage, useLecture } from './outils';

const NAV: LienNav[] = [
  { ancre: 'vue', libelle: 'Vue globale', icone: 'vue' },
  { ancre: 'alertes', libelle: 'Alertes à vérifier', icone: 'cloche' },
  { ancre: 'examens', libelle: 'Examens et rendez-vous', icone: 'calendrier' },
  { ancre: 'mesures', libelle: 'Mesures fœtales', icone: 'coeur' },
  { ancre: 'resultats', libelle: 'Résultats et comptes rendus', icone: 'document' },
  { ancre: 'coordination', libelle: 'Coordination', icone: 'bulle' },
  { ancre: 'urgence', libelle: 'Information et urgence', icone: 'telephone' },
];

export function EspaceSageFemme() {
  return (
    <EspacePro titre="ESPACE SAGE-FEMME" nav={NAV} listePatientes>
      {(p, recharger) => <PageSageFemme key={p.id} patiente={p} rechargerListe={recharger} />}
    </EspacePro>
  );
}

function Stat({ libelle, valeur, couleur }: { libelle: string; valeur: string | null; couleur?: string }) {
  return (
    <div className="stat">
      <span className="mut" style={{ fontSize: 12, fontWeight: 700 }}>{libelle}</span>
      {valeur == null ? (
        <span className="mut" style={{ fontSize: 14, fontWeight: 800, lineHeight: '27px' }}>Non partagé</span>
      ) : (
        <span style={{ fontSize: 20, fontWeight: 800, color: couleur }}>{valeur}</span>
      )}
    </div>
  );
}

function PageSageFemme({ patiente: p, rechargerListe }: { patiente: PatienteListe; rechargerListe: () => void }) {
  const { donnees, chargement, erreur } = useLecture(() => apiSageFemme.vue(p.id), [p.id]);
  const vue = donnees?.partage ? donnees.donnees : null;
  const ctx = vue?.contextePartage ? vue : null;
  const consult = vue?.prochaineConsultation ?? null;

  return (
    <>
      <div id="vue" style={{ display: 'flex', flexDirection: 'column', gap: 20, scrollMarginTop: 28 }}>
        <EnTetePatiente
          initiales={p.initiales}
          nom={`${p.prenom} ${p.nom}`}
          sousTitre="Suivi de grossesse · vue globale"
          puces={
            <>
              <PuceAcces texte={finAcces(p.acces.expireLe)} />
              <span className="chip c-mu">Données autorisées par la patiente</span>
            </>
          }
        />
        <EtatSection chargement={chargement} erreur={erreur} />
        {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
        {vue && (
          <section className="stats" aria-label="Résumé">
            <Stat libelle="Terme" valeur={ctx?.dpa ? formaterTerme(calculerTerme(ctx.dpa, aujourdhui())) : null} />
            <Stat libelle="Terme prévu" valeur={ctx?.dpa ? jjmmaaaa(ctx.dpa) : null} />
            <Stat
              libelle="Groupe sanguin"
              valeur={ctx ? (ctx.groupeSanguin ? `${ctx.groupeSanguin}${ctx.rhesus ? ` Rh ${ctx.rhesus === 'negatif' ? 'négatif' : 'positif'}` : ''}` : 'Non renseigné') : null}
            />
            <Stat libelle="Diabète gestationnel" valeur={ctx ? (ctx.diabeteDepuis ? `Depuis le ${jjmm(ctx.diabeteDepuis)}` : 'Non') : null} />
            <Stat
              libelle="Prochaine consultation"
              valeur={vue.planningPartage ? (consult ? `${jjmm(consult.date)}${consult.heure ? ` · ${heureFr(consult.heure)}` : ''}` : 'Aucune') : null}
              couleur="#9C2356"
            />
          </section>
        )}
      </div>

      <div className="grid2">
        <CarteAlertes patienteId={p.id} surVerifiee={rechargerListe} />
        <CarteSynthese patienteId={p.id} consultationLe={consult?.date ?? null} />
        <CarteExamens patienteId={p.id} />
        <CarteMesures patienteId={p.id} dpa={ctx?.dpa ?? p.dpa} />
        <CarteResultats patienteId={p.id} />
        <CarteCoordination patienteId={p.id} />
        <CarteUrgence patienteId={p.id} />
      </div>
    </>
  );
}
