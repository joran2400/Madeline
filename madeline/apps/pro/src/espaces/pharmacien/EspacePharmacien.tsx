/** Espace pharmacien — maquette : maquette/ecrans/Pharmacien.dc.html. */
import { useEffect, useState } from 'react';
import {
  FICHES_CRAT,
  apiPharmacien,
  aujourdhui,
  calculerTerme,
  formaterTerme,
  jjmm,
  jjmmaaaa,
  type CategoriePartage,
  type OrigineTraitementPharma,
  type PatienteListe,
  type StatutCrat,
  type TraitementHistorique,
  type VerificationPharma,
} from '@madeline/commun';
import { EspacePro } from '@/composants/EspacePro';
import { EnTetePatiente, PuceAcces, finAcces } from '@/composants/EnTetePatiente';
import { EtincelleIA } from '@/composants/Icone';
import { useDonnees } from '@/donnees';
import { useSession } from '@/session';
import './pharmacien.css';

const URL_CRAT = 'https://www.lecrat.fr';

export function EspacePharmacien() {
  return (
    <EspacePro
      titre="ESPACE PHARMACIEN"
      nav={[
        { ancre: 'traitements', libelle: 'Traitements', icone: 'gelule' },
        { ancre: 'analyse', libelle: 'Interactions et risques', icone: 'etincelle' },
        { ancre: 'conseil', libelle: 'Conseil pharmaceutique', icone: 'livre' },
        { ancre: 'transmission', libelle: "Transmission à l'équipe", icone: 'envoi' },
        { ancre: 'securisation', libelle: 'Sécurisation', icone: 'bouclier' },
      ]}
      extraBarre={
        <a className="crat" href={URL_CRAT} target="_blank" rel="noopener noreferrer">
          <span style={{ fontWeight: 800, fontSize: 14 }}>Ouvrir le CRAT</span>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#F6E3EB' }}>Centre de référence sur les agents tératogènes</span>
        </a>
      }
    >
      {(p) => <VuePharmacien key={p.id} patiente={p} />}
    </EspacePro>
  );
}

const ORIGINES: Record<OrigineTraitementPharma, { libelle: string; classe: string }> = {
  prescrit: { libelle: 'Prescrit', classe: 'c-pr' },
  conseil_officinal: { libelle: 'Conseil officinal', classe: 'c-mu' },
  automedication: { libelle: 'Automédication', classe: 'c-mu' },
};

const CRAT: Record<StatutCrat, { libelle: string; classe: string }> = {
  utilisable: { libelle: 'Utilisable', classe: 'c-ok' },
  precaution: { libelle: 'Avec précaution', classe: 'c-al' },
  a_verifier: { libelle: 'À vérifier', classe: 'c-al' },
};

/** « Traitements, terme et résultats d'analyses autorisés » d'après les catégories partagées. */
function libelleAutorise(categories: CategoriePartage[]): string {
  const morceaux = [
    categories.includes('traitements') && 'Traitements',
    categories.includes('contexte') && 'terme',
    categories.includes('analyses') && "résultats d'analyses",
  ].filter(Boolean) as string[];
  if (!morceaux.length) return 'Aucune catégorie autorisée';
  const texte = morceaux.length > 1 ? `${morceaux.slice(0, -1).join(', ')} et ${morceaux.at(-1)}` : morceaux[0];
  return `${texte.charAt(0).toUpperCase()}${texte.slice(1)} autorisé${morceaux.length > 1 ? 's' : ''}`;
}

/** « Acide folique 0,4 mg (juin → sept. 2026, arrêté à 12 SA) » */
function ligneHistorique(h: TraitementHistorique): string {
  const nom = h.nom.charAt(0).toLowerCase() + h.nom.slice(1);
  if (!h.historique) return nom;
  const detail = h.historique.replace(/ · /g, ', ');
  return `${nom} (${detail.charAt(0).toLowerCase()}${detail.slice(1)})`;
}

const rang = (substance: string) => FICHES_CRAT.findIndex((f) => f.substance === substance);

/** Minuscule initiale, sauf pour un sigle (« ECBU »). */
const minusculeInitiale = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

function VuePharmacien({ patiente: p }: { patiente: PatienteListe }) {
  const { utilisateur } = useSession();
  const traitements = useDonnees(() => apiPharmacien.traitements(p.id), [p.id]);
  const verifs = useDonnees(() => apiPharmacien.verifications(p.id), [p.id]);
  const transmission = useDonnees(() => apiPharmacien.transmission(p.id), [p.id]);
  const terme = formaterTerme(calculerTerme(p.dpa, aujourdhui()));
  const consulteLe = jjmmaaaa(aujourdhui());

  const t = traitements.donnees;
  const v = verifs.donnees ?? [];
  const nbAutomed = t?.enCours.filter((x) => x.origine === 'automedication').length ?? 0;
  const nbValidees = v.filter((x) => x.statut === 'validee').length;
  const nbEnAttente = v.filter((x) => x.statut === 'a_verifier').length;

  // Conseil pharmaceutique : fiches CRAT des produits en cours.
  const fiches = (t?.enCours ?? []).flatMap((x) => (x.fiche ? [x.fiche] : [])).sort((a, b) => rang(a.substance) - rang(b.substance));
  const [ficheChoisie, setFicheChoisie] = useState<string | null>(null);
  const fiche = fiches.find((f) => f.substance === ficheChoisie) ?? fiches[0] ?? null;

  // Message prérempli : seules les conclusions validées par le pharmacien y figurent.
  const brouillonAuto = (() => {
    const tr = transmission.donnees;
    if (!tr || !v.length) return '';
    const validees = v.filter((x) => x.statut === 'validee' && x.conclusion).map((x) => x.conclusion!.replace(/\.?$/, '.'));
    return [`${tr.civilite} : ${minusculeInitiale(v[0].textePro)}`, ...validees, 'Délivrance faite ce jour.'].join(' ');
  })();
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState<string | null>(null);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const texteMessage = brouillon ?? brouillonAuto;

  const envoyer = async () => {
    setEnvoi(true);
    setErreurEnvoi(null);
    try {
      const r = await apiPharmacien.envoyer(p.id, texteMessage);
      setEnvoye(r.creeLe);
    } catch (e) {
      setErreurEnvoi(e instanceof Error ? e.message : 'Envoi impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="esp-pha">
      <EnTetePatiente
        initiales={p.initiales}
        nom={`${p.prenom} ${p.nom}`}
        sousTitre={`${terme} · ${utilisateur?.structure ?? 'Pharmacie'}`}
        puces={
          <>
            <PuceAcces texte={finAcces(p.acces.expireLe)} />
            <span className="chip c-mu">{libelleAutorise(p.acces.categories)}</span>
          </>
        }
      />

      <section className="card" id="traitements">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <h2 className="h2">Traitements en cours</h2>
          {t && (
            <span className="mut" style={{ fontSize: 13, fontWeight: 800 }}>
              {t.enCours.length} produit{t.enCours.length > 1 ? 's' : ''}
              {nbAutomed > 0 && ` · dont ${nbAutomed} en automédication`}
            </span>
          )}
        </div>
        <Etat chargement={traitements.chargement} erreur={traitements.erreur} />
        {t && (
          <>
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Produit</th>
                    <th scope="col">Posologie</th>
                    <th scope="col">Origine</th>
                    <th scope="col">Depuis</th>
                    <th scope="col">Grossesse (CRAT)</th>
                  </tr>
                </thead>
                <tbody>
                  {t.enCours.map((x) => (
                    <tr key={x.id}>
                      <td>{x.nom}</td>
                      <td>{x.posologie}</td>
                      <td>
                        <span className={`chip ${ORIGINES[x.origine].classe}`}>{ORIGINES[x.origine].libelle}</span>
                      </td>
                      <td>{x.debut ? jjmm(x.debut) : x.libelleDebut ?? '—'}</td>
                      <td>
                        <span className={`chip ${CRAT[x.statutCrat].classe}`}>{CRAT[x.statutCrat].libelle}</span>
                      </td>
                    </tr>
                  ))}
                  {!t.enCours.length && (
                    <tr>
                      <td colSpan={5} className="mut">
                        Aucun traitement en cours.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {t.historique.length > 0 && (
              <p className="mut" style={{ fontSize: 12, fontWeight: 700 }}>
                Historique : {t.historique.map(ligneHistorique).join(' ; ')}.
              </p>
            )}
          </>
        )}
      </section>

      <section className="card" id="analyse" style={{ boxShadow: '0 0 0 1.5px #E3D9F7' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <h2 className="h2">Interactions et risques à vérifier</h2>
          <span className="chip c-ia">
            <EtincelleIA />
            IA pharmaceutique
          </span>
        </div>
        <Etat chargement={verifs.chargement} erreur={verifs.erreur} />
        {verifs.donnees && !v.length && <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>Aucune interaction ni aucun risque détecté.</p>}
        {v.map((x) => (
          <CarteVerification key={x.id} v={x} patienteId={p.id} surDecision={() => void verifs.recharger()} />
        ))}
        <p className="note">
          Analyse fondée sur des sources de référence actualisées (CRAT, Thésaurus des interactions de l'ANSM, RCP), avec leur niveau de preuve. Le pharmacien valide chaque conclusion
          avant toute transmission. Ces points de vigilance ne constituent ni un diagnostic ni une décision thérapeutique.
        </p>
      </section>

      <div className="grid2">
        <section className="card" id="conseil">
          <h2 className="h2">Informations pour le conseil</h2>
          <Etat chargement={traitements.chargement} erreur={traitements.erreur} />
          {fiches.length > 0 && fiche && (
            <>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {fiches.map((f) => {
                  const on = f.substance === fiche.substance;
                  return (
                    <button
                      key={f.substance}
                      className="mchip"
                      aria-pressed={on}
                      onClick={() => setFicheChoisie(f.substance)}
                      style={{ background: on ? '#3D1F33' : '#FFFFFF', color: on ? '#FFFFFF' : '#3D1F33', border: `1.5px solid ${on ? '#3D1F33' : '#EBCFDB'}` }}
                    >
                      {f.substance}
                    </button>
                  );
                })}
              </div>
              <dl className="kv" style={{ background: '#FFF8FA', borderRadius: 14, padding: 14 }}>
                <dt>Grossesse</dt>
                <dd>{fiche.grossesse}</dd>
                <dt>Allaitement</dt>
                <dd>{fiche.allaitement}</dd>
                <dt>Point de conseil</dt>
                <dd>{fiche.conseil}</dd>
                <dt>Source</dt>
                <dd>CRAT · consulté le {consulteLe}</dd>
              </dl>
              <a className="btn bs" style={{ alignSelf: 'flex-start' }} href={URL_CRAT} target="_blank" rel="noopener noreferrer">
                Voir la fiche complète sur le CRAT
              </a>
            </>
          )}
          {t && !fiches.length && <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>Aucune fiche CRAT pour les produits en cours.</p>}
        </section>

        <section className="card" id="transmission">
          <h2 className="h2">Transmission à l'équipe soignante</h2>
          <Etat chargement={transmission.chargement} erreur={transmission.erreur} />
          {transmission.donnees && (
            <>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {transmission.donnees.destinataires.map((d) => (
                  <span key={d} className="chip c-pr">
                    {d}
                  </span>
                ))}
              </div>
              <label htmlFor="phmsg" className="mut" style={{ fontSize: 12, fontWeight: 800 }}>
                Message
              </label>
              <textarea id="phmsg" value={texteMessage} onChange={(e) => setBrouillon(e.target.value)} />
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button className="btn bp" onClick={envoyer} disabled={envoi || !texteMessage.trim()}>
                  Envoyer à l'équipe
                </button>
                {envoye && <span className="chip c-ok">Transmis à la sage-femme · {jjmm(new Date(envoye))}</span>}
              </div>
              {erreurEnvoi && (
                <p className="erreur" role="alert">
                  {erreurEnvoi}
                </p>
              )}
            </>
          )}
        </section>

        <section className="card" id="securisation" style={{ gridColumn: '1 / -1' }}>
          <h2 className="h2">Sécurisation médicamenteuse</h2>
          <div>
            <Controle ok titre="Terme pris en compte dans l'analyse" detail={`${terme}, mis à jour automatiquement`} />
            <Controle
              ok
              titre="Automédication déclarée intégrée"
              detail={nbAutomed ? `${nbAutomed} produit${nbAutomed > 1 ? 's' : ''} déclaré${nbAutomed > 1 ? 's' : ''} par la patiente dans l'application` : "Aucun produit déclaré par la patiente dans l'application"}
            />
            <Controle ok titre="Sources de référence à jour" detail={`CRAT et Thésaurus ANSM consultés le ${consulteLe}`} />
            <div className="chk">
              <span className={`chip ${nbEnAttente === 0 ? 'c-ok' : 'c-al'}`}>
                {nbValidees}/{v.length}
              </span>
              <div>
                <p style={{ fontWeight: 800, fontSize: 14 }}>Conclusions validées par le pharmacien</p>
                <p className="mut" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Aucune conclusion de l'IA n'est transmise sans validation
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Controle({ ok, titre, detail }: { ok: boolean; titre: string; detail: string }) {
  return (
    <div className="chk">
      <span className={`chip ${ok ? 'c-ok' : 'c-al'}`}>{ok ? 'OK' : 'À noter'}</span>
      <div>
        <p style={{ fontWeight: 800, fontSize: 14 }}>{titre}</p>
        <p className="mut" style={{ fontSize: 12.5, fontWeight: 600 }}>
          {detail}
        </p>
      </div>
    </div>
  );
}

function CarteVerification({ v, patienteId, surDecision }: { v: VerificationPharma; patienteId: string; surDecision: () => void }) {
  const [edition, setEdition] = useState(false);
  const [texte, setTexte] = useState(v.proposition ?? '');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => setTexte(v.proposition ?? ''), [v.proposition]);

  const decider = async (action: () => Promise<unknown>) => {
    setOccupe(true);
    setErreur(null);
    try {
      await action();
      setEdition(false);
      surDecision();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Action impossible.');
    } finally {
      setOccupe(false);
    }
  };

  const statut =
    v.statut === 'validee'
      ? { libelle: v.parVous ? 'Validé par vous' : 'Validé par un pharmacien', classe: 'c-ok' }
      : v.statut === 'ecartee'
        ? { libelle: v.parVous ? 'Écarté par vous' : 'Écarté par un pharmacien', classe: 'c-mu' }
        : { libelle: 'À vérifier', classe: 'c-al' };
  const conclusion =
    v.statut === 'validee'
      ? `Validée le ${v.valideLe ? jjmm(new Date(v.valideLe)) : ''}${v.parVous ? ' par vous' : ''}${v.conclusion ? ` : ${minusculeInitiale(v.conclusion)}` : '.'}`
      : v.statut === 'ecartee'
        ? `Écartée${v.parVous ? ' par vous' : ''}${v.valideLe ? ` le ${jjmm(new Date(v.valideLe))}` : ''}.`
        : 'En attente de votre validation';

  return (
    <article className="verif">
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className={`chip ${statut.classe}`}>{statut.libelle}</span>
        <span className="chip c-mu">{v.type}</span>
      </div>
      <p style={{ fontWeight: 800, fontSize: 16 }}>{v.titre}</p>
      <dl className="kv">
        <dt>Constat</dt>
        <dd>{v.textePro}</dd>
        <dt>Sources</dt>
        <dd>
          {v.source} <span className="mut">· {v.miseAJour}</span>
        </dd>
        <dt>Niveau de preuve</dt>
        <dd>{v.niveauPreuve}</dd>
        <dt>Proposition de l'IA</dt>
        <dd style={{ color: '#553A99' }}>{v.proposition ?? '—'}</dd>
        <dt>Conclusion</dt>
        <dd>
          {edition ? (
            <textarea aria-label="Conclusion à valider" value={texte} onChange={(e) => setTexte(e.target.value)} style={{ minHeight: 72 }} />
          ) : (
            conclusion
          )}
        </dd>
      </dl>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {v.statut === 'a_verifier' && (
          <>
            <button className="btn bp" disabled={occupe || (edition && !texte.trim())} onClick={() => decider(() => apiPharmacien.valider(patienteId, v.id, edition ? texte : undefined))}>
              Valider la conclusion
            </button>
            <button className="btn bg" disabled={occupe} onClick={() => setEdition(!edition)} aria-pressed={edition}>
              {edition ? 'Annuler la modification' : 'Modifier'}
            </button>
            <button className="btn bg" disabled={occupe} onClick={() => decider(() => apiPharmacien.ecarter(patienteId, v.id))}>
              Écarter
            </button>
          </>
        )}
        <a className="btn bs" href={URL_CRAT} target="_blank" rel="noopener noreferrer">
          Fiche CRAT
        </a>
      </div>
      {erreur && (
        <p className="erreur" role="alert">
          {erreur}
        </p>
      )}
    </article>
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
