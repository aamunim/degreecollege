/** Drawn campus on a winter morning, shown until the college uploads its own photos. */
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Building() {
  return (
    <g>
      <rect x="318" y="148" width="964" height="14" fill="#c98f3d" /><rect x="330" y="162" width="940" height="196" fill="#fbf6ea" />
      {range(12).map((i) => { const x = 344 + i * 79 - (i > 5 ? 18 : 0); return (i === 5 || i === 6) ? null : (
        <g key={i}>
          <path d={`M${x} 244v-42a27 27 0 0154 0v42z`} fill="#6d93ae" /><path d={`M${x + 15} 244v-34a12 12 0 0124 0v34z`} fill="#1c4a70" />
          <path d={`M${x} 226h54M${x} 235h54`} stroke="#fbf6ea" strokeWidth="3" />
          <path d={`M${x} 358v-52a27 27 0 0154 0v52z`} fill="#54809e" /><path d={`M${x + 14} 358v-42a13 13 0 0126 0v42z`} fill="#15395b" />
        </g>
      ); })}
      <rect x="322" y="246" width="956" height="13" fill="#e4d5b4" /><rect x="312" y="356" width="976" height="12" fill="#d8c79f" />
      <rect x="704" y="112" width="192" height="250" fill="#fffaf0" /><path d="M690 114h220L800 40z" fill="#17467f" /><path d="M722 106h156L800 54z" fill="#1f5fa8" />
      <path d="M738 362V214a62 62 0 01124 0v148z" fill="#6d93ae" /><path d="M764 362v-92a36 36 0 0172 0v92z" fill="#0f2f57" />
      <circle cx="800" cy="134" r="17" fill="#fff" stroke="#c98f3d" strokeWidth="4" /><path d="M800 124v10l7 4" fill="none" stroke="#0f2f57" strokeWidth="2.500" />
    </g>
  );
}
const Tree = ({ x, y = 0, s, c = '#2f7a55' }: { x: number; y?: number; s: number; c?: string }) => (
  <g transform={`translate(${x} ${366 + y}) scale(${s})`}><path d="M-6 0l3-95h7l4 95z" fill="#6b4c37" /><ellipse cy="-138" rx="62" ry="64" fill={c} /><ellipse cx="-38" cy="-100" rx="44" ry="38" fill="#26694a" /><ellipse cx="40" cy="-106" rx="42" ry="40" fill="#46936a" /><ellipse cx="18" cy="-164" rx="26" ry="20" fill="#62ac7c" /></g>
);
const Palm = ({ x, s }: { x: number; s: number }) => (
  <g transform={`translate(${x} 368) scale(${s})`}><path d="M-5 0q10-90 2-186h8q9 96 6 186z" fill="#7a5a42" />{[-100, -68, -36, -8, 22, 52, 82, 108].map((a) => <path key={a} d="M0-184q22-44 4-92-28 42-4 92z" fill={a % 3 ? '#2f7a55' : '#3f9068'} transform={`rotate(${a} 0 -184)`} />)}</g>
);
const Pupil = ({ x, y, girl }: { x: number; y: number; girl?: boolean }) => (
  <g transform={`translate(${x} ${y})`}><path d="M-4 26v18M4 26v18" stroke="#14294a" strokeWidth="5" /><path d={girl ? 'M-7 4h14l5 28h-24z' : 'M-8 4h16v24h-16z'} fill="#fff" /><path d={girl ? 'M-8 2l16 14' : 'M7 6h5v14H7z'} stroke={girl ? '#17467f' : 'none'} strokeWidth="4" fill="#d4402f" /><circle cy="-4" r="7" fill="#a8714c" /><path d="M-7-4a7 7 0 0114 0q-7-4-14 0z" fill="#1d1a1c" />{girl && <path d="M-7-5v14h3V-5z" fill="#1d1a1c" />}</g>
);
const Lily = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><ellipse cy="10" rx="46" ry="9" fill="#2f7a55" />{[-58, -30, 0, 30, 58].map((a) => <path key={a} d="M0 8q-11-20 0-40 11 20 0 40z" fill={a ? '#fff' : '#f8d9e4'} transform={`rotate(${a} 0 8)`} />)}<circle cy="2" r="5" fill="#f2a91e" /></g>
);
export const Campus = () => (
  <svg viewBox="0 0 1600 720" preserveAspectRatio="xMidYMax slice" role="img" aria-label="সকালের আলোয় কলেজ ভবন, পতাকা ও পুকুরের আঁকা ছবি">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#a5d3ec" /><stop offset=".55" stopColor="#e2f1f6" /><stop offset="1" stopColor="#fff0cf" /></linearGradient>
      <linearGradient id="pond" x2="0" y2="1"><stop stopColor="#8dc0d2" /><stop offset="1" stopColor="#175071" /></linearGradient>
      <clipPath id="water"><rect y="585" width="1600" height="135" /></clipPath>
    </defs>
    <rect width="1600" height="560" fill="url(#sky)" />
    <circle cx="1235" cy="300" r="130" fill="#ffe3a0" opacity=".5" /><circle cx="1235" cy="300" r="66" fill="#ffd36b" />
    <g className="clouds" fill="#fff" opacity=".85"><path d="M150 190a34 34 0 0160-18 44 44 0 0180 6 26 26 0 0128 26H140a15 15 0 0110-14z" /><path d="M1330 150a28 28 0 0150-14 36 36 0 0166 6 22 22 0 0124 20h-150a12 12 0 0110-12z" /></g>
    <path d="M0 500q190-86 420-34t560-22 620 6v110H0z" fill="#b5d8b4" /><path d="M0 526q260-50 560-20t1040-10v70H0z" fill="#8fc398" />
    <g transform="translate(0 170)">
      <Tree x={60} s={1.1} y={-8} c="#3f8f66" /><Tree x={1545} s={1.15} y={-8} c="#3f8f66" />
      <Building />
      <rect y="364" width="1600" height="60" fill="#66ab74" /><path d="M762 364h76l74 60H688z" fill="#efe0bf" />
      <Tree x={170} s={1.3} /><Palm x={286} s={0.95} /><Tree x={1410} s={1.2} /><Palm x={1318} s={0.9} />
      {range(26).map((i) => <circle key={i} cx={(i < 13 ? 372 : 912) + (i % 13) * 25} cy={372 + (i % 2) * 5} r="7" fill={i % 2 ? '#f2a91e' : '#e4682f'} />)}
      <path d="M1010 372V96" stroke="#53616f" strokeWidth="6" /><circle cx="1010" cy="93" r="6" fill="#f2a91e" />
      <g className="flag"><path d="M1013 102q32-12 62 0t62 0v72q-32 12-62 0t-62 0z" fill="#006a4e" /><circle cx="1070" cy="138" r="23" fill="#f42a41" /></g>
      <Pupil x={742} y={372} girl /><Pupil x={768} y={378} girl /><Pupil x={846} y={370} /><Pupil x={620} y={376} /><Pupil x={596} y={374} />
    </g>
    <rect y="585" width="1600" height="135" fill="url(#pond)" /><path d="M0 583h1600v9H0z" fill="#4a8a5a" />
    <g clipPath="url(#water)" opacity=".25"><g transform="matrix(1 0 0 -.75 0 865)"><Building /><Tree x={170} s={1.3} /><Tree x={1410} s={1.2} /></g></g>
    <g className="ripples" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".5"><path d="M170 628h130M560 640h150M930 622h170M1330 646h140M700 682h110" /></g>
    <Lily x={330} y={650} s={1.1} /><Lily x={430} y={628} s={0.7} /><Lily x={1190} y={642} s={1.15} /><Lily x={1290} y={620} s={0.7} /><Lily x={860} y={648} s={0.8} />
  </svg>
);
