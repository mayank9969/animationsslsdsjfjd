import { useState } from 'react';
import { continuityAt } from '../scene/animation';
import { ledgerFor, SHOTS, frameToShot, secondsLabel, timecode } from '../lib/timeline';
import type { Language } from '../lib/dialogue';
import { Arrow, Camera, Check, Clock, Rupee } from './Icons';

type Props = {
  frame: number;
  onJump: (frame: number, pause?: boolean) => void;
  language: Language;
};

export default function Inspector({ frame, onJump, language }: Props) {
  const [tab, setTab] = useState<'shots' | 'state'>('shots');
  const shot = frameToShot(frame, language);
  const state = continuityAt(frame, language);
  const ledger = ledgerFor(language);

  return (
    <div className="space-y-3.5">
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b hairline px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="eyebrow text-amber-200/70">Now showing</span>
            <span className="h-px w-5 bg-amber-500/30" />
          </div>
          <span className="tabular text-[10px] tracking-[0.12em] text-stone-500">
            {timecode(frame)} <span className="text-stone-700">/</span> F{frame.toString().padStart(4, '0')}
          </span>
        </div>
        <div className="px-5 pb-5 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="tabular text-[10px] uppercase tracking-[0.18em] text-amber-400/80">
                Shot {shot.index.toString().padStart(2, '0')} / 13
              </span>
              <h2 className="display-serif mt-1.5 text-[26px] leading-[1.04] text-stone-100">{shot.title}</h2>
            </div>
            <span className="rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[9px] tracking-[0.14em] text-stone-500">
              {secondsLabel(shot.start).replace('s', '')}–{secondsLabel(shot.end)}
            </span>
          </div>
          <p className="mt-3.5 text-[12px] leading-[1.7] text-stone-400">{shot.beat}</p>

          <div className="mt-4 space-y-2.5 rounded-xl border border-white/[0.06] bg-black/20 p-3.5">
            <div className="flex gap-2.5">
              <Camera className="mt-0.5 h-3.5 w-3.5 flex-none text-stone-600" />
              <div>
                <p className="text-[8.5px] uppercase tracking-[0.16em] text-stone-600">Coverage</p>
                <p className="mt-0.5 text-[11px] leading-snug text-stone-300">{shot.coverage}</p>
              </div>
            </div>
            <div className="flex gap-2.5">
              <Check className="mt-0.5 h-3.5 w-3.5 flex-none text-stone-600" />
              <div>
                <p className="text-[8.5px] uppercase tracking-[0.16em] text-stone-600">Visual proof</p>
                <p className="mt-0.5 text-[11px] leading-snug text-stone-300">{shot.proof}</p>
              </div>
            </div>
            {shot.amount && (
              <div className="flex gap-2.5">
                {language === 'english' ? (
                  <span className="mt-0.5 inline-flex h-3.5 w-3.5 flex-none items-center justify-center text-[13px] text-amber-500/70">$</span>
                ) : (
                  <Rupee className="mt-0.5 h-3.5 w-3.5 flex-none text-amber-500/70" />
                )}
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.16em] text-stone-600">Readable amount</p>
                  <p className="mt-0.5 text-[11px] font-medium text-amber-200/90">{shot.amount}</p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[10px] text-stone-500">
              <Clock className="h-3.5 w-3.5" />
              <span className="tabular">{shot.end - shot.start + 1} frames</span>
            </div>
            <button
              onClick={() => onJump(675, true)}
              className="rounded-full border border-amber-500/25 bg-amber-500/[0.06] px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] text-amber-200/70 transition hover:border-amber-400/40 hover:text-amber-100"
            >
              Cover frame · 22.5s
            </button>
          </div>
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex items-center gap-1 border-b hairline p-1.5">
          <button
            onClick={() => setTab('shots')}
            className={`flex-1 rounded-lg px-3 py-2 text-[10px] uppercase tracking-[0.14em] transition ${
              tab === 'shots' ? 'bg-white/[0.055] text-stone-100' : 'text-stone-500 hover:text-stone-300'
            }`}
          >
            Shot index
          </button>
          <button
            onClick={() => setTab('state')}
            className={`flex-1 rounded-lg px-3 py-2 text-[10px] uppercase tracking-[0.14em] transition ${
              tab === 'state' ? 'bg-white/[0.055] text-stone-100' : 'text-stone-500 hover:text-stone-300'
            }`}
          >
            Object state
          </button>
          <span className="mr-2 text-[9px] tracking-widest text-stone-600">13</span>
        </div>

        {tab === 'shots' ? (
          <div className="thin-scroll max-h-[350px] overflow-y-auto p-2">
            {SHOTS.map((s) => {
              const active = shot.index === s.index;
              return (
                <button
                  key={s.id}
                  onClick={() => onJump(s.start, true)}
                  className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                    active ? 'bg-amber-500/[0.085]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <span
                    className={`tabular w-5 text-[9px] ${
                      active ? 'text-amber-300' : 'text-stone-600 group-hover:text-stone-400'
                    }`}
                  >
                    {s.index.toString().padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-[11px] ${
                        active ? 'text-stone-100' : 'text-stone-400 group-hover:text-stone-200'
                      }`}
                    >
                      {s.title}
                    </span>
                    <span className="tabular mt-0.5 block text-[8.5px] tracking-[0.06em] text-stone-600">
                      {s.start}–{s.end} · {((s.end - s.start + 1) / 30).toFixed(2)}s
                    </span>
                  </span>
                  {active ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400/80 shadow-[0_0_8px_rgba(232,164,93,.6)]" />
                  ) : (
                    <Arrow className="h-3 w-3 -translate-x-1 text-stone-700 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="thin-scroll max-h-[350px] overflow-y-auto px-4 py-3.5">
            <dl className="space-y-2.5">
              {[
                ['Shoe sale', state.shoeSale],
                ['Refund', state.refund],
                ['Wi-Fi debt', state.wifi],
                ['Counter-offer', state.counter],
                ['Tablet', state.tablet],
                ['Sneakers', state.sneakers],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3 border-b border-white/[0.045] pb-2.5 last:border-0">
                  <dt className="text-[8.5px] uppercase tracking-[0.14em] text-stone-600">{label}</dt>
                  <dd className="max-w-[64%] text-right text-[10px] leading-snug text-stone-300">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 rounded-lg border border-amber-500/15 bg-amber-500/[0.045] p-3">
              <p className="eyebrow text-amber-300/70">Money ledger</p>
              <div className="mt-2 space-y-1.5">
                {ledger.filter((p) => p.amount !== (language === 'english' ? '$150' : '₹15,000')).map((p) => (
                  <div key={p.id} className="flex items-baseline justify-between gap-2">
                    <span className="text-[9.5px] text-stone-400">{p.label}</span>
                    <span className="tabular text-[10px] font-medium text-amber-100/80">{p.amount}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-[9px] uppercase tracking-[0.15em] text-stone-600">Continuity contract</p>
          <span className="flex items-center gap-1.5 text-[9px] text-stone-500">
            <i className="h-1 w-1 rounded-full bg-emerald-400/70" />
            deterministic
          </span>
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-stone-500">
          Prop ownership, camera and expression are evaluated from the frame number alone. Direct seeks do not
          need playback history.
        </p>
      </div>
    </div>
  );
}
