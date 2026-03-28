/**
 * ========================================================
 * SOCKETHANDLER.JS - REAL-TIME GAME ENGINE
 * ========================================================
 * Manages socket connections, delegates matchmaking, and 
 * handles active game rooms.
 */

const matchMaker = require('./matchMaker');
const gameLogic = require('./gameLogic'); // The final piece of our architecture!
const { randomUUID } = require('crypto');
const { db } = require('../config/firebase');

// Global memory for ongoing games
// In a massive production app, you would use Redis for this. 
// For our application, an in-memory object works perfectly.
const activeRooms = {};   

const VALID_MOVES = new Set(['rock', 'paper', 'scissors']);

function findRoomBySocket(socketId) {
    for (const [roomId, room] of Object.entries(activeRooms)) {
        if (room.players.some((player) => player.socketId === socketId)) {
            return { roomId, room };
        }
    }
    return null;
}

function getRole(room, socketId) {
    const player = room.players.find((p) => p.socketId === socketId);
    return player ? player.role : null;
}

function completionResult(room) {
    const requiredWins = Math.floor(room.config.totalRounds / 2) + 1;

    if (room.scores.host >= requiredWins) {
        return 'host';
    }

    if (room.scores.guest >= requiredWins) {
        return 'guest';
    }

    if (room.round > room.config.totalRounds) {
        if (room.scores.host > room.scores.guest) return 'host';
        if (room.scores.guest > room.scores.host) return 'guest';
        return 'draw';
    }

    return null;
}

async function persistMatchSummary(roomId, room, winnerRole) {
    if (!db) {
        return;
    }

    const payload = {
        roomId,
        status: 'finished',
        winnerRole,
        scores: room.scores,
        totalRounds: room.config.totalRounds,
        roundsPlayed: room.round - 1,
        matchName: room.config.matchName,
        amount: room.config.matchAmount,
        finishedAt: new Date().toISOString(),
        createdAt: room.createdAt
    };

    try {
        await db.collection('matches').doc(roomId).set(payload, { merge: true });
    } catch (error) {
        console.error(`❌ Failed to persist match ${roomId}:`, error.message);
    }
}

function broadcastWaiting(io, roomId) {
    const room = activeRooms[roomId];
    if (!room) return;

    io.to(roomId).emit('waiting_status', {
        roomId,
        playersConnected: room.players.length,
        maxPlayers: 2,
        message: room.players.length < 2 ? 'Waiting for second player...' : 'Both players connected.'
    });
}

function ensurePlayerInRoom(socket, roomId, fallbackRole = 'guest') {
    const room = activeRooms[roomId];
    if (!room) return null;

    const existing = room.players.find((player) => player.socketId === socket.id);
    if (existing) {
        socket.join(roomId);
        return room;
    }

    if (room.players.length >= 2) {
        return null;
    }

    const role = room.players.some((p) => p.role === 'host') ? fallbackRole : 'host';
    room.players.push({ socketId: socket.id, role });
    socket.join(roomId);
    return room;
}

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
         * PRIVATE MATCH FLOW (SETUP + INVITE LINK)
         * ==========================================
         */
        socket.on('create_room', ({ matchName, totalRounds, matchAmount }) => {
            const parsedRounds = Number(totalRounds);
            const rounds = [3, 5, 10].includes(parsedRounds) ? parsedRounds : 3;

            const roomId = randomUUID();
            const createdAt = new Date().toISOString();

            activeRooms[roomId] = {
                roomId,
                status: 'waiting',
                createdAt,
                config: {
                    matchName: String(matchName || 'Match Room').trim() || 'Match Room',
                    totalRounds: rounds,
                    matchAmount: matchAmount === null || matchAmount === undefined ? null : String(matchAmount)
                },
                players: [{ socketId: socket.id, role: 'host' }],
                round: 1,
                scores: {
                    host: 0,
                    guest: 0
                },
                lockedMoves: {
                    host: null,
                    guest: null
                },
                finishedAt: null
            };

            socket.join(roomId);

            socket.emit('room_created', {
                roomId,
                config: activeRooms[roomId].config
            });

            broadcastWaiting(io, roomId);
            console.log(`🧩 Room created: ${roomId} by ${socket.id}`);
        });

        socket.on('join_room', ({ roomId }) => {
            const room = activeRooms[roomId];

            if (!room) {
                socket.emit('room_error', { message: 'Match not found.' });
                return;
            }

            const alreadyInRoom = room.players.find((player) => player.socketId === socket.id);

            if (!alreadyInRoom && room.players.length >= 2) {
                socket.emit('room_error', { message: 'This match is full.' });
                return;
            }

            if (!alreadyInRoom) {
                room.players.push({ socketId: socket.id, role: 'guest' });
            }

            socket.join(roomId);

            socket.emit('room_joined', {
                roomId,
                role: getRole(room, socket.id),
                config: room.config,
                status: room.status,
                scores: room.scores,
                round: room.round
            });

            broadcastWaiting(io, roomId);

            if (room.players.length === 2 && room.status !== 'finished') {
                room.status = 'active';
                io.to(roomId).emit('match_start', {
                    roomId,
                    config: room.config,
                    scores: room.scores,
                    round: room.round
                });
            }
        });

        socket.on('input_move', ({ roomId, move }) => {
            const room = activeRooms[roomId];
            if (!room || room.status !== 'active') return;
            if (!VALID_MOVES.has(move)) return;

            const role = getRole(room, socket.id);
            if (!role) return;

            room.lockedMoves[role] = move;

            socket.to(roomId).emit('opponent_locked');

            const hostMove = room.lockedMoves.host;
            const guestMove = room.lockedMoves.guest;

            if (!hostMove || !guestMove) {
                return;
            }

            const roundOutcome = gameLogic.calculateWinner(hostMove, guestMove);

            if (roundOutcome.p1Result === 'win') {
                room.scores.host += 1;
            } else if (roundOutcome.p2Result === 'win') {
                room.scores.guest += 1;
            }

            io.to(roomId).emit('round_result', {
                roomId,
                round: room.round,
                moves: {
                    host: hostMove,
                    guest: guestMove
                },
                outcome: {
                    host: roundOutcome.p1Result,
                    guest: roundOutcome.p2Result
                },
                scores: room.scores
            });

            room.lockedMoves.host = null;
            room.lockedMoves.guest = null;
            room.round += 1;

            const winnerRole = completionResult(room);
            if (!winnerRole) {
                return;
            }

            room.status = 'finished';
            room.finishedAt = new Date().toISOString();

            const summary = {
                roomId,
                winnerRole,
                scores: room.scores,
                roundsPlayed: room.round - 1,
                totalRounds: room.config.totalRounds,
                matchName: room.config.matchName,
                matchAmount: room.config.matchAmount
            };

            io.to(roomId).emit('match_summary', summary);
            persistMatchSummary(roomId, room, winnerRole);
        });

        socket.on('rematch', ({ roomId }) => {
            const room = activeRooms[roomId];
            if (!room) return;

            room.status = 'active';
            room.round = 1;
            room.scores.host = 0;
            room.scores.guest = 0;
            room.lockedMoves.host = null;
            room.lockedMoves.guest = null;
            room.finishedAt = null;

            io.to(roomId).emit('match_start', {
                roomId,
                config: room.config,
                scores: room.scores,
                round: room.round,
                rematch: true
            });
        });

        socket.on('leave_room', ({ roomId }) => {
            const room = activeRooms[roomId];
            if (!room) return;

            socket.leave(roomId);
            io.to(roomId).emit('opponent_disconnected');
            delete activeRooms[roomId];
            console.log(`🚪 Private room closed: ${roomId}`);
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
            
            if (room && room.p1 !== undefined) {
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
            if (!room || room.p1 === undefined) return;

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
            const room = activeRooms[roomId];
            if (!room || room.p1 === undefined) return;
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
                if (room.p1 !== undefined && (room.p1 === socket.id || room.p2 === socket.id)) {
                    // Tell the other person in the room that their opponent left
                    socket.to(roomId).emit('opponent_disconnected');
                    
                    // Destroy the room to free up memory
                    delete activeRooms[roomId];
                    console.log(`🧨 Room destroyed due to disconnect: ${roomId}`);
                    break;
                }

                if (room.players && room.players.some((player) => player.socketId === socket.id)) {
                    room.players = room.players.filter((player) => player.socketId !== socket.id);

                    if (room.players.length === 0) {
                        delete activeRooms[roomId];
                        console.log(`🧨 Private room destroyed (all players left): ${roomId}`);
                    } else {
                        if (room.status !== 'finished') {
                            room.status = 'waiting';
                        }
                        broadcastWaiting(io, roomId);
                        console.log(`⚠️ Private room player disconnected. Waiting for reconnect: ${roomId}`);
                    }
                    break;
                }
            }
        });
    });
};