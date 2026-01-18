const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const translationService = require('../services/translationService');
const ttsService = require('../services/ttsService');

const MESSAGES_PATH = path.join(__dirname, '../../data/messages.json');

const loadMessages = () => {
    try {
        if (fs.existsSync(MESSAGES_PATH)) {
            const data = fs.readFileSync(MESSAGES_PATH, 'utf8');
            return JSON.parse(data || '{"Rohith_Raja": []}');
        }
    } catch (err) {
        console.error('Error loading messages:', err);
    }
    return { "Rohith_Raja": [] };
};

const saveMessages = (messages) => {
    try {
        fs.writeFileSync(MESSAGES_PATH, JSON.stringify(messages, null, 2));
    } catch (err) {
        console.error('Error saving messages:', err);
    }
};

const getUnreadCounts = async (req, res) => {
    const { username } = req.params;
    const messages = loadMessages();
    const chatKey = "Rohith_Raja";

    const otherUser = username === 'Rohith' ? 'Raja' : 'Rohith';
    const count = (messages[chatKey] || []).filter(m => m.to === username && m.from === otherUser && !m.read).length;

    res.json({ [otherUser]: count });
};

const clearChat = async (req, res) => {
    try {
        saveMessages({ "Rohith_Raja": [] });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to clear chat' });
    }
};

const sendVoiceMessage = async (req, res) => {
    try {
        const { from, to, recognizedText, sourceLang, targetLang } = req.body;

        if (!recognizedText) {
            return res.status(400).json({ success: false, message: 'No recognized text provided' });
        }

        console.log(`Voice Pipeline (JSON DB): ${from} -> ${to} (Text: ${recognizedText})`);

        // 2. Translation
        const translatedText = await translationService.translate(recognizedText, sourceLang, targetLang);

        if (!translatedText) {
            return res.status(500).json({ success: false, message: 'Translation failed' });
        }

        // 3. Text-to-Speech (TTS)
        const translatedAudioFilename = `${uuidv4()}.mp3`;
        const translatedAudioPath = path.join(__dirname, '../../public/uploads/audio/translated', translatedAudioFilename);

        // Ensure directory exists
        const translatedDir = path.dirname(translatedAudioPath);
        if (!fs.existsSync(translatedDir)) {
            fs.mkdirSync(translatedDir, { recursive: true });
        }

        await ttsService.textToSpeech(translatedText, targetLang, translatedAudioPath);

        // 4. Message Construction
        const message = {
            id: uuidv4(),
            type: "voice",
            from,
            to,
            originalText: recognizedText,
            translatedText: translatedText,
            translatedAudioUrl: `/audio/translated/${translatedAudioFilename}`,
            sourceLang,
            targetLang,
            timestamp: new Date().toISOString(),
            read: false
        };

        // 5. Storage
        const allMessages = loadMessages();
        const chatKey = "Rohith_Raja";
        if (!allMessages[chatKey]) allMessages[chatKey] = [];
        allMessages[chatKey].push(message);
        saveMessages(allMessages);

        // 6. Real-time Delivery
        const io = req.app.get('io');
        if (io) {
            const { userSocketMap } = require('../sockets/index');
            const receiverSocketId = userSocketMap[to];
            if (receiverSocketId) {
                io.to(receiverSocketId).emit('receive_message', message);
                const unreads = allMessages[chatKey].filter(m => m.to === to && m.from === from && !m.read).length;
                io.to(receiverSocketId).emit('unread_update', { from: from, count: unreads });
            }
        }

        res.json({ success: true, message });
    } catch (error) {
        console.error('Voice message pipeline error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = { getUnreadCounts, clearChat, sendVoiceMessage };
