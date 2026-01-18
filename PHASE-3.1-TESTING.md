# Phase-3.1 Testing Guide: Browser Speech-to-Text

## ✅ What Was Implemented

### Backend Changes
- ✅ Removed `speechService.js` (mock STT)
- ✅ Updated `/api/voice-message` endpoint to accept:
  - `recognizedText` (from browser)
  - `sourceLang` (detected by browser)
  - `targetLang` (user selected)
- ✅ Backend now only handles: Translation → TTS → Storage → Socket Delivery

### Frontend Changes
- ✅ Integrated **Web Speech API** for real browser STT
- ✅ Added dual language selectors:
  - 🎤 **Source Language** (blue) - Language you speak
  - → **Target Language** (teal) - Language to translate to
- ✅ Updated language codes to include regions (e.g., `en-US`, `te-IN`)
- ✅ Real-time speech recognition with visual feedback
- ✅ Auto-send voice messages after recognition

## 🧪 Test Cases

### Test 1: English → Telugu
1. Login as **Rohith**
2. Set 🎤 Source: **English**
3. Set → Target: **Telugu**
4. Click microphone button
5. Say: "Hello, how are you?"
6. **Expected**: Raja receives Telugu voice message

### Test 2: Telugu → English
1. Login as **Raja**
2. Set 🎤 Source: **Telugu**
3. Set → Target: **English**
4. Click microphone button
5. Say: "ఎలా ఉన్నావు" (ela unnavu)
6. **Expected**: Rohith receives English voice message

### Test 3: Telugu → Tamil
1. Login as **Rohith**
2. Set 🎤 Source: **Telugu**
3. Set → Target: **Tamil**
4. Click microphone button
5. Say: "నేను బాగున్నాను" (nenu bagunnanu)
6. **Expected**: Raja receives Tamil voice message

### Test 4: Persistence
1. Send a voice message
2. Refresh browser (F5)
3. **Expected**: Message still visible

### Test 5: Error Handling
1. Click microphone
2. Don't speak (wait for timeout)
3. **Expected**: "No speech detected" error
4. Deny microphone permission
5. **Expected**: "Microphone access denied" error

## 🎯 Success Criteria

✅ Browser asks for microphone permission
✅ "Listening..." appears when recording
✅ Recognized text is sent to backend
✅ Backend translates text correctly
✅ TTS generates translated audio
✅ Receiver hears translated voice
✅ Messages persist after refresh
✅ Unread count increments
✅ No API keys required

## 🌐 Browser Compatibility

| Browser | Web Speech API Support |
|---------|------------------------|
| Chrome  | ✅ Full Support        |
| Edge    | ✅ Full Support        |
| Firefox | ⚠️ Limited (may not work) |
| Safari  | ⚠️ Limited (may not work) |

**Recommendation**: Use **Chrome** or **Edge** for testing.

## 🔧 Troubleshooting

### Issue: "Speech recognition is not supported"
**Solution**: Use Chrome or Edge browser

### Issue: "Microphone access denied"
**Solution**: 
1. Click the lock icon in address bar
2. Allow microphone access
3. Refresh page

### Issue: "No speech detected"
**Solution**:
1. Check microphone is working
2. Speak clearly and louder
3. Ensure microphone is selected in browser settings

### Issue: Translation fails
**Solution**: Check backend logs for translation service errors

### Issue: No audio playback
**Solution**: 
1. Check browser console for errors
2. Verify TTS service is working
3. Check audio file was generated in `server/public/uploads/audio/translated/`

## 📝 Message Format

Voice messages are stored as:
```json
{
  "id": "uuid",
  "type": "voice",
  "from": "Rohith",
  "to": "Raja",
  "originalText": "Hello, how are you?",
  "translatedText": "హలో, మీరు ఎలా ఉన్నారు?",
  "translatedAudioUrl": "/audio/translated/xyz.mp3",
  "sourceLang": "en",
  "targetLang": "te",
  "timestamp": "2026-01-18T01:30:00.000Z",
  "read": false
}
```

## 🚀 Next Steps (Phase-3.2)

Phase-3.1 is designed to be modular. In Phase-3.2:
- Browser STT can be replaced with Streaming STT
- Backend pipeline remains unchanged
- WebRTC audio chunks can plug in seamlessly

## ⚠️ Known Limitations

1. **Browser-dependent**: Web Speech API requires Chrome/Edge
2. **Network required**: Speech recognition uses Google's servers
3. **Language accuracy**: Depends on browser's STT quality
4. **No offline mode**: Requires internet connection
