import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Send } from 'lucide-react';
import { CELESTIAL_BODIES, MAJOR_PLANETS } from '../engine/cosmosData';
import { calcHohmannTransfer, calcPlanetInfo } from '../engine/cosmosTools';

interface SolarMapViewProps {
  initialFrom?: string;
  initialTo?: string;
  onPlanInChat: (prompt: string) => void;
}

export const SolarMapView: React.FC<SolarMapViewProps> = ({
  initialFrom = 'earth',
  initialTo = 'mars',
  onPlanInChat,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(initialTo);
  const [fromPlanet, setFromPlanet] = useState<string>(initialFrom);
  const [toPlanet, setToPlanet] = useState<string>(initialTo);
  const [playing, setPlaying] = useState(true);
  const [speedDaysPerSec, setSpeedDaysPerSec] = useState(28);
  const simDaysRef = useRef(0);
  const [simDaysDisplay, setSimDaysDisplay] = useState(0);

  const transfer = useMemo(() => {
    try {
      return calcHohmannTransfer(fromPlanet, toPlanet);
    } catch {
      return null;
    }
  }, [fromPlanet, toPlanet]);

  const selectedInfo = useMemo(() => calcPlanetInfo(selectedId), [selectedId]);

  useEffect(() => {
    setFromPlanet(initialFrom);
    setToPlanet(initialTo);
    setSelectedId(initialTo);
  }, [initialFrom, initialTo]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const getOrbitRadiusPx = (au: number, maxR: number) => {
      // Smooth compressed logarithmic scale so inner & outer planets are both legible
      const norm = Math.log10(1 + au * 3.8) / Math.log10(1 + 31 * 3.8);
      return 28 + norm * (maxR - 42);
    };

    const render = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      if (playing) {
        simDaysRef.current += dt * speedDaysPerSec;
        uiSyncAccum += dt;
        if (uiSyncAccum >= 0.2) {
          uiSyncAccum = 0;
          setSimDaysDisplay(Math.floor(simDaysRef.current));
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(300, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Deep obsidian chart canvas
          ctx.fillStyle = '#070a13';
          ctx.fillRect(0, 0, w, h);

          const cx = w / 2;
          const cy = h / 2;
          const maxR = Math.min(w, h) / 2 - 18;

          // Subtle coordinate crosshairs
          ctx.strokeStyle = 'rgba(148, 160, 190, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, 12);
          ctx.lineTo(cx, h - 12);
          ctx.moveTo(12, cy);
          ctx.lineTo(w - 12, cy);
          ctx.stroke();

          // Draw orbits
          for (const id of MAJOR_PLANETS) {
            const b = CELESTIAL_BODIES[id];
            const r = getOrbitRadiusPx(b.distanceFromSunAu, maxR);
            const isHighlighted = id === fromPlanet || id === toPlanet || id === selectedId;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = isHighlighted ? 'rgba(108, 123, 255, 0.45)' : 'rgba(148, 160, 190, 0.16)';
            ctx.lineWidth = isHighlighted ? 1.4 : 1;
            ctx.stroke();
          }

          // Draw Hohmann transfer ellipse between fromPlanet and toPlanet
          if (transfer) {
            const r1 = getOrbitRadiusPx(transfer.fromAu, maxR);
            const r2 = getOrbitRadiusPx(transfer.toAu, maxR);
            const a = (r1 + r2) / 2;
            const c = Math.abs(r2 - r1) / 2;
            const bSemi = Math.sqrt(Math.max(16, a * a - c * c));
            const fromBody = CELESTIAL_BODIES[fromPlanet];
            const departAngle = ((simDaysRef.current / fromBody.orbitalPeriodDays) * Math.PI * 2) % (Math.PI * 2);
            const outward = r2 > r1;
            const ellCenterOffset = outward ? -c : c;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(departAngle);
            ctx.beginPath();
            ctx.ellipse(ellCenterOffset, 0, a, bSemi, 0, 0, Math.PI, false);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Animated spacecraft probe cruising along transfer arc
            const prog = ((simDaysRef.current % Math.max(40, transfer.flightDays)) / Math.max(40, transfer.flightDays)) * Math.PI;
            const px = ellCenterOffset + a * Math.cos(outward ? prog : Math.PI - prog);
            const py = bSemi * Math.sin(outward ? prog : Math.PI - prog);
            ctx.beginPath();
            ctx.arc(px, py, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = '#38bdf8';
            ctx.fill();
            ctx.restore();
          }

          // Sun
          const sunGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
          sunGrad.addColorStop(0, '#fde68a');
          sunGrad.addColorStop(0.45, '#f59e0b');
          sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx, cy, 8, 0, Math.PI * 2);
          ctx.fillStyle = '#fbbf24';
          ctx.fill();

          // Planets
          for (const id of MAJOR_PLANETS) {
            const b = CELESTIAL_BODIES[id];
            const r = getOrbitRadiusPx(b.distanceFromSunAu, maxR);
            const angle = (simDaysRef.current / b.orbitalPeriodDays) * Math.PI * 2 + MAJOR_PLANETS.indexOf(id) * 0.7;
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            const dotR = id === 'jupiter' || id === 'saturn' ? 6.5 : id === 'uranus' || id === 'neptune' ? 5.2 : 4.2;

            if (b.hasRings) {
              ctx.beginPath();
              ctx.ellipse(x, y, dotR * 2.1, dotR * 0.75, -0.35, 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
              ctx.lineWidth = 1.4;
              ctx.stroke();
            }

            if (id === selectedId) {
              ctx.beginPath();
              ctx.arc(x, y, dotR + 5, 0, Math.PI * 2);
              ctx.strokeStyle = '#6c7bff';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();

            ctx.font = '11px "JetBrains Mono", monospace';
            ctx.fillStyle = id === selectedId ? '#ffffff' : 'rgba(226, 232, 240, 0.78)';
            ctx.fillText(b.name, x + dotR + 6, y + 4);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speedDaysPerSec, fromPlanet, toPlanet, selectedId, transfer]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const maxR = Math.min(rect.width, rect.height) / 2 - 18;

    let closest: string | null = null;
    let minDist = 26;

    for (const id of MAJOR_PLANETS) {
      const b = CELESTIAL_BODIES[id];
      const norm = Math.log10(1 + b.distanceFromSunAu * 3.8) / Math.log10(1 + 31 * 3.8);
      const r = 28 + norm * (maxR - 42);
      const angle = (simDaysRef.current / b.orbitalPeriodDays) * Math.PI * 2 + MAJOR_PLANETS.indexOf(id) * 0.7;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      const dist = Math.hypot(mx - x, my - y);
      if (dist < minDist) {
        minDist = dist;
        closest = id;
      }
    }

    if (closest) setSelectedId(closest);
  };

  return (
    <div className="flex h-full flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
      {/* Main Orbital Canvas */}
      <div className="relative flex min-h-[380px] flex-1 flex-col bg-[#070a13]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1c243c] px-4 py-2.5 text-xs text-[#94a0be]">
          <div className="flex items-center gap-3">
            <span className="font-medium text-white">JPL Heliocentric Orrery</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">T+{simDaysDisplay.toLocaleString()} days</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243052] bg-[#111729] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#19223b] whitespace-nowrap shrink-0"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                simDaysRef.current = 0;
                setSimDaysDisplay(0);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#243052] bg-[#111729] px-2.5 py-1 text-xs text-[#cbd5e1] hover:bg-[#19223b] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <label className="hidden sm:inline-flex items-center gap-2 pl-2">
              <span>Rate</span>
              <input
                type="range"
                min={2}
                max={160}
                value={speedDaysPerSec}
                onChange={(e) => setSpeedDaysPerSec(Number(e.target.value))}
                className="w-20 accent-[#6c7bff]"
              />
              <span className="w-14 font-mono tabular-nums text-right">{speedDaysPerSec} d/s</span>
            </label>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="h-full w-full flex-1 cursor-crosshair"
        />

        <div className="pointer-events-none absolute bottom-3 left-4 text-[11px] font-mono text-[#94a0be]">
          Click any planet to inspect telemetry · Dashed cyan arc shows Hohmann transfer
        </div>
      </div>

      {/* Right Telemetry & Mission Planner Column */}
      <aside className="w-full lg:w-[340px] shrink-0 overflow-y-auto border-t lg:border-t-0 lg:border-l border-slate-200 bg-white p-5 dark:border-[#1e2740] dark:bg-[#0d111c] space-y-6">
        {/* Transfer Selector */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Hohmann Transfer Plotter</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs text-slate-600 dark:text-[#94a0be]">
              <span>Origin</span>
              <select
                value={fromPlanet}
                onChange={(e) => setFromPlanet(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
              >
                {MAJOR_PLANETS.map((p) => (
                  <option key={p} value={p}>
                    {CELESTIAL_BODIES[p].name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs text-slate-600 dark:text-[#94a0be]">
              <span>Target</span>
              <select
                value={toPlanet}
                onChange={(e) => {
                  setToPlanet(e.target.value);
                  setSelectedId(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
              >
                {MAJOR_PLANETS.map((p) => (
                  <option key={p} value={p}>
                    {CELESTIAL_BODIES[p].name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {transfer ? (
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-[#1e2740] dark:bg-[#111729]">
                  <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">Total Δv</div>
                  <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                    {transfer.totalDvKms} <span className="text-xs font-normal text-slate-500">km/s</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-[#1e2740] dark:bg-[#111729]">
                  <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">Flight Time</div>
                  <div className="font-mono text-lg font-semibold tabular-nums text-sky-600 dark:text-[#38bdf8]">
                    {transfer.flightDays} <span className="text-xs font-normal text-slate-500">days</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#94a0be] font-mono tabular-nums">
                <span>Phase: {transfer.phaseAngleDeg}°</span>
                {transfer.synodicDays && <span>Window: every {transfer.synodicDays} d</span>}
              </div>
              <button
                type="button"
                onClick={() =>
                  onPlanInChat(
                    `Plan a ${transfer.from} to ${transfer.to} Hohmann transfer mission with delta-v, flight time, and launch window details.`
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5b6bff] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4e5df0] whitespace-nowrap"
              >
                <Send className="h-4 w-4" /> Ask Nova about this mission
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-[#94a0be]">
              Select two distinct planets to compute a Hohmann transfer.
            </p>
          )}
        </section>

        {/* Selected Body Telemetry */}
        <section className="space-y-3 border-t border-slate-200 pt-5 dark:border-[#1e2740]">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {selectedInfo.body.name}
              </h3>
              <div className="text-xs text-slate-500 dark:text-[#94a0be]">
                {selectedInfo.body.distanceFromSunAu} AU · {selectedInfo.body.moonsCount} moons
              </div>
            </div>
            <button
              type="button"
              onClick={() => onPlanInChat(`Tell me about ${selectedInfo.body.name}`)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#243052] dark:text-[#cbd5e1] dark:hover:bg-[#19223b] whitespace-nowrap shrink-0"
            >
              Brief in Chat
            </button>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a0be]">
            {selectedInfo.body.summary}
          </p>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-200 pt-3 text-xs dark:border-[#1e2740]">
            <div>
              <dt className="text-slate-500 dark:text-[#94a0be]">Surface Gravity</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {selectedInfo.body.gravityMs2} m/s²
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#94a0be]">Escape Velocity</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {selectedInfo.escapeVelocityKms} km/s
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#94a0be]">Mean Radius</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {selectedInfo.body.radiusKm.toLocaleString()} km
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#94a0be]">Mean Temp</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {selectedInfo.body.meanTempC} °C
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#94a0be]">Day Length</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {selectedInfo.body.dayLengthHours} h
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-[#94a0be]">Orbital Period</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {selectedInfo.body.orbitalPeriodDays} d
              </dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  );
};
