import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:5000';

let socket;

export const initiateSocketConnection = (userName) => {
    if (socket && socket.connected) return socket;
    socket = io(SOCKET_URL);
    console.log(`Socket connecting...`);

    socket.on('connect', () => {
        console.log('Socket connected!');
        if (userName) socket.emit('register_user', userName);
    });

    return socket;
};

export const disconnectSocket = () => {
    console.log('Disconnecting socket...');
    if (socket) socket.disconnect();
};

export const subscribeToMessages = (cb) => {
    if (!socket) return;
    socket.on('receive_message', msg => {
        cb(null, msg);
    });
};

export const subscribeToUnread = (cb) => {
    if (!socket) return;
    socket.on('unread_update', data => {
        cb(null, data);
    });
};

export const subscribeToReadStatus = (cb) => {
    if (!socket) return;
    socket.on('messages_read', data => {
        cb(null, data);
    });
};

export const sendMessage = (message) => {
    if (socket) socket.emit('send_message', message);
};

export const fetchMessages = () => {
    if (socket) socket.emit('fetch_messages');
};

export const markAsRead = (reader, sender) => {
    if (socket) socket.emit('mark_as_read', { reader, sender });
};

export const getSocket = () => socket;

// Call Signaling
export const startCall = (payload) => {
    if (socket) socket.emit('call:start', payload);
};

export const acceptCall = (payload) => {
    if (socket) socket.emit('call:accept', payload);
};

export const rejectCall = (payload) => {
    if (socket) socket.emit('call:reject', payload);
};

export const endCall = (payload) => {
    if (socket) socket.emit('call:end', payload);
};

export const sendAudioText = (payload) => {
    if (socket) socket.emit('audio:text', payload);
};

export const sendAudioChunk = (payload) => {
    // payload: { to, chunk: Blob/Buffer, sourceLang }
    if (socket) socket.emit('audio:chunk', payload);
};

export const updateListeningLang = (payload) => {
    if (socket) socket.emit('language:update', payload);
};

export const sendWebrtcOffer = (payload) => { // { to, offer }
    if (socket) socket.emit('webrtc:offer', payload);
};

export const sendWebrtcAnswer = (payload) => { // { to, answer }
    if (socket) socket.emit('webrtc:answer', payload);
};

export const sendIceCandidate = (payload) => { // { to, candidate }
    if (socket) socket.emit('webrtc:ice-candidate', payload);
};

// Call Subscriptions
export const subscribeToCallEvents = (callbacks) => {
    if (!socket) return;

    const { onIncoming, onAccepted, onRejected, onEnded, onAudioTranslated, onWebrtcOffer, onWebrtcAnswer, onIceCandidate, onLanguageSynced } = callbacks;

    if (onIncoming) {
        socket.off('call:incoming');
        socket.on('call:incoming', (data) => {
            console.log('Socket: call:incoming received', data);
            onIncoming(data);
        });
    }
    if (onLanguageSynced) {
        socket.off('language:sync');
        socket.on('language:sync', (data) => {
            console.log('Socket: language:sync received', data);
            onLanguageSynced(data);
        });
    }
    if (onAccepted) {
        socket.off('call:accepted');
        socket.on('call:accepted', onAccepted);
    }
    if (onRejected) {
        socket.off('call:rejected');
        socket.on('call:rejected', onRejected);
    }
    if (onEnded) {
        socket.off('call:ended');
        socket.on('call:ended', onEnded);
    }
    if (onAudioTranslated) {
        socket.off('audio:translated');
        socket.on('audio:translated', (data) => {
            console.log('Socket: audio:translated received!', data.translatedText);
            onAudioTranslated(data);
        });
    }
    if (onWebrtcOffer) {
        socket.off('webrtc:offer');
        socket.on('webrtc:offer', onWebrtcOffer);
    }
    if (onWebrtcAnswer) {
        socket.off('webrtc:answer');
        socket.on('webrtc:answer', onWebrtcAnswer);
    }
    if (onIceCandidate) {
        socket.off('webrtc:ice-candidate');
        socket.on('webrtc:ice-candidate', onIceCandidate);
    }
};

export const unsubscribeFromCallEvents = () => {
    if (!socket) return;
    // We only clear events if we are really done with the whole call system.
    // In Chat.jsx we should be careful not to kill active CallOverlay listeners.
    console.log('Socket: unsubscribeFromCallEvents called');
};

export const clearAllCallListeners = () => {
    if (!socket) return;
    socket.off('call:incoming');
    socket.off('call:accepted');
    socket.off('call:rejected');
    socket.off('call:ended');
    socket.off('audio:translated');
    socket.off('webrtc:offer');
    socket.off('webrtc:answer');
    socket.off('webrtc:ice-candidate');
};

