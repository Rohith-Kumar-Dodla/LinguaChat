const fs = require('fs');
const path = require('path');

const USERS_PATH = path.join(__dirname, '../../data/users.json');

const loadUsers = () => {
    try {
        if (fs.existsSync(USERS_PATH)) {
            return JSON.parse(fs.readFileSync(USERS_PATH, 'utf8'));
        }
    } catch (err) {
        console.error('Error loading users:', err);
    }
    return [
        { id: '1', username: 'Rohith', password: 'password123', name: 'Rohith', preferences: { textSendLang: 'en-US', voiceSendLang: 'en-US', listeningLang: 'en-US', subtitleLang: 'en-US' } },
        { id: '2', username: 'Raja', password: 'password123', name: 'Raja', preferences: { textSendLang: 'en-US', voiceSendLang: 'en-US', listeningLang: 'en-US', subtitleLang: 'en-US' } }
    ];
};

const saveUsers = (users) => {
    try {
        fs.writeFileSync(USERS_PATH, JSON.stringify(users, null, 2));
    } catch (err) {
        console.error('Error saving users:', err);
    }
};

const login = async (req, res) => {
    const { username, password } = req.body;
    const users = loadUsers();

    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password);

    if (user) {
        res.json({ success: true, user: { id: user.id, username: user.username, name: user.name, preferences: user.preferences } });
    } else {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
};

const getPreferences = async (req, res) => {
    const { username } = req.params;
    const users = loadUsers();
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());

    if (user) {
        res.json({ preferences: user.preferences });
    } else {
        res.status(404).json({ message: 'User not found' });
    }
};

const updatePreferences = async (req, res) => {
    const { username } = req.params;
    const { preferences } = req.body;
    let users = loadUsers();

    const userIndex = users.findIndex(u => u.username.toLowerCase() === username.toLowerCase());
    if (userIndex !== -1) {
        users[userIndex].preferences = { ...users[userIndex].preferences, ...preferences };
        saveUsers(users);
        res.json({ success: true, preferences: users[userIndex].preferences });
    } else {
        res.status(404).json({ message: 'User not found' });
    }
};

module.exports = { login, getPreferences, updatePreferences };
