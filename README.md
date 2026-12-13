👥 Team & Contributors

Built during [Tech To TakeOFF] by:
THIS PROJECT HAS WON 2ND PLACE.

Team Member	GitHub:
Jodeep Madamanchi-
	@JodeepMadamanchi
Nishant Rajendra Makude-
	@nishantrm02-web
Lavanya N- 
@Lavanya-1610
Maruthi G

# ResQNet — Low-Connectivity Field Reporting & Response Hub (PS07)

**ResQNet** is an offline-first Progressive Web App (PWA) for multi-disaster emergency response (floods, cyclones, earthquakes, landslides, fires, and medical crises). Field volunteers can capture and queue reports in local Indian languages with zero internet, while rescue coordinators triage and dispatch teams from a prioritized command dashboard.

---

## Core Features

### 1. Offline-First Capture & Auto-Sync
- **Installable PWA:** Caches the app shell and language packs via Service Worker so it opens and works completely offline on smartphones.
- **On-Device IndexedDB Vault:** Saves pending reports, voice recordings, and timestamps locally across reloads and network blackouts.
- **Smart Outbox & SMS Fallback:** Queues reports under **Waiting to Send** and auto-syncs when signal returns—with a one-tap **Send via SMS** fallback pre-filled for Indian dispatch (`112` / `1070`).

### 2. Multilingual & Voice-Assisted Volunteer Portal
- **5 Indian Languages:** Instant offline UI translation across **English**, **हिन्दी (Hindi)**, **ಕನ್ನಡ (Kannada)**, **తెలుగు (Telugu)**, and **தமிழ் (Tamil)**.
- **Voice Recording & Auto-Form Fill:** Records emergency audio, transcribes speech to text, and auto-fills form fields for quick manual review before sending.
- **Audio Playback & GPS:** Attaches playable voice clips to every report alongside one-tap **GPS coordinates**, people affected, landmarks, and 4 urgency levels (**Low**, **Medium**, **High**, **Critical**).

### 3. Offline Safety Guide & Indian Helplines
- **Survival Guidance:** Built-in offline disaster safety steps translated across all 5 languages.
- **Tap-to-Call Official Indian Helplines:** Direct `tel:` links for **112** (National Emergency), **108** (Ambulance), **1078** (NDMA), **1070** (State Control Room), **1077** (District Emergency), **101** (Fire), and **9711077372 / 011-24363260** (NDRF).

### 4. Field Coordination & Rescue Manager Triage
- **My Saved Reports & All-Volunteer Updates:** Tracks personal delivery status (**Waiting**, **Sent**, **Failed**) and shares nearby incident statuses (**Assigned**, **In Progress**, **Resolved**) so field teams avoid duplicate work.
- **Automated Priority Ranking:** Ranks alerts dynamically using **Urgency + People Affected + Wait Time**, while blocking duplicate Report IDs and preserving original creation timestamps.
- **Team Dispatch & Triage Filters:** Assigns response units (**Boat**, **Medical**, **Relief**) and filters bottlenecks via **Unassigned** and **Not Updated Recently** views.

### 5. Security, Integrity & Live Simulation Controls
- **Dual 4-Digit PIN Gates:** Protects report submission with a **Volunteer PIN** and locks the **Rescue Manager Portal** behind a **Manager PIN**.
- **Tamper & Spam Protection:** Verifies report integrity with a payload fingerprint seal, blocks rapid-fire duplicate spam, and flags device clock mismatches.
- **Built-In Demo Controls:** Switch live between **Online**, **Weak Signal**, and **Offline** modes (plus slow/dropped packet toggles) and use **Clear / Load Sample Data** in Overview Quick Actions.

---

## Tech Stack & Design

- **Stack:** React, TypeScript/JavaScript, Tailwind CSS, Service Worker, IndexedDB, Web Speech API, MediaRecorder API, Geolocation API.
- **UI Palette:** High-contrast, outdoor-readable layout in Deep Charcoal (`#202923`), Warm Off-White (`#F3F2ED`), Pure White (`#FFFFFF`), and Forest Green (`#526B59`).

---

## Quick Start & Demo PINs

```bash
npm install
npm run dev
