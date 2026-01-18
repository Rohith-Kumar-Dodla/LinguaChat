const googleTTS = require('google-tts-api');
const fs = require('fs');
const path = require('path');
const https = require('https');

/**
 * Text-to-Speech service abstraction.
 */
const ttsService = {
    /**
     * Converts text to speech and saves it to a file.
     * @param {string} text - The text to convert.
     * @param {string} lang - The language code.
     * @param {string} outputPath - Where to save the audio file.
     * @returns {Promise<string>} - The public URL of the audio file.
     */
    textToSpeech: async (text, lang, outputPath) => {
        try {
            const cleanText = text.substring(0, 200);
            const l = (lang || 'en').split('-')[0];
            console.log(`Processing TTS for: "${cleanText}" in ${l}`);

            const url = await googleTTS(cleanText, l, 1);

            const file = fs.createWriteStream(outputPath);
            return new Promise((resolve, reject) => {
                https.get(url, (response) => {
                    if (response.statusCode !== 200) {
                        return reject(new Error(`Google TTS status: ${response.statusCode}`));
                    }
                    response.pipe(file);
                    file.on('finish', () => {
                        file.close();
                        resolve(outputPath);
                    });
                }).on('error', (err) => {
                    fs.unlink(outputPath, () => { });
                    reject(err);
                });
            });
        } catch (error) {
            console.error('TTS Error:', error);
            throw new Error('TTS processing failed');
        }
    },

    getAudioUrl: async (text, lang) => {
        try {
            const cleanText = text.substring(0, 200);
            const l = (lang || 'en').split('-')[0];
            return await googleTTS(cleanText, l, 1);
        } catch (e) {
            console.error("Error generating TTS URL", e);
            return null;
        }
    },

    getAudioBase64: async (text, lang) => {
        try {
            if (!text) return null;

            const cleanText = text.substring(0, 200);
            const l = (lang || 'en').split('-')[0];

            console.log(`[TTS] Generating Base64 for: "${cleanText}" in ${l}`);

            // Alternative URL formulation to be extra safe
            const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(cleanText)}&tl=${l}&client=tw-ob&ttsspeed=1`;

            return new Promise((resolve, reject) => {
                https.get(url, (res) => {
                    if (res.statusCode !== 200) {
                        return reject(new Error(`Google TTS status ${res.statusCode}`));
                    }
                    const chunks = [];
                    res.on('data', (chunk) => chunks.push(chunk));
                    res.on('end', () => {
                        const buffer = Buffer.concat(chunks);
                        resolve(buffer.toString('base64'));
                    });
                }).on('error', (err) => {
                    reject(err);
                });
            });
        } catch (e) {
            console.error("Error generating TTS Base64:", e);
            return null;
        }
    }
};

module.exports = ttsService;
