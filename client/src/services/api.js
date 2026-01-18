const API_URL = 'http://localhost:5000/api';

export const loginUser = async (username, password) => {
    const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
    });
    return response.json();
};

export const fetchPreferences = async (username) => {
    const response = await fetch(`${API_URL}/preferences/${username}`);
    return response.json();
};

export const savePreferences = async (username, preferences) => {
    const response = await fetch(`${API_URL}/preferences/${username}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
    });
    return response.json();
};

export const clearChatMessages = async (user1, user2) => {
    const response = await fetch(`${API_URL}/clear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user1, user2 }),
    });
    return response.json();
};

export const sendVoiceMessageApi = async (payload) => {
    const response = await fetch(`${API_URL}/voice-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return response.json();
};
