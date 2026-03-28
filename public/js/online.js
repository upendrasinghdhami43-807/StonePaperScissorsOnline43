
/**
 * ========================================================
 * ONLINE.JS - MULTIPLAYER SOCKET LOGIC
 * ========================================================
 * Handles both the Matchmaking Screen and the Online Game Screen.
 * Automatically detects which page the user is on.
 */

import { playSound } from './app.js';

// Import the shared socket instance
import socket from './socket.js';

// --- STATE MANAGEMENT ---
const GameState = {
    p1Score: 0,
    p2Score: 0,
    round: 1,
    isWaitingForServer: false,
    roomId: sessionStorage.getItem('sps_room_id') || null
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
const isGamePage = document.getElementById('p1-move-display') !== null && localStorage.getItem('sps_mode') === 'online';

document.addEventListener('DOMContentLoaded', () => {
    if (isMatchmakingPage) {
        initMatchmaking();
    } else if (isGamePage) {
        initOnlineGame();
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
        elements.resultOverlay.classList.add('hidden');
        resetBoardUI(elements);
        
        // Tell server we are ready for next round
        socket.emit('ready_next_round', { roomId: GameState.roomId });
    });

    elements.btnQuit.addEventListener('click', () => {
        playSound('click');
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

    // Show Overlay
    elements.roundResultText.innerText = title;
    elements.roundResultSubtext.innerText = `Opponent chose ${opponentMove.toUpperCase()}`;
    elements.resultOverlay.classList.remove('hidden');
}

function resetBoardUI(elements) {
    GameState.isWaitingForServer = false;
    GameState.round++;
    elements.roundCounter.innerText = `Round ${GameState.round}`;
    elements.instructionText.innerText = "Make Your Move";
    
    elements.p1Move.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p2Move.innerHTML = '<div class="waiting-pulse"></div>';
    
    elements.p1Move.classList.remove('pop-in');
    elements.p2Move.classList.remove('pop-in');
}