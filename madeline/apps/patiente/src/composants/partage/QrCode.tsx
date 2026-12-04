/** QR code réel (bibliothèque `qrcode`, JavaScript pur) rendu avec react-native-svg. */
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { create } from 'qrcode';
import { couleurs } from '@madeline/commun';

/** Un tracé unique (un carré par module sombre) : léger à rendre, même sur mobile. */
function traceQr(valeur: string): { taille: number; d: string } {
  const qr = create(valeur, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const donnees = qr.modules.data;
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (donnees[y * n + x]) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { taille: n, d };
}

export function QrCode({ valeur, taille = 200, libelle }: { valeur: string; taille?: number; libelle: string }) {
  const { taille: n, d } = useMemo(() => traceQr(valeur), [valeur]);
  return (
    <Svg width={taille} height={taille} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={libelle} accessibilityLabel={libelle}>
      <Rect x={0} y={0} width={n} height={n} fill={couleurs.blanc} />
      <Path d={d} fill={couleurs.prune} />
    </Svg>
  );
}
