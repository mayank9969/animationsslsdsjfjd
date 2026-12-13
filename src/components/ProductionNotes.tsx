import { useState } from 'react';
import { Arrow, Camera, Check, Download, Film, Rupee, Scissors } from './Icons';

type Props = {
  frame: number;
  onSaveFrame: () => void;
  onDownloadSource: () => void;
  zipBusy: boolean;
};

const cast = [
  {
    name: 'Leo',
    color: '#d6a162',
    wardrobe: 'Cobalt overshirt · cream tee · charcoal trousers',
    note: 'Quiet, observant, decisive. Still shoulders; precise eyes.',
  },
  {
    name: 'Aman',
    color: '#c76b4b',
    wardrobe: 'Rust-orange tee · olive trousers · house slippers',
    note: 'Relaxed, smug, then protective. The argument collapses in his face.',
  },
  {
    name: 'Rohit',
    color: '#8fa184',
    wardrobe: 'Muted green hoodie · tan trousers · red high-tops',
    note: 'Enjoys the bargain until the shoes go back on the shelf.',
  },
];

const checksDone = [
  'One frame clock: 30 fps, 0–1409, 47.00 s.',
  'All 13 shot ranges and camera set-ups mapped to the shared timeline.',
  'Pure evaluateFrame(frame): no cumulative pose or prop history.',
  'Explicit interval logic for the ₹1,000 refund and final ₹200 + ₹100 payment.',
  'Rohit’s ₹2,000 offer money remains inside the wallet prop.',
  'Worn-shoe attachment derived from ankle world transforms, then released.',
  'Tablet mat remains on the desk while tablet is carried and returned.',
  'Local generated textures; no runtime image fetches.',
  'Controls sit outside the 9:16 picture; capture mode removes all review chrome.',
  'Responsive 9:16 projection retained by resizing the drawing buffer and camera aspect together.',
  'Production build and TypeScript check run before handoff.',
];

export default function ProductionNotes({ frame, onSaveFrame, onDownloadSource, zipBusy }: Props) {
  const [copied, setCopied] = useState(false);
  const snippet = `const short = window.__THE_300_WIFI_BILL__;

// deterministic direct seek
short.setFrame(675);

// one full-resolution verification still
const png = short.captureFrame(675, 1440, 2560);

// local sequence driver (run outside this session):
for (let f = 0; f <= 1409; f++) {
  short.renderFrame(f);
  // read canvas → frames/${'${String(f).padStart(4, "0")}'}.png
}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4 border-b hairline pb-3">
        <div>
          <p className="eyebrow">Production dossier</p>
          <h2 className="display-serif mt-1 text-[30px] leading-none text-stone-100">The making of a small reckoning.</h2>
        </div>
        <p className="hidden max-w-[290px] text-right text-[10.5px] leading-relaxed text-stone-500 md:block">
          One room, three students and a debt that changes hands. Built as a frame-addressable 3D scene rather than
          a video file.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <section className="panel p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <p className="eyebrow">01 / Cast & wardrobe</p>
            <span className="text-[9px] tracking-widest text-stone-600">ORIGINAL RIGS</span>
          </div>
          <div className="mt-4 divide-y divide-white/[0.055]">
            {cast.map((person) => (
              <div key={person.name} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <span className="mt-1.5 cast-dot" style={{ background: person.color }} />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-[13px] font-medium text-stone-100">{person.name}</h3>
                    <span className="truncate text-[9px] uppercase tracking-[0.1em] text-stone-600">{person.wardrobe}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-stone-400/80">{person.note}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2.5">
            <p className="text-[9.5px] leading-relaxed text-stone-500">
              Faces use separate nose, ear, brow, lid, pupil and mouth geometry. Blinks, pupil aim and mouth
              tension are driven independently of the body rig.
            </p>
          </div>
        </section>

        <section className="panel p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <p className="eyebrow">02 / The economics</p>
            <Rupee className="h-3.5 w-3.5 text-amber-500/60" />
          </div>
          <div className="mt-4 space-y-2.5">
            {[
              ['Wi-Fi owed', '₹300', 'one ₹200 + one ₹100, finally'],
              ['High-tops', '₹15,000', 'sticker beside Leo’s cubby'],
              ['Sale price', '₹1,000', 'two ₹500 notes, returned'],
              ['Tablet bluff', '₹2,000', 'offered, never completed'],
            ].map(([label, amount, note]) => (
              <div key={label} className="flex items-start justify-between gap-3 border-b border-white/[0.05] pb-2.5 last:border-0">
                <div>
                  <p className="text-[10px] text-stone-300">{label}</p>
                  <p className="mt-0.5 text-[8.5px] uppercase tracking-[0.08em] text-stone-600">{note}</p>
                </div>
                <span className="tabular text-[15px] font-medium text-amber-100/85">{amount}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 text-[9px] text-stone-600">
            <Scissors className="h-3 w-3" />
            Same notes. Same shoes. Same tablet. Exact consequence.
          </div>
        </section>

        <section className="panel p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <p className="eyebrow">03 / Camera & light</p>
            <Camera className="h-3.5 w-3.5 text-stone-600" />
          </div>
          <div className="mt-4 space-y-3">
            {[
              ['Framing', '9:16 · vertical FOV 34–46°'],
              ['Key', 'Amber directional · PCFSoft 2048'],
              ['Fill', 'Cool window · soft blue'],
              ['Practical', 'Warm shaded desk lamp'],
              ['Pipeline', 'ACES Filmic · sRGB'],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-[8.5px] uppercase tracking-[0.14em] text-stone-600">{label}</p>
                <p className="mt-0.5 text-[10.5px] text-stone-300">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 amber-rule" />
          <p className="mt-3 text-[9.5px] leading-relaxed text-stone-500">
            Foreground furniture, middle-distance actors and the room beyond share one physically lit stage.
          </p>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <section className="panel overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b hairline px-5 py-3.5">
            <div>
              <p className="eyebrow">Local handoff</p>
              <h3 className="mt-1 text-[14px] text-stone-200">Frame evaluation entry point</h3>
            </div>
            <button onClick={copy} className="icon-btn px-3 py-1.5 text-[9px] uppercase tracking-[0.12em]">
              {copied ? 'Copied' : 'Copy snippet'}
            </button>
          </div>
          <div className="p-4">
            <pre className="code-block">
              <code>{snippet}</code>
            </pre>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button onClick={onSaveFrame} className="icon-btn gap-2 px-3 py-2 text-[10px]">
                <Download className="h-3.5 w-3.5" /> Save current frame · 1440 × 2560
              </button>
              <button onClick={onDownloadSource} className="icon-btn gap-2 px-3 py-2 text-[10px]">
                <Film className="h-3.5 w-3.5" /> {zipBusy ? 'Building source…' : 'Download source .zip'}
              </button>
            </div>
            <p className="mt-3 text-[9.5px] leading-relaxed text-stone-500">
              Current review frame: <span className="tabular text-stone-300">F{frame.toString().padStart(4, '0')}</span>.
              The browser build is the animation master. A full-resolution PNG sequence and the final MP4 are
              produced locally from this entry point; no capture loop or encode is run in this session.
            </p>
          </div>
        </section>

        <section className="panel p-5 lg:col-span-5">
          <p className="eyebrow">Launch & delivery</p>
          <h3 className="mt-1 text-[14px] text-stone-200">Two commands to the edit bay.</h3>
          <div className="code-block mt-3">
            <div><span className="muted"># review</span></div>
            <div><span className="accent">npm</span> install</div>
            <div><span className="accent">npm</span> run dev</div>
            <div className="mt-2"><span className="muted"># production build</span></div>
            <div><span className="accent">npm</span> run build</div>
            <div><span className="accent">npm</span> run preview</div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="spec-chip">
              <strong className="tabular">1440 × 2560</strong>
              <span>Local export</span>
            </div>
            <div className="spec-chip">
              <strong className="tabular">47.00 s</strong>
              <span>30 fps · 1410 frames</span>
            </div>
          </div>
          <p className="mt-3 text-[9.5px] leading-relaxed text-stone-500">
            See <span className="text-stone-300">EXPORT.md</span> in the source archive for the single-frame
            capture call and the ffmpeg encode command.
          </p>
        </section>
      </div>

      <section className="panel p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Verification</p>
            <h3 className="display-serif mt-1 text-[24px] text-stone-100">Honest checks, at handoff.</h3>
          </div>
          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/[0.055] px-3 py-1 text-[9px] uppercase tracking-[0.13em] text-emerald-200/75">
            animation pass · no audio
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <p className="text-[9px] uppercase tracking-[0.16em] text-stone-600">Completed / verified in source</p>
            <ul className="mt-2.5 space-y-2">
              {checksDone.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[10.5px] leading-relaxed text-stone-400">
                  <Check className="mt-0.5 h-3 w-3 flex-none text-emerald-400/60" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-[0.16em] text-stone-600">Deliberately left for handoff</p>
            <ul className="mt-2.5 space-y-2">
              {[
                'Full 1440 × 2560 PNG sequence — local render step.',
                'Final H.264 MP4 encode — local ffmpeg step.',
                'Audio, narration, captions and lip-sync — intentionally absent.',
                'Editorial grade pass after reviewing the local full-resolution master.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-[10.5px] leading-relaxed text-stone-500">
                  <span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-stone-600" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-lg border border-amber-400/15 bg-amber-500/[0.04] p-3">
              <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.13em] text-amber-300/70">
                <Arrow className="h-3 w-3" /> Picture lock note
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-stone-400">
                The full-resolution movie is not embedded in this browser deliverable. Everything needed to render
                it locally is in the scene API and source archive.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
