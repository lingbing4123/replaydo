import { TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { i18n } from '#imports';
import { getSession, type ReplayFailure } from '@/core/guideme/session';
import { actionSteps, stepNumbers } from '@/core/guides/blocks';
import { getStepsForGuide } from '@/core/guides/service';
import type { Step } from '@/core/guides/types';
import { CheckIcon } from './CheckIcon';
import { CoolMascot } from './CoolMascot';
import { replayReasonLabel } from './lib/replay-reason';

interface GuideMeCompletionProps {
  guideId: string;
  onDone: () => void;
  onRunAgain: (guideId: string) => void;
}

export function GuideMeCompletion({ guideId, onDone, onRunAgain }: GuideMeCompletionProps) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [failures, setFailures] = useState<ReplayFailure[]>([]);
  const [hadReplay, setHadReplay] = useState(false);

  useEffect(() => {
    getStepsForGuide(guideId).then(setSteps);
    getSession().then((session) => {
      if (!session?.replay) return;
      setHadReplay(true);
      setFailures(session.replay.failures);
    });
  }, [guideId]);

  const actions = actionSteps(steps);
  const numbers = stepNumbers(steps);
  const failureByIndex = new Map(failures.map((failure) => [failure.stepIndex, failure]));
  const failedCount = actions.filter((_, idx) => failureByIndex.has(idx)).length;
  const succeededCount = actions.length - failedCount;

  return (
    <div className="min-h-screen bg-card flex flex-col px-7">
      <div className="flex flex-col items-center text-center pt-10 pb-4">
        <CoolMascot />
        <h1 className="text-[22px] font-[800] text-foreground mb-2">{i18n.t('guidemeCompletion.title')}</h1>
        <p className="text-[13px] text-muted-foreground">
          {i18n.t('guidemeCompletion.stepsCompletedPlural', [String(actions.length)])}
        </p>
        {hadReplay && (
          <p className="mt-1 text-[12px] font-medium text-muted-foreground">
            {failedCount === 0
              ? i18n.t('guidemeCompletion.reportAllSucceeded')
              : i18n.t('guidemeCompletion.reportSummary', [String(succeededCount), String(failedCount)])}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        <div className="flex flex-col gap-2">
          {actions.map((step, idx) => {
            const failure = failureByIndex.get(idx);
            return (
              <div key={step.id} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2.5 text-left">
                  {failure ? (
                    <div className="w-[22px] h-[22px] rounded-full bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
                      <TriangleAlert size={12} />
                    </div>
                  ) : (
                    <div className="w-[22px] h-[22px] rounded-full bg-done text-done-foreground flex items-center justify-center shrink-0">
                      <CheckIcon />
                    </div>
                  )}
                  <span className={`text-[13px] ${failure ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {step.description}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] font-semibold text-muted-foreground">
                    {numbers.get(step.id) ?? idx + 1}
                  </span>
                </div>
                {failure && (
                  <div className="ml-[32px] flex flex-col gap-1.5">
                    <span className="text-[11px] text-muted-foreground">{replayReasonLabel(failure.reason)}</span>
                    {failure.screenshot && (
                      <img
                        src={failure.screenshot}
                        alt={i18n.t('guidemeCompletion.reportScreenshot')}
                        className="w-full rounded-md border border-border object-contain"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2.5 py-5">
        <button
          onClick={onDone}
          className="flex-1 py-3.5 rounded-lg font-semibold text-sm bg-secondary border border-border text-foreground hover:bg-secondary/80 transition-colors"
        >
          {i18n.t('guidemeCompletion.allDone')}
        </button>
        <button
          onClick={() => onRunAgain(guideId)}
          className="flex-1 py-3.5 rounded-lg font-semibold text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          {i18n.t('guidemeCompletion.runAgain')}
        </button>
      </div>
    </div>
  );
}
