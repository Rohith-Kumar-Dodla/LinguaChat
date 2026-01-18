# LinguaChat - DEMO MODE (Investor MVP)

This system requires **NO API KEYS** and uses **NO Paid Services**.
It is designed for localhost demonstration of a strict 1-to-1 Real-time Translation system between `Rohith` and `Raja`.

## 🚀 How to Run

1.  **Start Backend**
    ```bash
    cd server
    npm run dev
    ```
    (Runs on port 5000)

2.  **Start Frontend**
    ```bash
    cd client
    npm run dev
    ```
    (Runs on port 5173 / localhost)

3.  **Open in Two Browsers**
    -   **Browser A (e.g., Chrome)**: `http://localhost:5173` -> Login as **Rohith**
    -   **Browser B (e.g., Edge)**: `http://localhost:5173` -> Login as **Raja**

## ⚠️ Demo Mode Architecture

### 1. Browser-Based Speech (STT)
-   Uses `window.SpeechRecognition` (Web Speech API).
-   **Why?** Removes the need for OpenAI Whisper / Backend GPU.
-   **Constraint**: Must interact with the page (click Microhone) often to keep permissions active in some browsers.

### 2. Google Translate (Unofficial)
-   Uses `google-translate-api-x` via a proxy-less requests to `translate.googleapis.com`.
-   **No API Key** required.
-   **Limitations**: Rate limits may apply if spammed. Perfect for demo.

### 3. Text-to-Speech (TTS)
-   Uses `google-tts-api` to generate audio URLs/Base64 from Google Translate's TTS endpoint.
-   **Output**: Plays translated audio directly on the receiver's side.

### 4. WebRTC Video/Audio
-   **Video**: Standard WebRTC P2P stream.
-   **Audio**:
    -   **Raw Mic Audio** is **MUTED** (`muted={true}`) on the `<video>` element.
    -   **Translated Audio** is injected and played via `new Audio(base64)`.
    -   This implementation ensures users hear *Only* the translation.

## 🛠️ Phases Implemented

-   **✅ Phase 1**: Login, Chat, Persistence (JSON).
-   **✅ Phase 2**: Text Translation (Typed messages).
-   **✅ Phase 3**: Voice & Video Call with REAL-TIME Translation.

## 🔍 Code Locations

-   **Frontend Call Logic**: `client/src/components/CallOverlay.jsx`
-   **Backend Call Logic**: `server/src/sockets/callSocket.js`
-   **Translation Service**: `server/src/services/translationService.js`
-   **TTS Service**: `server/src/services/ttsService.js`

## 🚫 Disabled Features
-   `sttService.js` (Whisper) is **DISABLED** to prevent API key errors.
-   Backend audio processing (ffmpeg) is bypassed.
