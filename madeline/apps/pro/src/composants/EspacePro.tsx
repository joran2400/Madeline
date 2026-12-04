/**
 * Coquille commune des trois espaces professionnels (maquettes SageFemme / Biologiste / Pharmacien) :
 * barre latérale prune (marque, navigation par ancres, patientes ou note), contenu à droite.
 * Le professionnel n'accède qu'aux patientes ayant un accès QR code valide.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { apiPro, calculerTerme, aujourdhui, formaterTerme, type PatienteListe } from '@madeline/commun';
import { useDonnees } from '@/donnees';
import { useSession } from '@/session';
import { Icone, type NomIcone } from './Icone';

export type LienNav = { ancre: string; libelle: string; icone: NomIcone };

type Props = {
  /** Ex. « ESPACE SAGE-FEMME » */
  titre: string;
  nav: LienNav[];
  /** Affiche la liste « MES PATIENTES » (espace sage-femme). */
  listePatientes?: boolean;
  /** Note affichée en bas de la barre (ex. biologiste). */
  note?: ReactNode;
  /** Contenu (bouton, lien…) ajouté sous la navigation (ex. « Ouvrir le CRAT »). */
  extraBarre?: ReactNode;
  children: (patiente: PatienteListe, recharger: () => void) => ReactNode;
};

export function EspacePro({ titre, nav, listePatientes = false, note, extraBarre, children }: Props) {
  const { deconnecter } = useSession();
  const [params, setParams] = useSearchParams();
  const { donnees: patientes, erreur, chargement, recharger } = useDonnees(() => apiPro.patientes());
  const [ancreActive, setAncreActive] = useState(nav[0]?.ancre);
  const [saisieCode, setSaisieCode] = useState(false);

  const idChoisi = params.get('patiente');
  const patiente = patientes?.find((p) => p.id === idChoisi) ?? patientes?.[0] ?? null;

  const aller = (ancre: string) => {
    setAncreActive(ancre);
    document.getElementById(ancre)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="page">
      <aside className="side" aria-label={`Navigation ${titre.toLowerCase()}`}>
        <div>
          <p className="serif" style={{ fontSize: 24, fontStyle: 'italic', fontWeight: 500, color: '#F3C6D7' }}>
            Madeline
          </p>
          <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', color: '#E6C3D2' }}>{titre}</p>
        </div>
        <nav className="nav">
          {nav.map((l) => (
            <a
              key={l.ancre}
              href={`#${l.ancre}`}
              className={l.ancre === ancreActive ? 'actif' : undefined}
              aria-current={l.ancre === ancreActive ? 'true' : undefined}
              onClick={(e) => {
                e.preventDefault();
                aller(l.ancre);
              }}
            >
              <Icone nom={l.icone} />
              {l.libelle}
            </a>
          ))}
        </nav>
        {extraBarre}
        {listePatientes && patientes && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', color: '#E6C3D2', padding: '0 10px 4px' }}>MES PATIENTES</p>
            {patientes.map((p) => {
              const actif = p.id === patiente?.id;
              const t = calculerTerme(p.dpa, aujourdhui());
              return (
                <button key={p.id} className={`pt${actif ? ' actif' : ''}`} aria-current={actif ? 'true' : undefined} onClick={() => setParams({ patiente: p.id })}>
                  <span className="av" style={actif ? { background: '#F3C6D7', color: '#3D1F33' } : { background: '#5C3A4C', color: '#FFFFFF' }}>
                    {p.initiales}
                  </span>
                  <span style={{ flex: 1 }}>
                    {p.prenom} {p.nom}
                    <br />
                    <span style={{ fontSize: 12, color: actif ? '#F3C6D7' : '#E6C3D2' }}>{actif ? formaterTerme(t) : `${t.semaines} SA`}</span>
                  </span>
                  {p.alertesAVerifier > 0 && <span className="chip c-al">{p.alertesAVerifier}</span>}
                </button>
              );
            })}
          </div>
        )}
        {note && (
          <div className="note" style={{ background: 'rgba(255,255,255,.08)', color: '#F6E3EB' }}>
            {note}
          </div>
        )}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }} className="nav">
          <a href="#code" onClick={(e) => { e.preventDefault(); setSaisieCode(true); }}>
            <Icone nom="qrcode" />
            Saisir un code patiente
          </a>
          <a href="#deconnexion" onClick={(e) => { e.preventDefault(); deconnecter(); }}>
            <Icone nom="sortie" />
            Se déconnecter
          </a>
        </div>
      </aside>

      <main className="content">
        {chargement && <p className="mut">Chargement…</p>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {(saisieCode || (!chargement && !erreur && !patiente)) && (
          <SaisieCode
            aucunePatiente={!patiente}
            surFermer={patiente ? () => setSaisieCode(false) : undefined}
            surAcces={(id) => {
              setSaisieCode(false);
              setParams({ patiente: id });
              void recharger();
            }}
          />
        )}
        {patiente && !saisieCode && children(patiente, () => void recharger())}
      </main>
    </div>
  );
}

/** Saisie du code affiché sous le QR code de la patiente (équivalent du scan). */
function SaisieCode({ aucunePatiente, surAcces, surFermer }: { aucunePatiente: boolean; surAcces: (patienteId: string) => void; surFermer?: () => void }) {
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  const valider = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      const a = await apiPro.utiliserCode(code);
      surAcces(a.patienteId);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Code invalide.');
    }
  };

  return (
    <section className="card" style={{ maxWidth: 560 }}>
      <h2 className="h2">{aucunePatiente ? 'Aucune patiente accessible' : 'Accéder à un nouveau dossier'}</h2>
      <p className="mut" style={{ fontSize: 14, fontWeight: 600, lineHeight: '20px' }}>
        Scannez le QR code présenté par la patiente, ou saisissez le code affiché en dessous (ex. MDL-K7P-4QX). L'accès est valable 24 h et limité aux
        catégories qu'elle a choisies.
      </p>
      <form onSubmit={valider} className="field">
        <Icone nom="qrcode" />
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MDL-XXX-XXX" aria-label="Code d'accès de la patiente" autoFocus />
        <button className="btn bp" type="submit" disabled={!code.trim()}>
          Accéder
        </button>
      </form>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {surFermer && (
        <button className="btn bg" style={{ alignSelf: 'flex-start' }} onClick={surFermer}>
          Annuler
        </button>
      )}
    </section>
  );
}
