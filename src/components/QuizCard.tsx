import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../types';

interface QuizCardProps {
  questions: QuizQuestion[];
}

export const QuizCard: React.FC<QuizCardProps> = ({ questions }) => {
  const [selected, setSelected] = useState<Record<number, number>>({});

  const answeredCount = Object.keys(selected).length;
  const score = questions.reduce(
    (acc, q, idx) => (selected[idx] === q.answer ? acc + 1 : acc),
    0
  );

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-[#243052] dark:bg-[#111729]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-[#1e2740]">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Knowledge Check</h3>
          <p className="text-xs text-slate-500 dark:text-[#94a0be]">
            Generated offline from your session · {questions.length} questions
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-[#cbd5e1]">
          {answeredCount}/{questions.length} answered
        </div>
      </div>

      <div className="mt-4 space-y-5">
        {questions.map((item, qIdx) => {
          const picked = selected[qIdx];
          const isAnswered = picked !== undefined;
          return (
            <div key={`q-${qIdx}`} className="space-y-2">
              <div className="text-sm font-medium text-slate-900 dark:text-[#f0f2f8]">
                <span className="mr-1.5 font-mono text-xs text-slate-500 dark:text-[#94a0be]">
                  {String(qIdx + 1).padStart(2, '0')}.
                </span>
                {item.q}
              </div>

              <div className="space-y-1.5">
                {item.options.map((opt, optIdx) => {
                  const isCorrect = optIdx === item.answer;
                  const isPicked = picked === optIdx;
                  let btnStyle =
                    'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#6c7bff] dark:border-[#1e2740] dark:bg-[#0a0f1c] dark:text-[#dce2f5] dark:hover:border-[#6c7bff]';

                  if (isAnswered) {
                    if (isCorrect) {
                      btnStyle =
                        'border-emerald-500/70 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200';
                    } else if (isPicked && !isCorrect) {
                      btnStyle =
                        'border-rose-500/70 bg-rose-500/10 text-rose-900 dark:text-rose-200';
                    } else {
                      btnStyle =
                        'border-slate-200/70 bg-slate-50/50 text-slate-400 dark:border-[#1a2136] dark:bg-[#090d18] dark:text-[#636e8a]';
                    }
                  }

                  return (
                    <button
                      key={`opt-${qIdx}-${optIdx}`}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => setSelected((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${btnStyle}`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isCorrect && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="h-4 w-4" /> Correct
                        </span>
                      )}
                      {isAnswered && isPicked && !isCorrect && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 shrink-0">
                          <XCircle className="h-4 w-4" /> Incorrect
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94a0be]">
                  {item.why}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {answeredCount === questions.length && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-[#1e2740]">
          <span className="text-sm font-medium text-slate-900 dark:text-white">Final Score</span>
          <span className="font-mono text-base font-semibold tabular-nums text-sky-600 dark:text-[#38bdf8]">
            {score} / {questions.length} ({Math.round((score / questions.length) * 100)}%)
          </span>
        </div>
      )}
    </div>
  );
};
