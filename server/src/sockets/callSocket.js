const translationService = require('../services/translationService');
const ttsService = require('../services/ttsService');
const sttService = require('../services/sttService');

// Internal state to track active calls and user preferences
// Format: { [username]: { inCallWith: 'otherUser', listeningLang: 'en' } }
const activeCalls = {};

module.exports = (io, socket, userSocketMap) => {
    // 1. Call Signaling
    socket.on('call:start', (payload) => {
        const { from, to, listeningLang, callType } = payload;
        const receiverSocketId = userSocketMap[to];

        console.log(`Call start request: ${from} -> ${to} (type: ${callType}, listens in ${listeningLang})`);
        console.log(`Current Registered Users:`, Object.keys(userSocketMap));
        console.log(`Target Socket:`, receiverSocketId);

        // Register caller state
        activeCalls[from] = { inCallWith: to, listeningLang: listeningLang || 'en', callType };

        if (receiverSocketId) {
            io.to(receiverSocketId).emit('call:incoming', { from, listeningLang, callType }); // Notify receiver
        } else {
            socket.emit('call:error', { message: 'User not online' });
        }
    });

    socket.on('call:accept', (payload) => {
        const { from, to, listeningLang } = payload; // 'from' is the one accepting (Receiver)
        console.log(`[Call:Accept] ${from} accepted ${to} (Listening: ${listeningLang})`);

        activeCalls[from] = { inCallWith: to, listeningLang: listeningLang || 'en' };

        // Update caller's partner info if needed
        if (activeCalls[to]) {
            activeCalls[to].inCallWith = from;
        }

        const callerSocketId = userSocketMap[to];
        if (callerSocketId) {
            io.to(callerSocketId).emit('call:accepted', { from });
        }
    });

    socket.on('call:reject', (payload) => {
        const { from, to } = payload;
        const callerSocketId = userSocketMap[to];

        // Cleanup if any state was set
        delete activeCalls[from];
        delete activeCalls[to];

        if (callerSocketId) {
            io.to(callerSocketId).emit('call:rejected', { from });
        }
    });

    socket.on('call:end', (payload) => {
        const { from, to } = payload;
        const partnerSocketId = userSocketMap[to];

        console.log(`Call ended by ${from}`);

        // Cleanup
        delete activeCalls[from];
        delete activeCalls[to];

        if (partnerSocketId) {
            io.to(partnerSocketId).emit('call:ended', { from });
        }
    });

    // 2. WebRTC Signaling (Relay)
    socket.on('webrtc:offer', (payload) => {
        const { to, offer } = payload;
        const receiverSocketId = userSocketMap[to];
        if (receiverSocketId) {
            io.to(receiverSocketId).emit('webrtc:offer', { from: socket.username, offer });
        }
    });

    socket.on('webrtc:answer', (payload) => {
        const { to, answer } = payload;
        const receiverSocketId = userSocketMap[to];
        if (receiverSocketId) {
            io.to(receiverSocketId).emit('webrtc:answer', { from: socket.username, answer });
        }
    });

    socket.on('webrtc:ice-candidate', (payload) => {
        const { to, candidate } = payload;
        const receiverSocketId = userSocketMap[to];
        if (receiverSocketId) {
            io.to(receiverSocketId).emit('webrtc:ice-candidate', { from: socket.username, candidate });
        }
    });

    // 3. Audio/Text Pipeline
    socket.on('audio:text', async (payload) => {
        const { from, to, text, sourceLang, targetLang: payloadTargetLang } = payload;
        if (!text || text.trim().length === 0) return;

        console.log(`[Call:STT] Received text from ${from}: "${text}" [${sourceLang}] -> Target: ${payloadTargetLang}`);

        // Priority: 1. Payload Target, 2. Server State, 3. Default 'en'
        const receiverState = activeCalls[to];
        const targetLang = payloadTargetLang || (receiverState && receiverState.listeningLang) || 'en';

        console.log(`[Call:Pipeline] Using Target Language: ${targetLang} (Source: ${sourceLang})`);

        try {
            const translatedText = await translationService.translate(text, sourceLang, targetLang);
            console.log(`[Call:Pipeline] Translated: "${translatedText}"`);

            const audioBase64 = await ttsService.getAudioBase64(translatedText, targetLang);
            if (!audioBase64) {
                console.error(`[Call:Pipeline] TTS FAILED`);
            }

            const receiverSocketId = userSocketMap[to];
            if (receiverSocketId) {
                console.log(`[Call:Pipeline] Emitting audio:translated to ${to}`);
                io.to(receiverSocketId).emit('audio:translated', {
                    from,
                    originalText: text,
                    translatedText: translatedText,
                    sourceLang: sourceLang,
                    targetLang: targetLang,
                    audioBase64: audioBase64
                });
            } else {
                console.warn(`[Call:Pipeline] Receiver socket for ${to} not found`);
            }
        } catch (err) {
            console.error('[Call:PipelineError]', err);
        }
    });

    socket.on('audio:chunk', async (payload) => {
        // DEMO MODE: Audio chunks (for Whisper) are disabled.
        // We rely on 'audio:text' from Browser STT.
        console.warn("[Call:AudioChunk] Ignored in DEMO MODE. Browser STT should be used instead.");

        /*
        const { chunk, from } = payload;
        // ... (Original Whisper Logic commented out) ...
        */
    });

    socket.on('language:update', (payload) => {
        const { username, listeningLang } = payload;
        console.log(`[Call:LangUpdate] ${username} -> ${listeningLang}`);

        if (!activeCalls[username]) {
            activeCalls[username] = { listeningLang };
        } else {
            activeCalls[username].listeningLang = listeningLang;
        }

        // Relay to partner
        const partner = activeCalls[username].inCallWith;
        if (partner) {
            const partnerSocketId = userSocketMap[partner];
            if (partnerSocketId) {
                io.to(partnerSocketId).emit('language:sync', {
                    from: username,
                    listeningLang: listeningLang
                });
            }
        }
    });
};
