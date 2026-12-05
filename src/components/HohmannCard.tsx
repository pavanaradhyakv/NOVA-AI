import React from 'react';
import type { HohmannResult } from '../types';

interface HohmannCardProps {
  data: HohmannResult;
  onOpenMap?: (from: string, to: string) => void;
}

export const HohmannCard: React.FC<HohmannCardProps> = ({ data, onOpenMap }) => {
  const isOutward = data.toAu > data.fromAu;
  const rInner = 34;
  const rOuter = 74;
  const rFrom = isOutward ? rInner : rOuter;
  const rTo = isOutward ? rOuter : rInner;

  // Transfer ellipse geometry centered at (cx + offset, cy)
  const cx = 110;
  const cy = 92;
  const rx = (rInner + rOuter) / 2;
  const cOffset = (rOuter - rInner) / 2;
  const ry = Math.sqrt(Math.max(100, rx * rx - cOffset * cOffset));
  const ellCx = isOutward ? cx + cOffset : cx - cOffset;

  // Departure on left (-rFrom), Arrival on right (+rTo) for outward; reversed for inward
  const depX = isOutward ? cx - rFrom : cx + rFrom;
  const arrX = isOutward ? cx + rTo : cx - rTo;

  const arcPath = isOutward
    ? `M ${depX} ${cy} A ${rx} ${ry} 0 0 1 ${arrX} ${cy}`
    : `M ${depX} ${cy} A ${rx} ${ry} 0 0 0 ${arrX} ${cy}`;

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/90 p-4 dark:border-[#243052] dark:bg-[#0b101d]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1c243c]">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            {data.from} → {data.to} Transfer Geometry
          </div>
          <div className="text-xs text-slate-500 dark:text-[#94a0be] font-mono tabular-nums">
            {data.fromAu} AU → {data.toAu} AU · a = {data.transferSemiMajorAu} AU
          </div>
        </div>
        {onOpenMap && (
          <button
            type="button"
            onClick={() => onOpenMap(data.from.toLowerCase(), data.to.toLowerCase())}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200/70 dark:border-[#2a365c] dark:text-[#cbd5e1] dark:hover:bg-[#19223b] whitespace-nowrap shrink-0"
          >
            Simulate on Solar Map
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-[220px_1fr] items-center">
        <svg
          viewBox="0 0 220 184"
          className="mx-auto h-44 w-full max-w-[220px]"
          role="img"
          aria-label={`Hohmann transfer ellipse from ${data.from} to ${data.to}`}
        >
          {/* Origin & Target Orbits */}
          <circle
            cx={cx}
            cy={cy}
            r={rFrom}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.25"
            className="text-sky-500"
          />
          <circle
            cx={cx}
            cy={cy}
            r={rTo}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.25"
            className="text-indigo-400"
          />

          {/* Full faint transfer ellipse */}
          <ellipse
            cx={ellCx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill="none"
            stroke="#6c7bff"
            strokeOpacity="0.2"
            strokeDasharray="3 4"
            strokeWidth="1"
          />

          {/* Active 180-deg Hohmann Transfer Arc */}
          <path d={arcPath} fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />

          {/* Sun */}
          <circle cx={cx} cy={cy} r="7" fill="#fbbf24" />
          <circle cx={cx} cy={cy} r="11" fill="#fbbf24" fillOpacity="0.18" />

          {/* Burn 1 Departure */}
          <circle cx={depX} cy={cy} r="4.5" fill="#38bdf8" />
          <text
            x={depX}
            y={cy + 16}
            textAnchor="middle"
            className="fill-slate-600 dark:fill-[#cbd5e1] font-mono text-[9px]"
          >
            Burn 1 · {data.from}
          </text>

          {/* Burn 2 Arrival */}
          <circle cx={arrX} cy={cy} r="4.5" fill="#f97316" />
          <text
            x={arrX}
            y={cy - 10}
            textAnchor="middle"
            className="fill-slate-600 dark:fill-[#cbd5e1] font-mono text-[9px]"
          >
            Burn 2 · {data.to}
          </text>
        </svg>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#1c243c] dark:bg-[#111729]">
            <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">Departure Δv</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {data.departureDvKms}
              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">km/s</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#1c243c] dark:bg-[#111729]">
            <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">Arrival Δv</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {data.arrivalDvKms}
              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">km/s</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#1c243c] dark:bg-[#111729]">
            <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">Flight Time</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-sky-600 dark:text-[#38bdf8]">
              {data.flightDays}
              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">days</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#1c243c] dark:bg-[#111729]">
            <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">Phase Angle</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {data.phaseAngleDeg}°
              {data.synodicDays && (
                <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-[#94a0be]">
                  / {data.synodicDays}d
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
