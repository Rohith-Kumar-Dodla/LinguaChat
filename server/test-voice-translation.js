const translationService = require('./src/services/translationService');
const ttsService = require('./src/services/ttsService');

async function testPipeline(text, fromLang, toLang, label) {
    console.log(`\n--- Testing: ${label} ---`);
    console.log(`Input: "${text}" (${fromLang})`);

    try {
        // 1. Translate
        const translatedText = await translationService.translate(text, fromLang, toLang);
        console.log(`Translated to (${toLang}): "${translatedText}"`);

        // 2. TTS (Simulation - just check if it generates base64)
        const base64 = await ttsService.getAudioBase64(translatedText, toLang);
        if (base64) {
            console.log(`TTS Base64 generated successfully (Length: ${base64.length})`);
            console.log(`Voice: Neutral ${toLang} voice [Google TTS]`);
        } else {
            console.log(`TTS generation FAILED.`);
        }
    } catch (error) {
        console.error(`Pipeline Error:`, error);
    }
}

async function runTests() {
    console.log("Starting Voice Translation Testing...");

    // Case 1: Rohith (English) -> Raja (Telugu)
    // Rohith says "hi how are you" in English
    // Raja listens in Telugu
    await testPipeline("hi how are you", "en", "te", "Rohith (EN) -> Raja (TE)");

    // Case 2: Raja (Telugu) -> Rohith (English)
    // Raja says "hii ala unnavu" in Telugu
    // Rohith listens in English
    await testPipeline("hii ala unnavu", "te", "en", "Raja (TE) -> Rohith (EN)");

    console.log("\nTesting Complete.");
}

runTests();
