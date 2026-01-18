const ttsService = require('./src/services/ttsService');

async function test() {
    try {
        console.log('Testing TTS Base64...');
        const base64 = await ttsService.getAudioBase64('నమస్కారం, ఎలా ఉన్నారు?', 'te');
        console.log('Base64 Length:', base64 ? base64.length : 0);
        if (base64) {
            console.log('First 50 chars:', base64.substring(0, 50));
        }
    } catch (err) {
        console.error('Test failed:', err);
    }
}

test();
