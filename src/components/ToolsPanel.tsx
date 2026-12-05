import React, { useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { COSMOS_TOOLS } from '../engine/cosmosTools';
import type { CosmosToolDef, HohmannResult } from '../types';
import { HohmannCard } from './HohmannCard';

interface ToolsPanelProps {
  onInsertResult: (text: string, hohmann?: HohmannResult) => void;
  onOpenMap: (from: string, to: string) => void;
}

const ToolCard: React.FC<{
  tool: CosmosToolDef;
  onInsertResult: (text: string, hohmann?: HohmannResult) => void;
  onOpenMap: (from: string, to: string) => void;
}> = ({ tool, onInsertResult, onOpenMap }) => {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of tool.fields) init[f.key] = f.defaultValue;
    return init;
  });

  const [output, setOutput] = useState<{
    formatted: string;
    metrics: Array<{ label: string; value: string; unit?: string }>;
    hohmann?: HohmannResult;
    error?: string;
  } | null>(() => {
    try {
      const initArgs: Record<string, string | number> = {};
      for (const f of tool.fields) {
        initArgs[f.key] = f.type === 'number' ? Number(f.defaultValue) : f.defaultValue;
      }
      return tool.run(initArgs);
    } catch {
      return null;
    }
  });

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const args: Record<string, string | number> = {};
      for (const f of tool.fields) {
        const raw = (values[f.key] ?? '').trim();
        args[f.key] = f.type === 'number' && raw !== '' ? Number(raw) : raw;
      }
      setOutput(tool.run(args));
    } catch (err) {
      setOutput({
        formatted: '',
        metrics: [],
        error: (err as Error).message,
      });
    }
  };

  return (
    <form
      onSubmit={handleRun}
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1e2740] dark:bg-[#0d111c]"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{tool.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#94a0be]">
              {tool.description}
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400 dark:text-[#7c88a8] shrink-0">
            {tool.category}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {tool.fields.map((field) => (
            <label
              key={field.key}
              className={`block space-y-1 text-xs text-slate-600 dark:text-[#94a0be] ${
                tool.fields.length === 1 ? 'sm:col-span-2' : ''
              }`}
            >
              <span>{field.label}</span>
              {field.type === 'select' && field.options ? (
                <select
                  value={values[field.key] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#6c7bff] dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                >
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt[0].toUpperCase() + opt.slice(1)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : 'text'}
                  step="any"
                  value={values[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-[#6c7bff] dark:border-[#243052] dark:bg-[#131929] dark:text-white"
                />
              )}
            </label>
          ))}
        </div>

        {output?.error && (
          <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            Error: {output.error}
          </div>
        )}

        {output && !output.error && output.metrics.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-3.5 dark:border-[#1c243c]">
            {output.metrics.map((m) => (
              <div key={m.label}>
                <div className="text-[11px] text-slate-500 dark:text-[#94a0be]">{m.label}</div>
                <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                  {m.value}
                  {m.unit && (
                    <span className="ml-1 text-xs font-normal text-slate-500 dark:text-[#94a0be]">
                      {m.unit}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {output?.hohmann && <HohmannCard data={output.hohmann} onOpenMap={onOpenMap} />}
      </div>

      <div className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-200 dark:border-[#1c243c]">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#5b6bff] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4e5df0] whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5" /> Calculate
        </button>
        {output && !output.error && (
          <button
            type="button"
            onClick={() => onInsertResult(output.formatted, output.hohmann)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#243052] dark:text-[#cbd5e1] dark:hover:bg-[#19223b] whitespace-nowrap shrink-0"
          >
            Send to Chat <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </form>
  );
};

export const ToolsPanel: React.FC<ToolsPanelProps> = ({ onInsertResult, onOpenMap }) => {
  const [category, setCategory] = useState<'All' | 'Astrodynamics' | 'Telemetry' | 'Utilities'>('All');
  const visible = category === 'All' ? COSMOS_TOOLS : COSMOS_TOOLS.filter((t) => t.category === category);

  return (
    <div className="h-full overflow-y-auto px-5 py-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Cosmos Calculators & Telemetry
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94a0be]">
              Precision astrodynamics, JPL constants, rocket equations, and unit tools running 100% offline.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#131929]">
            {(['All', 'Astrodynamics', 'Telemetry', 'Utilities'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#232d4a] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94a0be] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visible.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              onInsertResult={onInsertResult}
              onOpenMap={onOpenMap}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
