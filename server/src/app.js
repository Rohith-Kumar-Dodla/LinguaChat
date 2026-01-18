const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');

const app = express();

// Connect to MongoDB
// connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files for Audio
app.use('/audio', express.static(path.join(__dirname, '../public/uploads/audio')));

// Routes
app.use('/api', require('./routes/authRoutes'));
app.use('/api', require('./routes/messageRoutes'));

app.get('/', (req, res) => {
    res.send('LinguaChat MVP Backend Running');
});

// Error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send('Something broke!');
});

module.exports = app;
