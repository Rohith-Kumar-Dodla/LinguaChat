const fs = require('fs');
const path = require('path');
const translationService = require('../services/translationService');
const callSocketHandler = require('./callSocket');

const MESSAGES_PATH = path.join(__dirname, '../../data/messages.json');
const userSocketMap = {}; // { username: socketId }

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

module.exports = (io) => {
    io.on('connection', (socket) => {
        console.log('User connected:', socket.id);

        socket.on('register_user', (username) => {
            userSocketMap[username] = socket.id;
            socket.username = username;
            console.log(`User ${username} registered with socket ${socket.id}`);
        });

        // Initialize Call Handlers
        callSocketHandler(io, socket, userSocketMap);

        socket.on('send_message', async (payload) => {
            // Payload: { from, to, text, targetLang, timestamp }
            const { from, to, text, targetLang, timestamp } = payload;

            let translatedText = text;
            let sourceLang = payload.sourceLang || 'en';

            if (text && targetLang) {
                try {
                    if (payload.sourceLang) {
                        translatedText = await translationService.translate(text, payload.sourceLang, targetLang);
                    } else {
                        const result = await translationService.detectAndTranslate(text, targetLang);
                        translatedText = result.translatedText;
                        sourceLang = result.sourceLang;
                    }
                } catch (err) {
                    console.error('Translation pipeline failed:', err);
                }
            }

            const message = {
                from,
                to,
                originalText: text || '',
                translatedText: translatedText,
                sourceLang: sourceLang,
                targetLang: targetLang || 'en',
                timestamp: timestamp || new Date().toISOString(),
                read: false,
                type: 'text'
            };

            const allMessages = loadMessages();
            const chatKey = "Rohith_Raja";

            if (!allMessages[chatKey]) allMessages[chatKey] = [];
            allMessages[chatKey].push(message);
            saveMessages(allMessages);

            // Emit to receiver if online
            const receiverSocketId = userSocketMap[to];
            if (receiverSocketId) {
                io.to(receiverSocketId).emit('receive_message', message);

                // Calculate unread count
                const unreads = allMessages[chatKey].filter(m => m.to === to && m.from === from && !m.read).length;
                io.to(receiverSocketId).emit('unread_update', { from: from, count: unreads });
            }

            // Also emit back to sender to confirm delivery
            socket.emit('message_sent', message);
        });

        socket.on('fetch_messages', () => {
            const allMessages = loadMessages();
            const chatKey = "Rohith_Raja";
            socket.emit('all_messages', allMessages[chatKey] || []);
        });

        socket.on('mark_as_read', (payload) => {
            const { reader, sender } = payload;
            const allMessages = loadMessages();
            const chatKey = "Rohith_Raja";

            let changed = false;
            if (allMessages[chatKey]) {
                allMessages[chatKey] = allMessages[chatKey].map(msg => {
                    if (msg.from === sender && msg.to === reader && !msg.read) {
                        changed = true;
                        return { ...msg, read: true };
                    }
                    return msg;
                });
            }

            if (changed) {
                saveMessages(allMessages);
                // Notify sender that messages were read
                const senderSocketId = userSocketMap[sender];
                if (senderSocketId) {
                    io.to(senderSocketId).emit('messages_read', { by: reader });
                }

                // Notify reader themselves that unread count updated
                socket.emit('unread_update', { from: sender, count: 0 });
            }
        });

        socket.on('disconnect', () => {
            for (const username in userSocketMap) {
                if (userSocketMap[username] === socket.id) {
                    delete userSocketMap[username];
                    console.log(`User ${username} disconnected`);
                    break;
                }
            }
        });
    });

    return { userSocketMap };
};

module.exports.userSocketMap = userSocketMap;
