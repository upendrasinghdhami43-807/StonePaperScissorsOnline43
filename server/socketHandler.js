/**
 * ========================================================
 * SOCKETHANDLER.JS - REAL-TIME GAME ENGINE
 * ========================================================
 * Manages socket connections, delegates matchmaking, and 
 * handles active game rooms.
 */

const matchMaker = require('./matchMaker');
const gameLogic = require('./gameLogic'); // The final piece of our architecture!

// Global memory for ongoing games
// In a massive production app, you would use Redis for this. 
// For our application, an in-memory object works perfectly.
const activeRooms = {};   

module.exports = function setupSocketHandlers(io) {
    io.on('connection', (socket) => {
        console.log(`🔌 New connection: ${socket.id}`);

        /**
         * ==========================================
         * 1. MATCHMAKING SYSTEM
         * ==========================================
         * Delegated to matchMaker.js for clean architecture
         */
        socket.on('find_match', () => {
            matchMaker.handleFindMatch(socket, activeRooms);
        });

        socket.on('cancel_matchmaking', () => {
            matchMaker.handleCancelMatch(socket);
        });

        /**
         * ==========================================
         * 2. GAME ROOM & RECONNECTION SYSTEM
         * ==========================================
         * Users transition from matchmaking.html to game.html.
         * This event catches them when they load the game page
         * and securely places them back into their assigned room.
         */
        socket.on('rejoin_match', ({ roomId }) => {
            const room = activeRooms[roomId];
            
            if (room) {
                socket.join(roomId);
                
                // Assign the player to the first empty slot securely
                if (!room.p1) {
                    room.p1 = socket.id;
                    console.log(`👤 Player 1 joined room: ${roomId}`);
                } else if (!room.p2 && room.p1 !== socket.id) {
                    room.p2 = socket.id;
                    console.log(`👤 Player 2 joined room: ${roomId}`);
                }
            } else {
                // If the room expired or doesn't exist, tell the client
                socket.emit('opponent_disconnected');
            }
        });

        /**
         * ==========================================
         * 3. CORE GAME LOGIC
         * ==========================================
         */
        socket.on('play_move', ({ roomId, move }) => {
            const room = activeRooms[roomId];
            if (!room) return;

            // Identify which player sent the move
            const isPlayer1 = room.p1 === socket.id;
            const isPlayer2 = room.p2 === socket.id;

            // Record the move in the room state
            if (isPlayer1) room.p1Move = move;
            if (isPlayer2) room.p2Move = move;

            // Alert the OTHER player that a move was made (shows the green checkmark)
            socket.to(roomId).emit('opponent_moved');

            // If BOTH players have made their move, evaluate the winner
            if (room.p1Move && room.p2Move) {
                
                // Delegate the calculation to gameLogic.js
                const results = gameLogic.calculateWinner(room.p1Move, room.p2Move);

                // Send specific win/loss/draw results to each player
                io.to(room.p1).emit('game_result', { 
                    result: results.p1Result, 
                    opponentMove: room.p2Move 
                });
                
                io.to(room.p2).emit('game_result', { 
                    result: results.p2Result, 
                    opponentMove: room.p1Move 
                });

                // Reset moves for the next round
                room.p1Move = null;
                room.p2Move = null;
            }
        });

        socket.on('ready_next_round', ({ roomId }) => {
            console.log(`🔄 Room ${roomId} preparing for next round.`);
        });

        /**
         * ==========================================
         * 4. DISCONNECTS & CLEANUP
         * ==========================================
         */
        socket.on('leave_match', ({ roomId }) => {
            socket.to(roomId).emit('opponent_disconnected');
            delete activeRooms[roomId];
            console.log(`🚪 Room closed (Player left manually): ${roomId}`);
        });

        socket.on('disconnect', () => {
            console.log(`🔌 Disconnected: ${socket.id}`);
            
            // 1. Clean up matchmaking queue if they closed the tab while searching
            matchMaker.cleanupQueue(socket.id);

            // 2. Clean up active games if they disconnect mid-match
            for (const [roomId, room] of Object.entries(activeRooms)) {
                if (room.p1 === socket.id || room.p2 === socket.id) {
                    // Tell the other person in the room that their opponent left
                    socket.to(roomId).emit('opponent_disconnected');
                    
                    // Destroy the room to free up memory
                    delete activeRooms[roomId];
                    console.log(`🧨 Room destroyed due to disconnect: ${roomId}`);
                    break;
                }
            }
        });
    });
};