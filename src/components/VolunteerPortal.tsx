import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useI18n} from '../contexts/I18nContext';
import {EMERGENCY_HELPLINES, FLOOD_ZONES} from '../data/safetyAndZones';
import {DEFAULT_VOLUNTEER_BADGE, VOLUNTEER_PIN} from '../lib/security';
import {formatReportTime} from '../lib/storage';
import {parseEmergencyTranscript} from '../lib/voiceParser';
import {
  ActiveVoiceSession,
  createSampleVoiceClip,
  startVoiceEmergencyRecording,
} from '../lib/voiceRecorder';
import {
  DisasterReport,
  GeoCoordinates,
  UrgencyLevel,
  VoiceClipAttachment,
} from '../types/resqnet';
import {OfflineSafetyCard} from './OfflineSafetyCard';
import {PinKeypad} from './PinKeypad';
import {VoiceClipPlayer} from './VoiceClipPlayer';

interface VolunteerPortalProps {
  reports: DisasterReport[];
  browserOnline: boolean;
  checkedSafetyIds: string[];
  volunteerBadgeId: string;
  onChangeVolunteerBadgeId: (badge: string) => void;
  onToggleSafetyCheck: (id: string) => void;
  onSubmitReport: (input: {
    volunteerBadgeId: string;
    title: string;
    description: string;
    locationText: string;
    zoneId: string;
    coordinates?: GeoCoordinates;
    urgency: UrgencyLevel;
    peopleAffected: number;
    voiceClip?: VoiceClipAttachment;
  }) => {report?: DisasterReport; blockedReason?: string};
  onOpenSavedReports: () => void;
}

const URGENCY_STYLES: {value: UrgencyLevel; activeClass: string}[] = [
  {value: 'Low', activeClass: 'bg-[#526B59] text-white border-[#526B59]'},
  {value: 'Medium', activeClass: 'bg-[#C18B42] text-white border-[#C18B42]'},
  {value: 'High', activeClass: 'bg-[#202923] text-white border-[#202923]'},
  {value: 'Critical', activeClass: 'bg-[#A94D48] text-white border-[#A94D48]'},
];

export const VolunteerPortal: React.FC<VolunteerPortalProps> = ({
  reports,
  browserOnline,
  checkedSafetyIds,
  volunteerBadgeId,
  onChangeVolunteerBadgeId,
  onToggleSafetyCheck,
  onSubmitReport,
  onOpenSavedReports,
}) => {
  const {lang, t} = useI18n();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [zoneId, setZoneId] = useState(FLOOD_ZONES[0].id);
  const [customLocationText, setCustomLocationText] = useState('');
  const [locationEditedManually, setLocationEditedManually] = useState(false);
  const [coordinates, setCoordinates] = useState<GeoCoordinates | undefined>(undefined);
  const [urgency, setUrgency] = useState<UrgencyLevel>('High');
  const [peopleAffected, setPeopleAffected] = useState<number>(4);

  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSubmittedId, setLastSubmittedId] = useState<string | null>(null);
  const [showOfflineSafetyBanner, setShowOfflineSafetyBanner] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [recordedClip, setRecordedClip] = useState<VoiceClipAttachment | null>(null);
  const [voiceStatusMsg, setVoiceStatusMsg] = useState<string | null>(null);
  const [autoFillNotice, setAutoFillNotice] = useState<string | null>(null);
  const [pendingSubmitDraft, setPendingSubmitDraft] = useState<{
    volunteerBadgeId: string;
    title: string;
    description: string;
    locationText: string;
    zoneId: string;
    coordinates?: GeoCoordinates;
    urgency: UrgencyLevel;
    peopleAffected: number;
    voiceClip?: VoiceClipAttachment;
  } | null>(null);
  const activeSessionRef = useRef<ActiveVoiceSession | null>(null);

  useEffect(() => {
    return () => {
      if (activeSessionRef.current) {
        void activeSessionRef.current.stop();
        activeSessionRef.current = null;
      }
    };
  }, []);

  const effectiveLocationText = useMemo(() => {
    if (locationEditedManually || zoneId === 'custom') {
      return customLocationText;
    }
    return t.volunteer.zones[zoneId]?.label ?? customLocationText;
  }, [locationEditedManually, zoneId, customLocationText, t]);

  const lastSubmitted = useMemo(
    () => reports.find((r) => r.id === lastSubmittedId) ?? null,
    [reports, lastSubmittedId],
  );

  const isEffectivelyOffline = !browserOnline;

  const waitingCount = reports.filter(
    (r) =>
      !r.tamperDetected &&
      (r.syncStatus === 'Pending' || r.syncStatus === 'Failed' || r.syncStatus === 'Sending'),
  ).length;
  const sentCount = reports.filter((r) => r.syncStatus === 'Sent' && !r.tamperDetected).length;

  const handleZoneChange = (newZoneId: string) => {
    setZoneId(newZoneId);
    setLocationEditedManually(false);
    if (newZoneId === 'custom') {
      setCustomLocationText('');
    } else {
      const zoneLabel = t.volunteer.zones[newZoneId]?.label ?? '';
      setCustomLocationText(zoneLabel);
    }
  };

  const handleGetGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatusMessage(t.volunteer.gpsUnavailable);
      return;
    }
    setGpsLoading(true);
    setGpsStatusMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: GeoCoordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        };
        setCoordinates(coords);
        setZoneId('custom');
        setLocationEditedManually(true);
        setCustomLocationText(
          `GPS ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} (${coords.accuracy}m)`,
        );
        setGpsLoading(false);
        setGpsStatusMessage(t.volunteer.gpsSuccess);
      },
      (err) => {
        setGpsLoading(false);
        const errMsg = err.code === 1 ? t.volunteer.gpsDenied : t.volunteer.gpsIndoors;
        setGpsStatusMessage(errMsg);
      },
      {enableHighAccuracy: true, timeout: 7000, maximumAge: 30000},
    );
  };

  const applyTranscriptToForm = (transcript: string, clip: VoiceClipAttachment | null) => {
    const parsed = parseEmergencyTranscript(transcript, t);
    setTitle(parsed.title);
    setDescription(parsed.description);
    setUrgency(parsed.urgency);
    setPeopleAffected(parsed.peopleAffected);
    setFormError(null);

    if (parsed.shouldTriggerGps) {
      setZoneId('custom');
      setLocationEditedManually(false);
      setCustomLocationText('');
      handleGetGps();
    } else if (parsed.zoneId !== 'custom') {
      setZoneId(parsed.zoneId);
      setLocationEditedManually(false);
      setCustomLocationText(parsed.locationText);
    } else {
      setZoneId('custom');
      setLocationEditedManually(true);
      setCustomLocationText(parsed.locationText);
    }

    if (clip) {
      setRecordedClip({...clip, transcript});
    }
    setVoiceStatusMsg(null);
    setAutoFillNotice(t.voiceForm.autoFilledNotice);
  };

  const handleToggleRecording = async () => {
    if (isRecording && activeSessionRef.current) {
      const session = activeSessionRef.current;
      activeSessionRef.current = null;
      setIsRecording(false);
      const result = await session.stop();
      setLiveTranscript(result.transcript);

      if (result.clip) {
        setRecordedClip(result.clip);
      }

      if (result.transcript.trim()) {
        applyTranscriptToForm(result.transcript.trim(), result.clip);
      } else {
        setAutoFillNotice(null);
        setVoiceStatusMsg(t.voiceForm.offlineSavedMsg);
      }
      return;
    }

    setVoiceStatusMsg(null);
    setAutoFillNotice(null);
    setLiveTranscript('');

    try {
      const session = await startVoiceEmergencyRecording({
        lang,
        browserOnline,
        onLiveTranscript: (text) => setLiveTranscript(text),
        onSpeechUnavailable: () => {
          setVoiceStatusMsg(t.voiceForm.offlineSavedMsg);
        },
      });
      activeSessionRef.current = session;
      setIsRecording(true);
    } catch {
      setIsRecording(false);
      setVoiceStatusMsg(t.voiceForm.micUnavailableMsg);
    }
  };

  const handleSelectSampleVoice = (text: string) => {
    const clip = createSampleVoiceClip(text);
    setLiveTranscript(text);
    applyTranscriptToForm(text, clip);
  };

  const handleClearRecording = () => {
    setRecordedClip(null);
    setLiveTranscript('');
    setVoiceStatusMsg(null);
    setAutoFillNotice(null);
  };

  const applyPreset = (preset: (typeof t.volunteer.presets)[number]) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setUrgency(preset.urgency);
    setPeopleAffected(preset.people);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError(t.volunteer.errTitle);
      return;
    }
    if (!effectiveLocationText.trim()) {
      setFormError(t.volunteer.errLocation);
      return;
    }
    if (!description.trim()) {
      setFormError(t.volunteer.errDesc);
      return;
    }

    setFormError(null);
    setPendingSubmitDraft({
      volunteerBadgeId: volunteerBadgeId.trim() || DEFAULT_VOLUNTEER_BADGE,
      title: title.trim(),
      description: description.trim(),
      locationText: effectiveLocationText.trim(),
      zoneId,
      coordinates,
      urgency,
      peopleAffected: Math.max(1, peopleAffected),
      voiceClip: recordedClip ?? undefined,
    });
  };

  const handleConfirmVolunteerPin = () => {
    if (!pendingSubmitDraft) return;
    const draft = pendingSubmitDraft;
    setPendingSubmitDraft(null);

    const result = onSubmitReport(draft);
    if (result.blockedReason) {
      setFormError(result.blockedReason);
      return;
    }

    const created = result.report;
    if (!created) return;

    setLastSubmittedId(created.id);
    if (isEffectivelyOffline || created.syncStatus === 'Pending') {
      setShowOfflineSafetyBanner(true);
    }

    setTitle('');
    setDescription('');
    setCoordinates(undefined);
    setGpsStatusMessage(null);
    setRecordedClip(null);
    setLiveTranscript('');
    setVoiceStatusMsg(null);
    setAutoFillNotice(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Action Strip */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#202923]">
              {t.volunteer.formTitle}
            </h1>
            {t.volunteer.formSubtitle && (
              <p className="mt-1.5 text-[16px] leading-relaxed text-[#4B584F]">
                {t.volunteer.formSubtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowOfflineSafetyBanner(!showOfflineSafetyBanner)}
            className="min-h-[44px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2 text-[15px] font-bold text-[#202923] hover:bg-[#E7E9E2] whitespace-nowrap cursor-pointer"
          >
            {showOfflineSafetyBanner ? t.volunteer.hideSafetyTips : t.volunteer.showSafetyTips}
          </button>
        </div>
      </section>

      {/* Volunteer Badge ID Selector & Custom Entry */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
        <div>
          <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">
            {t.security.badgeBoxTitle}
          </h2>
          <p className="mt-1 text-[16px] text-[#4B584F]">{t.security.badgeBoxHint}</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          {t.security.defaultBadges.map((badgeOption) => {
            const active = volunteerBadgeId === badgeOption;
            return (
              <button
                key={badgeOption}
                type="button"
                onClick={() => onChangeVolunteerBadgeId(badgeOption)}
                className={`min-h-[44px] rounded-xl border px-4 py-2 text-[15px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#202923] bg-[#202923] text-white'
                    : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                }`}
              >
                {badgeOption}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <label
            htmlFor="volunteer-badge-input"
            className="text-[16px] font-bold text-[#202923] shrink-0"
          >
            {t.security.badgeInputLabel}
          </label>
          <input
            id="volunteer-badge-input"
            type="text"
            value={volunteerBadgeId}
            onChange={(e) => onChangeVolunteerBadgeId(e.target.value)}
            placeholder={t.security.badgeInputPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 px-4 py-2.5 text-[16px] font-bold text-[#202923] placeholder:text-[#718477] focus:border-[#526B59] focus:bg-white focus:outline-none sm:max-w-md"
          />
          <span className="rounded-lg border border-[#C3D3C7] bg-[#EDF3EE] px-3.5 py-2 text-[14px] font-bold text-[#354B3C] whitespace-nowrap self-start sm:self-auto">
            {t.security.lockedAndSealedBadge}
          </span>
        </div>
      </section>

      {showOfflineSafetyBanner && (
        <OfflineSafetyCard
          checkedIds={checkedSafetyIds}
          onToggleCheck={onToggleSafetyCheck}
          recentReportId={lastSubmitted?.id}
          onDismiss={() => setShowOfflineSafetyBanner(false)}
          showHelplines={false}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Simple Rural-Friendly Reporting Form */}
        <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6 lg:col-span-7">
          {/* Voice Emergency Recording & Auto-Fill Box */}
          <div className="rounded-xl border-2 border-[#526B59] bg-[#F3F2ED]/70 p-4 sm:p-5">
            <button
              type="button"
              onClick={handleToggleRecording}
              className={`min-h-[56px] w-full rounded-xl px-5 py-3.5 text-[17px] font-bold text-white transition-colors cursor-pointer ${
                isRecording
                  ? 'bg-[#A94D48] hover:bg-[#903F3B]'
                  : 'bg-[#526B59] hover:bg-[#425848]'
              }`}
            >
              {isRecording ? t.voiceForm.stopBtn : t.voiceForm.recordBtn}
            </button>

            <p className="mt-3 text-[15px] leading-relaxed text-[#4B584F]">
              {t.voiceForm.recordingHint}
            </p>

            {isRecording && (
              <div className="mt-3 rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] p-3.5">
                <p className="text-[15px] font-bold text-[#A94D48]">{t.voiceForm.recordingNow}</p>
                {liveTranscript && (
                  <p className="mt-1.5 text-[16px] font-semibold text-[#202923]">{liveTranscript}</p>
                )}
              </div>
            )}

            {recordedClip && !isRecording && (
              <div className="mt-3 space-y-3 rounded-xl border border-[#E3E5DF] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-[#202923]">
                    {t.voiceForm.voiceClipAttachedLabel} ({recordedClip.durationSec}{' '}
                    {t.voiceForm.secondsWord})
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleRecording}
                      className="min-h-[42px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
                    >
                      {t.voiceForm.recordAgain}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearRecording}
                      className="min-h-[42px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 py-1.5 text-[14px] font-bold text-[#4B584F] hover:bg-[#E7E9E2] cursor-pointer"
                    >
                      {t.voiceForm.clearRecording}
                    </button>
                  </div>
                </div>

                <VoiceClipPlayer clip={recordedClip} />

                <p className="text-[14px] font-bold text-[#354B3C]">
                  {t.security.lockedAndSealedBadge} — {t.security.voiceSealedNote}
                </p>

                {recordedClip.transcript && (
                  <div className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 px-3.5 py-2.5">
                    <p className="text-[14px] font-bold text-[#4B584F]">
                      {t.voiceForm.transcriptLabel}
                    </p>
                    <p className="mt-1 text-[16px] text-[#202923]">{recordedClip.transcript}</p>
                  </div>
                )}

                {autoFillNotice && (
                  <p className="text-[15px] font-bold text-[#354B3C]">{autoFillNotice}</p>
                )}
              </div>
            )}

            {voiceStatusMsg && (
              <div className="mt-3 rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] px-4 py-3 text-[14px] font-bold text-[#8F6325]">
                {voiceStatusMsg}
              </div>
            )}

            {/* One-Tap Offline Sample Voice Notes */}
            <div className="mt-4 border-t border-[#E3E5DF] pt-3.5">
              <p className="text-[14px] font-bold text-[#4B584F]">
                {t.voiceForm.sampleVoiceHeading}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {t.voiceForm.sampleTranscripts.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => handleSelectSampleVoice(sample.text)}
                    className="min-h-[42px] rounded-xl border border-[#E3E5DF] bg-white px-3.5 py-2 text-[14px] font-bold text-[#202923] transition-colors hover:bg-[#E7E9E2] cursor-pointer"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Tap Examples */}
          <div className="mt-5">
            <p className="text-[15px] font-bold text-[#4B584F]">{t.volunteer.tapExampleHint}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {t.volunteer.presets.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="min-h-[44px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2 text-[14px] font-bold text-[#202923] transition-colors hover:bg-[#E7E9E2] cursor-pointer"
                >
                  {preset.title}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Question 1 */}
            <div>
              <label htmlFor="emergency-title" className="block text-[17px] font-bold text-[#202923]">
                {t.volunteer.q1Label}
              </label>
              <input
                id="emergency-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.volunteer.q1Placeholder}
                className="mt-2 w-full min-h-[50px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/50 px-4 py-3 text-[16px] text-[#202923] placeholder:text-[#718477] focus:border-[#526B59] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Question 2 */}
            <div>
              <label htmlFor="emergency-desc" className="block text-[17px] font-bold text-[#202923]">
                {t.volunteer.q2Label}
              </label>
              <textarea
                id="emergency-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.volunteer.q2Placeholder}
                className="mt-2 w-full rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/50 px-4 py-3 text-[16px] text-[#202923] placeholder:text-[#718477] focus:border-[#526B59] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Question 3: Where Are You */}
            <div className="space-y-3 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="zone-select" className="text-[17px] font-bold text-[#202923]">
                  {t.volunteer.q3Label}
                </label>
                <button
                  type="button"
                  onClick={() => handleGetGps()}
                  disabled={gpsLoading}
                  className="min-h-[48px] rounded-xl bg-[#202923] px-4 py-2.5 text-[15px] font-bold text-white transition-colors hover:bg-[#313E36] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {gpsLoading ? t.volunteer.q3FindingLocation : t.volunteer.q3FindLocation}
                </button>
              </div>

              <select
                id="zone-select"
                value={zoneId}
                onChange={(e) => handleZoneChange(e.target.value)}
                className="w-full min-h-[50px] rounded-xl border border-[#E3E5DF] bg-white px-3.5 py-2.5 text-[16px] font-semibold text-[#202923] focus:border-[#526B59] focus:outline-none"
              >
                {FLOOD_ZONES.map((z) => {
                  const localizedZone = t.volunteer.zones[z.id];
                  return (
                    <option key={z.id} value={z.id}>
                      {localizedZone ? `${localizedZone.label} (${localizedZone.sector})` : z.label}
                    </option>
                  );
                })}
              </select>

              <input
                type="text"
                aria-label={t.volunteer.q3Placeholder}
                value={effectiveLocationText}
                onChange={(e) => {
                  setLocationEditedManually(true);
                  setCustomLocationText(e.target.value);
                }}
                placeholder={t.volunteer.q3Placeholder}
                className="w-full min-h-[50px] rounded-xl border border-[#E3E5DF] bg-white px-4 py-2.5 text-[16px] text-[#202923] placeholder:text-[#718477] focus:border-[#526B59] focus:outline-none"
              />

              {gpsStatusMessage && (
                <p className="text-[14px] font-bold text-[#354B3C]">{gpsStatusMessage}</p>
              )}
            </div>

            {/* Question 4 & Question 5 */}
            <div className="space-y-5">
              <div>
                <span className="block text-[17px] font-bold text-[#202923]">{t.volunteer.q4Label}</span>
                <div
                  className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                  role="radiogroup"
                  aria-label={t.volunteer.q4Label}
                >
                  {URGENCY_STYLES.map((opt) => {
                    const active = urgency === opt.value;
                    const localizedLabel = t.volunteer.urgencyLabels[opt.value];
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setUrgency(opt.value)}
                        className={`min-h-[52px] rounded-xl border px-3 py-2.5 text-[16px] font-bold transition-colors cursor-pointer ${
                          active
                            ? opt.activeClass
                            : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                        }`}
                      >
                        {localizedLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="people-count" className="block text-[17px] font-bold text-[#202923]">
                  {t.volunteer.q5Label}
                </label>
                <div className="mt-2.5 flex max-w-xs items-center rounded-xl border border-[#E3E5DF] bg-white">
                  <button
                    type="button"
                    onClick={() => setPeopleAffected(Math.max(1, peopleAffected - 1))}
                    className="h-[52px] w-24 rounded-l-xl border-r border-[#E3E5DF] bg-[#F3F2ED] text-[15px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                  >
                    {t.volunteer.less}
                  </button>
                  <input
                    id="people-count"
                    type="number"
                    min={1}
                    max={9999}
                    value={peopleAffected}
                    onChange={(e) => setPeopleAffected(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-transparent text-center font-mono text-[20px] font-bold text-[#202923] tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setPeopleAffected(peopleAffected + 1)}
                    className="h-[52px] w-24 rounded-r-xl border-l border-[#E3E5DF] bg-[#F3F2ED] text-[15px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                  >
                    {t.volunteer.more}
                  </button>
                </div>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-4 py-3 text-[15px] font-bold text-[#A94D48]"
              >
                {formError}
              </div>
            )}

            {lastSubmitted && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-3.5 text-[15px] text-[#202923]">
                <span>
                  {t.volunteer.savedLabel}{' '}
                  <strong className="font-mono">{lastSubmitted.id}</strong> {t.volunteer.atWord}{' '}
                  <span className="font-mono tabular-nums">
                    {formatReportTime(lastSubmitted.createdAt)}
                  </span>
                </span>
                <span
                  className={`font-bold ${
                    lastSubmitted.syncStatus === 'Sent'
                      ? 'text-[#354B3C]'
                      : lastSubmitted.syncStatus === 'Failed'
                        ? 'text-[#A94D48]'
                        : 'text-[#8F6325]'
                  }`}
                >
                  {lastSubmitted.syncStatus === 'Sending'
                    ? t.volunteer.statusSending
                    : lastSubmitted.syncStatus === 'Pending'
                      ? t.volunteer.statusWaiting
                      : lastSubmitted.syncStatus === 'Sent'
                        ? t.volunteer.statusSent
                        : t.volunteer.statusFailed}
                </span>
              </div>
            )}

            <button
              type="submit"
              className="min-h-[56px] w-full rounded-xl bg-[#526B59] px-6 py-3.5 text-[18px] font-bold text-white transition-colors hover:bg-[#425848] active:scale-[0.99] cursor-pointer"
            >
              {t.volunteer.submitOnline}
            </button>
          </form>
        </section>

        {/* Right Column: Emergency Numbers + Connection Status + Quick Link to Outbox + Safety Steps */}
        <section className="space-y-6 lg:col-span-5">
          {/* Organized Emergency Numbers Card */}
          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <h2 className="text-[19px] font-bold text-[#202923]">
              {t.safety.helplinesHeading}
            </h2>
            <div className="mt-3 divide-y divide-[#E3E5DF] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60">
              {EMERGENCY_HELPLINES.map((line) => {
                const localizedLine = t.safety.helplines[line.id] ?? {
                  agency: line.agency,
                  coverage: line.coverage,
                };
                return (
                  <div
                    key={line.id}
                    className="flex items-center justify-between gap-3 bg-white p-3.5 first:rounded-t-xl last:rounded-b-xl"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px] font-bold text-[#202923]">{localizedLine.agency}</p>
                      <p className="mt-0.5 text-[14px] text-[#4B584F]">{localizedLine.coverage}</p>
                    </div>
                    <a
                      href={`tel:${line.number}`}
                      className="inline-flex min-h-[46px] min-w-[118px] shrink-0 items-center justify-center rounded-xl bg-[#A94D48] px-4 py-2 font-mono text-[16px] font-bold text-white tabular-nums transition-colors hover:bg-[#903F3B] whitespace-nowrap"
                    >
                      {t.safety.callWord} {line.number}
                    </a>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Direct Delivery Status */}
          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <h2 className="text-[19px] font-bold text-[#202923]">
              {t.overview.statNetworkStatus}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-block rounded-lg px-3.5 py-1.5 text-[15px] font-bold text-white ${
                  isEffectivelyOffline ? 'bg-[#A94D48]' : 'bg-[#526B59]'
                }`}
              >
                {isEffectivelyOffline ? t.common.statusOffline : t.common.statusOnline}
              </span>
              {isEffectivelyOffline && (
                <span className="text-[14px] font-semibold text-[#A94D48]">
                  {t.volunteer.noSignalPath}
                </span>
              )}
            </div>
          </div>

          {/* Quick Jump to Saved Reports & All-Volunteer Updates */}
          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <h2 className="text-[19px] font-bold text-[#202923]">{t.common.navOutbox}</h2>
            {t.volunteer.outboxSubtitle && (
              <p className="mt-1 text-[15px] text-[#4B584F]">{t.volunteer.outboxSubtitle}</p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] p-3.5">
                <p className="text-[14px] font-bold text-[#8F6325]">{t.volunteer.filterWaiting}</p>
                <p className="mt-1 font-mono text-[24px] font-bold text-[#202923] tabular-nums">
                  {waitingCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#C3D3C7] bg-[#EDF3EE] p-3.5">
                <p className="text-[14px] font-bold text-[#354B3C]">{t.volunteer.filterSent}</p>
                <p className="mt-1 font-mono text-[24px] font-bold text-[#202923] tabular-nums">
                  {sentCount}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenSavedReports}
              className="mt-4 min-h-[50px] w-full rounded-xl bg-[#202923] px-5 py-3 text-[16px] font-bold text-white transition-colors hover:bg-[#313E36] cursor-pointer"
            >
              {t.common.viewSavedOutboxBtn}
            </button>
          </div>

          {/* Compact Offline Safety Steps Always Accessible */}
          <OfflineSafetyCard
            checkedIds={checkedSafetyIds}
            onToggleCheck={onToggleSafetyCheck}
            compact
            showHelplines={false}
          />
        </section>
      </div>

      {/* Volunteer 4-Digit PIN Modal */}
      {pendingSubmitDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.security.volunteerPinTitle}
          onClick={() => setPendingSubmitDraft(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border-2 border-[#202923] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <PinKeypad
              title={t.security.volunteerPinTitle}
              demoHint={t.security.volunteerPinDemoHint}
              expectedPin={VOLUNTEER_PIN}
              onSuccess={handleConfirmVolunteerPin}
              onCancel={() => setPendingSubmitDraft(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
