import {LanguageCode, SUPPORTED_LANGUAGES} from '../types/i18n';
import {VoiceClipAttachment} from '../types/resqnet';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface ActiveVoiceSession {
  stop: () => Promise<{
    clip: VoiceClipAttachment | null;
    transcript: string;
    speechFailedOffline: boolean;
  }>;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Generates a short playable WAV data URL completely offline (2.2s gentle tone beacon)
 * so sample offline voice clips can always be played back via <audio> without needing network.
 */
export function createSampleVoiceClip(transcript: string): VoiceClipAttachment {
  const sampleRate = 8000;
  const durationSec = 2;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Two warm chime pulses (0.0-0.5s and 0.7-1.4s)
    const env =
      t < 0.5
        ? Math.sin((Math.PI * t) / 0.5)
        : t >= 0.7 && t < 1.5
          ? Math.sin((Math.PI * (t - 0.7)) / 0.8)
          : 0;
    const freq = t < 0.6 ? 523.25 : 659.25;
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.25 * env;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = typeof btoa !== 'undefined' ? btoa(binary) : '';

  return {
    dataUrl: `data:audio/wav;base64,${base64}`,
    mimeType: 'audio/wav',
    durationSec,
    transcript,
    recordedAt: new Date().toISOString(),
  };
}

export async function startVoiceEmergencyRecording(options: {
  lang: LanguageCode;
  browserOnline: boolean;
  onLiveTranscript: (text: string) => void;
  onSpeechUnavailable: () => void;
}): Promise<ActiveVoiceSession> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {
    throw new Error('MIC_UNAVAILABLE');
  }

  const stream = await navigator.mediaDevices.getUserMedia({audio: true});

  const preferredMime =
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

  const recorder = preferredMime
    ? new MediaRecorder(stream, {mimeType: preferredMime})
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  const startedAt = Date.now();
  let speechFailedOffline = !options.browserOnline;
  let finalTranscript = '';
  let latestInterim = '';

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.start(250);

  let recognition: SpeechRecognitionLike | null = null;
  const RecCtor = getSpeechRecognitionConstructor();

  if (RecCtor && options.browserOnline) {
    try {
      const langOption =
        SUPPORTED_LANGUAGES.find((l) => l.code === options.lang) ?? SUPPORTED_LANGUAGES[0];
      recognition = new RecCtor();
      recognition.lang = langOption.speechLang;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + text.trim();
          } else {
            interim += text;
          }
        }
        latestInterim = interim.trim();
        const combined = [finalTranscript, latestInterim].filter(Boolean).join(' ').trim();
        options.onLiveTranscript(combined);
      };

      recognition.onerror = (ev) => {
        if (ev.error === 'network' || ev.error === 'service-not-allowed' || ev.error === 'not-allowed') {
          speechFailedOffline = true;
          options.onSpeechUnavailable();
        }
      };

      recognition.start();
    } catch {
      speechFailedOffline = true;
      options.onSpeechUnavailable();
    }
  } else {
    speechFailedOffline = true;
    options.onSpeechUnavailable();
  }

  return {
    stop: () =>
      new Promise((resolve) => {
        if (recognition) {
          try {
            recognition.stop();
          } catch {
            // ignore
          }
        }

        const finishStop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          const combinedTranscript = [finalTranscript, latestInterim].filter(Boolean).join(' ').trim();

          if (chunks.length === 0) {
            resolve({
              clip: null,
              transcript: combinedTranscript,
              speechFailedOffline,
            });
            return;
          }

          try {
            const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
            const blob = new Blob(chunks, {type: mimeType});
            const dataUrl = await blobToDataUrl(blob);
            resolve({
              clip: {
                dataUrl,
                mimeType,
                durationSec,
                transcript: combinedTranscript || undefined,
                recordedAt: new Date().toISOString(),
              },
              transcript: combinedTranscript,
              speechFailedOffline,
            });
          } catch {
            resolve({
              clip: null,
              transcript: combinedTranscript,
              speechFailedOffline,
            });
          }
        };

        if (recorder.state === 'inactive') {
          void finishStop();
        } else {
          recorder.onstop = () => {
            void finishStop();
          };
          recorder.stop();
        }
      }),
  };
}
