import React, { useMemo, useState } from 'react';
import { Plus, Rocket, Send, Trash2 } from 'lucide-react';
import { G0, ROCKET_ENGINES } from '../engine/cosmosData';

interface StageSpec {
  id: string;
  name: string;
  engineName: string;
  engineCount: number;
  propellantTonnes: number;
  dryTonnes: number;
}

interface VehicleBuilderViewProps {
  onReviewInChat: (prompt: string) => void;
}

const PRESETS: Record<string, { label: string; payloadTonnes: number; stages: Omit<StageSpec, 'id'>[] }> = {
  mars_lander: {
    label: 'Mars Mission Stack',
    payloadTonnes: 12,
    stages: [
      { name: 'Stage 1 · Heavy Booster', engineName: 'Raptor 3', engineCount: 9, propellantTonnes: 980, dryTonnes: 68 },
      { name: 'Stage 2 · Trans-Mars Upper', engineName: 'RL-10C', engineCount: 2, propellantTonnes: 95, dryTonnes: 9 },
      { name: 'Stage 3 · Mars Lander', engineName: 'AJ10 / Hypergolic', engineCount: 2, propellantTonnes: 14, dryTonnes: 3.5 },
    ],
  },
  lunar_crew: {
    label: 'Lunar South Pole Lander',
    payloadTonnes: 8,
    stages: [
      { name: 'Stage 1 · Core Booster', engineName: 'RS-25 (SSME)', engineCount: 4, propellantTonnes: 740, dryTonnes: 58 },
      { name: 'Stage 2 · TLI & Capture', engineName: 'RL-10C', engineCount: 2, propellantTonnes: 82, dryTonnes: 7.5 },
    ],
  },
  deep_probe: {
    label: 'Outer Planets Ion Probe',
    payloadTonnes: 1.5,
    stages: [
      { name: 'Stage 1 · Booster', engineName: 'Merlin 1D', engineCount: 9, propellantTonnes: 410, dryTonnes: 28 },
      { name: 'Stage 2 · Escape Stage', engineName: 'RL-10C', engineCount: 1, propellantTonnes: 28, dryTonnes: 3 },
      { name: 'Stage 3 · Ion Cruise', engineName: 'Hall / Ion Thruster', engineCount: 4, propellantTonnes: 1.2, dryTonnes: 0.6 },
    ],
  },
};

const MISSION_BENCHMARKS = [
  { label: 'Low Earth Orbit (LEO)', dvKms: 9.4 },
  { label: 'Lunar Orbit / Landing', dvKms: 15.1 },
  { label: 'Mars Orbit + Landing', dvKms: 15.6 },
  { label: 'Jupiter Direct', dvKms: 18.5 },
];

export const VehicleBuilderView: React.FC<VehicleBuilderViewProps> = ({ onReviewInChat }) => {
  const [payloadTonnes, setPayloadTonnes] = useState(12);
  const [gravityTarget, setGravityTarget] = useState<'earth' | 'mars' | 'moon'>('earth');
  const [stages, setStages] = useState<StageSpec[]>(() =>
    PRESETS.mars_lander.stages.map((s, idx) => ({ ...s, id: `st-${idx}` }))
  );

  const gSurface = gravityTarget === 'earth' ? 9.81 : gravityTarget === 'mars' ? 3.71 : 1.62;

  const computed = useMemo(() => {
    // Stage 0 is bottom booster; stages above it are carried as payload!
    const rows = stages.map((stage, idx) => {
      const upperMass =
        payloadTonnes +
        stages.slice(idx + 1).reduce((acc, s) => acc + s.propellantTonnes + s.dryTonnes, 0);
      const wetMass = upperMass + stage.dryTonnes + stage.propellantTonnes;
      const dryMass = upperMass + stage.dryTonnes;
      const engine = ROCKET_ENGINES.find((e) => e.name === stage.engineName) || ROCKET_ENGINES[0];
      const isp = idx === 0 ? engine.ispSL || engine.ispVac : engine.ispVac;
      const dvKms = wetMass > dryMass && dryMass > 0 ? (isp * G0 * Math.log(wetMass / dryMass)) / 1000 : 0;
      const totalThrustKn = engine.thrustKn * stage.engineCount;
      const twr = wetMass > 0 ? totalThrustKn / (wetMass * gSurface) : 0;
      return {
        ...stage,
        isp,
        wetMass: Number(wetMass.toFixed(1)),
        dryMass: Number(dryMass.toFixed(1)),
        dvKms: Number(dvKms.toFixed(2)),
        twr: Number(twr.toFixed(2)),
        totalThrustKn: Number(totalThrustKn.toFixed(1)),
      };
    });

    const totalDvKms = Number(rows.reduce((a, r) => a + r.dvKms, 0).toFixed(2));
    const liftoffMass = rows[0]?.wetMass || payloadTonnes;
    const liftoffTwr = rows[0]?.twr || 0;
    const payloadFractionPct = liftoffMass > 0 ? Number(((payloadTonnes / liftoffMass) * 100).toFixed(2)) : 0;

    return { rows, totalDvKms, liftoffMass, liftoffTwr, payloadFractionPct };
  }, [stages, payloadTonnes, gSurface]);

  const applyPreset = (key: string) => {
    const p = PRESETS[key];
    if (!p) return;
    setPayloadTonnes(p.payloadTonnes);
    setStages(p.stages.map((s, idx) => ({ ...s, id: `${key}-${idx}-${Date.now()}` })));
  };

  const addStage = () => {
    setStages((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}`,
        name: `Stage ${prev.length + 1} · Upper Module`,
        engineName: 'RL-10C',
        engineCount: 1,
        propellantTonnes: 20,
        dryTonnes: 3,
      },
    ]);
  };

  const updateStage = (id: string, patch: Partial<StageSpec>) => {
    setStages((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeStage = (id: string) => {
    setStages((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== id) : prev));
  };

  const handleReview = () => {
    const summary = computed.rows
      .map((r, i) => `Stage ${i + 1} (${r.engineCount}× ${r.engineName}, Isp ${r.isp}s, Δv ${r.dvKms} km/s, TWR ${r.twr})`)
      .join('; ');
    onReviewInChat(
      `Review my modular spacecraft design: ${payloadTonnes} t payload, ${computed.liftoffMass} t liftoff mass, total Δv ${computed.totalDvKms} km/s, liftoff TWR ${computed.liftoffTwr} on ${gravityTarget}. Stages: ${summary}. Can it reach Mars or the Moon?`
    );
  };

  return (
    <div className="h-full overflow-y-auto px-5 py-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header & Presets */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Modular Vehicle Lab
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94a0be]">
              Assemble rocket stages, tune engines and propellant mass, and check live Tsiolkovsky Δv & TWR offline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(PRESETS).map(([k, p]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyPreset(k)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#6c7bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#dce2f5] whitespace-nowrap shrink-0"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top Live Telemetry KPI Strip */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0d111c]">
            <div className="text-xs text-slate-500 dark:text-[#94a0be]">Total Stack Δv</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-sky-600 dark:text-[#38bdf8]">
              {computed.totalDvKms}
              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">km/s</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0d111c]">
            <div className="text-xs text-slate-500 dark:text-[#94a0be]">Liftoff TWR ({gravityTarget})</div>
            <div
              className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                computed.liftoffTwr >= 1.15
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {computed.liftoffTwr}
              <span className="ml-1.5 text-xs font-normal">
                {computed.liftoffTwr >= 1.15 ? 'Nominal' : 'Low thrust'}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0d111c]">
            <div className="text-xs text-slate-500 dark:text-[#94a0be]">Gross Liftoff Mass</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {computed.liftoffMass.toLocaleString()}
              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">t</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0d111c]">
            <div className="text-xs text-slate-500 dark:text-[#94a0be]">Payload Fraction</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {computed.payloadFractionPct}
              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">%</span>
            </div>
          </div>
        </div>

        {/* Main 2-column Console */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          {/* Left: Stage Editor */}
          <div className="space-y-4">
            {/* Payload & Launch World Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0d111c]">
              <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-[#dce2f5]">
                <span className="font-medium">Payload Mass (t)</span>
                <input
                  type="number"
                  min={0.1}
                  step="0.5"
                  value={payloadTonnes}
                  onChange={(e) => setPayloadTonnes(Math.max(0.1, Number(e.target.value) || 0.1))}
                  className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                />
              </label>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-[#94a0be]">Launch Pad:</span>
                {(['earth', 'mars', 'moon'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGravityTarget(g)}
                    className={`rounded-md px-2.5 py-1.5 font-medium capitalize transition-colors ${
                      gravityTarget === g
                        ? 'bg-[#5b6bff] text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#161e35] dark:text-[#94a0be] dark:hover:text-white'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Stage Cards */}
            {computed.rows.map((st, idx) => (
              <div
                key={st.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1e2740] dark:bg-[#0d111c]"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1c243c]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500 dark:text-[#94a0be]">
                      0{idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={st.name}
                      onChange={(e) => updateStage(st.id, { name: e.target.value })}
                      className="bg-transparent text-sm font-semibold text-slate-900 outline-none focus:underline dark:text-white"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs tabular-nums text-sky-600 dark:text-[#38bdf8]">
                      Δv {st.dvKms} km/s · TWR {st.twr}
                    </span>
                    {stages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStage(st.id)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-[#19223b]"
                        aria-label={`Remove ${st.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <label className="space-y-1 text-xs text-slate-600 dark:text-[#94a0be] sm:col-span-2">
                    <span>Engine</span>
                    <select
                      value={st.engineName}
                      onChange={(e) => updateStage(st.id, { engineName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                    >
                      {ROCKET_ENGINES.map((eng) => (
                        <option key={eng.name} value={eng.name}>
                          {eng.name} ({eng.ispVac}s vac)
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs text-slate-600 dark:text-[#94a0be]">
                    <span>Engines</span>
                    <input
                      type="number"
                      min={1}
                      max={33}
                      value={st.engineCount}
                      onChange={(e) =>
                        updateStage(st.id, { engineCount: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                    />
                  </label>

                  <label className="space-y-1 text-xs text-slate-600 dark:text-[#94a0be]">
                    <span>Propellant (t)</span>
                    <input
                      type="number"
                      min={0.1}
                      step="1"
                      value={st.propellantTonnes}
                      onChange={(e) =>
                        updateStage(st.id, {
                          propellantTonnes: Math.max(0.1, Number(e.target.value) || 0.1),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                    />
                  </label>

                  <label className="space-y-1 text-xs text-slate-600 dark:text-[#94a0be] sm:col-span-2">
                    <span>Stage Dry Structure Mass (t)</span>
                    <input
                      type="number"
                      min={0.1}
                      step="0.5"
                      value={st.dryTonnes}
                      onChange={(e) =>
                        updateStage(st.id, { dryTonnes: Math.max(0.1, Number(e.target.value) || 0.1) })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                    />
                  </label>

                  <div className="flex items-end sm:col-span-2 text-xs font-mono tabular-nums text-slate-500 dark:text-[#94a0be]">
                    Wet {st.wetMass}t → Dry {st.dryMass}t · Isp {st.isp}s · Thrust {st.totalThrustKn} kN
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addStage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:border-[#6c7bff] hover:text-slate-950 dark:border-[#2a365c] dark:text-[#cbd5e1] dark:hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Upper Stage
            </button>
          </div>

          {/* Right: Mission Capability Benchmarks & Visual Stack */}
          <aside className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1e2740] dark:bg-[#0d111c] space-y-4">
              <div className="flex items-center gap-2">
                <Rocket className="h-4 w-4 text-[#6c7bff]" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Mission Reach Capability
                </h3>
              </div>

              <div className="space-y-3">
                {MISSION_BENCHMARKS.map((bm) => {
                  const pct = Math.min(100, Math.round((computed.totalDvKms / bm.dvKms) * 100));
                  const ok = computed.totalDvKms >= bm.dvKms;
                  return (
                    <div key={bm.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-[#dce2f5]">{bm.label}</span>
                        <span
                          className={`font-mono tabular-nums ${
                            ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-[#94a0be]'
                          }`}
                        >
                          {ok ? 'Reachable' : `${bm.dvKms} km/s`}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1a2238]">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            ok ? 'bg-emerald-500' : 'bg-[#5b6bff]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleReview}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5b6bff] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#4e5df0] whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" /> Review Vehicle with Nova
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
