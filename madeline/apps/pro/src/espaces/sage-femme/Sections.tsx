/** Cartes de l'espace sage-femme (maquette SageFemme.dc.html), dans l'ordre de la maquette. */
import { useState, type FormEvent } from 'react';
import {
  QUESTIONS_RAPIDES_SAGE_FEMME,
  apiSageFemme,
  aujourdhui,
  calculerTerme,
  heureFr,
  jjmm,
  jourMois,
  type AlerteSageFemme,
  type DocumentSageFemme,
  type ExamenSageFemme,
  type MesureFoetaleSageFemme,
  type ReponseRechercheSageFemme,
  type StatutEtape,
  type SyntheseSageFemme,
} from '@madeline/commun';
import { Icone, type NomIcone } from '@/composants/Icone';
import { EtatSection, NonPartage, formaterNumero, quandMessage, useLecture } from './outils';

type PropsSection = { patienteId: string };

const enMessage = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue.');

// ───────────── Alertes de suivi à vérifier ─────────────

const ICONES_ALERTE: Record<AlerteSageFemme['icone'], NomIcone> = { goutte: 'goutte', flacon: 'flacon', gelule: 'gelule', calendrier: 'calendrier' };

export function CarteAlertes({ patienteId, surVerifiee }: PropsSection & { surVerifiee: () => void }) {
  const { donnees, chargement, erreur, muter } = useLecture(() => apiSageFemme.alertes(patienteId), [patienteId]);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const lues = donnees?.partage ? donnees.donnees : null;
  const enAttente = lues?.alertes.filter((a) => a.statut === 'a_verifier').length ?? 0;

  const verifier = async (a: AlerteSageFemme) => {
    setEnCours(a.id);
    setErreurAction(null);
    try {
      const maj = await apiSageFemme.verifierAlerte(patienteId, a.id);
      muter((d) => (d && d.partage ? { ...d, donnees: { ...d.donnees, alertes: d.donnees.alertes.map((x) => (x.id === a.id ? maj : x)) } } : d));
      surVerifiee();
    } catch (e) {
      setErreurAction(enMessage(e));
    } finally {
      setEnCours(null);
    }
  };

  return (
    <section className="card" id="alertes" style={{ gridColumn: '1 / -1' }} aria-labelledby="titre-alertes">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h2 className="h2" id="titre-alertes">Alertes de suivi à vérifier</h2>
        {lues && <span className="mut" style={{ fontSize: 13, fontWeight: 800 }}>{enAttente} en attente</span>}
      </div>
      <EtatSection chargement={chargement} erreur={erreur} />
      {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
      {lues && !lues.alertes.length && <p className="mut" style={{ fontSize: 13, fontWeight: 700 }}>Aucune alerte de suivi pour cette patiente.</p>}
      {lues?.alertes.map((a) => {
        const ouverte = a.statut === 'a_verifier';
        return (
          <div className="al" key={a.id}>
            <span style={{ flex: 'none', width: 40, height: 40, borderRadius: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: ouverte ? '#FFEFD9' : '#E2F3EE', color: ouverte ? '#7A4100' : '#1D6152' }}>
              <Icone nom={ICONES_ALERTE[a.icone] ?? 'calendrier'} />
            </span>
            <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className={`chip ${ouverte ? 'c-al' : 'c-ok'}`}>{ouverte ? 'À vérifier' : a.verifieParMoi ? 'Vérifiée par vous' : `Vérifiée · ${a.verifiePar ?? 'professionnel'}`}</span>
                <span className="chip c-ia">{a.origine}</span>
              </div>
              <p style={{ fontWeight: 800, fontSize: 15 }}>{a.titre}</p>
              <p className="mut" style={{ fontSize: 13, lineHeight: '19px', fontWeight: 600 }}>{a.texte}</p>
            </div>
            {ouverte && (
              <button className="btn bg" style={{ alignSelf: 'center' }} onClick={() => void verifier(a)} disabled={enCours === a.id}>
                {enCours === a.id ? 'Enregistrement…' : 'Marquer comme vérifiée'}
              </button>
            )}
          </div>
        );
      })}
      {erreurAction && <p className="erreur" role="alert">{erreurAction}</p>}
      {lues && lues.masquees > 0 && (
        <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
          {lues.masquees} alerte{lues.masquees > 1 ? 's' : ''} concernant des catégories non partagées par la patiente {lues.masquees > 1 ? 'ne sont pas affichées' : "n'est pas affichée"}.
        </p>
      )}
      <p className="note">Alertes de surveillance : elles signalent un point à vérifier et ne constituent ni un diagnostic ni une décision thérapeutique.</p>
    </section>
  );
}

// ───────────── Synthèse pour la consultation (IA de coordination) ─────────────

export function CarteSynthese({ patienteId, consultationLe }: PropsSection & { consultationLe: string | null }) {
  const { donnees, chargement, erreur, muter } = useLecture(() => apiSageFemme.synthese(patienteId), [patienteId]);
  const [action, setAction] = useState<'preparer' | 'valider' | 'enregistrer' | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [edition, setEdition] = useState<string[] | null>(null);
  const synthese = donnees?.partage ? donnees.donnees : null;
  const date = synthese?.consultationLe ?? consultationLe;

  const executer = async (nom: typeof action, appel: () => Promise<SyntheseSageFemme>) => {
    setAction(nom);
    setErreurAction(null);
    try {
      const s = await appel();
      muter({ partage: true, donnees: s });
      setEdition(null);
    } catch (e) {
      setErreurAction(enMessage(e));
    } finally {
      setAction(null);
    }
  };

  return (
    <section className="card" style={{ boxShadow: '0 0 0 1.5px #E3D9F7' }} aria-labelledby="titre-synthese">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h2 className="h2" id="titre-synthese">{date ? `Synthèse pour la consultation du ${jourMois(date)}` : 'Synthèse pour la prochaine consultation'}</h2>
        <span className="chip c-ia">IA de coordination</span>
      </div>
      <EtatSection chargement={chargement} erreur={erreur} />
      {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
      {donnees?.partage && !synthese && (
        <>
          <p className="mut" style={{ fontSize: 13, fontWeight: 600, lineHeight: '19px' }}>
            Préparez une synthèse à partir des données autorisées : examens, glycémies, traitements, mesures fœtales et signalements.
          </p>
          <button className="btn bp" style={{ alignSelf: 'flex-start' }} disabled={!!action} onClick={() => void executer('preparer', () => apiSageFemme.preparerSynthese(patienteId))}>
            {action === 'preparer' ? 'Préparation…' : 'Préparer la synthèse'}
          </button>
        </>
      )}
      {synthese && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {synthese.blocs.map((b, i) => (
              <div key={b.titre} style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingBottom: 8, borderBottom: '1px solid #F5E6EC' }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#553A99' }}>{edition ? <label htmlFor={`bloc-${i}`}>{b.titre}</label> : b.titre}</p>
                {edition ? (
                  <textarea id={`bloc-${i}`} value={edition[i]} onChange={(e) => setEdition(edition.map((t, j) => (j === i ? e.target.value : t)))} style={{ minHeight: 64, fontSize: 13.5 }} />
                ) : (
                  <p style={{ fontSize: 13.5, lineHeight: '19px', fontWeight: 600 }}>{b.texte}</p>
                )}
                <p className="mut" style={{ fontSize: 11.5, fontWeight: 700 }}>Source : {b.source}</p>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {synthese.statut === 'brouillon' && !edition && (
              <>
                <span className="chip c-ia">Brouillon IA · à relire</span>
                {synthese.modifiee && <span className="chip c-mu">Modifié par vous</span>}
                <button className="btn bp" disabled={!!action} onClick={() => void executer('valider', () => apiSageFemme.validerSynthese(patienteId, synthese.id))}>
                  {action === 'valider' ? 'Validation…' : 'Valider et ajouter au dossier'}
                </button>
                <button className="btn bg" disabled={!!action} onClick={() => setEdition(synthese.blocs.map((b) => b.texte))}>
                  Modifier
                </button>
              </>
            )}
            {synthese.statut === 'brouillon' && edition && (
              <>
                <button
                  className="btn bp"
                  disabled={!!action || edition.some((t) => !t.trim())}
                  onClick={() => void executer('enregistrer', () => apiSageFemme.modifierSynthese(patienteId, synthese.id, synthese.blocs.map((b, i) => ({ titre: b.titre, texte: edition[i] }))))}
                >
                  {action === 'enregistrer' ? 'Enregistrement…' : 'Enregistrer'}
                </button>
                <button className="btn bg" disabled={!!action} onClick={() => setEdition(null)}>
                  Annuler
                </button>
              </>
            )}
            {synthese.statut === 'validee' && <span className="chip c-ok">Validée par vous · ajoutée au dossier</span>}
          </div>
        </>
      )}
      {erreurAction && <p className="erreur" role="alert">{erreurAction}</p>}
    </section>
  );
}

// ───────────── Examens et rendez-vous ─────────────

const STATUTS_EXAMEN: Record<StatutEtape, [string, string]> = {
  realise: ['Réalisé', 'c-ok'],
  confirme: ['Confirmé', 'c-ok'],
  prescrit: ['Prescrit', 'c-pr'],
  a_planifier: ['À planifier', 'c-al'],
  semble_manquer: ['Non retrouvée', 'c-al'],
  a_aborder: ['À aborder', 'c-mu'],
};

const titreCourt = (t: string) => t.replace(/\s*\([^)]*\)\s*$/, '');
const capitaliser = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function quandExamen(e: ExamenSageFemme): string {
  if (e.date && e.dateFin) return e.terme ?? `${jjmm(e.date)}–${jjmm(e.dateFin)}`;
  if (e.date && e.heure && e.statut === 'confirme') return `${jjmm(e.date)} · ${heureFr(e.heure)}`;
  if (e.date) return e.terme ? `${e.terme} · ${jjmm(e.date)}` : jjmm(e.date);
  if (e.libelleQuand) {
    const fenetre = /entre (\d+) et (\d+) SA/i.exec(e.libelleQuand);
    if (fenetre) return `${fenetre[1]}–${fenetre[2]} SA`;
    return capitaliser(e.libelleQuand.split(' · ')[0]);
  }
  return '—';
}

const NB_EXAMENS = 7;

export function CarteExamens({ patienteId }: PropsSection) {
  const { donnees, chargement, erreur } = useLecture(() => apiSageFemme.examens(patienteId), [patienteId]);
  const [tout, setTout] = useState(false);
  const examens = donnees?.partage ? donnees.donnees : null;
  // Vue de suivi : le dernier examen réalisé, puis tout ce qui reste à faire.
  const dernierRealise = examens ? examens.map((e, i) => [e, i] as const).filter(([e]) => e.statut === 'realise').pop()?.[1] ?? -1 : -1;
  const suivi = examens ? examens.filter((e, i) => e.statut !== 'realise' || i === dernierRealise) : [];
  const affiches = tout ? (examens ?? []) : suivi.slice(0, NB_EXAMENS);

  return (
    <section className="card" id="examens" aria-labelledby="titre-examens">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="h2" id="titre-examens">Examens et rendez-vous</h2>
        <span className="chip c-ia">IA d'organisation</span>
      </div>
      <EtatSection chargement={chargement} erreur={erreur} />
      {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
      {examens && (
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th scope="col">Examen</th>
                <th scope="col">Terme / date</th>
                <th scope="col">Statut</th>
              </tr>
            </thead>
            <tbody>
              {affiches.map((e) => {
                const [libelle, cls] = STATUTS_EXAMEN[e.statut];
                return (
                  <tr key={e.id}>
                    <td>{titreCourt(e.titre)}</td>
                    <td>{quandExamen(e)}</td>
                    <td>
                      <span className={`chip ${cls}`}>{libelle}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {examens && examens.length > NB_EXAMENS && (
        <button className="btn bg" style={{ alignSelf: 'flex-start', minHeight: 36, padding: '0 14px', fontSize: 13 }} onClick={() => setTout(!tout)} aria-expanded={tout}>
          {tout ? 'Afficher le suivi en cours' : `Afficher tout le calendrier (${examens.length})`}
        </button>
      )}
      <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>Le calendrier prescrit n'est jamais modifié par l'IA : elle signale seulement les échéances qui semblent manquer.</p>
    </section>
  );
}

// ───────────── Évolution des mesures fœtales ─────────────

/** Courbe de référence de l'EPF (10e–90e percentile, g), mêmes repères que l'écran bébé de la patiente. */
const SA_REF = [12, 16, 20, 24, 28, 32, 36, 40];
const EPF_BAS = [10, 90, 290, 560, 950, 1500, 2300, 2900];
const EPF_HAUT = [25, 130, 380, 740, 1250, 1950, 2900, 3800];
const xSA = (sa: number) => 20 + ((sa - 12) / 28) * 400;
const yEPF = (g: number) => 116 - (g / 4000) * 112;

function libelleEcho(m: MesureFoetaleSageFemme) {
  const t = /(\d)(?:er|e) trimestre/.exec(m.document);
  return `${t ? `T${t[1]}` : 'Écho'} · ${jjmm(m.date)}`;
}

export function CarteMesures({ patienteId, dpa }: PropsSection & { dpa: string }) {
  const { donnees, chargement, erreur } = useLecture(() => apiSageFemme.mesures(patienteId), [patienteId]);
  const mesures = donnees?.partage ? donnees.donnees : null;
  const t = calculerTerme(dpa, aujourdhui());
  const saAujourdhui = t.semaines + t.jours / 7;
  const bande = [...SA_REF.map((sa, i) => `${xSA(sa)},${yEPF(EPF_BAS[i])}`), ...SA_REF.map((sa, i) => `${xSA(sa)},${yEPF(EPF_HAUT[i])}`).reverse()].join(' ');
  const avecEpf = mesures?.filter((m) => m.epf != null) ?? [];
  const nb = (v: number | null) => (v == null ? '—' : String(v).replace('.', ','));

  return (
    <section className="card" id="mesures" aria-labelledby="titre-mesures">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="h2" id="titre-mesures">Évolution des mesures fœtales</h2>
        <span className="chip c-ok">Mesures validées</span>
      </div>
      <EtatSection chargement={chargement} erreur={erreur} />
      {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
      {mesures && !mesures.length && <p className="mut" style={{ fontSize: 13, fontWeight: 700 }}>Aucune mesure validée dans les comptes rendus.</p>}
      {mesures && mesures.length > 0 && (
        <>
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th scope="col">Échographie</th>
                  <th scope="col">Terme</th>
                  <th scope="col">PC</th>
                  <th scope="col">PA</th>
                  <th scope="col">LF</th>
                  <th scope="col">EPF</th>
                </tr>
              </thead>
              <tbody>
                {mesures.map((m) => (
                  <tr key={m.id}>
                    <td title={m.document}>{libelleEcho(m)}</td>
                    <td>{m.saSemaines} + {m.saJours}</td>
                    <td>{nb(m.pc)}</td>
                    <td>{nb(m.pa)}</td>
                    <td>{nb(m.lf)}</td>
                    <td>{m.epf == null ? '—' : `${nb(m.epf)} g`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <svg
            width="100%"
            height="120"
            viewBox="0 0 440 120"
            preserveAspectRatio="none"
            role="img"
            aria-label={`Poids fœtal estimé placé dans la zone de référence${avecEpf[0] ? ` : ${avecEpf[0].epf} g à ${avecEpf[0].saSemaines} SA + ${avecEpf[0].saJours} j` : ''}`}
          >
            <polygon points={bande} fill="#F8D3E0" />
            {saAujourdhui >= 12 && saAujourdhui <= 40 && <line x1={xSA(saAujourdhui)} y1="0" x2={xSA(saAujourdhui)} y2="120" stroke="#553A99" strokeDasharray="3 3" />}
            {avecEpf.map((m) => (
              <circle key={m.id} cx={xSA(m.saSemaines + m.saJours / 7)} cy={yEPF(m.epf!)} r="6" fill="#C2336A" stroke="#FFFFFF" strokeWidth="2" />
            ))}
          </svg>
        </>
      )}
      <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>EPF sur la courbe de référence de la maternité · mesures extraites des comptes rendus, sans estimation à partir d'image.</p>
    </section>
  );
}

// ───────────── Résultats et comptes rendus + recherche ─────────────

const NOMS_CATEGORIES: Record<string, string> = {
  comptes_rendus: 'comptes rendus médicaux',
  analyses: "résultats d'analyses",
  echographies: 'échographies',
};

const ABREVIATIONS: Record<string, string> = { 'Numération formule sanguine': 'NFS' };

function titreDocument(d: DocumentSageFemme) {
  return ABREVIATIONS[d.titre] ?? d.titre.replace(/^Compte rendu — /, 'CR ');
}

function typeDocument(d: DocumentSageFemme): [string, string] {
  if (d.signale) return ['Signalé', 'c-al'];
  if (d.categorie === 'analyses') return ['Analyse', 'c-mu'];
  if (d.categorie === 'echographies') return ['Échographie', 'c-mu'];
  return ['Compte rendu', 'c-mu'];
}

const NB_DOCUMENTS = 4;

export function CarteResultats({ patienteId }: PropsSection) {
  const { donnees, chargement, erreur } = useLecture(() => apiSageFemme.documents(patienteId), [patienteId]);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [tout, setTout] = useState(false);
  const [question, setQuestion] = useState('');
  const [reponse, setReponse] = useState<ReponseRechercheSageFemme | null>(null);
  const [recherche, setRecherche] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState<string | null>(null);
  const lus = donnees?.partage ? donnees.donnees : null;
  // « Résultats et comptes rendus » : les ordonnances sont dans l'espace médicaments.
  const documents = lus?.documents.filter((d) => d.categorie !== 'ordonnances') ?? [];
  const nonPartagees = lus?.nonPartagees.filter((c) => c !== 'traitements') ?? [];
  const affiches = tout ? documents : documents.slice(0, NB_DOCUMENTS);

  const demander = async (q: string) => {
    setQuestion(q);
    setRecherche(true);
    setErreurRecherche(null);
    try {
      setReponse(await apiSageFemme.rechercher(patienteId, q));
    } catch (e) {
      setErreurRecherche(enMessage(e));
    } finally {
      setRecherche(false);
    }
  };

  const soumettre = (e: FormEvent) => {
    e.preventDefault();
    if (question.trim()) void demander(question.trim());
  };

  return (
    <section className="card" id="resultats" aria-labelledby="titre-resultats">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="h2" id="titre-resultats">Résultats et comptes rendus</h2>
        <span className="mut" style={{ fontSize: 12, fontWeight: 800 }}>Autorisés</span>
      </div>
      <EtatSection chargement={chargement} erreur={erreur} />
      {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
      {lus && !documents.length && !nonPartagees.length && <p className="mut" style={{ fontSize: 13, fontWeight: 700 }}>Aucun document dans le dossier.</p>}
      {affiches.map((d) => {
        const [type, cls] = typeDocument(d);
        const estOuvert = ouvert === d.id;
        return (
          <div key={d.id} style={{ borderBottom: '1px solid #F5E6EC' }}>
            <div className="row" style={{ justifyContent: 'space-between', minHeight: 52, gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                <p style={{ fontWeight: 800, fontSize: 14 }}>{titreDocument(d)}</p>
                <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
                  {jjmm(d.date)} · {d.auteur}
                </p>
              </div>
              <span className={`chip ${cls}`}>{type}</span>
              <button className="btn bg" style={{ minHeight: 36, padding: '0 14px', fontSize: 13 }} aria-expanded={estOuvert} onClick={() => setOuvert(estOuvert ? null : d.id)}>
                {estOuvert ? 'Fermer' : 'Ouvrir'}
              </button>
            </div>
            {estOuvert && (
              <div style={{ background: '#FFF8FA', borderRadius: 14, padding: 12, margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <p style={{ fontSize: 13.5, fontWeight: 800 }}>{d.titre}</p>
                <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>{d.resume}</p>
                {d.infos.length > 0 && (
                  <table style={{ fontSize: 12.5 }}>
                    <tbody>
                      {d.infos.map(([k, v]) => (
                        <tr key={k}>
                          <th scope="row" style={{ whiteSpace: 'normal' }}>{k}</th>
                          <td>{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="mut" style={{ fontSize: 11.5, fontWeight: 700 }}>Informations extraites par l'IA documentaire · le document original fait foi.</p>
              </div>
            )}
          </div>
        );
      })}
      {documents.length > NB_DOCUMENTS && (
        <button className="btn bg" style={{ alignSelf: 'flex-start', minHeight: 36, padding: '0 14px', fontSize: 13 }} onClick={() => setTout(!tout)} aria-expanded={tout}>
          {tout ? 'Afficher les plus récents' : `Afficher tous les documents (${documents.length})`}
        </button>
      )}
      {nonPartagees.length > 0 && (
        <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
          <span className="chip c-mu" style={{ marginRight: 6 }}>Non partagé par la patiente</span>
          {nonPartagees.map((c) => NOMS_CATEGORIES[c] ?? c).join(', ')}
        </p>
      )}
      {lus && (
        <>
          <form className="field" onSubmit={soumettre} role="search">
            <span style={{ color: "#7A5A6C", display: "inline-flex" }}><Icone d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" /></span>
            <label htmlFor="sfq" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
              Rechercher une information dans le dossier
            </label>
            <input id="sfq" placeholder="Rechercher une information dans le dossier…" value={question} onChange={(e) => setQuestion(e.target.value)} />
            <button className="btn bp" style={{ minHeight: 38 }} type="submit" disabled={recherche}>
              Chercher
            </button>
          </form>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {QUESTIONS_RAPIDES_SAGE_FEMME.map((q) => (
              <button key={q} className="q" onClick={() => void demander(q)} disabled={recherche}>
                {q}
              </button>
            ))}
          </div>
          {erreurRecherche && <p className="erreur" role="alert">{erreurRecherche}</p>}
          {reponse && (
            <div style={{ background: '#FBF8FE', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }} aria-live="polite">
              <span className="chip c-ia" style={{ alignSelf: 'flex-start' }}>IA documentaire</span>
              <p style={{ fontSize: 13.5, fontWeight: 700, lineHeight: '19px' }}>{reponse.reponse}</p>
              <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>Source : {reponse.source}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ───────────── Coordination du suivi prénatal ─────────────

export function CarteCoordination({ patienteId }: PropsSection) {
  const { donnees, chargement, erreur, muter } = useLecture(() => apiSageFemme.coordination(patienteId), [patienteId]);
  const [brouillon, setBrouillon] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const coordination = donnees?.partage ? donnees.donnees : null;

  const envoyer = async () => {
    const texte = brouillon.trim();
    if (!texte) return;
    setEnvoi(true);
    setErreurEnvoi(null);
    try {
      const m = await apiSageFemme.envoyerMessage(patienteId, texte);
      muter((d) => (d && d.partage ? { ...d, donnees: { ...d.donnees, messages: [m, ...d.donnees.messages] } } : d));
      setBrouillon('');
    } catch (e) {
      setErreurEnvoi(enMessage(e));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <section className="card" id="coordination" aria-labelledby="titre-coordination">
      <h2 className="h2" id="titre-coordination">Coordination du suivi prénatal</h2>
      <EtatSection chargement={chargement} erreur={erreur} />
      {donnees && !donnees.partage && <NonPartage message={donnees.message} />}
      {coordination && (
        <>
          {coordination.equipe.length > 0 && (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {coordination.equipe.map((m) => (
                <span key={m.libelle + m.role} className="chip c-pr">
                  {m.role ? `${m.libelle} · ${m.role}` : m.libelle}
                </span>
              ))}
            </div>
          )}
          {coordination.messages.map((m) => (
            <div key={m.id} style={{ background: '#FFF8FA', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <p style={{ fontWeight: 800, fontSize: 13 }}>{m.deMoi ? 'Vous · sage-femme' : m.auteur}</p>
                <span className="mut" style={{ fontSize: 12, fontWeight: 700 }}>{quandMessage(m.creeLe)}</span>
              </div>
              <p style={{ fontSize: 13.5, lineHeight: '19px', fontWeight: 600, whiteSpace: 'pre-wrap' }}>{m.texte}</p>
            </div>
          ))}
          <label htmlFor="sfmsg" className="mut" style={{ fontSize: 12, fontWeight: 800 }}>
            Transmission à l'équipe
          </label>
          <textarea id="sfmsg" placeholder="Écrire une transmission…" value={brouillon} onChange={(e) => setBrouillon(e.target.value)} />
          {erreurEnvoi && <p className="erreur" role="alert">{erreurEnvoi}</p>}
          <button className="btn bp" style={{ alignSelf: 'flex-start' }} onClick={() => void envoyer()} disabled={envoi}>
            {envoi ? 'Envoi…' : "Envoyer à l'équipe"}
          </button>
        </>
      )}
    </section>
  );
}

// ───────────── Numéro d'information et d'urgence ─────────────

const styleTuile = { background: 'rgba(255,255,255,.1)', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 4 } as const;
const styleLibelle = { fontSize: 12, fontWeight: 800, color: '#F3C6D7' } as const;
const styleSaisie = { minHeight: 44, borderRadius: 12, border: '1.5px solid rgba(255,255,255,.35)', background: 'rgba(255,255,255,.08)', color: '#FFFFFF', font: 'inherit', fontSize: 18, fontWeight: 800, padding: '0 12px', width: '100%', boxSizing: 'border-box' } as const;

export function CarteUrgence({ patienteId }: PropsSection) {
  const { donnees, chargement, erreur, muter } = useLecture(() => apiSageFemme.numeros(patienteId), [patienteId]);
  const [edition, setEdition] = useState<{ numeroMaternite: string; numeroCabinet: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const [enregistre, setEnregistre] = useState(false);
  const numeros = donnees?.partage ? donnees.donnees : null;

  const enregistrer = async (e: FormEvent) => {
    e.preventDefault();
    if (!edition) return;
    setEnvoi(true);
    setErreurEnvoi(null);
    try {
      muter({ partage: true, donnees: await apiSageFemme.modifierNumeros(patienteId, edition) });
      setEdition(null);
      setEnregistre(true);
    } catch (err) {
      setErreurEnvoi(enMessage(err));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <section className="card" id="urgence" style={{ background: '#3D1F33', color: '#FFFFFF' }} aria-labelledby="titre-urgence">
      <h2 className="h2" id="titre-urgence">Numéro d'information et d'urgence</h2>
      <p style={{ fontSize: 13.5, lineHeight: '19px', fontWeight: 600, color: '#F6E3EB' }}>Numéros affichés dans l'application de la patiente.</p>
      {erreur && <p role="alert" style={{ color: '#F3C6D7', fontWeight: 700, fontSize: 13 }}>{erreur}</p>}
      {chargement && <p style={{ color: '#F6E3EB', fontSize: 13, fontWeight: 700 }}>Chargement…</p>}
      {donnees && !donnees.partage && (
        <p style={{ fontSize: 13, fontWeight: 700, color: '#F6E3EB' }}>
          <span className="chip c-mu" style={{ marginRight: 6 }}>Non partagé par la patiente</span>
          Contexte clinique non partagé : la maternité de la patiente n'est pas accessible.
        </p>
      )}
      {numeros && (
        <form onSubmit={enregistrer} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
            <div style={styleTuile}>
              <p style={styleLibelle}>Urgence vitale</p>
              <p style={{ fontSize: 22, fontWeight: 800 }}>{numeros.numeroUrgence}</p>
            </div>
            <div style={styleTuile}>
              {edition ? (
                <>
                  <label htmlFor="num-maternite" style={styleLibelle}>Maternité · 24 h/24</label>
                  <input id="num-maternite" style={styleSaisie} inputMode="tel" autoComplete="off" value={edition.numeroMaternite} onChange={(e) => setEdition({ ...edition, numeroMaternite: e.target.value })} required />
                </>
              ) : (
                <>
                  <p style={styleLibelle}>Maternité · 24 h/24</p>
                  <p style={{ fontSize: 22, fontWeight: 800 }}>{formaterNumero(numeros.numeroMaternite)}</p>
                </>
              )}
            </div>
            <div style={styleTuile}>
              {edition ? (
                <>
                  <label htmlFor="num-cabinet" style={styleLibelle}>Information · sage-femme</label>
                  <input id="num-cabinet" style={styleSaisie} inputMode="tel" autoComplete="off" value={edition.numeroCabinet} onChange={(e) => setEdition({ ...edition, numeroCabinet: e.target.value })} />
                </>
              ) : (
                <>
                  <p style={styleLibelle}>Information · sage-femme</p>
                  <p style={{ fontSize: 22, fontWeight: 800 }}>{formaterNumero(numeros.numeroCabinet)}</p>
                </>
              )}
            </div>
          </div>
          {erreurEnvoi && <p role="alert" style={{ color: '#F3C6D7', fontWeight: 700, fontSize: 13 }}>{erreurEnvoi}</p>}
          {enregistre && !edition && (
            <span className="chip c-ok" style={{ alignSelf: 'flex-start' }}>
              Numéros mis à jour · affichés dans l'application de la patiente
            </span>
          )}
          {edition ? (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" type="submit" style={{ background: '#FFFFFF', color: '#3D1F33' }} disabled={envoi}>
                {envoi ? 'Enregistrement…' : 'Enregistrer les numéros'}
              </button>
              <button className="btn" type="button" style={{ background: 'transparent', color: '#FFFFFF', border: '1.5px solid rgba(255,255,255,.4)' }} onClick={() => setEdition(null)} disabled={envoi}>
                Annuler
              </button>
            </div>
          ) : (
            <button
              className="btn"
              type="button"
              style={{ alignSelf: 'flex-start', background: '#FFFFFF', color: '#3D1F33' }}
              onClick={() => {
                setEnregistre(false);
                setEdition({ numeroMaternite: numeros.numeroMaternite, numeroCabinet: numeros.numeroCabinet ?? '' });
              }}
            >
              Modifier les numéros
            </button>
          )}
        </form>
      )}
    </section>
  );
}
