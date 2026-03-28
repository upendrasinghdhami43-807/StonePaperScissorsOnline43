/**
 * ========================================================
 * LOCAL.JS - 2 PLAYER (SAME DEVICE) LOGIC
 * ========================================================
 * Handles the logic for two players sharing one screen.
 * Flow:
 * 1. Player 1 selects a move (selection is hidden/locked).
 * 2. Player 2 selects a move.
 * 3. Both moves are revealed simultaneously and the winner is declared.
 */

import { playSound } from './app.js';

// --- GAME STATE ---
const GameState = {
    p1Score: 0,
    p2Score: 0,
    round: 1,
    p1Move: null,
    p2Move: null,
    currentPlayer: 1, // Tracks whose turn it is (1 or 2)
    isRevealing: false // Prevents clicking during the reveal animation
};

// --- DOM ELEMENTS ---
const elements = {
    p1ScoreDisplay: document.getElementById('p1-score'),
    p2ScoreDisplay: document.getElementById('p2-score'),
    p1MoveDisplay: document.getElementById('p1-move-display'),
    p2MoveDisplay: document.getElementById('p2-move-display'),
    p1Name: document.getElementById('p1-name'),
    p2Name: document.getElementById('p2-name'),
    instructionText: document.getElementById('instruction-text'),
    roundCounter: document.getElementById('round-counter'),
    resultOverlay: document.getElementById('result-overlay'),
    roundResultText: document.getElementById('round-result-text'),
    roundResultSubtext: document.getElementById('round-result-subtext'),
    btnNextRound: document.getElementById('btn-next-round'),
    btnQuit: document.getElementById('btn-quit-match'),
    moveButtons: document.querySelectorAll('.move-btn'),
    modeBadge: document.getElementById('game-mode-badge')
};

// --- ICONS MAPPING ---
const moveIcons = {
    rock: '<i class="fa-regular fa-hand-back-fist text-neon-blue"></i>',
    paper: '<i class="fa-regular fa-hand text-neon-yellow"></i>',
    scissors: '<i class="fa-regular fa-hand-scissors text-neon-red"></i>',
    locked: '<i class="fa-solid fa-lock text-muted pop-in"></i>' // Shown to hide P1's move
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('sps_mode') === 'local') {
        initLocalGame();
    }
});

function initLocalGame() {
    // 1. Update UI Text for Local Multiplayer
    elements.p1Name.innerText = "Player 1";
    elements.p1Name.style.color = "var(--neon-blue)";
    
    elements.p2Name.innerText = "Player 2";
    elements.p2Name.style.color = "var(--neon-red)";
    
    // Change Avatar for P2 to another human instead of CPU
    document.getElementById('p2-avatar-img').src = "assets/images/player2-avatar.png";
    const p2Fallback = document.querySelector('#player2-card .avatar-fallback');
    if(p2Fallback) {
        p2Fallback.className = "fa-solid fa-user-ninja avatar-fallback";
    }

    elements.modeBadge.innerHTML = "🟡 Local Mode (2P)";
    elements.modeBadge.className = "badge badge-local";
    
    // Set initial instruction
    updateInstructionUI();

    // 2. Setup Event Listeners
    elements.moveButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (GameState.isRevealing) return;
            const selectedMove = e.currentTarget.getAttribute('data-move');
            handleMoveSelection(selectedMove);
        });
    });

    elements.btnNextRound.addEventListener('click', resetBoardForNextRound);
    
    elements.btnQuit.addEventListener('click', () => {
        playSound('click');
        window.location.href = 'index.html';
    });
}

/**
 * ========================================================
 * TURN MANAGEMENT LOGIC
 * ========================================================
 */
function handleMoveSelection(move) {
    playSound('click');

    if (GameState.currentPlayer === 1) {
        // --- PLAYER 1'S TURN ---
        GameState.p1Move = move;
        
        // Hide P1's move with a lock icon so P2 can't see it
        elements.p1MoveDisplay.innerHTML = moveIcons.locked;
        
        // Switch to Player 2
        GameState.currentPlayer = 2;
        updateInstructionUI();

    } else if (GameState.currentPlayer === 2) {
        // --- PLAYER 2'S TURN ---
        GameState.p2Move = move;
        
        // Show P2's locked icon momentarily for visual symmetry
        elements.p2MoveDisplay.innerHTML = moveIcons.locked;
        
        // Resolve the round
        resolveRound();
    }
}

function updateInstructionUI() {
    if (GameState.currentPlayer === 1) {
        elements.instructionText.innerHTML = `<span style="color: var(--neon-blue);">Player 1's Turn</span> - Player 2, look away!`;
    } else {
        elements.instructionText.innerHTML = `<span style="color: var(--neon-red);">Player 2's Turn</span> - Make your choice!`;
    }
}

/**
 * ========================================================
 * ROUND RESOLUTION & UI UPDATES
 * ========================================================
 */
function resolveRound() {
    GameState.isRevealing = true;
    elements.instructionText.innerText = "Revealing...";

    // Add a slight dramatic delay before revealing moves
    setTimeout(() => {
        // 1. Reveal both moves
        elements.p1MoveDisplay.innerHTML = moveIcons[GameState.p1Move];
        elements.p2MoveDisplay.innerHTML = moveIcons[GameState.p2Move];
        
        elements.p1MoveDisplay.classList.add('pop-in');
        elements.p2MoveDisplay.classList.add('pop-in');

        // 2. Determine Winner
        const result = determineWinner(GameState.p1Move, GameState.p2Move);
        
        // 3. Show Result Overlay
        showResultOverlay(result, GameState.p1Move, GameState.p2Move);
        
    }, 600); // 0.6 seconds of suspense
}

function determineWinner(p1, p2) {
    if (p1 === p2) return 'draw';
    if (
        (p1 === 'rock' && p2 === 'scissors') ||
        (p1 === 'paper' && p2 === 'rock') ||
        (p1 === 'scissors' && p2 === 'paper')
    ) {
        return 'p1';
    }
    return 'p2';
}

function showResultOverlay(result, p1Move, p2Move) {
    setTimeout(() => {
        let title = "";
        let subtext = `${p1Move.toUpperCase()} vs ${p2Move.toUpperCase()}`;

        if (result === 'p1') {
            title = "Player 1 Wins! 🎉";
            GameState.p1Score++;
            playSound('win');
            elements.roundResultText.style.color = "var(--neon-blue)";
        } else if (result === 'p2') {
            title = "Player 2 Wins! 🎉";
            GameState.p2Score++;
            playSound('win'); // Using win sound for both local players' victories
            elements.roundResultText.style.color = "var(--neon-red)";
        } else {
            title = "It's a Draw! 🤝";
            playSound('draw');
            elements.roundResultText.style.color = "var(--neon-yellow)";
        }

        // Update Scores
        elements.p1ScoreDisplay.innerText = GameState.p1Score;
        elements.p2ScoreDisplay.innerText = GameState.p2Score;

        // Show overlay
        elements.roundResultText.innerText = title;
        elements.roundResultSubtext.innerText = subtext;
        elements.resultOverlay.classList.remove('hidden');
        
    }, 800); // Wait slightly after revealing moves before throwing the popup
}

function resetBoardForNextRound() {
    playSound('click');
    
    // Reset Game State
    GameState.isRevealing = false;
    GameState.currentPlayer = 1;
    GameState.p1Move = null;
    GameState.p2Move = null;
    GameState.round++;
    
    // Reset UI
    elements.roundCounter.innerText = `Round ${GameState.round}`;
    updateInstructionUI();
    
    // Hide overlay
    elements.resultOverlay.classList.add('hidden');
    
    // Reset move displays to the pulsing animation
    elements.p1MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p2MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    
    // Remove animation classes
    elements.p1MoveDisplay.classList.remove('pop-in');
    elements.p2MoveDisplay.classList.remove('pop-in');
}