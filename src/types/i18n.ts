export type LanguageCode = 'en' | 'hi' | 'kn' | 'te' | 'ta';

export interface LanguageOption {
  code: LanguageCode;
  nativeLabel: string;
  englishName: string;
  speechLang: string;
  speechPrefixes: string[];
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    nativeLabel: 'English',
    englishName: 'English',
    speechLang: 'en-IN',
    speechPrefixes: ['en-in', 'en-gb', 'en-us', 'en'],
  },
  {
    code: 'hi',
    nativeLabel: 'हिन्दी (Hindi)',
    englishName: 'Hindi',
    speechLang: 'hi-IN',
    speechPrefixes: ['hi-in', 'hi'],
  },
  {
    code: 'kn',
    nativeLabel: 'ಕನ್ನಡ (Kannada)',
    englishName: 'Kannada',
    speechLang: 'kn-IN',
    speechPrefixes: ['kn-in', 'kn'],
  },
  {
    code: 'te',
    nativeLabel: 'తెలుగు (Telugu)',
    englishName: 'Telugu',
    speechLang: 'te-IN',
    speechPrefixes: ['te-in', 'te'],
  },
  {
    code: 'ta',
    nativeLabel: 'தமிழ் (Tamil)',
    englishName: 'Tamil',
    speechLang: 'ta-IN',
    speechPrefixes: ['ta-in', 'ta'],
  },
];

export interface AppTranslations {
  common: {
    appName: string;
    brandFull: string;
    listen: string;
    voiceTalkbackOn: string;
    voiceTalkbackOff: string;
    talkbackBarLabel: string;
    languageBarLabel: string;
    navOverview: string;
    navVolunteer: string;
    navOutbox: string;
    navNetwork: string;
    navManager: string;
    mobileOverview: string;
    mobileVolunteer: string;
    mobileNetwork: string;
    mobileManager: string;
    menuBtn: string;
    closeMenuBtn: string;
    sidebarStatusTitle: string;
    sidebarConnectionLabel: string;
    sidebarWaitingLabel: string;
    sidebarOfflineReady: string;
    viewSavedOutboxBtn: string;
    sendHelpRequestBtn: string;
    saveAppOnPhone: string;
    saveAppOnIphone: string;
    statusOnline: string;
    statusWeak: string;
    statusOffline: string;
    bannerOffline: string;
    bannerWeak: string;
    bannerOnline: string;
    waitingToSendCount: string;
    close: string;
    gotIt: string;
    installModalTitle: string;
    installModalDesc: string;
    installIosStep1: string;
    installIosStep2: string;
    installOtherStep1: string;
    installOtherStep2: string;
  };
  speech: {
    talkbackTurnedOn: string;
    talkbackTurnedOff: string;
    languageChanged: string;
    modeChangedOnline: string;
    modeChangedWeak: string;
    modeChangedOffline: string;
    reportSavedOffline: string;
    reportSentDirectly: string;
    reportSentDetour: string;
    reportFailed: string;
    teamAssigned: string;
    statusUpdated: string;
    networkRestored: string;
    nodeToggled: string;
    linkToggled: string;
    onWord: string;
    offWord: string;
    safetyIntro: string;
    duplicatePrevented: string;
    allPathsOffToast: string;
    reportQueuedToast: string;
    reportDroppedToast: string;
    reportDirectToast: string;
    reportDetourToast: string;
    demoRestoredToast: string;
    simAllOffReason: string;
    simDroppedReason: string;
    simDirectReason: string;
    simDetourReason: string;
    testSignalTitleA: string;
    testSignalTitleB: string;
    testSignalDesc: string;
    testSignalLocation: string;
    listenCardHint: string;
    listenQuestionPrefix: string;
  };
  overview: {
    heroTitle: string;
    heroDesc: string;
    resetSampleData: string;
    openVolunteerPortal: string;
    openConnectionMap: string;
    openManagerScreen: string;
    listenSummary: string;
    cardConnectionStatus: string;
    cardWorksOffline: string;
    cardSignalOff: string;
    cardSavedOutbox: string;
    cardWaiting: string;
    cardSentSafely: string;
    cardStationsActive: string;
    cardOf5On: string;
    cardPathOpen: string;
    cardAllBlocked: string;
    cardWaitingTeam: string;
    cardUnassigned: string;
    cardOnManagerScreen: string;
    statNetworkStatus: string;
    statWaiting: string;
    statDelivered: string;
    statOfflineReady: string;
    statReadyValue: string;
    step1Label: string;
    step1Title: string;
    step1Desc: string;
    step1Btn: string;
    step2Label: string;
    step2Title: string;
    step2Desc: string;
    step2Btn: string;
    step3Label: string;
    step3Title: string;
    step3Desc: string;
    step3Btn: string;
    latestWaiting: string;
    phoneAPath: string;
    waitingOnPhone: string;
    topPriority: string;
    totalReports: string;
    connected: string;
    blocked: string;
    received: string;
    reportsWord: string;
  };
  volunteer: {
    formTitle: string;
    formSubtitle: string;
    showSafetyTips: string;
    hideSafetyTips: string;
    sendingFromPhone: string;
    phoneA: string;
    phoneB: string;
    connectedPath: string;
    noSignalPath: string;
    checkConnectionMap: string;
    tapExampleHint: string;
    q1Label: string;
    q1Placeholder: string;
    q1Help: string;
    q2Label: string;
    q2Placeholder: string;
    q2Help: string;
    q3Label: string;
    q3FindLocation: string;
    q3FindingLocation: string;
    q3Placeholder: string;
    q3Help: string;
    gpsSuccess: string;
    gpsDenied: string;
    gpsIndoors: string;
    gpsUnavailable: string;
    q4Label: string;
    q4Help: string;
    q5Label: string;
    q5Help: string;
    less: string;
    more: string;
    errTitle: string;
    errLocation: string;
    errDesc: string;
    savedLabel: string;
    atWord: string;
    submitOnline: string;
    submitOffline: string;
    outboxTitle: string;
    outboxSubtitle: string;
    sendAllWaiting: string;
    filterAll: string;
    filterWaiting: string;
    filterFailed: string;
    filterSent: string;
    emptyOutboxTitle: string;
    emptyOutboxDesc: string;
    statusWaiting: string;
    statusSending: string;
    statusSent: string;
    statusFailed: string;
    urgencyWord: string;
    peopleNeedHelp: string;
    pathWord: string;
    trySendingAgain: string;
    sendBySms: string;
    seeSmsText: string;
    hideSmsText: string;
    smsReadyLabel: string;
    copyText: string;
    copied: string;
    presets: {title: string; description: string; urgency: 'Low' | 'Medium' | 'High' | 'Critical'; people: number}[];
    zones: Record<string, {label: string; sector: string}>;
    urgencyLabels: Record<'Low' | 'Medium' | 'High' | 'Critical', string>;
  };
  safety: {
    title: string;
    subtitleSavedPrefix: string;
    subtitleSavedSuffix: string;
    subtitleDefault: string;
    hideBtn: string;
    stepsHeading: string;
    doneWord: string;
    ofWord: string;
    markDone: string;
    doneBadge: string;
    helplinesHeading: string;
    callWord: string;
    supportsSms: string;
    priorityImmediate: string;
    priorityImportant: string;
    steps: Record<string, {category: string; title: string; detail: string}>;
    helplines: Record<string, {agency: string; coverage: string}>;
  };
  network: {
    simTitle: string;
    simDesc: string;
    restoreAllBtn: string;
    mapTitle: string;
    mapSubtitle: string;
    waitingLabel: string;
    failedLabel: string;
    phoneAPath: string;
    phoneBPath: string;
    directWord: string;
    detourActiveWord: string;
    blockedWord: string;
    blockedText: string;
    stationButtonsHint: string;
    controlsTitle: string;
    controlsSubtitle: string;
    slowInternetLabel: string;
    secWord: string;
    fastLabel: string;
    slowLabel: string;
    droppedMessagesLabel: string;
    neverDropsLabel: string;
    dropsOftenLabel: string;
    testNodeABtn: string;
    testNodeBBtn: string;
    goVolunteerBtn: string;
    travelLogTitle: string;
    logsCountWord: string;
    emptyLogs: string;
    arrivedSafely: string;
    droppedBlocked: string;
    pathLabel: string;
    nodeLabels: Record<'node-a' | 'node-b' | 'node-c' | 'node-d' | 'node-e', {short: string; full: string}>;
    listenMapBtn: string;
  };
  manager: {
    kpiPeople: string;
    kpiPeopleSub: string;
    kpiUnassigned: string;
    kpiCriticalSub: string;
    kpiStale: string;
    kpiStaleSub: string;
    kpiDuplicates: string;
    kpiUniqueWord: string;
    kpiDuplicatesSubPrefix: string;
    kpiDuplicatesSubMid: string;
    mapTitle: string;
    mapSubtitle: string;
    receivedWord: string;
    timelineTitle: string;
    timelineSubtitle: string;
    writtenWord: string;
    arrivedWord: string;
    lateWord: string;
    rightAwayWord: string;
    screenTitle: string;
    screenSubtitle: string;
    sortPriority: string;
    sortOldest: string;
    sortNewest: string;
    tabAll: string;
    tabUnassigned: string;
    tabStale: string;
    tabInProgress: string;
    tabResolved: string;
    searchPlaceholder: string;
    allUrgencyLevels: string;
    emptyTitle: string;
    emptyDesc: string;
    notUpdatedFor: string;
    priorityWord: string;
    whyPriority: string;
    locationWord: string;
    peopleAffectedWord: string;
    receivedLabel: string;
    routeTaken: string;
    assignTeamLabel: string;
    chooseTeamOption: string;
    assignedTeamWord: string;
    noTeamYetWord: string;
    statuses: Record<'Unassigned' | 'Assigned' | 'In Progress' | 'Resolved', string>;
    units: Record<string, string>;
    priorityExplain: {
      resolved: string;
      active: string;
      justWritten: string;
      minutesAgo: string;
    };
  };
  sampleReports: Record<string, {title: string; description: string; locationText: string}>;
  voiceForm: {
    recordBtn: string;
    stopBtn: string;
    recordingHint: string;
    recordingNow: string;
    playRecording: string;
    stopPlayback: string;
    recordAgain: string;
    clearRecording: string;
    transcriptLabel: string;
    offlineSavedMsg: string;
    micUnavailableMsg: string;
    sampleVoiceHeading: string;
    sampleTranscripts: {label: string; text: string}[];
    autoFilledNotice: string;
    autoFilledSpeech: string;
    recordingStartedSpeech: string;
    recordingStoppedSpeech: string;
    playVoiceRecordingBtn: string;
    stopVoiceRecordingBtn: string;
    voiceClipAttachedLabel: string;
    secondsWord: string;
    autoTitles: {
      trapped: string;
      medical: string;
      roadBlocked: string;
      foodWater: string;
      electric: string;
      flood: string;
    };
  };
  fieldUpdates: {
    sectionTitle: string;
    sectionSubtitle: string;
    offlineHoldBanner: string;
    syncedNowToast: string;
    syncedNowSpeech: string;
    emptyTitle: string;
    emptyDesc: string;
    waitingForTeam: string;
    teamAssignedSuffix: string;
    voiceAttachedBadge: string;
    updatedLabel: string;
    syncStatusOnline: string;
    syncStatusOffline: string;
  };
  security: {
    badgeBoxTitle: string;
    badgeBoxHint: string;
    badgeInputLabel: string;
    badgeInputPlaceholder: string;
    badgeSentByWord: string;
    defaultBadges: string[];
    lockedAndSealedBadge: string;
    voiceSealedNote: string;
    spamWaitWarning: string;
    clockMismatchBadge: string;
    clockMismatchExplain: string;
    managerLockTitle: string;
    managerLockSubtitle: string;
    demoPasscodeHint: string;
    passcodeInputLabel: string;
    passcodePlaceholder: string;
    unlockBtn: string;
    lockBtn: string;
    unlockedStatusBadge: string;
    wrongPasscodeError: string;
    unlockedSpeech: string;
    lockedSpeech: string;
    controlsLockedBanner: string;
    relayPrivacyTitle: string;
    relayPrivacyNote: string;
    securityTestTitle: string;
    securityTestDesc: string;
    simulateTamperBtn: string;
    simulateClockBtn: string;
    tamperBlockedBannerTitle: string;
    tamperBlockedBannerDesc: string;
    tamperBlockedToast: string;
    tamperBlockedSpeech: string;
    tamperLogReason: string;
    tamperOfflineNotice: string;
    clockSimToast: string;
    clockSimSpeech: string;
    dismissAlertBtn: string;
    tamperedReportLabel: string;
    volunteerPinTitle: string;
    volunteerPinDemoHint: string;
    managerPinTitle: string;
    managerPinDemoHint: string;
    wrongPinError: string;
    pinClearBtn: string;
    pinBackBtn: string;
    lockPortalBtn: string;
  };
}
