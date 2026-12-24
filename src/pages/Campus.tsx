/** Drawn campus shown in the slider until the college uploads its own photos. */
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Building() {
  return (
    <g>
      <rect x="330" y="150" width="940" height="16" fill="#cfdde6" />
      <rect x="345" y="166" width="910" height="184" fill="#f4f8fa" />
      {[0, 1].map((floor) => (
        <g key={floor} transform={`translate(0 ${floor * 92})`}>
          <rect x="345" y="170" width="910" height="66" fill="#8fb0c4" />
          {range(13).map((i) => <rect key={i} x={378 + i * 68} y="184" width="34" height="52" fill="#2d5f83" />)}
          <path d="M345 218h910M345 226h910" stroke="#f4f8fa" strokeWidth="3" />
          {range(14).map((i) => <rect key={i} x={345 + i * 69} y="168" width="13" height="72" fill="#fff" />)}
          <rect x="338" y="236" width="924" height="16" fill="#dbe6ec" />
        </g>
      ))}
      <rect x="700" y="112" width="200" height="238" fill="#fff" />
      <path d="M690 112h220l-110-42z" fill="#023b6c" />
      <path d="M735 350V200a65 65 0 01130 0v150z" fill="#8fb0c4" />
      <path d="M765 350v-86a35 35 0 0170 0v86z" fill="#023b6c" />
      <circle cx="800" cy="100" r="9" fill="#f4b942" />
    </g>
  );
}
function Tree({ x, s }: { x: number; s: number }) {
  return (
    <g transform={`translate(${x} 356) scale(${s})`}>
      <path d="M-5 0l3-95h6l3 95z" fill="#6d5644" />
      <ellipse cy="-130" rx="58" ry="62" fill="#2f7a55" /><ellipse cx="-34" cy="-98" rx="42" ry="36" fill="#28694a" /><ellipse cx="36" cy="-104" rx="40" ry="38" fill="#3b8c63" />
    </g>
  );
}
function Palm({ x, s }: { x: number; s: number }) {
  return (
    <g transform={`translate(${x} 356) scale(${s})`}>
      <path d="M-4 0q8-90 2-170h7q8 90 5 170z" fill="#7a6350" />
      {[-80, -45, -12, 20, 52, 85].map((a) => <path key={a} d="M0-168q20-46 6-86-28 36-6 86z" fill="#2f7a55" transform={`rotate(${a} 0 -168)`} />)}
    </g>
  );
}
export const Campus = () => (
  <svg viewBox="0 0 1600 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label="কলেজ ভবনের আঁকা ছবি">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#9fd0ea" /><stop offset="1" stopColor="#eaf6fb" /></linearGradient>
      <linearGradient id="pond" x2="0" y2="1"><stop stopColor="#7fb3c8" /><stop offset="1" stopColor="#1d5a7c" /></linearGradient>
      <clipPath id="water"><rect y="420" width="1600" height="180" /></clipPath>
    </defs>
    <rect width="1600" height="600" fill="url(#sky)" />
    <g fill="#fff" opacity=".8"><ellipse cx="240" cy="96" rx="110" ry="20" /><ellipse cx="300" cy="80" rx="70" ry="22" /><ellipse cx="1330" cy="70" rx="120" ry="18" /></g>
    <path d="M0 330q200-60 420-20t520-6 660-4v90H0z" fill="#8dbf9b" />
    <Building />
    <rect y="348" width="1600" height="80" fill="#5fa06f" /><path d="M770 350h60l70 78H700z" fill="#e6dcc6" />
    <Tree x={120} s={1.25} /><Palm x={262} s={1} /><Tree x={1370} s={1.1} /><Palm x={1500} s={1.15} /><Tree x={1590} s={1.4} />
    <rect y="420" width="1600" height="180" fill="url(#pond)" />
    <g clipPath="url(#water)" opacity=".28"><g transform="matrix(1 0 0 -.8 0 700)"><Building /><Tree x={120} s={1.25} /><Palm x={262} s={1} /><Tree x={1370} s={1.1} /></g></g>
    <g stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".45"><path d="M180 480h120M520 520h170M980 470h140M1240 540h190M760 570h90" /></g>
    <path d="M0 416h1600v10H0z" fill="#4a8558" />
  </svg>
);
