const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    from: { type: String, required: true },
    to: { type: String, required: true },
    type: { type: String, enum: ['text', 'voice'], default: 'text' },
    originalText: { type: String },
    translatedText: { type: String },
    translatedAudioUrl: { type: String },
    sourceLang: { type: String },
    targetLang: { type: String },
    timestamp: { type: Date, default: Date.now },
    read: { type: Boolean, default: false }
});

module.exports = mongoose.model('Message', MessageSchema);
