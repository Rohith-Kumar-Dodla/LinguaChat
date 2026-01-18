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
            console.log(`Processing TTS for: "${text}" in ${lang}`);

            // google-tts-api returns a URL to the audio file
            // max 200 characters per request for the free version
            const url = googleTTS.getAudioUrl(text.substring(0, 200), {
                lang: lang.split('-')[0], // Ensure stripped
                slow: false,
                host: 'https://translate.google.com',
            });

            // Download the file to outputPath
            const file = fs.createWriteStream(outputPath);
            return new Promise((resolve, reject) => {
                https.get(url, (response) => {
                    response.pipe(file);
                    file.on('finish', () => {
                        file.close();
                        resolve(outputPath);
                    });
                }).on('error', (err) => {
                    fs.unlink(outputPath, () => { }); // Delete the file on error
                    reject(err);
                });
            });
        } catch (error) {
            console.error('TTS Error:', error);
            throw new Error('TTS processing failed');
        }
    },

    /**
     * Helper to get direct Audio URL (no download)
     */
    getAudioUrl: (text, lang) => {
        try {
            return googleTTS.getAudioUrl(text.substring(0, 200), {
                lang: lang.split('-')[0],
                slow: false,
                host: 'https://translate.google.com',
            });
        } catch (e) {
            console.error("Error generating TTS URL", e);
            return null;
        }
    },

    /**
     * Get audio as Base64 string (avoids CORS)
     */
    getAudioBase64: async (text, lang) => {
        try {
            const url = googleTTS.getAudioBase64(text.substring(0, 200), {
                lang: lang.split('-')[0],
                slow: false,
                host: 'https://translate.google.com',
            });
            return url; // This returns a promise resolving to base64 string
        } catch (e) {
            console.error("Error generating TTS Base64", e);
            return null;
        }
    }
};

module.exports = ttsService;
