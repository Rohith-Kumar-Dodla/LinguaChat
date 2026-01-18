const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true }, // Simple auth
    preferences: {
        textSendLang: { type: String, default: 'en' }, // Language they type in (actually auto-detect is better, but this is forced override)
        voiceSendLang: { type: String, default: 'en' }, // Language they speak
        listeningLang: { type: String, default: 'en' }, // Language they want to hear/read
        subtitleLang: { type: String, default: 'en' }   // Language for subtitles
    }
});

module.exports = mongoose.model('User', UserSchema);
