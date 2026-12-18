// Ícone de "carregando" com as duas engrenagens da logo Varivelox (a grande e a pequena encaixadas),
// girando juntas em sentidos opostos, na proporção dos dentes.
import React from 'react';

function engrenagem(r, dentes, altura) {
  // contorno com dentes trapezoidais + furo central (fill-rule evenodd)
  const pts = [];
  const passo = (Math.PI * 2) / dentes;
  const rb = r - altura;
  for (let i = 0; i < dentes; i++) {
    const a = i * passo;
    const q = passo / 4;
    pts.push([rb, a - q * 1.25], [r, a - q * 0.7], [r, a + q * 0.7], [rb, a + q * 1.25]);
  }
  const d = pts.map(([rr, a], i) => `${i ? 'L' : 'M'}${(rr * Math.cos(a)).toFixed(2)} ${(rr * Math.sin(a)).toFixed(2)}`).join(' ') + ' Z';
  const furo = r * 0.42;
  return `${d} M${furo} 0 A${furo} ${furo} 0 1 0 ${-furo} 0 A${furo} ${furo} 0 1 0 ${furo} 0 Z`;
}

const GRANDE = { r: 30, dentes: 12, h: 7 };
const PEQUENA = { r: 16, dentes: 7, h: 5.5 };

export default function Engrenagens({ size = 96, cor = '#4b4b4d', destaque, velocidade = 3 }) {
  // engrenagem pequena encaixada no alto, à esquerda da grande (como na logo)
  const dist = GRANDE.r + PEQUENA.r - GRANDE.h * 0.75;
  const ang = (-135 * Math.PI) / 180;
  const px = 55 + dist * Math.cos(ang), py = 58 + dist * Math.sin(ang);
  const tempoPequena = velocidade * (PEQUENA.dentes / GRANDE.dentes);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Carregando">
      <style>{`
        @keyframes vx-gira { to { transform: rotate(360deg); } }
        @keyframes vx-gira-inv { to { transform: rotate(-360deg); } }
        .vx-g1 { animation: vx-gira ${velocidade}s linear infinite; transform-box: fill-box; transform-origin: center; }
        .vx-g2 { animation: vx-gira-inv ${tempoPequena.toFixed(2)}s linear infinite; transform-box: fill-box; transform-origin: center; }
      `}</style>
      <g transform="translate(55 58)"><path className="vx-g1" d={engrenagem(GRANDE.r, GRANDE.dentes, GRANDE.h)} fill={cor} fillRule="evenodd" /></g>
      <g transform={`translate(${px.toFixed(2)} ${py.toFixed(2)})`}><path className="vx-g2" d={engrenagem(PEQUENA.r, PEQUENA.dentes, PEQUENA.h)} fill={destaque || cor} fillRule="evenodd" /></g>
    </svg>
  );
}
