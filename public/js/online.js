
/**
 * ========================================================
 * ONLINE.JS - MULTIPLAYER SOCKET LOGIC
 * ========================================================
 * Handles both the Matchmaking Screen and the Online Game Screen.
 * Automatically detects which page the user is on.
 */

import {
    playSound,
    playBackgroundMusic,
    playWinSound,
    showNotification,
    setupMusicSelector,
    stopBackgroundMusic,
    getMatchConfig,
    addGameHistory
} from './app.js';

// Import the shared socket instance
import socket from './socket.js';

const CURRENT_MODE = localStorage.getItem('sps_mode');

function getRoomId() {
    const fromSession = sessionStorage.getItem('sps_room_id');
    if (fromSession) return fromSession;

    const params = new URLSearchParams(window.location.search);
    return params.get('room') || params.get('roomId');
}

// --- STATE MANAGEMENT ---
const GameState = {
    p1Score: 0,
    p2Score: 0,
    round: 1,
    currentGame: 1,
    totalMatches: 5,
    matchName: 'Quick Match',
    isWaitingForServer: false,
    roomId: getRoomId(),
    gameFinished: false,
    historySaved: false,
    playerName: ''
};

// --- ICONS MAPPING ---
const moveIcons = {
    rock: '<i class="fa-regular fa-hand-back-fist text-neon-blue"></i>',
    paper: '<i class="fa-regular fa-hand text-neon-yellow"></i>',
    scissors: '<i class="fa-regular fa-hand-scissors text-neon-red"></i>',
    ready: '<i class="fa-solid fa-check-circle text-neon-green pop-in"></i>'
};

// --- PAGE DETECTION ---
// We check the DOM to see which logic to run
const isMatchmakingPage = document.getElementById('match-status-text') !== null;
const isGamePage = document.getElementById('p1-move-display') !== null && (CURRENT_MODE === 'online' || CURRENT_MODE === 'match');

document.addEventListener('DOMContentLoaded', () => {
    if (isMatchmakingPage && CURRENT_MODE === 'online') {
        initMatchmaking();
    } else if (isGamePage) {
        if (CURRENT_MODE === 'match') {
            initPrivateMatchGame();
        } else {
            initOnlineGame();
        }
    }
});

/**
 * ========================================================
 * 1. MATCHMAKING SCREEN LOGIC
 * ========================================================
 */
function initMatchmaking() {
    const timeElapsedEl = document.getElementById('time-elapsed');
    const btnCancel = document.getElementById('btn-cancel-match');
    const statusText = document.getElementById('match-status-text');
    
    let secondsElapsed = 0;
    let timerInterval = setInterval(() => {
        secondsElapsed++;
        const mins = Math.floor(secondsElapsed / 60);
        const secs = secondsElapsed % 60;
        timeElapsedEl.innerText = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }, 1000);

    // 1. Tell server we want a match
    socket.emit('find_match');

    // 2. Listen for match success
    socket.on('match_found', (data) => {
        clearInterval(timerInterval);
        statusText.innerText = "Opponent Found! Loading Match...";
        statusText.classList.remove('pulsing-text');
        statusText.style.color = "var(--neon-green)";
        playSound('win');
        
        // Save the room ID to sessionStorage so we can rejoin after page load
        sessionStorage.setItem('sps_room_id', data.roomId);
        
        // Redirect to game board
        setTimeout(() => {
            window.location.href = 'game.html';
        }, 1500);
    });

    // 3. Handle Cancel
    btnCancel.addEventListener('click', () => {
        playSound('click');
        socket.emit('cancel_matchmaking');
        window.location.href = 'index.html';
    });
}

/**
 * ========================================================
 * 2. ONLINE GAME SCREEN LOGIC
 * ========================================================
 */
function initOnlineGame() {
    const elements = {
        p1Score: document.getElementById('p1-score'),
        p2Score: document.getElementById('p2-score'),
        p1Move: document.getElementById('p1-move-display'),
        p2Move: document.getElementById('p2-move-display'),
        roundCounter: document.getElementById('round-counter'),
        resultOverlay: document.getElementById('result-overlay'),
        roundResultText: document.getElementById('round-result-text'),
        roundResultSubtext: document.getElementById('round-result-subtext'),
        btnNextRound: document.getElementById('btn-next-round'),
        btnQuit: document.getElementById('btn-quit-match'),
        moveButtons: document.querySelectorAll('.move-btn'),
        instructionText: document.getElementById('instruction-text')
    };

    // Start Background Music
    playBackgroundMusic();

    // Setup Music Selector
    setupMusicSelector();

    applyMatchConfig(elements);

    // Update UI Badges
    document.getElementById('game-mode-badge').innerHTML = "🟢 Online Match";
    document.getElementById('p2-name').innerText = "Opponent";

    // 1. Rejoin the specific match room using the ID saved during matchmaking
    if (GameState.roomId) {
        socket.emit('rejoin_match', { roomId: GameState.roomId });
    } else {
        // Fallback if they navigated here directly without matchmaking
        alert("Match connection lost. Returning to menu.");
        window.location.href = 'index.html';
    }

    // 2. Handle Move Selection (Clicking Rock/Paper/Scissors)
    elements.moveButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (GameState.isWaitingForServer) return; // Prevent spam clicking

            const selectedMove = e.currentTarget.getAttribute('data-move');
            GameState.isWaitingForServer = true;
            playSound('click');

            // Update local UI immediately
            elements.p1Move.innerHTML = moveIcons[selectedMove];
            elements.p1Move.classList.add('pop-in');
            elements.instructionText.innerText = "Waiting for opponent...";

            // Send move to server
            socket.emit('play_move', { roomId: GameState.roomId, move: selectedMove });
        });
    });

    // 3. Listen for Opponent Move Status (Optional UX: Let player know opponent picked)
    socket.on('opponent_moved', () => {
        elements.p2Move.innerHTML = moveIcons.ready; // Show a checkmark
    });

    // 4. Listen for Final Round Result
    socket.on('game_result', (data) => {
        // data expects: { result: 'win'|'lose'|'draw', opponentMove: 'rock' }
        
        // Reveal opponent's move
        elements.p2Move.innerHTML = moveIcons[data.opponentMove];
        elements.p2Move.classList.add('pop-in');

        // Wait a split second for dramatic effect, then show overlay
        setTimeout(() => {
            showResultOverlay(data.result, data.opponentMove, elements);
        }, 500);
    });

    // 5. Handle Opponent Disconnects
    socket.on('opponent_disconnected', () => {
        alert("Your opponent disconnected from the match. You win by default!");
        sessionStorage.removeItem('sps_room_id');
        window.location.href = 'index.html';
    });

    // 6. Handle "Next Round" (Rematch)
    elements.btnNextRound.addEventListener('click', () => {
        playSound('click');

        if (GameState.gameFinished) {
            GameState.gameFinished = false;
            GameState.historySaved = false;
            GameState.p1Score = 0;
            GameState.p2Score = 0;
            GameState.currentGame = 1;
            elements.p1Score.innerText = '0';
            elements.p2Score.innerText = '0';
            elements.btnNextRound.innerText = 'Next Game';
        }

        elements.resultOverlay.classList.add('hidden');
        resetBoardUI(elements);
        
        // Tell server we are ready for next round
        socket.emit('ready_next_round', { roomId: GameState.roomId });
    });

    elements.btnQuit.addEventListener('click', () => {
        playSound('click');
        stopBackgroundMusic();
        socket.emit('leave_match', { roomId: GameState.roomId });
        sessionStorage.removeItem('sps_room_id');
        window.location.href = 'index.html';
    });
}

/**
 * ========================================================
 * UI HELPER FUNCTIONS
 * ========================================================
 */
function showResultOverlay(result, opponentMove, elements) {
    let title = "";

    if (result === 'win') {
        title = "You Win! 🎉";
        GameState.p1Score++;
        playSound('win');
        playWinSound('matchWin'); // Play special match win sound
        elements.roundResultText.style.color = "var(--neon-green)";
    } else if (result === 'lose') {
        title = "You Lose! 😢";
        GameState.p2Score++;
        playSound('lose');
        elements.roundResultText.style.color = "var(--neon-red)";
    } else {
        title = "It's a Draw! 🤝";
        playSound('draw');
        elements.roundResultText.style.color = "var(--neon-yellow)";
    }

    // Update Scores
    elements.p1Score.innerText = GameState.p1Score;
    elements.p2Score.innerText = GameState.p2Score;

    if (GameState.currentGame >= GameState.totalMatches) {
        GameState.gameFinished = true;
        title = GameState.p1Score > GameState.p2Score ? 'You Won The Match!' : GameState.p1Score < GameState.p2Score ? 'You Lost The Match' : 'Match Draw';
        if (GameState.p1Score > GameState.p2Score) {
            playWinSound('gameWin');
            showNotification(`🎊 Match won: ${GameState.matchName}`, 'success');
        } else {
            showNotification(`Match finished: ${GameState.matchName}`, 'warning');
        }

        if (!GameState.historySaved) {
            addGameHistory({
                mode: 'Online',
                matchName: GameState.matchName,
                result: GameState.p1Score > GameState.p2Score ? 'Won' : GameState.p1Score < GameState.p2Score ? 'Lost' : 'Draw',
                score: `${GameState.p1Score}-${GameState.p2Score}`,
                totalMatches: GameState.totalMatches
            });
            GameState.historySaved = true;
        }

        elements.btnNextRound.innerText = 'Play Again';
    }

    // Show Overlay
    elements.roundResultText.innerText = title;
    const opponentScoreText = GameState.gameFinished
        ? `${GameState.matchName} | Final: ${GameState.p1Score}-${GameState.p2Score}`
        : `${GameState.matchName} | Opponent chose ${opponentMove.toUpperCase()}`;
    elements.roundResultSubtext.innerText = opponentScoreText;
    elements.resultOverlay.classList.remove('hidden');
}

function resetBoardUI(elements) {
    GameState.isWaitingForServer = false;
    GameState.currentGame++;
    elements.roundCounter.innerText = `Game ${Math.min(GameState.currentGame, GameState.totalMatches)}/${GameState.totalMatches}`;
    elements.instructionText.innerText = "Make Your Move";
    
    elements.p1Move.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p2Move.innerHTML = '<div class="waiting-pulse"></div>';
    
    elements.p1Move.classList.remove('pop-in');
    elements.p2Move.classList.remove('pop-in');
}

/**
 * ========================================================
 * 3. PRIVATE MATCH GAME SCREEN LOGIC
 * ========================================================
 */
function initPrivateMatchGame() {
    const elements = {
        p1Score: document.getElementById('p1-score'),
        p2Score: document.getElementById('p2-score'),
        p1Move: document.getElementById('p1-move-display'),
        p2Move: document.getElementById('p2-move-display'),
        roundCounter: document.getElementById('round-counter'),
        resultOverlay: document.getElementById('result-overlay'),
        roundResultText: document.getElementById('round-result-text'),
        roundResultSubtext: document.getElementById('round-result-subtext'),
        btnNextRound: document.getElementById('btn-next-round'),
        btnQuit: document.getElementById('btn-quit-match'),
        moveButtons: document.querySelectorAll('.move-btn'),
        instructionText: document.getElementById('instruction-text')
    };

    const role = sessionStorage.getItem('sps_role') || 'host';
    const opponentRole = role === 'host' ? 'guest' : 'host';

    // Start Background Music
    playBackgroundMusic();

    // Setup Music Selector
    setupMusicSelector();

    document.getElementById('game-mode-badge').innerHTML = '🟢 Match Play (Invite)';
    document.getElementById('p2-name').innerText = 'Player 2';

    if (!GameState.roomId) {
        alert('Match room not found. Please use the invite link again.');
        window.location.href = 'index.html';
        return;
    }

    socket.emit('join_room', { roomId: GameState.roomId });

    socket.on('room_joined', ({ roomId, role: serverRole, scores, round, config }) => {
        sessionStorage.setItem('sps_room_id', roomId);
        if (serverRole) {
            sessionStorage.setItem('sps_role', serverRole);
        }

        if (scores) {
            GameState.p1Score = scores.host;
            GameState.p2Score = scores.guest;
            elements.p1Score.innerText = GameState.p1Score;
            elements.p2Score.innerText = GameState.p2Score;
        }

        if (round) {
            GameState.round = round;
            elements.roundCounter.innerText = `Round ${GameState.round}`;
        }

        if (config && config.matchName) {
            elements.instructionText.innerText = `${config.matchName} - Make Your Move`;
        }
    });

    socket.on('waiting_status', ({ playersConnected, maxPlayers }) => {
        if (playersConnected < maxPlayers) {
            elements.instructionText.innerText = 'Waiting for opponent to connect...';
        }
    });

    socket.on('match_start', ({ scores, round, rematch }) => {
        GameState.gameFinished = false;
        GameState.isWaitingForServer = false;

        if (scores) {
            GameState.p1Score = scores.host;
            GameState.p2Score = scores.guest;
        }

        if (round) {
            GameState.round = round;
        }

        elements.p1Score.innerText = GameState.p1Score;
        elements.p2Score.innerText = GameState.p2Score;
        elements.roundCounter.innerText = `Round ${GameState.round}`;
        elements.resultOverlay.classList.add('hidden');
        elements.btnNextRound.innerText = 'Next Round';
        elements.btnQuit.innerText = 'End Match';

        resetBoardUI(elements);
        elements.instructionText.innerText = rematch ? 'Rematch started! Make your move.' : 'Make Your Move';
    });

    elements.moveButtons.forEach((btn) => {
        btn.addEventListener('click', (event) => {
            if (GameState.isWaitingForServer || GameState.gameFinished) return;

            const selectedMove = event.currentTarget.getAttribute('data-move');
            GameState.isWaitingForServer = true;
            playSound('click');

            elements.p1Move.innerHTML = moveIcons[selectedMove];
            elements.p1Move.classList.add('pop-in');
            elements.instructionText.innerText = 'Move locked. Waiting for opponent...';

            socket.emit('input_move', { roomId: GameState.roomId, move: selectedMove });
        });
    });

    socket.on('opponent_locked', () => {
        elements.p2Move.innerHTML = moveIcons.ready;
    });

    socket.on('round_result', (payload) => {
        const myRole = sessionStorage.getItem('sps_role') || role;
        const theirRole = myRole === 'host' ? 'guest' : 'host';

        const myMove = payload.moves[myRole];
        const theirMove = payload.moves[theirRole];
        const myOutcome = payload.outcome[myRole];

        GameState.p1Score = payload.scores.host;
        GameState.p2Score = payload.scores.guest;
        elements.p1Score.innerText = GameState.p1Score;
        elements.p2Score.innerText = GameState.p2Score;

        elements.p1Move.innerHTML = moveIcons[myMove];
        elements.p2Move.innerHTML = moveIcons[theirMove];
        elements.p1Move.classList.add('pop-in');
        elements.p2Move.classList.add('pop-in');

        showResultOverlay(myOutcome, theirMove, elements);

        GameState.round = payload.round + 1;
        GameState.isWaitingForServer = false;
    });

    socket.on('match_summary', (summary) => {
        const myRole = sessionStorage.getItem('sps_role') || role;
        let finalTitle = 'Match Draw';
        let finalColor = 'var(--neon-yellow)';
        let historyResult = 'Draw';

        if (summary.winnerRole === myRole) {
            finalTitle = 'You Won The Match!';
            finalColor = 'var(--neon-green)';
            playSound('win');
            historyResult = 'Won';
        } else if (summary.winnerRole !== 'draw') {
            finalTitle = 'You Lost The Match';
            finalColor = 'var(--neon-red)';
            playSound('lose');
            historyResult = 'Lost';
        } else {
            playSound('draw');
        }

        addGameHistory({
            mode: 'Private Match',
            matchName: summary.matchName || GameState.matchName,
            result: historyResult,
            score: `${summary.scores.host}-${summary.scores.guest}`,
            totalMatches: summary.targetRounds || GameState.totalMatches
        });

        GameState.gameFinished = true;
        elements.roundResultText.innerText = finalTitle;
        elements.roundResultText.style.color = finalColor;
        elements.roundResultSubtext.innerText = `${summary.matchName} | Final ${summary.scores.host}-${summary.scores.guest}`;
        elements.btnNextRound.innerText = 'Rematch';
        elements.btnQuit.innerText = 'Exit Match';
        elements.resultOverlay.classList.remove('hidden');
    });

    socket.on('opponent_disconnected', () => {
        alert('Your opponent disconnected. Match closed.');
        sessionStorage.removeItem('sps_room_id');
        sessionStorage.removeItem('sps_role');
        window.location.href = 'index.html';
    });

    socket.on('room_error', ({ message }) => {
        alert(message || 'Unable to continue this match.');
        window.location.href = 'index.html';
    });

    elements.btnNextRound.addEventListener('click', () => {
        playSound('click');

        if (GameState.gameFinished) {
            socket.emit('rematch', { roomId: GameState.roomId });
            elements.instructionText.innerText = 'Waiting for rematch start...';
            return;
        }

        elements.resultOverlay.classList.add('hidden');
        elements.roundCounter.innerText = `Round ${GameState.round}`;
        resetBoardUI(elements);
    });

    elements.btnQuit.addEventListener('click', () => {
        playSound('click');
        stopBackgroundMusic();
        socket.emit('leave_room', { roomId: GameState.roomId });
        sessionStorage.removeItem('sps_room_id');
        sessionStorage.removeItem('sps_role');
        window.location.href = 'index.html';
    });
}

function applyMatchConfig(elements) {
    const cfg = getMatchConfig();
    GameState.matchName = cfg.matchName;
    GameState.totalMatches = cfg.totalMatches;
    GameState.currentGame = 1;
    elements.roundCounter.innerText = `Game 1/${GameState.totalMatches}`;
    elements.instructionText.innerText = `${GameState.matchName} - Make Your Move`;

    window.addEventListener('sps:match-config-updated', () => {
        const updated = getMatchConfig();
        GameState.matchName = updated.matchName;
        GameState.totalMatches = updated.totalMatches;
        GameState.currentGame = 1;
        elements.roundCounter.innerText = `Game 1/${GameState.totalMatches}`;
        showNotification('Match settings updated for online mode.', 'success');
    });
}