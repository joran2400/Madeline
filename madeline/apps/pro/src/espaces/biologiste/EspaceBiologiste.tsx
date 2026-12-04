/** Espace biologiste médical — maquette : maquette/ecrans/Biologiste.dc.html. */
import { useState } from 'react';
import {
  DESTINATAIRES_BIOLOGIE,
  apiBiologiste,
  aujourdhui,
  calculerTerme,
  dateLocale,
  formaterTerme,
  jjmm,
  type BiologieContexte,
  type DestinataireBiologie,
  type PatienteListe,
  type PrescriptionAnalyse,
  type SignalementBiologie,
} from '@madeline/commun';
import { EspacePro } from '@/composants/EspacePro';
import { EnTetePatiente, PuceAcces, finAcces } from '@/composants/EnTetePatiente';
import { Icone } from '@/composants/Icone';
import { useDonnees } from '@/donnees';
import { useSession } from '@/session';
import './biologiste.css';

export function EspaceBiologiste() {
  return (
    <EspacePro
      titre="ESPACE BIOLOGISTE MÉDICAL"
      nav={[
        { ancre: 'prescriptions', libelle: 'Prescriptions', icone: 'documentLignes' },
        { ancre: 'transmission', libelle: 'Transmission des résultats', icone: 'envoi' },
        { ancre: 'contexte', libelle: 'Contexte clinique', icone: 'personne' },
        { ancre: 'signalements', libelle: 'Signalements', icone: 'triangle' },
        { ancre: 'fiabilite', libelle: 'Fiabilité du suivi', icone: 'bouclier' },
      ]}
      note="Accès ouvert par le QR code de la patiente, limité aux données biologiques et au contexte autorisés."
    >
      {(p) => <VueBiologiste key={p.id} patiente={p} />}
    </EspacePro>
  );
}

function VueBiologiste({ patiente: p }: { patiente: PatienteListe }) {
  const { utilisateur } = useSession();
  const analyses = useDonnees(() => apiBiologiste.analyses(p.id), [p.id]);
  const contexte = useDonnees(() => apiBiologiste.contexte(p.id), [p.id]);
  const terme = formaterTerme(calculerTerme(p.dpa, aujourdhui()));

  const [choix, setChoix] = useState<string | null>(null);
  const [dests, setDests] = useState<Record<DestinataireBiologie, boolean>>({ sage_femme: true, patiente: true, diabetologue: false });
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string; zone: 'transmission' | 'signalements' } | null>(null);

  const a = analyses.donnees;
  const resultats = a?.resultats ?? [];
  const selection = resultats.find((r) => r.id === choix) ?? resultats.find((r) => r.statut === 'valide') ?? resultats[0] ?? null;

  const agir = async (zone: 'transmission' | 'signalements', action: () => Promise<unknown>, succes: string) => {
    setEnvoi(true);
    setMessage(null);
    try {
      await action();
      setMessage({ ok: true, texte: succes, zone });
      await analyses.recharger();
    } catch (e) {
      setMessage({ ok: false, texte: e instanceof Error ? e.message : 'Action impossible.', zone });
      await analyses.recharger();
    } finally {
      setEnvoi(false);
    }
  };

  const destinatairesChoisis = DESTINATAIRES_BIOLOGIE.filter((d) => dests[d.id]).map((d) => d.id);
  const transmettre = () =>
    selection &&
    agir(
      'transmission',
      () => apiBiologiste.transmettre(p.id, selection.id, destinatairesChoisis),
      `Résultat transmis de manière sécurisée${dests.patiente ? ' ; il est ajouté au dossier de la patiente' : ''}.`,
    );
  const signaler = () => selection && agir('signalements', () => apiBiologiste.signaler(p.id, selection.id), 'Résultat signalé à la sage-femme pour vérification.');

  return (
    <div className="esp-bio">
      <EnTetePatiente
        initiales={p.initiales}
        nom={`${p.prenom} ${p.nom}`}
        sousTitre={`${terme} · ${utilisateur?.structure ?? 'Laboratoire'}`}
        puces={
          <>
            <PuceAcces texte={finAcces(p.acces.expireLe)} />
            <span className="chip c-ok">Identité vérifiée</span>
          </>
        }
      />

      <section className="card" id="prescriptions">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <h2 className="h2">Prescriptions d'analyses</h2>
          <span className="mut" style={{ fontSize: 13, fontWeight: 800 }}>
            Pertinentes pour la grossesse
          </span>
        </div>
        <Etat chargement={analyses.chargement} erreur={analyses.erreur} />
        {a && (
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th scope="col">Analyse</th>
                  <th scope="col">Prescripteur</th>
                  <th scope="col">Prescrite le</th>
                  <th scope="col">Statut</th>
                </tr>
              </thead>
              <tbody>
                {a.prescriptions.map((pr) => (
                  <tr key={pr.id}>
                    <td>{pr.analyse}</td>
                    <td>{pr.prescripteur}</td>
                    <td>{jjmm(pr.prescriteLe)}</td>
                    <td>
                      <PuceStatut p={pr} />
                    </td>
                  </tr>
                ))}
                {!a.prescriptions.length && (
                  <tr>
                    <td colSpan={4} className="mut">
                      Aucune prescription d'analyse.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid2">
        <section className="card" id="transmission">
          <h2 className="h2">Transmission sécurisée des résultats</h2>
          <Etat chargement={analyses.chargement} erreur={analyses.erreur} />
          {a && !resultats.length && <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>Aucun résultat validé à transmettre.</p>}
          {!!resultats.length && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} role="radiogroup" aria-label="Résultat à transmettre">
                {resultats.map((r) => {
                  const on = r.id === selection?.id;
                  const transmis = r.statut === 'transmis';
                  return (
                    <button
                      key={r.id}
                      className="opt"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setChoix(r.id)}
                      style={{ background: on ? '#FFF5F7' : '#FFFFFF', border: `1.5px solid ${on ? '#C2336A' : '#EBCFDB'}` }}
                    >
                      <span className="dot" style={{ border: `6px solid ${on ? '#C2336A' : '#E5D3DB'}`, background: '#FFFFFF' }} />
                      <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: 800, fontSize: 14 }}>
                          {r.libelle} · {jjmm(r.date)}
                        </span>
                        <span className="mut" style={{ fontSize: 12.5, fontWeight: 700 }}>
                          {r.valeur}
                        </span>
                      </span>
                      <span className={`chip ${transmis ? 'c-ok' : 'c-pr'}`}>{transmis ? 'Transmis · chiffré' : 'Validé · à transmettre'}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mut" style={{ fontSize: 12, fontWeight: 800 }} id="destinataires">
                Destinataires
              </p>
              <div className="row" style={{ gap: 18, flexWrap: 'wrap' }} role="group" aria-labelledby="destinataires">
                {DESTINATAIRES_BIOLOGIE.map((d) => {
                  const on = dests[d.id];
                  return (
                    <button key={d.id} className="rc" role="checkbox" aria-checked={on} onClick={() => setDests({ ...dests, [d.id]: !on })}>
                      <span className="box" style={{ background: on ? '#C2336A' : '#FFFFFF', border: `2px solid ${on ? '#C2336A' : '#D9B8C7'}` }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      </span>
                      {d.libelle}
                    </button>
                  );
                })}
              </div>
              <button
                className="btn bp"
                style={{ alignSelf: 'flex-start' }}
                onClick={transmettre}
                disabled={envoi || !selection || selection.statut === 'transmis' || !destinatairesChoisis.length}
              >
                <Icone nom="cadenas" />
                Transmettre de manière sécurisée
              </button>
              {selection?.statut === 'transmis' && (
                <p className="mut" style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Transmis le {jjmm(new Date(selection.transmisLe ?? Date.now()))} à :{' '}
                  {DESTINATAIRES_BIOLOGIE.filter((d) => selection.destinataires.includes(d.id))
                    .map((d) => d.libelle)
                    .join(', ')}
                  .
                </p>
              )}
              <Retour message={message} zone="transmission" />
            </>
          )}
        </section>

        <SectionContexte ctx={contexte.donnees} chargement={contexte.chargement} erreur={contexte.erreur} />

        <section className="card" id="signalements">
          <h2 className="h2">Signalements</h2>
          <p className="mut" style={{ fontSize: 13, fontWeight: 600, lineHeight: '19px' }}>
            Résultats nécessitant une communication ou une vérification par l'équipe.
          </p>
          <Etat chargement={analyses.chargement} erreur={analyses.erreur} />
          {a?.signalements.map((s) => <CarteSignalement key={s.id} s={s} />)}
          {a && !a.signalements.length && <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>Aucun signalement.</p>}
          {selection && !selection.signale && (
            <button className="btn bg" style={{ alignSelf: 'flex-start' }} onClick={signaler} disabled={envoi}>
              <Icone nom="triangle" />
              Signaler le résultat sélectionné
            </button>
          )}
          <Retour message={message} zone="signalements" />
        </section>

        <section className="card" id="fiabilite">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <h2 className="h2">Fiabilité du suivi biologique</h2>
            <span className="chip c-ia">IA documentaire</span>
          </div>
          <Etat chargement={analyses.chargement} erreur={analyses.erreur} />
          <div>
            {a?.fiabilite.map((c) => (
              <div className="chk" key={c.titre}>
                <span className={`chip ${c.niveau === 'ok' ? 'c-ok' : 'c-al'}`}>{c.niveau === 'ok' ? 'OK' : 'À noter'}</span>
                <div>
                  <p style={{ fontWeight: 800, fontSize: 14 }}>{c.titre}</p>
                  <p className="mut" style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {c.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Retour({ message, zone }: { message: { ok: boolean; texte: string; zone: string } | null; zone: string }) {
  if (!message || message.zone !== zone) return null;
  return (
    <p className={message.ok ? 'mut' : 'erreur'} role={message.ok ? 'status' : 'alert'} style={{ fontSize: 13, fontWeight: 700 }}>
      {message.texte}
    </p>
  );
}

function PuceStatut({ p }: { p: PrescriptionAnalyse }) {
  if (p.statut === 'resultat_valide') return <span className="chip c-ok">Résultat validé</span>;
  if (p.statut === 'en_cours') return <span className="chip c-al">En cours</span>;
  return <span className="chip c-mu">Transmis{p.transmisLe ? ` le ${jjmm(p.transmisLe)}` : ''}</span>;
}

function quand(iso: string): string {
  const d = new Date(iso);
  if (Date.now() - d.getTime() < 2 * 60_000) return 'À l’instant';
  return `${jjmm(d)} · ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

function CarteSignalement({ s }: { s: SignalementBiologie }) {
  const attente = s.statut === 'en_attente';
  return (
    <div className="sig">
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className={`chip ${attente ? 'c-al' : 'c-ok'}`}>{attente ? 'Signalé · en attente de lecture' : 'Communiqué'}</span>
        <span className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
          {quand(s.creeLe)}
        </span>
      </div>
      <p style={{ fontWeight: 800, fontSize: 14 }}>{s.titre}</p>
      <p className="mut" style={{ fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>
        {s.texte}
      </p>
    </div>
  );
}

function SectionContexte({ ctx, chargement, erreur }: { ctx: BiologieContexte | null; chargement: boolean; erreur: string | null }) {
  const cases: [string, string][] = ctx
    ? [
        ['Terme', formaterTerme(calculerTerme(ctx.dpa, aujourdhui()))],
        ['Groupe sanguin', ctx.groupeSanguin ? `${ctx.groupeSanguin}${ctx.rhesus ? ` Rhésus ${ctx.rhesus === 'negatif' ? 'négatif' : 'positif'}` : ''}` : 'Non renseigné'],
        [
          'Injection anti-D',
          ctx.antiD?.date
            ? `Prescrite le ${jjmm(ctx.antiD.date)} (${calculerTerme(ctx.dpa, dateLocale(ctx.antiD.date)).semaines} SA)`
            : ctx.antiD?.libelle ?? (ctx.rhesus === 'negatif' ? 'Non prescrite' : 'Non concernée'),
        ],
        ['Toxoplasmose', ctx.toxoImmunisee == null ? 'Non renseigné' : ctx.toxoImmunisee ? 'Immunisée' : 'Non immunisée'],
        ['Diabète gestationnel', ctx.diabeteDepuis ? `Depuis le ${jjmm(ctx.diabeteDepuis)}` : 'Non'],
        ['Traitement', ctx.traitements == null ? 'Non partagé' : ctx.traitements.length ? ctx.traitements.join(', ') : 'Aucun traitement à signaler'],
      ]
    : [];
  const nonPartages = ctx ? (['comptes_rendus', 'echographies'] as const).filter((c) => !ctx.categories.includes(c)) : [];
  const libelle = nonPartages.length === 2 ? "Les comptes rendus de consultation et d'échographie ne sont pas partagés" : nonPartages[0] === 'comptes_rendus' ? 'Les comptes rendus de consultation ne sont pas partagés' : "Les comptes rendus d'échographie ne sont pas partagés";
  return (
    <section className="card" id="contexte">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h2 className="h2">Contexte clinique utile</h2>
        <span className="chip c-mu">{ctx ? 'Autorisé par la patiente' : 'Non partagé'}</span>
      </div>
      <Etat chargement={chargement} erreur={erreur} />
      {ctx && (
        <>
          <div className="ctx">
            {cases.map(([k, v]) => (
              <div key={k}>
                <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
                  {k}
                </p>
                <p style={{ fontWeight: 800, fontSize: 15 }}>{v}</p>
              </div>
            ))}
          </div>
          {nonPartages.length > 0 && (
            <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
              {libelle} avec cet espace.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Etat({ chargement, erreur }: { chargement: boolean; erreur: string | null }) {
  if (erreur)
    return (
      <p className="note" role="alert">
        {erreur}
      </p>
    );
  if (chargement) return <p className="mut">Chargement…</p>;
  return null;
}
