/**
 * ========================================================
 * MATCHMAKER.JS - PLAYER PAIRING LOGIC
 * ========================================================
 * Responsibilities:
 * 1. Maintain the queue of players looking for a game.
 * 2. Pair two waiting players together.
 * 3. Generate unique Room IDs.
 * 4. Initialize the room state in the main game logic.
 */

// State: Holds the socket of the single person currently waiting
let waitingPlayer = null;

/**
 * Handles a user requesting to find a match.
 * @param {Object} socket - The socket of the user searching.
 * @param {Object} activeRooms - The global memory object holding all ongoing games.
 */
function handleFindMatch(socket, activeRooms) {
    // Check if someone is already waiting, AND ensure it's not the exact same player
    if (waitingPlayer && waitingPlayer.id !== socket.id) {
        
        // 1. Generate a secure, unique Room ID
        const roomId = `room_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        
        // 2. Initialize the fresh room state in the global activeRooms object
        activeRooms[roomId] = {
            p1: null, // Sockets will claim these spots when they load game.html
            p2: null,
            p1Move: null,
            p2Move: null,
            createdAt: Date.now()
        };

        // 3. Notify BOTH players that a match was found and give them the Room ID
        socket.emit('match_found', { roomId });
        waitingPlayer.emit('match_found', { roomId });

        console.log(`🎮 Match created: [${roomId}] for players ${socket.id} & ${waitingPlayer.id}`);
        
        // 4. Clear the queue so the next person starts a new pair
        waitingPlayer = null;

    } else {
        // Nobody is waiting. Put this user in the queue.
        waitingPlayer = socket;
        console.log(`⏳ Player waiting in queue: ${socket.id}`);
    }
}

/**
 * Handles a user clicking the "Cancel" button on the matchmaking screen.
 * @param {Object} socket - The socket of the user cancelling.
 */
function handleCancelMatch(socket) {
    if (waitingPlayer && waitingPlayer.id === socket.id) {
        waitingPlayer = null;
        console.log(`🚫 Matchmaking cancelled by: ${socket.id}`);
    }
}

/**
 * Cleanup function used when a user totally disconnects (closes tab)
 * to ensure they don't leave a "ghost" in the waiting queue.
 * @param {string} socketId - The ID of the disconnected socket.
 */
function cleanupQueue(socketId) {
    if (waitingPlayer && waitingPlayer.id === socketId) {
        waitingPlayer = null;
        console.log(`🧹 Cleared disconnected user from queue: ${socketId}`);
    }
}

// Export the functions to be used by the main Socket Handler
module.exports = {
    handleFindMatch,
    handleCancelMatch,
    cleanupQueue
};