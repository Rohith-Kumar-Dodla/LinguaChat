const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.post('/login', authController.login);
router.get('/preferences/:username', authController.getPreferences);
router.put('/preferences/:username', authController.updatePreferences);

module.exports = router;
