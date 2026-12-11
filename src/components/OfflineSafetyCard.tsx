import React from 'react';
import {useI18n} from '../contexts/I18nContext';
import {
  EMERGENCY_HELPLINES,
  FLOOD_SAFETY_INSTRUCTIONS,
} from '../data/safetyAndZones';

interface OfflineSafetyCardProps {
  checkedIds: string[];
  onToggleCheck: (id: string) => void;
  recentReportId?: string;
  onDismiss?: () => void;
  compact?: boolean;
}

export const OfflineSafetyCard: React.FC<OfflineSafetyCardProps> = ({
  checkedIds,
  onToggleCheck,
  recentReportId,
  onDismiss,
  compact = false,
}) => {
  const {t, speakNow, speakOnTap} = useI18n();

  const handleListenAll = () => {
    const stepsSpeech = FLOOD_SAFETY_INSTRUCTIONS.map((item, idx) => {
      const s = t.safety.steps[item.id];
      return `${idx + 1}. ${s.title}. ${s.detail}`;
    }).join(' ');
    const helplinesSpeech = EMERGENCY_HELPLINES.map((line) => {
      const h = t.safety.helplines[line.id];
      return `${h.agency}: ${line.number}.`;
    }).join(' ');
    speakNow(
      `${t.safety.title}. ${t.speech.safetyIntro} ${stepsSpeech} ${t.safety.helplinesHeading}. ${helplinesSpeech}`,
    );
  };

  return (
    <section
      aria-label={t.safety.title}
      className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6 text-[#202923]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">{t.safety.title}</h2>
          <p className="mt-1.5 text-[16px] text-[#4B584F]">
            {recentReportId ? (
              <>
                {t.safety.subtitleSavedPrefix}{' '}
                <strong className="font-mono text-[#202923]">{recentReportId}</strong>{' '}
                {t.safety.subtitleSavedSuffix}
              </>
            ) : (
              t.safety.subtitleDefault
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleListenAll}
            className="min-h-[44px] rounded-xl bg-[#526B59] px-4 py-2 text-[15px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap cursor-pointer"
          >
            {t.common.listen}
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={() => {
                speakOnTap(t.safety.hideBtn);
                onDismiss();
              }}
              className="min-h-[44px] shrink-0 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2 text-[15px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
            >
              {t.safety.hideBtn}
            </button>
          )}
        </div>
      </div>

      <div className={`mt-6 grid gap-6 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        <div className={compact ? '' : 'lg:col-span-7'}>
          <h3 className="text-[18px] font-bold text-[#202923]">
            {t.safety.stepsHeading} ({checkedIds.length} {t.safety.ofWord}{' '}
            {FLOOD_SAFETY_INSTRUCTIONS.length} {t.safety.doneWord})
          </h3>
          <ul className="mt-3 divide-y divide-[#E3E5DF] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/50">
            {FLOOD_SAFETY_INSTRUCTIONS.map((item) => {
              const checked = checkedIds.includes(item.id);
              const localized = t.safety.steps[item.id];
              const priorityLabel =
                item.priority === 'Immediate'
                  ? t.safety.priorityImmediate
                  : t.safety.priorityImportant;

              return (
                <li key={item.id} className="p-4 bg-white first:rounded-t-xl last:rounded-b-xl">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <button
                      type="button"
                      onClick={() => onToggleCheck(item.id)}
                      className="min-w-0 flex-1 text-left transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#718477]">
                        <span
                          className={`font-bold ${
                            item.priority === 'Immediate' ? 'text-[#A94D48]' : 'text-[#C18B42]'
                          }`}
                        >
                          {priorityLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{localized.category}</span>
                      </div>
                      <p
                        className={`mt-1 text-[17px] font-bold ${
                          checked ? 'text-[#718477] line-through' : 'text-[#202923]'
                        }`}
                      >
                        {localized.title}
                      </p>
                      <p className="mt-1 text-[15px] leading-relaxed text-[#4B584F]">
                        {localized.detail}
                      </p>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 sm:flex-col sm:items-end">
                      <button
                        type="button"
                        onClick={() => speakNow(`${localized.title}. ${localized.detail}`)}
                        className="min-h-[42px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
                      >
                        {t.common.listen}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCheck(item.id)}
                        className={`min-h-[42px] rounded-xl border px-3.5 py-1.5 text-[14px] font-bold whitespace-nowrap cursor-pointer ${
                          checked
                            ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                            : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                        }`}
                      >
                        {checked ? t.safety.doneBadge : t.safety.markDone}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={compact ? '' : 'lg:col-span-5'}>
          <h3 className="text-[18px] font-bold text-[#202923]">{t.safety.helplinesHeading}</h3>
          <div className="mt-3 space-y-3">
            {EMERGENCY_HELPLINES.map((line) => {
              const localizedLine = t.safety.helplines[line.id];
              return (
                <div
                  key={line.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] p-4"
                >
                  <div>
                    <p className="text-[16px] font-bold text-[#202923]">{localizedLine.agency}</p>
                    <p className="mt-1 text-[14px] text-[#4B584F]">
                      {localizedLine.coverage}
                      {line.availableOfflineSms ? ` · ${t.safety.supportsSms}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        speakNow(
                          `${localizedLine.agency}. ${t.safety.callWord} ${line.number}. ${localizedLine.coverage}`,
                        )
                      }
                      className="min-h-[44px] rounded-xl border border-[#202923] bg-white px-4 py-2 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] whitespace-nowrap cursor-pointer"
                    >
                      {t.common.listen}
                    </button>
                    <a
                      href={`tel:${line.number}`}
                      onClick={() => speakOnTap(`${t.safety.callWord} ${line.number}`)}
                      className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#A94D48] px-4 py-2 font-mono text-[16px] font-bold text-white tabular-nums transition-colors hover:bg-[#903F3B] whitespace-nowrap"
                    >
                      {t.safety.callWord} {line.number}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
