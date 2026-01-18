const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

// Configure Multer (for original audio if we decide to upload it, though we stream stt)
// For MVP voice message, we are receiving text mostly, but if we upload blob:
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dest = path.join(__dirname, '../../public/uploads/audio/original');
        if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
        }
        cb(null, dest);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname) || '.webm';
        cb(null, `${uuidv4()}${ext}`);
    }
});
const upload = multer({ storage });

router.get('/unread/:username', messageController.getUnreadCounts);
router.post('/clear', messageController.clearChat);
router.post('/voice-message', upload.single('audio'), messageController.sendVoiceMessage);

module.exports = router;
