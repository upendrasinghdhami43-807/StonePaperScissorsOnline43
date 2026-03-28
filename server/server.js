/**
 * ========================================================
 * SERVER.JS - MAIN BACKEND ENTRY POINT
 * ========================================================
 * Responsibilities:
 * 1. Initialize Express.js and the HTTP server.
 * 2. Serve static frontend files from the /public directory.
 * 3. Initialize Socket.io for real-time multiplayer.
 * 4. Delegate socket event handling to socketHandler.js.
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
require('dotenv').config();

// Import our custom socket logic handler
const setupSocketHandlers = require('./socketHandler');

// --- 1. INITIALIZE APP & SERVER ---
const app = express();
const server = http.createServer(app);

// --- 2. CONFIGURE SOCKET.IO ---
const io = new Server(server, {
    cors: {
        origin: "*", // Allow all origins (useful if deploying frontend/backend separately)
        methods: ["GET", "POST"]
    }
});

// --- 3. MIDDLEWARE (SERVE STATIC FILES) ---
// This tells Express to serve your index.html, CSS, and JS files
const publicPath = path.join(__dirname, '../public');
app.use(express.static(publicPath));

// Direct invite links should open the setup/join experience.
app.get('/match/:roomId', (req, res) => {
    res.sendFile(path.join(publicPath, 'matchmaking.html'));
});

// Express 5 no longer accepts "*" in app.get, so use a terminal middleware fallback.
app.use((req, res) => {
    res.sendFile(path.join(publicPath, 'index.html'));
});

// --- 4. DELEGATE SOCKET LOGIC ---
// Pass the 'io' instance to our dedicated handler file to keep this file clean.
setupSocketHandlers(io);

// --- 5. START THE SERVER ---
const PORT = process.env.PORT || 3000;

server.on('error', (error) => {
    if (error && error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Stop the existing process or run with a different PORT.`);
        process.exit(1);
    }

    throw error;
});

server.listen(PORT, () => {
    console.log(`\n=========================================`);
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`📁 Serving static files from: ${publicPath}`);
    console.log(`🕹️  Ready for real-time multiplayer connections`);
    console.log(`=========================================\n`);
});