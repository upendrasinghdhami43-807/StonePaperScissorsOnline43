/**
 * ========================================================
 * SOCKET.JS - WEBSOCKET CONNECTION MANAGER
 * ========================================================
 * Initializes and exports a single Socket.io instance to be 
 * shared across the frontend modules.
 * * Note: This relies on the global 'io' object provided by 
 * <script src="/socket.io/socket.io.js"> in your HTML files.
 */

// Initialize the socket connection to the current host
const socket = io();

// --- GLOBAL CONNECTION LISTENERS (For Debugging & Status) ---

socket.on('connect', () => {
    console.log(`🟢 [Socket.io] Connected to server! ID: ${socket.id}`);
});

socket.on('disconnect', (reason) => {
    console.warn(`🔴 [Socket.io] Disconnected from server. Reason: ${reason}`);
    
    // Optional: If the server crashes or user loses internet, you could 
    // trigger a UI alert here, e.g., showing a "Reconnecting..." banner.
    if (reason === 'io server disconnect') {
        // The disconnection was initiated by the server, you need to reconnect manually
        socket.connect();
    }
});

socket.on('connect_error', (error) => {
    console.error('⚠️ [Socket.io] Connection Error:', error.message);
});

// Export the single instance so files like online.js can import it
export default socket;