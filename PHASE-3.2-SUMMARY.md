# Phase 3.2: Live Voice Call with Real-Time Translation

## Achievements
- [x] **Call Architecture**: Designed a WebSocket-based signaling and data transport layer for 1-to-1 calls.
- [x] **Frontend UI**: Integrated a `CallOverlay` component into the Chat interface with states (Dialing, Ringing, Connected).
- [x] **Real-Time Translation Pipeline**:
    - **Sender**: Captures speech using Web Speech API (`continuous: true`), sends recognized text via `audio:text` event.
    - **Backend**: Receives text, detects/verifies source language, translates to receiver's listening language using `translationService`.
    - **Receiver**: Receives `audio:translated` event and plays synthesized speech using Web Speech API (TTS).
- [x] **Language Management**: Call setup exchanges "Listening Language" preferences.

## Technical Details
- **Signaling**: `call:start`, `call:accept`, `call:reject`, `call:end`.
- **Data**: `audio:text` (input), `audio:translated` (output).
- **Services**:
    - `server/services/callSocketHandler.js`: Central logic for call session management and translation orchestration.
    - `client/src/components/CallOverlay.jsx`: Self-contained component for call UI and Audio I/O.

## Usage
1. Open Chat with a contact.
2. Click the **Phone Icon** in the header.
3. Receiver sees an Incoming Call overlay.
4. On Accept, both users enter "Connected" state.
5. Speak into the microphone.
6. Partner hears the translated speech in their target language.

## Next Steps (Phase 3.3)
- Video Call integration.
- Bidirectional audio pipe (raw audio) if TTS is insufficient.
