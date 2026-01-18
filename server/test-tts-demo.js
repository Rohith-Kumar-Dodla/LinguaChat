const ttsService = require('./src/services/ttsService');

async function test() {
    try {
        console.log("Testing English TTS...");
        const enBase64 = await ttsService.getAudioBase64("Hello, how are you?", "en");
        console.log("English Base64 length:", enBase64 ? enBase64.length : "FAILED");

        console.log("Testing Telugu TTS...");
        const teBase64 = await ttsService.getAudioBase64("నమస్కారం, మీరు ఎలా ఉన్నారు?", "te");
        console.log("Telugu Base64 length:", teBase64 ? teBase64.length : "FAILED");

    } catch (err) {
        console.error("Test failed:", err);
    }
}

test();
