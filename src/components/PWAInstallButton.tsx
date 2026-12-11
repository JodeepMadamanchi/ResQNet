import React, {useState} from 'react';
import {useI18n} from '../contexts/I18nContext';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'toolbar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({variant = 'header'}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const {t, speakOnTap} = useI18n();

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          speakOnTap(t.common.saveAppOnPhone);
          install();
        }}
        className={
          variant === 'header'
            ? 'inline-flex min-h-[44px] items-center rounded-xl bg-[#526B59] px-4 py-2 text-[15px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex min-h-[44px] items-center rounded-xl bg-[#526B59] px-4 py-2 text-[14px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {t.common.saveAppOnPhone}
      </button>
    );
  }

  if (isIOS || variant === 'toolbar') {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            speakOnTap(isIOS ? t.common.saveAppOnIphone : t.common.saveAppOnPhone);
            setShowGuideModal(true);
          }}
          className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E3E5DF] bg-white px-4 py-2 text-[14px] font-bold text-[#202923] transition-colors hover:bg-[#F3F2ED] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isIOS ? t.common.saveAppOnIphone : t.common.saveAppOnPhone}
        </button>

        {showGuideModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
          >
            <div className="w-full max-w-md rounded-2xl border border-[#E3E5DF] bg-white p-6 text-[#202923]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 id="pwa-install-title" className="text-[20px] font-bold text-[#202923]">
                    {t.common.installModalTitle}
                  </h3>
                  <p className="mt-1.5 text-[15px] text-[#4B584F]">{t.common.installModalDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    speakOnTap(t.common.close);
                    setShowGuideModal(false);
                  }}
                  className="min-h-[44px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 py-2 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                >
                  {t.common.close}
                </button>
              </div>

              <div className="mt-5 space-y-3 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] p-4 text-[15px] font-medium text-[#202923]">
                {isIOS ? (
                  <>
                    <p>{t.common.installIosStep1}</p>
                    <p>{t.common.installIosStep2}</p>
                  </>
                ) : (
                  <>
                    <p>{t.common.installOtherStep1}</p>
                    <p>{t.common.installOtherStep2}</p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  speakOnTap(t.common.gotIt);
                  setShowGuideModal(false);
                }}
                className="mt-5 min-h-[48px] w-full rounded-xl bg-[#526B59] py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#425848] cursor-pointer"
              >
                {t.common.gotIt}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
