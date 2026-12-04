/** En-tête patiente des espaces pro : avatar, nom, sous-titre, puces d'accès (maquettes pro). */
import type { ReactNode } from 'react';
import { icones } from './Icone';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « jusqu'au 26 nov. 10 h 42 » */
export function finAcces(iso: string): string {
  const d = new Date(iso);
  return `jusqu'au ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

export function EnTetePatiente({ initiales, nom, sousTitre, puces }: { initiales: string; nom: string; sousTitre: string; puces: ReactNode }) {
  return (
    <header className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
      <div className="row">
        <span className="av" style={{ width: 56, height: 56, fontSize: 18, background: '#FCE4EC', color: '#9C2356' }}>
          {initiales}
        </span>
        <div>
          <h1 className="serif" style={{ fontSize: 30, fontWeight: 700, lineHeight: '36px' }}>
            {nom}
          </h1>
          <p className="mut" style={{ fontSize: 14, fontWeight: 700 }}>
            {sousTitre}
          </p>
        </div>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {puces}
      </div>
    </header>
  );
}

/** Puce verte « Accès par QR code · … » avec cadenas. */
export function PuceAcces({ texte }: { texte: string }) {
  return (
    <span className="chip c-ok">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icones.cadenas} />
      </svg>
      Accès par QR code · {texte}
    </span>
  );
}
