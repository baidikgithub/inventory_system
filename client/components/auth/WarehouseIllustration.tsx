/**
 * Original isometric illustration: boxes on a pallet, a smaller stack and a floating dashboard card.
 * Layers move with the pointer (parallax) through CSS variables --px / --py set by AuthHero.
 */

type Shade = { top: string; left: string; right: string };

const CARDBOARD: Shade = { top: "#f9d3a5", left: "#e9a868", right: "#c9834a" };
const CARDBOARD_DARK: Shade = { top: "#f2bf86", left: "#d9944f", right: "#b06d35" };
const PALLET: Shade = { top: "#c6d4ff", left: "#93a7ea", right: "#7187d6" };

/** An isometric block whose top-front corner is at (x, y). */
function Block({ x, y, w, d = w, h, c, tape = false }: { x: number; y: number; w: number; d?: number; h: number; c: Shade; tape?: boolean }) {
  const top = `${x},${y} ${x + w},${y - w / 2} ${x + w - d},${y - w / 2 - d / 2} ${x - d},${y - d / 2}`;
  const left = `${x - d},${y - d / 2} ${x},${y} ${x},${y + h} ${x - d},${y - d / 2 + h}`;
  const right = `${x},${y} ${x + w},${y - w / 2} ${x + w},${y - w / 2 + h} ${x},${y + h}`;
  return (
    <g>
      <polygon points={left} fill={c.left} />
      <polygon points={right} fill={c.right} />
      <polygon points={top} fill={c.top} />
      {tape && (
        <>
          {/* parcel tape across the top and down the front-right face */}
          <line x1={x - d / 2} y1={y - d / 4} x2={x + w - d / 2} y2={y - w / 2 - d / 4} stroke="#fff" strokeOpacity="0.55" strokeWidth="4" />
          <line x1={x + w / 2} y1={y - w / 4} x2={x + w / 2} y2={y - w / 4 + h * 0.45} stroke="#fff" strokeOpacity="0.4" strokeWidth="4" />
        </>
      )}
    </g>
  );
}

const layer = (depth: number) => ({
  transform: `translate(calc(var(--px, 0) * ${depth}px), calc(var(--py, 0) * ${depth}px))`,
  transition: "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)",
});

export function WarehouseIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 380" className={className} role="img" aria-label="Boxes stacked on a pallet next to a stock dashboard">
      <defs>
        <radialGradient id="wh-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wh-card" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#eef2ff" stopOpacity="0.92" />
        </linearGradient>
        <filter id="wh-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="12" stdDeviation="14" floodColor="#0b1b5c" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* floor glow */}
      <ellipse cx="250" cy="300" rx="230" ry="62" fill="url(#wh-floor)" />

      {/* main stack on a pallet */}
      <g style={layer(6)}>
        <Block x={210} y={262} w={150} d={110} h={14} c={PALLET} />
        <Block x={232} y={240} w={62} h={52} c={CARDBOARD} tape />
        <Block x={294} y={209} w={62} h={52} c={CARDBOARD_DARK} tape />
        <Block x={186} y={217} w={62} h={52} c={CARDBOARD_DARK} tape />
        <Block x={248} y={186} w={62} h={52} c={CARDBOARD} tape />
        <Block x={240} y={136} w={56} h={46} c={CARDBOARD} tape />
      </g>

      {/* small stack */}
      <g style={layer(10)}>
        <Block x={392} y={286} w={44} h={38} c={CARDBOARD_DARK} tape />
        <Block x={400} y={250} w={36} h={32} c={CARDBOARD} tape />
      </g>

      {/* floating dashboard card */}
      <g style={layer(16)} className="wh-float">
        <g filter="url(#wh-shadow)">
          <rect x="34" y="60" width="168" height="118" rx="16" fill="url(#wh-card)" />
        </g>
        <text x="52" y="88" fontSize="11" fontWeight="600" fill="#6b7280" fontFamily="inherit">STOCK LEVEL</text>
        <text x="52" y="111" fontSize="22" fontWeight="700" fill="#111827" fontFamily="inherit">445 units</text>
        {[34, 52, 28, 64, 46, 72, 58].map((h, i) => (
          <rect key={i} x={52 + i * 19} y={164 - h * 0.6} width="11" height={h * 0.6} rx="3" fill={i === 5 ? "#34c759" : "#007aff"} fillOpacity={i === 5 ? 1 : 0.35 + i * 0.07} />
        ))}
      </g>

      {/* progress ring */}
      <g style={layer(22)} className="wh-float-slow">
        <g filter="url(#wh-shadow)">
          <circle cx="440" cy="92" r="40" fill="url(#wh-card)" />
        </g>
        <circle cx="440" cy="92" r="27" fill="none" stroke="#e5e7eb" strokeWidth="7" />
        <circle cx="440" cy="92" r="27" fill="none" stroke="#34c759" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 27 * 0.82} ${2 * Math.PI * 27}`} transform="rotate(-90 440 92)" />
        <text x="440" y="97" textAnchor="middle" fontSize="13" fontWeight="700" fill="#111827" fontFamily="inherit">82%</text>
      </g>
    </svg>
  );
}
