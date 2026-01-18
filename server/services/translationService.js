const translate = require('google-translate-api-x');

/**
 * Translation service abstraction as per Phase-2 requirements.
 */
const translationService = {
    /**
     * Detects the language of the given text.
     * @param {string} text - The text to detect language for.
     * @returns {Promise<string>} - The detected language code (e.g., 'en', 'te').
     */
    detectLanguage: async (text) => {
        try {
            const res = await translate(text, { to: 'en' }); // to is required but we only care about detected source
            return res.from.language.iso;
        } catch (error) {
            console.error('Detection error:', error);
            return 'en'; // Default fallback
        }
    },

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
            const source = (sourceLang || 'en').split('-')[0];
            const target = (targetLang || 'en').split('-')[0];

            // If source and target are the same, return original text
            if (source === target) return text;

            const res = await translate(text, {
                from: source,
                to: target,
                forceTo: true,
                forceFrom: true,
                rejectOnPartialFail: false,
                forceBatch: false
            });
            return res.text;
        } catch (error) {
            console.error('Translation error:', error);
            return text; // Fallback to original
        }
    },

    /**
     * Helper to perform both detection and translation in one go (optional but useful)
     */
    detectAndTranslate: async (text, targetLang) => {
        try {
            const res = await translate(text, { to: targetLang });
            return {
                translatedText: res.text,
                sourceLang: res.from.language.iso
            };
        } catch (error) {
            console.error('Detect and Translate error:', error);
            return {
                translatedText: text,
                sourceLang: 'en'
            };
        }
    }
};

module.exports = translationService;
