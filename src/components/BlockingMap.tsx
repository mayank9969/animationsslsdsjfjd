import { evaluateFrame } from '../scene/animation';
import { frameToShot, PREVIEW_ASPECT } from '../lib/timeline';
import { characterName, type Language, type Speaker } from '../lib/dialogue';

type Props = { frame: number; language: Language };

const CAST_COLOR: Record<Speaker, string> = {
  leo: '#d6a162',
  aman: '#c76b4b',
  rohit: '#8fa184',
};

export default function BlockingMap({ frame, language }: Props) {
  const dir = evaluateFrame(frame, language);
  const shot = frameToShot(frame, language);
  const camera = dir.camera;
  const cx = camera.position[0];
  const cz = camera.position[2];
  const tx = camera.target[0];
  const tz = camera.target[2];
  const distance = Math.hypot(tx - cx, tz - cz);
  const hFov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * PREVIEW_ASPECT);
  const perpX = -(tz - cz) / (distance || 1);
  const perpZ = (tx - cx) / (distance || 1);
  const half = Math.tan(hFov / 2) * Math.min(distance, 2.7);
  const p1 = [tx + perpX * half, tz + perpZ * half];
  const p2 = [tx - perpX * half, tz - perpZ * half];

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b hairline px-4 py-3">
        <div>
          <p className="eyebrow">Blocking / top view</p>
          <p className="mt-1 text-[12px] text-stone-300">Dorm 4B · {shot.index.toString().padStart(2, '0')} {shot.title}</p>
        </div>
        <span className="tabular rounded-md border hairline px-2 py-1 text-[9px] tracking-widest text-stone-500">
          FR {frame.toString().padStart(4, '0')}
        </span>
      </div>

      <svg viewBox="-2.65 -3.0 5.3 5.9" className="block w-full" role="img" aria-label="Top-down blocking map">
        <defs>
          <linearGradient id="camCone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e8a45d" stopOpacity="0.36" />
            <stop offset="1" stopColor="#e8a45d" stopOpacity="0.02" />
          </linearGradient>
          <pattern id="floorGrid" width="0.4" height="0.4" patternUnits="userSpaceOnUse">
            <path d="M .4 0 L 0 0 0 .4" fill="none" stroke="rgba(238,228,212,.05)" strokeWidth="0.012" />
          </pattern>
          <clipPath id="roomClip">
            <rect x="-2.15" y="-2.4" width="4.3" height="4.8" rx="0.04" />
          </clipPath>
        </defs>

        <rect x="-2.58" y="-2.94" width="5.16" height="5.8" fill="#0e0b09" />
        <rect x="-2.15" y="-2.4" width="4.3" height="4.8" rx="0.04" fill="#1a1410" stroke="rgba(238,228,212,.18)" strokeWidth="0.018" />
        <rect x="-2.15" y="-2.4" width="4.3" height="4.8" fill="url(#floorGrid)" />

        {/* furniture / geography */}
        <g>
          <rect x="-2.03" y="-2.25" width="0.55" height="0.98" rx="0.04" fill="#2a2019" stroke="rgba(232,164,93,.18)" strokeWidth="0.014" />
          <text x="-1.76" y="-1.95" textAnchor="middle" fill="rgba(238,228,212,.42)" fontSize=".12" letterSpacing=".04">CUBBY</text>
          <rect x="-2.03" y="-1.23" width="0.78" height="1.08" rx="0.04" fill="#34271d" stroke="rgba(238,228,212,.13)" strokeWidth="0.014" />
          <text x="-1.64" y="-0.85" textAnchor="middle" fill="rgba(238,228,212,.42)" fontSize=".12">LEO DESK</text>
          <rect x="1.27" y="-0.9" width="0.82" height="1.04" rx="0.04" fill="#34271d" stroke="rgba(238,228,212,.13)" strokeWidth="0.014" />
          <text x="1.68" y="-0.52" textAnchor="middle" fill="rgba(238,228,212,.42)" fontSize=".12">{characterName('aman', language).toUpperCase()}</text>
          <rect x="0.34" y="-2.24" width="1.55" height="0.66" rx="0.05" fill="#28241f" stroke="rgba(238,228,212,.1)" strokeWidth="0.014" />
          <text x="1.12" y="-1.9" textAnchor="middle" fill="rgba(238,228,212,.35)" fontSize=".11">BED</text>
          <rect x="-1.84" y="0.16" width="0.68" height="0.88" rx="0.05" fill="rgba(90,56,36,.46)" stroke="rgba(238,228,212,.09)" strokeWidth="0.012" transform="rotate(-3 -1.5 .6)" />
          <text x="-1.49" y="0.7" textAnchor="middle" fill="rgba(238,228,212,.32)" fontSize=".11">LEO</text>
          <rect x="0.44" y="0.04" width="0.85" height="0.57" rx="0.16" fill="rgba(84,60,42,.4)" stroke="rgba(232,164,93,.12)" strokeWidth="0.012" />
          <text x="0.86" y="0.38" textAnchor="middle" fill="rgba(238,228,212,.3)" fontSize=".11">RUG</text>
          <line x1="-1.84" y1="-2.38" x2="-0.65" y2="-2.38" stroke="#87a9c1" strokeWidth="0.07" strokeLinecap="round" opacity=".55" />
          <text x="-1.25" y="-2.17" textAnchor="middle" fill="rgba(146,181,206,.55)" fontSize=".11">WINDOW</text>
          <path d="M-1.93 1.82 L-1.2 1.82" stroke="rgba(238,228,212,.4)" strokeWidth="0.03" />
          <text x="-1.55" y="2.08" textAnchor="middle" fill="rgba(238,228,212,.32)" fontSize=".1">ENTRY</text>
          {[...Array(4)].map((_, i) => (
            <line key={i} x1={-2.1 + i * 0.13} y1="1.72" x2={-2.15 + i * 0.13} y2="1.9" stroke="rgba(238,228,212,.13)" strokeWidth="0.012" />
          ))}
        </g>

        {/* camera cone */}
        <g clipPath="url(#roomClip)" opacity=".92">
          <polygon points={`${cx},${cz} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`} fill="url(#camCone)" />
          <line x1={cx} y1={cz} x2={tx} y2={tz} stroke="rgba(232,164,93,.42)" strokeWidth="0.012" strokeDasharray=".06 .06" />
        </g>
        <line x1={cx} y1={cz} x2={p1[0]} y2={p1[1]} stroke="rgba(232,164,93,.35)" strokeWidth="0.014" />
        <line x1={cx} y1={cz} x2={p2[0]} y2={p2[1]} stroke="rgba(232,164,93,.35)" strokeWidth="0.014" />

        {/* actors */}
        {(Object.keys(dir.actors) as Array<keyof typeof dir.actors>).map((id) => {
          const a = dir.actors[id];
          const [x, , z] = a.position;
          const color = CAST_COLOR[id];
          const fx = Math.sin(a.yaw);
          const fz = Math.cos(a.yaw);
          return (
            <g key={id} opacity={a.visible ? 1 : 0.22}>
              <line x1={x} y1={z} x2={x + fx * 0.32} y2={z + fz * 0.32} stroke={color} strokeWidth="0.022" opacity=".65" />
              <circle cx={x} cy={z} r=".15" fill={color} opacity=".18" />
              <circle cx={x} cy={z} r=".068" fill={color} stroke="#120e0b" strokeWidth=".022" />
              <text x={x} y={z - 0.22} textAnchor="middle" fill={color} fontSize=".12" fontWeight="700" letterSpacing=".03">
                {characterName(id, language).toUpperCase()}
              </text>
            </g>
          );
        })}

        {/* camera marker */}
        <g>
          <rect x={cx - 0.12} y={cz - 0.1} width=".24" height=".2" rx=".035" fill="#e8a45d" />
          <path d={`M${cx - 0.06} ${cz + 0.1} L${cx - 0.09} ${cz + 0.18} L${cx + 0.09} ${cz + 0.18} L${cx + 0.06} ${cz + 0.1}`} fill="#e8a45d" />
          <text x={cx} y={cz + 0.34} textAnchor="middle" fill="#e8a45d" fontSize=".11" fontWeight="700" letterSpacing=".08">CAM</text>
        </g>

        <g>
          <text x="-2.42" y="2.68" fill="rgba(238,228,212,.32)" fontSize=".12" letterSpacing=".09">4.0 × 4.5 M</text>
          <text x="2.4" y="2.68" textAnchor="end" fill="rgba(232,164,93,.5)" fontSize=".12" letterSpacing=".09">FOV {Math.round(camera.fov)}°</text>
        </g>
      </svg>
      <div className="flex items-center justify-between border-t hairline px-4 py-2.5">
        <div className="flex items-center gap-3">
          {(Object.keys(CAST_COLOR) as Speaker[]).map((id) => (
            <span key={id} className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider text-stone-500">
              <i className="h-1.5 w-1.5 rounded-full" style={{ background: CAST_COLOR[id] }} />
              {characterName(id, language)}
            </span>
          ))}
        </div>
        <span className="text-[9px] uppercase tracking-[0.15em] text-stone-600">axis held</span>
      </div>
    </div>
  );
}
