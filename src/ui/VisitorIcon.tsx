import type { ReactElement } from 'react';
import type { VisitorId } from '../data/visitors';

const S = { stroke: '#4a3b2a', strokeWidth: 3.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const DRAW: Record<VisitorId, ReactElement> = {
  shiokara: (
    <g>
      <path d="M50 30 C30 22 10 24 6 30 C12 36 32 36 50 34 Z M50 30 C70 22 90 24 94 30 C88 36 68 36 50 34 Z" fill="#eef5f7" {...S} strokeWidth={2.5} />
      <path d="M50 38 C32 36 14 42 12 48 C20 52 36 48 50 42 Z M50 38 C68 36 86 42 88 48 C80 52 64 48 50 42 Z" fill="#eef5f7" {...S} strokeWidth={2.5} />
      <rect x="46" y="38" width="8" height="46" rx="4" fill="#b9c4ca" {...S} strokeWidth={2.5} />
      <rect x="46" y="78" width="8" height="14" rx="4" fill="#1c1d1f" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="32" rx="7" ry="8" fill="#4a4a3a" {...S} strokeWidth={2.5} />
      <circle cx="43" cy="20" r="7" fill="#3f8fb0" {...S} strokeWidth={2.5} />
      <circle cx="57" cy="20" r="7" fill="#3f8fb0" {...S} strokeWidth={2.5} />
    </g>
  ),
  monshiro: (
    <g>
      <path d="M50 44 C34 14 8 22 14 46 C18 58 36 56 50 50 Z M50 44 C66 14 92 22 86 46 C82 58 64 56 50 50 Z" fill="#fbfaf5" {...S} />
      <path d="M50 52 C36 58 26 78 38 84 C46 88 50 70 50 60 Z M50 52 C64 58 74 78 62 84 C54 88 50 70 50 60 Z" fill="#fbfaf5" {...S} />
      <path d="M18 30 Q22 22 30 22 L26 32 Z M82 30 Q78 22 70 22 L74 32 Z" fill="#3a3835" />
      <circle cx="32" cy="42" r="3.5" fill="#3a3835" />
      <circle cx="68" cy="42" r="3.5" fill="#3a3835" />
      <ellipse cx="50" cy="56" rx="4" ry="20" fill="#3a3834" />
      <path d="M48 38 Q44 24 38 20 M52 38 Q56 24 62 20" fill="none" {...S} strokeWidth={2} />
    </g>
  ),
  tonosama: (
    <g>
      <path d="M40 62 L22 40 L14 84 M60 62 L78 40 L86 84" fill="none" stroke="#6f8a3a" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 48 L28 56 M60 48 L72 56" {...S} />
      <ellipse cx="50" cy="60" rx="12" ry="28" fill="#9a8052" {...S} />
      <ellipse cx="50" cy="36" rx="12" ry="12" fill="#7b9442" {...S} />
      <ellipse cx="50" cy="22" rx="9" ry="10" fill="#6f8a3a" {...S} />
      <circle cx="43" cy="20" r="3" fill="#6b5b3a" />
      <circle cx="57" cy="20" r="3" fill="#6b5b3a" />
      <path d="M46 13 Q40 4 34 2 M54 13 Q60 4 66 2" fill="none" {...S} strokeWidth={2} />
    </g>
  ),
  dangomushi: (
    <g>
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d={`M30 ${34 + i * 7} L20 ${38 + i * 7} M70 ${34 + i * 7} L80 ${38 + i * 7}`} {...S} strokeWidth={2.5} />
      ))}
      {/* 尾節（台形で 先が 切れる）と 尾肢 */}
      <path d="M42 82 L44 94 L56 94 L58 82 Z" fill="#4a4945" {...S} strokeWidth={2.5} />
      <path d="M40 86 l-4 6 M60 86 l4 6" {...S} strokeWidth={2.5} />
      <path d="M26 40 Q26 22 50 22 Q74 22 74 40 L72 70 Q68 86 50 86 Q32 86 28 70 Z" fill="#55544f" {...S} />
      {Array.from({ length: 10 }, (_, i) => {
        const y = 32 + i * (i < 7 ? 6.5 : 4.5) - (i >= 7 ? (i - 6) * 2 : 0);
        const w = i < 6 ? 24 : 24 - (i - 5) * 3;
        return <path key={i} d={`M${50 - w} ${y} Q50 ${y - 4} ${50 + w} ${y}`} fill="none" stroke="#33322f" strokeWidth={2} />;
      })}
      {[38, 62].map((x) => (
        <circle key={x} cx={x} cy={48} r={2.5} fill="#cdb67a" />
      ))}
      {/* 頭と 目、ひじの ように まがった 触角 */}
      <ellipse cx="50" cy="20" rx="13" ry="7" fill="#3f3e3b" {...S} strokeWidth={2.5} />
      <circle cx="39" cy="19" r="2.5" fill="#111" />
      <circle cx="61" cy="19" r="2.5" fill="#111" />
      <path d="M44 15 L34 8 L28 14 M56 15 L66 8 L72 14" fill="none" {...S} strokeWidth={2.5} />
    </g>
  ),
  aburazemi: (
    <g>
      <path d="M44 40 C30 50 26 74 34 90 C42 86 48 66 50 46 Z M56 40 C70 50 74 74 66 90 C58 86 52 66 50 46 Z" fill="#7a5130" {...S} />
      <ellipse cx="50" cy="38" rx="16" ry="14" fill="#2a2420" {...S} />
      <path d="M40 34 Q50 40 60 34" fill="none" stroke="#5a4a32" strokeWidth={2} />
      <circle cx="36" cy="28" r="5" fill="#5a4a32" {...S} strokeWidth={2} />
      <circle cx="64" cy="28" r="5" fill="#5a4a32" {...S} strokeWidth={2} />
    </g>
  ),
  akiakane: (
    <g>
      <path d="M50 30 C30 22 10 24 6 30 C12 36 32 36 50 34 Z M50 30 C70 22 90 24 94 30 C88 36 68 36 50 34 Z" fill="#f6efe6" {...S} strokeWidth={2.5} />
      <path d="M50 38 C32 36 14 42 12 48 C20 52 36 48 50 42 Z M50 38 C68 36 86 42 88 48 C80 52 64 48 50 42 Z" fill="#f6efe6" {...S} strokeWidth={2.5} />
      <rect x="46" y="38" width="8" height="54" rx="4" fill="#d8382a" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="32" rx="7" ry="8" fill="#9a5a34" {...S} strokeWidth={2.5} />
      <circle cx="43" cy="20" r="7" fill="#8a3a22" {...S} strokeWidth={2.5} />
      <circle cx="57" cy="20" r="7" fill="#8a3a22" {...S} strokeWidth={2.5} />
    </g>
  ),
  kanabun: (
    <g>
      {[44, 58, 72].map((y) => (
        <path key={y} d={`M32 ${y} L16 ${y + 8} M68 ${y} L84 ${y + 8}`} {...S} />
      ))}
      <path d="M30 46 Q30 88 50 90 Q70 88 70 46 Z" fill="#7a7a2e" {...S} />
      <path d="M50 46 V90" {...S} strokeWidth={2} />
      <path d="M32 34 Q50 26 68 34 L66 48 Q50 52 34 48 Z" fill="#8a6a2a" {...S} />
      <path d="M40 30 Q50 16 60 30 Z" fill="#5a4a20" {...S} />
      <path d="M44 22 l-8 -8 M56 22 l8 -8" {...S} strokeWidth={3} />
    </g>
  ),
  kurooari: (
    <g>
      {[40, 48, 56].map((y, i) => (
        <path key={y} d={`M46 ${y} L${22 - i * 2} ${y + 10 + i * 6} M54 ${y} L${78 + i * 2} ${y + 10 + i * 6}`} {...S} strokeWidth={3} />
      ))}
      <ellipse cx="50" cy="74" rx="15" ry="17" fill="#2a2626" {...S} />
      <circle cx="50" cy="56" r="4" fill="#2a2626" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="44" rx="7" ry="10" fill="#2a2626" {...S} />
      <circle cx="50" cy="24" r="12" fill="#2a2626" {...S} />
      <path d="M44 16 L36 8 L28 12 M56 16 L64 8 L72 12" fill="none" {...S} strokeWidth={3} />
      <circle cx="44" cy="22" r="2.5" fill="#fff" />
      <circle cx="56" cy="22" r="2.5" fill="#fff" />
    </g>
  ),
  shouryou: (
    <g>
      <path d="M44 40 L30 70 L26 94 M56 40 L70 70 L74 94" fill="none" stroke="#6a9a3a" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44 34 L34 42 M56 34 L66 42" {...S} strokeWidth={3} />
      <ellipse cx="50" cy="60" rx="8" ry="32" fill="#86b552" {...S} />
      <path d="M50 30 L42 8 L58 8 Z" fill="#86b552" {...S} />
      <circle cx="45" cy="22" r="2.5" fill="#4a5a2a" />
      <circle cx="55" cy="22" r="2.5" fill="#4a5a2a" />
      <path d="M46 8 L40 0 M54 8 L60 0" {...S} strokeWidth={4} />
    </g>
  ),
  hotaru: (
    <g>
      <circle cx="50" cy="76" r="20" fill="#e8ff7a" opacity={0.45} />
      <path d="M38 42 Q36 82 50 86 Q64 82 62 42 Z" fill="#1e1c1c" {...S} />
      <path d="M50 42 V86" stroke="#4a4444" strokeWidth={2} />
      <ellipse cx="50" cy="80" rx="9" ry="7" fill="#f4ff9a" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="34" rx="15" ry="9" fill="#ec8f8f" {...S} />
      <path d="M50 27 V41 M44 34 H56" stroke="#1e1c1c" strokeWidth={3} />
      <circle cx="50" cy="20" r="7" fill="#1e1c1c" {...S} />
      <path d="M46 14 Q40 6 34 4 M54 14 Q60 6 66 4" fill="none" {...S} strokeWidth={2} />
    </g>
  ),
  enmakorogi: (
    <g>
      <path d="M40 52 L22 40 L16 86 M60 52 L78 40 L84 86" fill="none" stroke="#3a2618" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44 72 L40 94 M56 72 L60 94" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="60" rx="15" ry="24" fill="#5a3c22" {...S} />
      <ellipse cx="50" cy="32" rx="16" ry="14" fill="#2a1c14" {...S} />
      <path d="M38 28 Q50 22 62 28" fill="none" stroke="#e8d9b0" strokeWidth={4} />
      <circle cx="42" cy="34" r="3" fill="#8a6a4a" />
      <circle cx="58" cy="34" r="3" fill="#8a6a4a" />
      <path d="M44 20 Q30 4 10 2 M56 20 Q70 4 90 2" fill="none" {...S} strokeWidth={2} />
    </g>
  ),
  jorougumo: (
    <g>
      <path d="M50 50 L10 10 M50 50 L90 10 M50 50 L10 90 M50 50 L90 90 M50 50 L50 4 M50 50 L50 96 M50 50 L4 50 M50 50 L96 50" stroke="#c9c2ad" strokeWidth={1.2} />
      {[
        [42, 40, 14, 18], [42, 44, 8, 34], [42, 52, 10, 62], [42, 56, 18, 84],
        [58, 40, 86, 18], [58, 44, 92, 34], [58, 52, 90, 62], [58, 56, 82, 84],
      ].map(([x1, y1, x2, y2], i) => (
        <path key={i} d={`M${x1} ${y1} L${(x1! + x2!) / 2} ${Math.min(y1!, y2!) - 6} L${x2} ${y2}`} fill="none" stroke="#2a2a22" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <ellipse cx="50" cy="68" rx="12" ry="20" fill="#e6c53a" {...S} />
      <path d="M40 62 H60 M39 70 H61 M41 78 H59" stroke="#2a3446" strokeWidth={4} />
      <ellipse cx="50" cy="44" rx="8" ry="9" fill="#4a4a3a" {...S} />
    </g>
  ),
  katatsumuri: (
    <g>
      <path d="M14 82 Q14 72 30 72 L80 72 Q90 72 92 82 Z" fill="#c8b48e" {...S} />
      <path d="M78 72 L84 46 M86 74 L92 54" {...S} strokeWidth={3} />
      <circle cx="84" cy="45" r="3.5" fill="#3a3226" />
      <circle cx="92" cy="53" r="3" fill="#3a3226" />
      <circle cx="46" cy="52" r="24" fill="#d8b46a" {...S} />
      <path d="M46 52 m-14 0 a14 14 0 1 0 14 -14 a9 9 0 1 0 -9 9 a4 4 0 1 0 4 -4" fill="none" stroke="#8a6a32" strokeWidth={3} />
    </g>
  ),
  oniyanma: (
    <g>
      <path d="M50 30 C30 20 6 22 2 29 C10 36 32 36 50 34 Z M50 30 C70 20 94 22 98 29 C90 36 68 36 50 34 Z" fill="#f4f0dc" {...S} strokeWidth={2.5} />
      <path d="M50 38 C32 35 10 41 6 48 C16 53 36 48 50 42 Z M50 38 C68 35 90 41 94 48 C84 53 64 48 50 42 Z" fill="#f4f0dc" {...S} strokeWidth={2.5} />
      <rect x="45" y="38" width="10" height="58" rx="5" fill="#1d1915" {...S} strokeWidth={2.5} />
      {[46, 54, 62, 70, 78, 86].map((y) => (
        <rect key={y} x="45.5" y={y} width="9" height="3" fill="#e2c23a" />
      ))}
      <ellipse cx="50" cy="31" rx="8" ry="9" fill="#1d1915" {...S} strokeWidth={2.5} />
      <path d="M45 26 L48 34 M55 26 L52 34" stroke="#e2c23a" strokeWidth={2.5} />
      <circle cx="43" cy="17" r="8" fill="#2f9a5e" {...S} strokeWidth={2.5} />
      <circle cx="57" cy="17" r="8" fill="#2f9a5e" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="23" rx="5" ry="3" fill="#e0c23a" />
    </g>
  ),
  hakiriari: (
    <g>
      <path d="M50 30 C40 6 62 -2 84 6 C98 14 92 36 72 40 C62 42 54 38 50 30 Z" fill="#6aaa44" {...S} />
      <path d="M50 30 Q70 22 86 12" fill="none" stroke="#4a7a2e" strokeWidth={2} />
      {[50, 58, 66].map((y, i) => (
        <path key={y} d={`M47 ${y} L${24 - i * 2} ${y + 10 + i * 6} M53 ${y} L${76 + i * 2} ${y + 10 + i * 6}`} {...S} strokeWidth={3} />
      ))}
      <ellipse cx="50" cy="86" rx="11" ry="12" fill="#6e2c12" {...S} />
      <circle cx="50" cy="71" r="3.5" fill="#8c3b18" {...S} strokeWidth={2} />
      <ellipse cx="50" cy="58" rx="6" ry="10" fill="#8c3b18" {...S} />
      <path d="M45 52 l-5 -5 M55 52 l5 -5 M46 60 l-5 -2 M54 60 l5 -2" {...S} strokeWidth={2} />
      <path d="M36 44 Q34 30 44 30 L50 34 L56 30 Q66 30 64 44 Q58 50 50 50 Q42 50 36 44 Z" fill="#8c3b18" {...S} />
      <path d="M38 34 l-6 -6 M62 34 l6 -6" {...S} strokeWidth={2.5} />
      <path d="M44 30 Q36 20 26 22 M56 30 Q64 20 74 22" fill="none" {...S} strokeWidth={2} />
    </g>
  ),
  oosuzumebachi: (
    <g>
      <path d="M46 42 C30 46 14 62 16 70 C24 70 40 58 48 48 Z M54 42 C70 46 86 62 84 70 C76 70 60 58 52 48 Z" fill="#e8b46a" opacity={0.85} {...S} strokeWidth={2.5} />
      {[44, 52, 60].map((y, i) => (
        <path key={y} d={`M44 ${y} L${26 - i * 2} ${y + 8 + i * 5} M56 ${y} L${74 + i * 2} ${y + 8 + i * 5}`} {...S} strokeWidth={3} />
      ))}
      <path d="M38 62 Q36 92 50 96 Q64 92 62 62 Q56 56 50 56 Q44 56 38 62 Z" fill="#e59b25" {...S} />
      <path d="M38.5 66 H61.5 M38 76 H62 M40 86 H60" stroke="#2a1a10" strokeWidth={5} />
      <ellipse cx="50" cy="46" rx="12" ry="10" fill="#2a1d14" {...S} />
      <ellipse cx="50" cy="24" rx="17" ry="14" fill="#e39a2a" {...S} />
      <ellipse cx="37" cy="22" rx="4" ry="8" fill="#3a2414" />
      <ellipse cx="63" cy="22" rx="4" ry="8" fill="#3a2414" />
      <path d="M44 36 L40 42 M56 36 L60 42" stroke="#1a120c" strokeWidth={4} strokeLinecap="round" />
      <path d="M46 12 Q40 2 32 2 M54 12 Q60 2 68 2" fill="none" {...S} strokeWidth={2.5} />
    </g>
  ),
  guntaiari: (
    <g>
      {/* ななめに ならんで 進む 行列。先頭の 1 ぴきは 大あごの 長い 兵隊アリ */}
      {[
        [26, 78, 0.62],
        [44, 60, 0.72],
        [66, 36, 1],
      ].map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(40) scale(${k})`}>
          <path d="M-4 -4 L-14 -10 M4 -4 L14 -10 M-4 2 L-15 2 M4 2 L15 2 M-4 8 L-13 15 M4 8 L13 15" {...S} strokeWidth={2.5} />
          <ellipse cx="0" cy="18" rx="7" ry="9" fill="#5a3418" {...S} strokeWidth={2.5} />
          <ellipse cx="0" cy="2" rx="4" ry="8" fill="#7a4a22" {...S} strokeWidth={2.5} />
          <ellipse cx="0" cy="-12" rx={x === 66 ? 9 : 6} ry={x === 66 ? 8 : 6} fill="#7a4a22" {...S} strokeWidth={2.5} />
          {x === 66 ? <path d="M-5 -18 Q-12 -30 -2 -32 M5 -18 Q12 -30 2 -32" fill="none" stroke="#3a2010" strokeWidth={3} strokeLinecap="round" /> : null}
        </g>
      ))}
    </g>
  ),
  hiari: (
    <g>
      {[46, 54, 62].map((y, i) => (
        <path key={y} d={`M46 ${y} L${26 - i * 2} ${y + 8 + i * 6} M54 ${y} L${74 + i * 2} ${y + 8 + i * 6}`} {...S} strokeWidth={3} />
      ))}
      <ellipse cx="50" cy="82" rx="13" ry="14" fill="#3a1610" {...S} />
      <path d="M50 96 L50 100" stroke="#2a1a14" strokeWidth={3} strokeLinecap="round" />
      <circle cx="50" cy="66" r="3.5" fill="#a8461f" {...S} strokeWidth={2} />
      <circle cx="50" cy="60" r="3" fill="#a8461f" {...S} strokeWidth={2} />
      <ellipse cx="50" cy="48" rx="6" ry="9" fill="#a8461f" {...S} />
      <ellipse cx="50" cy="28" rx="12" ry="11" fill="#a8461f" {...S} />
      <circle cx="40" cy="26" r="2.5" fill="#1a1210" />
      <circle cx="60" cy="26" r="2.5" fill="#1a1210" />
      <path d="M45 18 Q38 8 30 10 M55 18 Q62 8 70 10" fill="none" {...S} strokeWidth={2.5} />
    </g>
  ),
  sashihariari: (
    <g>
      {[48, 56, 64].map((y, i) => (
        <path key={y} d={`M45 ${y} L${22 - i * 2} ${y + 8 + i * 6} M55 ${y} L${78 + i * 2} ${y + 8 + i * 6}`} {...S} strokeWidth={3.5} />
      ))}
      <ellipse cx="50" cy="84" rx="14" ry="13" fill="#2c140e" {...S} />
      <path d="M50 96 L50 100" stroke="#1a0e08" strokeWidth={4} strokeLinecap="round" />
      <ellipse cx="50" cy="68" rx="7" ry="5" fill="#3a1a12" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="52" rx="8" ry="11" fill="#3a1a12" {...S} />
      <rect x="37" y="16" width="26" height="24" rx="8" fill="#3a1a12" {...S} />
      <path d="M44 16 L40 8 M56 16 L60 8" stroke="#1a0e08" strokeWidth={4} strokeLinecap="round" />
      <circle cx="40" cy="28" r="2.5" fill="#d8c8b0" />
      <circle cx="60" cy="28" r="2.5" fill="#d8c8b0" />
      <path d="M40 20 Q28 12 22 18 M60 20 Q72 12 78 18" fill="none" {...S} strokeWidth={3} />
    </g>
  ),
  burudogguari: (
    <g>
      {[50, 58, 66].map((y, i) => (
        <path key={y} d={`M45 ${y} L${20 - i * 3} ${y + 10 + i * 6} M55 ${y} L${80 + i * 3} ${y + 10 + i * 6}`} {...S} strokeWidth={3} />
      ))}
      <ellipse cx="50" cy="88" rx="13" ry="11" fill="#141012" {...S} />
      <path d="M50 98 L50 101" stroke="#141012" strokeWidth={3} strokeLinecap="round" />
      <circle cx="50" cy="73" r="4" fill="#9a2a14" {...S} strokeWidth={2} />
      <circle cx="50" cy="66" r="3.2" fill="#9a2a14" {...S} strokeWidth={2} />
      <ellipse cx="50" cy="51" rx="7" ry="10" fill="#9a2a14" {...S} />
      <ellipse cx="50" cy="31" rx="12" ry="11" fill="#9a2a14" {...S} />
      <path d="M45 22 L42 6 Q43 2 48 4 M55 22 L58 6 Q57 2 52 4" fill="none" stroke="#b0843a" strokeWidth={4} strokeLinecap="round" />
      <ellipse cx="39" cy="30" rx="4" ry="5" fill="#1a1210" />
      <ellipse cx="61" cy="30" rx="4" ry="5" fill="#1a1210" />
      <path d="M42 22 Q30 14 22 20 M58 22 Q70 14 78 20" fill="none" {...S} strokeWidth={2.5} />
    </g>
  ),
  seakagokegumo: (
    <g>
      {([
        [30, 22],
        [26, 40],
        [26, 58],
        [32, 80],
      ] as const).map(([x, y], i) => (
        <path key={i} d={`M44 ${44 + i * 3} Q${x - 4} ${y - 8} ${x - 14} ${y + 6} M56 ${44 + i * 3} Q${104 - x} ${y - 8} ${114 - x} ${y + 6}`} fill="none" {...S} strokeWidth={2.5} />
      ))}
      <ellipse cx="50" cy="44" rx="9" ry="8" fill="#1a1618" {...S} />
      <circle cx="50" cy="70" r="20" fill="#0f0d0f" {...S} />
      <path d="M47 54 L53 54 L55 64 L52 70 L56 84 L44 84 L48 70 L45 64 Z" fill="#d42a1f" />
      <ellipse cx="44" cy="62" rx="5" ry="3" fill="#ffffff" opacity={0.35} />
    </g>
  ),
  oomukade: (
    <g>
      {/* えんじ色の 胴と 黄色い あし（上が 頭） */}
      {Array.from({ length: 9 }, (_, i) => {
        const y = 24 + i * 7.5;
        const x = 50 + Math.sin(i * 0.7) * 8;
        return <path key={i} d={`M${x - 8} ${y} L${x - 20} ${y + 5} M${x + 8} ${y} L${x + 20} ${y + 5}`} stroke="#d9a92a" strokeWidth={3} strokeLinecap="round" />;
      })}
      {Array.from({ length: 9 }, (_, i) => {
        const y = 24 + i * 7.5;
        const x = 50 + Math.sin(i * 0.7) * 8;
        return <ellipse key={i} cx={x} cy={y} rx={10 - i * 0.3} ry={4.6} fill={i % 2 ? '#4c1812' : '#5a1e16'} {...S} strokeWidth={2.5} />;
      })}
      <path d="M41 88 L30 98 M49 88 L60 98" stroke="#d9a92a" strokeWidth={3} strokeLinecap="round" />
      <ellipse cx="50" cy="15" rx="9" ry="7" fill="#8a2a16" {...S} strokeWidth={2.5} />
      <path d="M44 10 Q36 2 28 4 M56 10 Q64 2 72 4" fill="none" stroke="#c98a3a" strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  kurodokushibogumo: (
    <g>
      {/* 前の 2 対を 高く 上げた いかくの ポーズ（上が 頭） */}
      <path d="M44 40 L30 22 L26 4 M56 40 L70 22 L74 4 M42 44 L22 32 L10 20 M58 44 L78 32 L90 20" fill="none" stroke="#5a3e28" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 22 l-2 -6 M70 22 l2 -6 M22 32 l-5 -3 M78 32 l5 -3" stroke="#16100c" strokeWidth={4} strokeLinecap="round" />
      <path d="M42 52 L20 62 L10 84 M58 52 L80 62 L90 84 M44 56 L30 74 L28 96 M56 56 L70 74 L72 96" fill="none" stroke="#5a3e28" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="50" cy="76" rx="13" ry="16" fill="#5e4028" {...S} />
      <ellipse cx="50" cy="48" rx="11" ry="12" fill="#6a4a30" {...S} />
      <path d="M50 38 V58" stroke="#3a2618" strokeWidth={2.5} />
      <path d="M45 36 l-1 -6 M55 36 l1 -6" stroke="#7a3a22" strokeWidth={4} strokeLinecap="round" />
    </g>
  ),
  kabakikomachigumo: (
    <g>
      <path d="M44 40 L24 20 L14 6 M56 40 L76 20 L86 6 M43 46 L22 40 L8 44 M57 46 L78 40 L92 44 M43 52 L24 62 L14 76 M57 52 L76 62 L86 76 M45 56 L34 76 L32 94 M55 56 L66 76 L68 94" fill="none" stroke="#dcaa6a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="50" cy="74" rx="11" ry="18" fill="#d9a052" {...S} />
      <ellipse cx="50" cy="46" rx="10" ry="12" fill="#c0682a" {...S} />
      <ellipse cx="44" cy="32" rx="5" ry="7" fill="#141010" {...S} strokeWidth={2.5} />
      <ellipse cx="56" cy="32" rx="5" ry="7" fill="#141010" {...S} strokeWidth={2.5} />
    </g>
  ),
  ruburon: (
    <g>
      {([
        [26, 14],
        [12, 36],
        [12, 64],
        [24, 90],
      ] as const).map(([x, y], i) => (
        <path key={i} d={`M42 ${42 + i * 5} Q${x + 4} ${y - 4} ${x} ${y} M58 ${42 + i * 5} Q${96 - x} ${y - 4} ${100 - x} ${y}`} fill="none" stroke="#8a6644" strokeWidth={7} strokeLinecap="round" />
      ))}
      <ellipse cx="50" cy="74" rx="18" ry="18" fill="#6e4c30" {...S} />
      <ellipse cx="50" cy="46" rx="14" ry="14" fill="#8a6440" {...S} />
      <path d="M44 32 l-1 -6 M56 32 l1 -6" stroke="#2a1a10" strokeWidth={5} strokeLinecap="round" />
      <circle cx="50" cy="40" r="2.5" fill="#0a0809" />
    </g>
  ),
  tarantula: (
    <g>
      {([
        [26, 14],
        [12, 36],
        [12, 64],
        [24, 90],
      ] as const).map(([x, y], i) => (
        <g key={i}>
          <path d={`M42 ${42 + i * 5} Q${x + 4} ${y - 4} ${x} ${y} M58 ${42 + i * 5} Q${96 - x} ${y - 4} ${100 - x} ${y}`} fill="none" stroke="#1a1513" strokeWidth={6} strokeLinecap="round" />
          <circle cx={(42 + x) / 2 + 1} cy={(42 + i * 5 + y) / 2 - 3} r="3.6" fill="#e8782a" />
          <circle cx={(58 + 100 - x) / 2 - 1} cy={(42 + i * 5 + y) / 2 - 3} r="3.6" fill="#e8782a" />
        </g>
      ))}
      <ellipse cx="50" cy="74" rx="16" ry="17" fill="#1a1412" {...S} />
      <ellipse cx="50" cy="46" rx="13" ry="13" fill="#1c1614" stroke="#d88a52" strokeWidth={3} />
      <circle cx="50" cy="40" r="2.5" fill="#d8c8b0" />
    </g>
  ),
  herakuresu: (
    <g>
      {[40, 54, 68].map((y) => (
        <path key={y} d={`M34 ${y} L18 ${y + 8} M66 ${y} L82 ${y + 8}`} {...S} />
      ))}
      <path d="M30 50 Q28 96 50 96 Q72 96 70 50 Z" fill="#c9a83a" {...S} />
      <path d="M50 50 V96" {...S} strokeWidth={2} />
      {[
        [40, 64],
        [58, 72],
        [42, 82],
        [60, 58],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="2.5" fill="#1a1612" />
      ))}
      <path d="M32 36 Q50 26 68 36 L68 50 Q50 54 32 50 Z" fill="#141010" {...S} />
      <path d="M46 30 Q44 12 50 2 Q56 12 54 30 Z" fill="#141010" {...S} />
      <path d="M48 22 Q50 26 52 22" stroke="#b07a3a" strokeWidth={3} fill="none" />
    </g>
  ),
  ooenmahanmyou: (
    <g>
      {[46, 58, 70].map((y, i) => (
        <path key={y} d={`M36 ${y} L${16 - i * 2} ${y + 6 + i * 4} M64 ${y} L${84 + i * 2} ${y + 6 + i * 4}`} {...S} strokeWidth={3} />
      ))}
      <path d="M30 54 Q28 92 50 94 Q72 92 70 54 Q60 48 50 48 Q40 48 30 54 Z" fill="#1c1a18" {...S} />
      <ellipse cx="50" cy="42" rx="11" ry="7" fill="#1a1816" {...S} />
      <ellipse cx="50" cy="30" rx="15" ry="8" fill="#1a1816" {...S} />
      {/* 上から 見た 図（頭が 上）なので、からだの 右＝画面の 右。右の 大あごが 大きい */}
      <path d="M58 24 Q72 18 66 4 Q62 12 52 20 Z" fill="#141210" {...S} strokeWidth={2.5} />
      <path d="M43 24 Q34 18 38 10 Q42 16 48 20 Z" fill="#141210" {...S} strokeWidth={2.5} />
    </g>
  ),
  mimizu: (
    <g>
      {/* くねった からだ（頭が 上）。頭の ちかくに 白っぽい 環帯 */}
      <path d="M50 10 C64 14 66 30 52 38 C36 46 32 60 46 68 C60 76 66 86 54 94" fill="none" stroke="#4a3b2a" strokeWidth={14} strokeLinecap="round" />
      <path d="M50 10 C64 14 66 30 52 38 C36 46 32 60 46 68 C60 76 66 86 54 94" fill="none" stroke="#a8646e" strokeWidth={9} strokeLinecap="round" />
      <path d="M50 10 C64 14 66 30 52 38 C36 46 32 60 46 68 C60 76 66 86 54 94" fill="none" stroke="#7a4450" strokeWidth={9} strokeLinecap="butt" strokeDasharray="1.5 4" />
      <path d="M61 24 C60 30 57 34 52 38" fill="none" stroke="#e2c8b8" strokeWidth={10} />
    </g>
  ),
  ashidakagumo: (
    <g>
      {/* 横へ 広げた 長い あし（上が 頭） */}
      <path d="M44 40 L24 26 L6 30 M56 40 L76 26 L94 30 M43 46 L18 40 L2 52 M57 46 L82 40 L98 52 M43 52 L22 62 L8 78 M57 52 L78 62 L92 78 M45 56 L32 76 L26 96 M55 56 L68 76 L74 96" fill="none" stroke="#7a5c40" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="50" cy="70" rx="11" ry="15" fill="#86664a" {...S} />
      <ellipse cx="50" cy="46" rx="13" ry="12" fill="#7e5e40" {...S} />
      <path d="M38 38 Q50 32 62 38" fill="none" stroke="#e2cf9e" strokeWidth={4} />
      <path d="M50 44 V56" stroke="#4e3824" strokeWidth={2.5} />
    </g>
  ),
  tamamushi: (
    <g>
      {[40, 54, 66].map((y) => (
        <path key={y} d={`M38 ${y} L22 ${y + 6} M62 ${y} L78 ${y + 6}`} {...S} strokeWidth={3} />
      ))}
      {/* 細長く おしりが とがる。みどりに 赤むらさきの 帯 2 本 */}
      <path d="M34 34 Q32 70 50 96 Q68 70 66 34 Z" fill="#1f9a46" {...S} />
      <path d="M41 34 Q40 64 47 86 M59 34 Q60 64 53 86" fill="none" stroke="#9a2a6e" strokeWidth={6} strokeLinecap="round" />
      <path d="M50 34 V94" {...S} strokeWidth={2} />
      <path d="M36 22 Q50 18 64 22 L66 34 Q50 36 34 34 Z" fill="#1f9a46" {...S} />
      <path d="M43 22 V34 M57 22 V34" stroke="#9a2a6e" strokeWidth={4} />
      <ellipse cx="50" cy="16" rx="9" ry="6" fill="#2f9a4a" {...S} />
      <path d="M45 11 l-6 -7 M55 11 l6 -7" {...S} strokeWidth={2.5} />
    </g>
  ),
  konohamushi: (
    <g>
      {/* 葉っぱの ような 平たい はらと、ひれの ある あし */}
      <path d="M40 40 Q22 34 16 22 Q30 22 42 34 M60 40 Q78 34 84 22 Q70 22 58 34" fill="#86b046" {...S} strokeWidth={2.5} />
      <path d="M40 52 Q20 56 12 70 Q28 66 42 58 M60 52 Q80 56 88 70 Q72 66 58 58" fill="#86b046" {...S} strokeWidth={2.5} />
      <path d="M50 38 C20 46 18 76 50 98 C82 76 80 46 50 38 Z" fill="#93bb52" {...S} />
      <path d="M50 40 V96 M50 54 L36 62 M50 54 L64 62 M50 68 L34 76 M50 68 L66 76 M50 82 L40 88 M50 82 L60 88" fill="none" stroke="#d6e496" strokeWidth={2} />
      <ellipse cx="50" cy="32" rx="7" ry="9" fill="#8ab44a" {...S} />
      <circle cx="50" cy="18" r="6" fill="#8cb64c" {...S} />
      <path d="M47 13 l-3 -6 M53 13 l3 -6" {...S} strokeWidth={2} />
    </g>
  ),
  amagaeru: (
    <g>
      {/* 上から 見た カエル（頭が 上）。目の すじと、ゆびの 吸盤 */}
      <path d="M30 70 Q12 66 14 88 M70 70 Q88 66 86 88" fill="none" stroke="#5fb03a" strokeWidth={8} strokeLinecap="round" />
      <path d="M34 44 Q20 48 20 60 M66 44 Q80 48 80 60" fill="none" stroke="#62b63c" strokeWidth={6} strokeLinecap="round" />
      {[[14, 90], [8, 84], [20, 94], [86, 90], [92, 84], [80, 94], [18, 62], [82, 62]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill="#6abd44" {...S} strokeWidth={2} />
      ))}
      <path d="M50 18 C26 18 24 48 28 66 C32 84 68 84 72 66 C76 48 74 18 50 18 Z" fill="#6fc043" {...S} />
      <path d="M28 30 Q34 34 38 44 M72 30 Q66 34 62 44" fill="none" stroke="#4e3a26" strokeWidth={4} strokeLinecap="round" />
      <circle cx="36" cy="30" r="7" fill="#a8822e" {...S} strokeWidth={2.5} />
      <circle cx="64" cy="30" r="7" fill="#a8822e" {...S} strokeWidth={2.5} />
      <path d="M32 30 H40 M60 30 H68" stroke="#0c0a08" strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  miyamakuwagata: (
    <g>
      {[50, 62, 74].map((y, i) => (
        <path key={y} d={`M36 ${y} L${18 - i * 2} ${y + 6} M64 ${y} L${82 + i * 2} ${y + 6}`} {...S} />
      ))}
      <path d="M32 48 Q30 94 50 96 Q70 94 68 48 Z" fill="#4a2e18" {...S} />
      <path d="M50 48 V96" {...S} strokeWidth={2} />
      <path d="M32 38 Q50 34 68 38 L68 50 Q50 52 32 50 Z" fill="#4a2e18" {...S} />
      {/* 頭の うしろの 耳の ような でっぱり */}
      <path d="M28 32 L26 24 Q36 20 50 22 Q64 20 74 24 L72 32 Q60 38 50 36 Q40 38 28 32 Z" fill="#5a3a1e" {...S} />
      {/* 先が ふたまたの 大あご */}
      <path d="M42 24 Q34 10 40 2 M40 6 L46 6 M58 24 Q66 10 60 2 M60 6 L54 6" fill="none" stroke="#3a2414" strokeWidth={5} strokeLinecap="round" />
    </g>
  ),
  minminzemi: (
    <g>
      <path d="M44 40 C30 50 26 74 34 90 C42 86 48 66 50 46 Z M56 40 C70 50 74 74 66 90 C58 86 52 66 50 46 Z" fill="#e8f4ee" fillOpacity={0.6} {...S} strokeWidth={2.5} />
      <path d="M44 48 L38 70 M56 48 L62 70" stroke="#4f9a6a" strokeWidth={1.5} />
      <ellipse cx="50" cy="38" rx="16" ry="14" fill="#1c1e1a" {...S} />
      <path d="M38 30 Q50 26 62 30 M40 40 Q44 36 46 44 M60 40 Q56 36 54 44" fill="none" stroke="#5aa874" strokeWidth={3} strokeLinecap="round" />
      <circle cx="36" cy="28" r="5" fill="#4a5040" {...S} strokeWidth={2} />
      <circle cx="64" cy="28" r="5" fill="#4a5040" {...S} strokeWidth={2} />
    </g>
  ),
  mitsubachi: (
    <g>
      <ellipse cx="30" cy="38" rx="20" ry="11" fill="#eef3f5" fillOpacity={0.75} {...S} strokeWidth={2} transform="rotate(-25 30 38)" />
      <ellipse cx="70" cy="38" rx="20" ry="11" fill="#eef3f5" fillOpacity={0.75} {...S} strokeWidth={2} transform="rotate(25 70 38)" />
      <ellipse cx="50" cy="68" rx="15" ry="22" fill="#231c15" {...S} />
      {[58, 68, 78].map((y) => (
        <path key={y} d={`M37 ${y} Q50 ${y + 3} 63 ${y}`} fill="none" stroke="#a88a52" strokeWidth={4} />
      ))}
      <ellipse cx="50" cy="40" rx="13" ry="11" fill="#6a5a40" {...S} />
      <ellipse cx="50" cy="22" rx="10" ry="9" fill="#1e1913" {...S} />
      <path d="M45 15 Q40 8 34 8 M55 15 Q60 8 66 8" fill="none" {...S} strokeWidth={2} />
      <circle cx="28" cy="66" r="5" fill="#e0a030" {...S} strokeWidth={2} />
      <circle cx="72" cy="66" r="5" fill="#e0a030" {...S} strokeWidth={2} />
    </g>
  ),
  afurikamitsubachi: (
    <g>
      {/* 3 びきの 小さな 群れ（あめ色に 黒い 帯） */}
      {(
        [
          [32, 34, -20],
          [70, 42, 15],
          [44, 74, -5],
        ] as const
      ).map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
          <ellipse cx="-9" cy="-8" rx="10" ry="6" fill="#eef3f5" fillOpacity={0.75} {...S} strokeWidth={2} transform="rotate(-25 -9 -8)" />
          <ellipse cx="9" cy="-8" rx="10" ry="6" fill="#eef3f5" fillOpacity={0.75} {...S} strokeWidth={2} transform="rotate(25 9 -8)" />
          <ellipse cx="0" cy="8" rx="8" ry="12" fill="#c48a2c" {...S} strokeWidth={2.5} />
          <path d="M-7 7 Q0 9 7 7 M-6 13 Q0 15 6 13" fill="none" stroke="#2a1a0e" strokeWidth={3} />
          <ellipse cx="0" cy="-6" rx="6.5" ry="5.5" fill="#6a4a26" {...S} strokeWidth={2.5} />
          <circle cx="0" cy="-14" r="4.5" fill="#241a10" {...S} strokeWidth={2} />
        </g>
      ))}
    </g>
  ),
  gohonzuno: (
    <g>
      {/* あめ色の 前ばね、黒い 胸と 頭、胸に 4 本・頭に 1 本の 角 */}
      <path d="M30 52 Q28 92 50 96 Q72 92 70 52 Z" fill="#c08a38" {...S} />
      <path d="M50 52 V95" {...S} strokeWidth={2} />
      <path d="M28 52 Q30 38 50 36 Q70 38 72 52 Z" fill="#1a1412" {...S} />
      <path d="M32 40 Q24 26 28 12 M68 40 Q76 26 72 12 M44 38 Q42 30 44 24 M56 38 Q58 30 56 24" fill="none" stroke="#1a1412" strokeWidth={5} strokeLinecap="round" />
      <ellipse cx="50" cy="34" rx="8" ry="6" fill="#1a1412" {...S} strokeWidth={2.5} />
      <path d="M50 32 Q48 16 56 6 Q60 4 58 10" fill="none" stroke="#1a1412" strokeWidth={5} strokeLinecap="round" />
    </g>
  ),
  oosukashiba: (
    <g>
      {/* すきとおった はね、黄みどりの 胸、赤茶の 帯 */}
      <path d="M48 40 C34 26 12 24 8 32 C14 42 34 46 48 46 Z M52 40 C66 26 88 24 92 32 C86 42 66 46 52 46 Z" fill="#eef4f2" fillOpacity={0.6} {...S} strokeWidth={2.5} />
      <path d="M48 48 C36 50 24 58 26 64 C34 66 44 58 48 54 Z M52 48 C64 50 76 58 74 64 C66 66 56 58 52 54 Z" fill="#eef4f2" fillOpacity={0.6} {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="60" rx="11" ry="24" fill="#a6ad52" {...S} />
      <path d="M40 66 Q50 69 60 66 L58 74 Q50 77 42 74 Z" fill="#7a2e1c" />
      <path d="M44 80 Q50 92 56 80" fill="#1c1712" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="32" rx="10" ry="9" fill="#8a9446" {...S} />
      <path d="M50 26 Q50 14 46 6" fill="none" stroke="#3a2e1e" strokeWidth={2.5} strokeLinecap="round" />
    </g>
  ),
  yonagunisan: (
    <g>
      {/* 赤茶の 大きな はね、三角の まど、先の ヘビの 頭 */}
      <path d="M48 44 C30 30 10 20 4 24 C2 32 6 40 12 44 C22 58 38 56 48 52 Z M52 44 C70 30 90 20 96 24 C98 32 94 40 88 44 C78 58 62 56 52 52 Z" fill="#8a3a1c" {...S} />
      <path d="M48 54 C36 60 24 72 30 84 C40 90 46 74 48 62 Z M52 54 C64 60 76 72 70 84 C60 90 54 74 52 62 Z" fill="#7a3218" {...S} />
      <path d="M28 40 L34 34 L36 44 Z M72 40 L66 34 L64 44 Z M36 66 L40 62 L42 70 Z M64 66 L60 62 L58 70 Z" fill="#f4ece0" />
      <ellipse cx="8" cy="28" rx="5" ry="4" fill="#d8a848" />
      <ellipse cx="92" cy="28" rx="5" ry="4" fill="#d8a848" />
      <ellipse cx="50" cy="56" rx="5" ry="16" fill="#8a3e20" {...S} strokeWidth={2.5} />
    </g>
  ),
  iraga: (
    <g>
      {/* 屋根の ように たたんだ 黄色と 茶色の はね */}
      <path d="M50 30 L22 82 Q36 90 50 84 Z" fill="#e2b640" {...S} />
      <path d="M50 30 L78 82 Q64 90 50 84 Z" fill="#e2b640" {...S} />
      <path d="M34 60 L22 82 Q36 90 50 84 L44 64 Z M66 60 L78 82 Q64 90 50 84 L56 64 Z" fill="#9a6a34" />
      <ellipse cx="50" cy="28" rx="10" ry="9" fill="#d8ac50" {...S} />
      <path d="M45 22 Q38 14 32 14 M55 22 Q62 14 68 14" fill="none" {...S} strokeWidth={2} />
    </g>
  ),
  hitosujishimaka: (
    <g>
      {/* ながい あし（白い 輪）と 細い はね、黒い からだに 白い すじ、ながい くち */}
      <path d="M44 42 L26 54 L14 76 M56 42 L74 54 L86 76 M45 46 L30 66 L26 92 M55 46 L70 66 L74 92 M46 52 L40 72 L44 96 M54 52 L60 72 L56 96" fill="none" stroke="#1c1c20" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {[
        [17, 71],
        [83, 71],
        [27, 85],
        [73, 85],
        [43, 90],
        [57, 90],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={2.2} fill="#f2f4f6" />
      ))}
      <ellipse cx="34" cy="50" rx="18" ry="5" fill="#e6eaee" fillOpacity={0.7} {...S} strokeWidth={1.8} transform="rotate(20 34 50)" />
      <ellipse cx="66" cy="50" rx="18" ry="5" fill="#e6eaee" fillOpacity={0.7} {...S} strokeWidth={1.8} transform="rotate(-20 66 50)" />
      <ellipse cx="50" cy="70" rx="6" ry="20" fill="#1e1e24" {...S} strokeWidth={2.5} />
      {[60, 67, 74, 81].map((y) => (
        <path key={y} d={`M45 ${y} Q50 ${y + 1.5} 55 ${y}`} fill="none" stroke="#e8ecee" strokeWidth={1.6} />
      ))}
      <ellipse cx="50" cy="40" rx="9" ry="10" fill="#1e1e24" {...S} strokeWidth={2.5} />
      <path d="M50 32 V47" stroke="#f2f4f6" strokeWidth={2.5} strokeLinecap="round" />
      <circle cx="50" cy="25" r="6" fill="#26262c" {...S} strokeWidth={2.5} />
      <path d="M50 20 V4" stroke="#1c1c20" strokeWidth={2} strokeLinecap="round" />
      <path d="M47 21 Q40 12 36 6 M53 21 Q60 12 64 6" fill="none" stroke="#3a3a40" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  ),
  hirozukinbae: (
    <g>
      <path d="M40 48 L24 40 L16 50 M60 48 L76 40 L84 50 M40 56 L22 64 L16 76 M60 56 L78 64 L84 76 M42 64 L30 82 L30 94 M58 64 L70 82 L70 94" fill="none" stroke="#1a1a1a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="34" cy="66" rx="12" ry="24" fill="#eef2ee" fillOpacity={0.7} {...S} strokeWidth={2} transform="rotate(25 34 66)" />
      <ellipse cx="66" cy="66" rx="12" ry="24" fill="#eef2ee" fillOpacity={0.7} {...S} strokeWidth={2} transform="rotate(-25 66 66)" />
      <ellipse cx="50" cy="70" rx="15" ry="16" fill="#3c8a3a" {...S} />
      <ellipse cx="50" cy="44" rx="16" ry="13" fill="#2c8644" {...S} />
      <path d="M44 36 l-2 -5 M56 36 l2 -5 M48 40 l-1 -5 M52 40 l1 -5" stroke="#101010" strokeWidth={1.8} strokeLinecap="round" />
      <ellipse cx="50" cy="26" rx="15" ry="9" fill="#b8b49c" {...S} />
      <ellipse cx="40" cy="24" rx="8" ry="9" fill="#8a2a1e" {...S} strokeWidth={2.5} />
      <ellipse cx="60" cy="24" rx="8" ry="9" fill="#8a2a1e" {...S} strokeWidth={2.5} />
      <path d="M50 32 V38" stroke="#d0b040" strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  tsetsebae: (
    <g>
      {/* 上から 見た すがた（上が 頭）。はねは 1 まいの ように ぴったり かさなり、口は まっすぐ 前へ */}
      <path d="M40 46 L24 38 L16 48 M60 46 L76 38 L84 48 M40 52 L22 60 L16 72 M60 52 L78 60 L84 72 M42 58 L28 76 L26 90 M58 58 L72 76 L74 90" fill="none" stroke="#9a7848" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 24 V4" stroke="#4a3420" strokeWidth={3} strokeLinecap="round" />
      <ellipse cx="50" cy="66" rx="15" ry="20" fill="#b8945c" {...S} />
      {[56, 64, 72].map((y) => (
        <path key={y} d={`M38 ${y} H47 M53 ${y} H62`} stroke="#4e3a26" strokeWidth={4} />
      ))}
      <ellipse cx="50" cy="42" rx="15" ry="13" fill="#8c7c64" {...S} />
      <path d="M45 34 V50 M55 34 V50" stroke="#4e3a26" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M44 44 C32 58 34 88 48 96 C62 92 66 60 56 44 Z" fill="#d8ccb4" fillOpacity={0.72} {...S} strokeWidth={2.2} />
      <path d="M50 50 L48 66 L43 76 L54 80 L55 66 Z" fill="none" stroke="#5a4428" strokeWidth={2} strokeLinejoin="round" />
      <ellipse cx="50" cy="26" rx="13" ry="8" fill="#a8987c" {...S} strokeWidth={2.5} />
      <ellipse cx="40" cy="25" rx="5" ry="7.5" fill="#5a2e20" {...S} strokeWidth={2} />
      <ellipse cx="60" cy="25" rx="5" ry="7.5" fill="#5a2e20" {...S} strokeWidth={2} />
    </g>
  ),
  kuwaedashaku: (
    <g>
      {/* 横から 見た しゃくとり歩き（右が 頭）。はっぱの ついた 小枝の 上で U の字 */}
      <path d="M4 86 L96 82" stroke="#6a4e30" strokeWidth={6} strokeLinecap="round" />
      <path d="M88 82 Q90 66 99 64 Q99 78 88 82 Z" fill="#7aa83e" {...S} strokeWidth={2} />
      <path d="M12 76 L22 76 C34 76 28 22 48 22 C68 22 58 74 70 74 L84 73" fill="none" stroke="#4a3b2a" strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 76 L22 76 C34 76 28 22 48 22 C68 22 58 74 70 74 L84 73" fill="none" stroke="#9a7e5e" strokeWidth={11.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 69 L34 71 M28 52 L38 54 M32 34 L42 39 M47 17 V28 M63 35 L54 39 M66 53 L57 55 M70 68 L66 78" stroke="#54402c" strokeWidth={2} strokeLinecap="round" />
      <path d="M14 80 V85 M24 80 V85 M72 79 L73 84 M78 79 L79 84 M84 78 L85 83" stroke="#4a3b2a" strokeWidth={3} strokeLinecap="round" />
      <circle cx="87" cy="71" r="1.8" fill="#14100c" />
    </g>
  ),
  kirigirisu: (
    <g>
      <path d="M42 46 L26 76 L22 96 M58 46 L74 76 L78 96" fill="none" stroke="#7ea442" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44 34 L30 40 M56 34 L70 40 M44 40 L32 50 M56 40 L68 50" {...S} strokeWidth={3} />
      <ellipse cx="50" cy="64" rx="12" ry="26" fill="#8aae4a" {...S} />
      <path d="M40 44 Q50 40 60 44 L58 66 Q50 70 42 66 Z" fill="#8aa848" {...S} strokeWidth={2.5} />
      <path d="M46 44 V60 M54 44 V60" stroke="#82603a" strokeWidth={3} />
      {[48, 54, 60].map((y) => (
        <g key={y}>
          <circle cx="42" cy={y} r="1.8" fill="#2a2418" />
          <circle cx="58" cy={y} r="1.8" fill="#2a2418" />
        </g>
      ))}
      <ellipse cx="50" cy="32" rx="11" ry="10" fill="#7aa03e" {...S} />
      <ellipse cx="50" cy="18" rx="10" ry="9" fill="#7fa63e" {...S} />
      <path d="M46 10 Q30 0 6 8 M54 10 Q70 0 94 8" fill="none" stroke="#8a7a4a" strokeWidth={2} strokeLinecap="round" />
    </g>
  ),
  saddleback: (
    <g>
      {/* 上から 見た ナメクジ形の からだ（上が 頭）。前と 後ろは 茶色、まん中は みどりで 白い ふち、鞍の もよう、とげの 角 */}
      <path d="M36 22 L26 10 M64 22 L74 10 M36 78 L26 90 M64 78 L74 90" fill="none" stroke="#6a3a22" strokeWidth={7} strokeLinecap="round" />
      {[
        [26, 10],
        [74, 10],
        [26, 90],
        [74, 90],
      ].map(([x = 0, y = 0]) => (
        <path key={`${x}${y}`} d={`M${x - 6} ${y} L${x + 6} ${y} M${x} ${y - 6} L${x} ${y + 6} M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x + 4} ${y - 4} L${x - 4} ${y + 4}`} stroke="#1e1612" strokeWidth={1.6} strokeLinecap="round" />
      ))}
      {[34, 44, 54, 64].map((y) => (
        <path key={y} d={`M26 ${y} L16 ${y} M74 ${y} L84 ${y}`} stroke="#d8862a" strokeWidth={3} strokeLinecap="round" />
      ))}
      <rect x="24" y="14" width="52" height="72" rx="24" fill="#5a3022" {...S} />
      <rect x="25" y="32" width="50" height="36" rx="10" fill="#6fb83a" stroke="#f2efe0" strokeWidth={2.5} />
      <ellipse cx="50" cy="51" rx="12" ry="10" fill="#5c2c2a" stroke="#f2efe0" strokeWidth={3} />
      <circle cx="41" cy="78" r="3.5" fill="#e8e2b0" />
      <circle cx="59" cy="78" r="3.5" fill="#e8e2b0" />
    </g>
  ),
  yamabiru: (
    <g>
      {/* しゃくとりの 山なりの からだ（左が 後ろの 吸盤、右が 頭）。茶色に 黒い たての すじ 3 本 */}
      <path d="M14 78 C18 30 50 18 66 36 C76 48 80 70 90 74" fill="none" stroke="#4a3b2a" strokeWidth={17} strokeLinecap="round" />
      <path d="M14 78 C18 30 50 18 66 36 C76 48 80 70 90 74" fill="none" stroke="#8a5230" strokeWidth={11.5} strokeLinecap="round" />
      <path d="M14 78 C18 30 50 18 66 36 C76 48 80 70 90 74" fill="none" stroke="#2a1810" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M17 78 C21 33 50 21 64 38 C74 50 78 70 88 72" fill="none" stroke="#2a1810" strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
      <path d="M11 77 C15 27 50 15 68 34 C78 46 82 68 91 76" fill="none" stroke="#2a1810" strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
      <ellipse cx="13" cy="84" rx="12" ry="4" fill="#9a6a44" {...S} strokeWidth={2.5} />
      <ellipse cx="93" cy="77" rx="5" ry="3" fill="#9a6a44" {...S} strokeWidth={2} />
      <circle cx="86" cy="68" r="1.3" fill="#140c0a" />
      <circle cx="83" cy="64" r="1.3" fill="#140c0a" />
    </g>
  ),
  madani: (
    <g>
      {/* 上から 見た メス（上が 頭）。あし 4 対、三角の 口、こげ茶の 背板、赤茶の からだに みぞ */}
      {[
        'M40 38 Q24 26 20 12',
        'M38 46 Q20 40 10 32',
        'M38 56 Q20 60 10 68',
        'M40 64 Q26 76 22 90',
      ].map((d, i) => (
        <g key={i} fill="none" stroke="#9a5a32" strokeWidth={4} strokeLinecap="round">
          <path d={d} />
          <path d={d} transform="matrix(-1 0 0 1 100 0)" />
        </g>
      ))}
      <path d="M44 22 L40 12 L50 16 L60 12 L56 22 Z" fill="#7a3c1c" {...S} strokeWidth={2.5} />
      <ellipse cx="50" cy="56" rx="22" ry="28" fill="#8a4a26" {...S} />
      <path d="M50 52 V80 M41 56 V76 M59 56 V76" stroke="#45200e" strokeWidth={2} strokeLinecap="round" />
      <path d="M34 78 Q50 90 66 78" fill="none" stroke="#45200e" strokeWidth={1.8} strokeDasharray="3 2" />
      <path d="M38 30 Q50 22 62 30 Q62 42 50 46 Q38 42 38 30 Z" fill="#6a3418" {...S} strokeWidth={2.5} />
    </g>
  ),
  yakeyasude: (
    <g>
      {/* ゆるく まがった ながい からだ（上が 頭）。節ごとに 2 対の あしと 平たい 張り出し */}
      {Array.from({ length: 12 }, (_, i) => {
        const y = 22 + i * 6;
        const x = 50 + Math.sin(i * 0.45) * 8;
        return <path key={i} d={`M${x - 10} ${y - 1} L${x - 17} ${y + 3} M${x + 10} ${y - 1} L${x + 17} ${y + 3}`} stroke="#c8a850" strokeWidth={2} strokeLinecap="round" />;
      })}
      {Array.from({ length: 13 }, (_, i) => {
        const y = 20 + i * 6;
        const x = 50 + Math.sin(i * 0.45) * 8;
        const w = i > 10 ? 9 - (i - 10) * 2 : 11;
        return <rect key={i} x={x - w} y={y - 3.4} width={w * 2} height={6.8} rx={2.5} fill="#5a3a28" stroke="#4a3b2a" strokeWidth={1.8} />;
      })}
      {Array.from({ length: 13 }, (_, i) => {
        const y = 20 + i * 6;
        const x = 50 + Math.sin(i * 0.45) * 8;
        const w = i > 10 ? 9 - (i - 10) * 2 : 11;
        return <path key={i} d={`M${x - w + 1} ${y} H${x - w + 3.5} M${x + w - 3.5} ${y} H${x + w - 1}`} stroke="#c8aa78" strokeWidth={2.2} strokeLinecap="round" />;
      })}
      <ellipse cx="50" cy="13" rx="8" ry="6" fill="#3e281c" {...S} strokeWidth={2.5} />
      <path d="M46 9 Q40 3 36 4 M54 9 Q60 3 64 4" fill="none" stroke="#5a4030" strokeWidth={2.2} strokeLinecap="round" />
    </g>
  ),
};

export function VisitorIcon({ id, silhouette = false }: { id: VisitorId; silhouette?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden style={silhouette ? { filter: 'brightness(0) opacity(0.25)' } : undefined}>
      {DRAW[id]}
    </svg>
  );
}
