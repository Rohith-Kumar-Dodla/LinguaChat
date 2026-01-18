const translationService = require('./src/services/translationService');

async function test() {
    try {
        console.log('Testing translation...');
        const result = await translationService.translate('Hello, how are you?', 'en', 'te');
        console.log('Result:', result);

        console.log('Testing detection...');
        const lang = await translationService.detectLanguage('నమస్కారం');
        console.log('Detected Language:', lang);
    } catch (err) {
        console.error('Test failed:', err);
    }
}

test();
