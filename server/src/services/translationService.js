const https = require('https');

/**
 * Robust free Google Translate service using direct API endpoint.
 * No API key required.
 */
const translationService = {
    /**
     * Translates text from source language to target language.
     * @param {string} text - The text to translate.
     * @param {string} sourceLang - The source language code.
     * @param {string} targetLang - The target language code.
     * @returns {Promise<string>} - The translated text.
     */
    translate: async (text, sourceLang, targetLang) => {
        try {
            // Strip region code if present (e.g., 'te-IN' -> 'te')
            const sl = (sourceLang || 'auto').split('-')[0];
            const tl = (targetLang || 'en').split('-')[0];

            if (sl === tl && sl !== 'auto') return text;

            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;

            return new Promise((resolve, reject) => {
                https.get(url, (res) => {
                    let data = '';
                    res.on('data', (chunk) => data += chunk);
                    res.on('end', () => {
                        try {
                            const parsed = JSON.parse(data);
                            // Google's response format: [[["translated", "original", ...], ...], ...]
                            if (parsed && parsed[0] && parsed[0][0]) {
                                // Join all parts of the translation
                                const translated = parsed[0].map(item => item[0]).join('');
                                resolve(translated);
                            } else {
                                resolve(text);
                            }
                        } catch (e) {
                            console.error('Translation Parse Error:', e);
                            resolve(text);
                        }
                    });
                }).on('error', (err) => {
                    console.error('Translation Request Error:', err);
                    resolve(text);
                });
            });
        } catch (error) {
            console.error('Translation Service Error:', error);
            return text;
        }
    },

    /**
     * Detects language and translates to target language.
     */
    detectAndTranslate: async (text, targetLang) => {
        try {
            const tl = (targetLang || 'en').split('-')[0];
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;

            return new Promise((resolve, reject) => {
                https.get(url, (res) => {
                    let data = '';
                    res.on('data', (chunk) => data += chunk);
                    res.on('end', () => {
                        try {
                            const parsed = JSON.parse(data);
                            const translated = parsed[0].map(item => item[0]).join('');
                            const detected = parsed[2] || 'en';
                            resolve({
                                translatedText: translated,
                                sourceLang: detected
                            });
                        } catch (e) {
                            resolve({ translatedText: text, sourceLang: 'en' });
                        }
                    });
                }).on('error', () => {
                    resolve({ translatedText: text, sourceLang: 'en' });
                });
            });
        } catch (error) {
            return { translatedText: text, sourceLang: 'en' };
        }
    },

    /**
     * Detects language of given text.
     */
    detectLanguage: async (text) => {
        const result = await translationService.detectAndTranslate(text, 'en');
        return result.sourceLang;
    }
};

module.exports = translationService;
