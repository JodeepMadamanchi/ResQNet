import React, {useEffect, useRef, useState} from 'react';
import {useI18n} from '../contexts/I18nContext';
import {stopSpeaking} from '../lib/speech';
import {VoiceClipAttachment} from '../types/resqnet';

interface VoiceClipPlayerProps {
  clip: VoiceClipAttachment;
  compact?: boolean;
}

export const VoiceClipPlayer: React.FC<VoiceClipPlayerProps> = ({clip, compact = false}) => {
  const {t, speakNow} = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const handleEnded = () => setIsPlaying(false);
    const handlePause = () => setIsPlaying(false);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('pause', handlePause);
    return () => {
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('pause', handlePause);
    };
  }, [clip.dataUrl]);

  const handleTogglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;

    if (isPlaying) {
      el.pause();
      el.currentTime = 0;
      setIsPlaying(false);
      return;
    }

    stopSpeaking();
    try {
      el.currentTime = 0;
      await el.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      if (clip.transcript) {
        speakNow(clip.transcript);
      }
    }
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2.5"
      onClick={(e) => e.stopPropagation()}
    >
      <audio ref={audioRef} src={clip.dataUrl} preload="metadata" className="hidden" />
      <button
        type="button"
        onClick={handleTogglePlay}
        className={`inline-flex items-center justify-center rounded-xl border font-bold transition-colors whitespace-nowrap cursor-pointer ${
          compact ? 'min-h-[42px] px-4 py-2 text-[14px]' : 'min-h-[48px] px-5 py-2.5 text-[16px]'
        } ${
          isPlaying
            ? 'border-[#A94D48] bg-[#A94D48] text-white hover:bg-[#903F3B]'
            : 'border-[#526B59] bg-[#526B59] text-white hover:bg-[#425848]'
        }`}
      >
        {isPlaying ? t.voiceForm.stopVoiceRecordingBtn : t.voiceForm.playVoiceRecordingBtn} (
        {clip.durationSec} {t.voiceForm.secondsWord})
      </button>
    </div>
  );
};
