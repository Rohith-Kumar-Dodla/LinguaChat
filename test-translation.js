const translationService = require('./server/services/translationService');

async function test() {
    console.log('Testing Telugu (transliterated) to English...');
    const res1 = await translationService.detectAndTranslate('ala unnavu', 'en');
    console.log('Result 1:', res1);

    console.log('Testing English to Telugu...');
    const res2 = await translationService.detectAndTranslate('hi how are you', 'te');
    console.log('Result 2:', res2);
}

test();
