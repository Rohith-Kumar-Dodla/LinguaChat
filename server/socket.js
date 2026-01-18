const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, 'data', 'messages.json');
const userSocketMap = {}; // { username: socketId }

const callSocketHandler = require('./services/callSocketHandler');


const loadMessages = () => {
    try {
        const data = fs.readFileSync(DATA_PATH, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return { "Rohith_Raja": [] };
    }
};

const saveMessages = (messages) => {
    try {
        fs.writeFileSync(DATA_PATH, JSON.stringify(messages, null, 2));
    } catch (err) {
        console.error("Error saving messages:", err);
    }
};

const translationService = require('./services/translationService');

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

            // Phase-2: Backend handles detection and translation based on user selection
            let translatedText = text;
            let sourceLang = payload.sourceLang || 'en'; // Default or user-provided

            if (text && targetLang) {
                try {
                    if (payload.sourceLang) {
                        // If user explicitly selected a source language (e.g., from unified dropdown)
                        translatedText = await translationService.translate(text, payload.sourceLang, targetLang);
                    } else {
                        // Auto-detect if not specified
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
                read: false
            };

            const messages = loadMessages();
            const chatKey = "Rohith_Raja"; // Fixed for Phase-2

            if (!messages[chatKey]) {
                messages[chatKey] = [];
            }

            messages[chatKey].push(message);
            saveMessages(messages);

            // Emit to receiver if online
            const receiverSocketId = userSocketMap[to];
            if (receiverSocketId) {
                io.to(receiverSocketId).emit('receive_message', message);

                // Calculate unread count for the receiver
                const unreads = messages[chatKey].filter(m => m.to === to && !m.read).length;
                io.to(receiverSocketId).emit('unread_update', { from: from, count: unreads });
            }

            // Also emit back to sender to confirm delivery
            socket.emit('message_sent', message);
        });

        socket.on('fetch_messages', () => {
            const messages = loadMessages();
            const chatKey = "Rohith_Raja";
            socket.emit('all_messages', messages[chatKey] || []);
        });

        socket.on('mark_as_read', (payload) => {
            // Payload: { reader, sender }
            const { reader, sender } = payload;
            const messages = loadMessages();
            const chatKey = "Rohith_Raja";

            let changed = false;
            if (messages[chatKey]) {
                messages[chatKey] = messages[chatKey].map(msg => {
                    if (msg.from === sender && msg.to === reader && !msg.read) {
                        changed = true;
                        return { ...msg, read: true };
                    }
                    return msg;
                });
            }

            if (changed) {
                saveMessages(messages);
                // Notify sender that messages were read
                const senderSocketId = userSocketMap[sender];
                if (senderSocketId) {
                    io.to(senderSocketId).emit('messages_read', { by: reader });
                }

                // Notify reader themselves that unread count is updated (to 0)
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
