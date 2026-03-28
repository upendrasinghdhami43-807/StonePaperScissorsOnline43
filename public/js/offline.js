/**
 * ========================================================
 * OFFLINE.JS - PLAYER VS CPU LOGIC
 * ========================================================
 * Handles the offline game mode, including 4 CPU difficulties:
 * 1. Easy: Sometimes intentionally picks the losing move.
 * 2. Normal: Pure 33% random chance.
 * 3. Hard: Analyzes your history to predict your next move.
 * 4. Impossible: Instantly counters whatever you pick.
 */

import { playSound } from './app.js';

// --- GAME STATE ---
const GameState = {
    p1Score: 0,
    cpuScore: 0,
    round: 1,
    difficulty: 'normal',
    playerHistory: { rock: 0, paper: 0, scissors: 0 }, // Used for Hard Mode AI
    isPlaying: false
};

// --- DOM ELEMENTS ---
const elements = {
    p1ScoreDisplay: document.getElementById('p1-score'),
    p2ScoreDisplay: document.getElementById('p2-score'),
    p1MoveDisplay: document.getElementById('p1-move-display'),
    p2MoveDisplay: document.getElementById('p2-move-display'),
    roundCounter: document.getElementById('round-counter'),
    resultOverlay: document.getElementById('result-overlay'),
    roundResultText: document.getElementById('round-result-text'),
    roundResultSubtext: document.getElementById('round-result-subtext'),
    btnNextRound: document.getElementById('btn-next-round'),
    btnQuit: document.getElementById('btn-quit-match'),
    moveButtons: document.querySelectorAll('.move-btn'),
    gameStatusArea: document.querySelector('.game-status')
};

// --- ICONS MAPPING ---
const moveIcons = {
    rock: '<i class="fa-regular fa-hand-back-fist text-neon-blue"></i>',
    paper: '<i class="fa-regular fa-hand text-neon-yellow"></i>',
    scissors: '<i class="fa-regular fa-hand-scissors text-neon-red"></i>'
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    // Only run this script if the user selected Offline mode
    if (localStorage.getItem('sps_mode') === 'offline') {
        initOfflineGame();
    }
});

function initOfflineGame() {
    // 1. Update UI Text for Offline
    document.getElementById('p2-name').innerText = "CPU";
    document.getElementById('game-mode-badge').innerHTML = "🔵 Offline Mode";
    document.getElementById('game-mode-badge').className = "badge badge-offline";

    // 2. Inject Difficulty Selector
    injectDifficultySelector();

    // 3. Setup Event Listeners
    elements.moveButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (GameState.isPlaying) return; // Prevent clicking while animating
            const playerMove = e.currentTarget.getAttribute('data-move');
            handleRound(playerMove);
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
 * CPU ARTIFICIAL INTELLIGENCE LOGIC
 * ========================================================
 */
function getComputerMove(playerMove) {
    const choices = ['rock', 'paper', 'scissors'];
    
    // Helper: Find winning move against a specific choice
    const getWinningMove = (move) => {
        if (move === 'rock') return 'paper';
        if (move === 'paper') return 'scissors';
        return 'rock';
    };

    // Helper: Find losing move against a specific choice
    const getLosingMove = (move) => {
        if (move === 'rock') return 'scissors';
        if (move === 'paper') return 'rock';
        return 'paper';
    };

    switch (GameState.difficulty) {
        case 'easy':
            // 30% chance to intentionally pick the losing move, 70% random
            if (Math.random() < 0.3) {
                return getLosingMove(playerMove);
            }
            return choices[Math.floor(Math.random() * choices.length)];

        case 'normal':
            // 100% Pure Random
            return choices[Math.floor(Math.random() * choices.length)];

        case 'hard':
            // AI analyzes player's most frequent move and counters it
            let mostUsedMove = 'rock';
            let highestCount = 0;
            
            for (const [move, count] of Object.entries(GameState.playerHistory)) {
                if (count > highestCount) {
                    highestCount = count;
                    mostUsedMove = move;
                }
            }
            
            // If we don't have enough data yet, fall back to random
            if (highestCount < 2) {
                return choices[Math.floor(Math.random() * choices.length)];
            }
            // Counter their most used move
            return getWinningMove(mostUsedMove);

        case 'impossible':
            // Cheats: Instantly picks whatever beats the player's current move
            return getWinningMove(playerMove);

        default:
            return choices[Math.floor(Math.random() * choices.length)];
    }
}

/**
 * ========================================================
 * GAMEPLAY LOOP & UI UPDATES
 * ========================================================
 */
function handleRound(playerMove) {
    GameState.isPlaying = true;
    
    // Update player history for Hard mode AI
    GameState.playerHistory[playerMove]++;

    // Show Player Move immediately
    elements.p1MoveDisplay.innerHTML = moveIcons[playerMove];
    elements.p1MoveDisplay.classList.add('pop-in');
    playSound('click');

    // Simulate CPU "Thinking" time (0.8 seconds)
    elements.p2MoveDisplay.innerHTML = '<div class="loader"></div>';
    
    setTimeout(() => {
        // CPU makes its move
        const cpuMove = getComputerMove(playerMove);
        
        // Show CPU Move
        elements.p2MoveDisplay.innerHTML = moveIcons[cpuMove];
        elements.p2MoveDisplay.classList.add('pop-in');

        // Determine Winner
        const result = determineWinner(playerMove, cpuMove);
        showResultOverlay(result, playerMove, cpuMove);
        
    }, 800);
}

function determineWinner(p1, p2) {
    if (p1 === p2) return 'draw';
    if (
        (p1 === 'rock' && p2 === 'scissors') ||
        (p1 === 'paper' && p2 === 'rock') ||
        (p1 === 'scissors' && p2 === 'paper')
    ) {
        return 'win';
    }
    return 'lose';
}

function showResultOverlay(result, p1Move, p2Move) {
    // Wait a brief moment after showing the CPU move before popping up the overlay
    setTimeout(() => {
        let title = "";
        let subtext = `${p1Move.toUpperCase()} vs ${p2Move.toUpperCase()}`;

        if (result === 'win') {
            title = "You Win! 🎉";
            GameState.p1Score++;
            playSound('win');
            elements.roundResultText.style.color = "var(--neon-green)";
        } else if (result === 'lose') {
            title = "CPU Wins! 🤖";
            GameState.cpuScore++;
            playSound('lose');
            elements.roundResultText.style.color = "var(--neon-red)";
        } else {
            title = "It's a Draw! 🤝";
            playSound('draw');
            elements.roundResultText.style.color = "var(--neon-yellow)";
        }

        // Update Scores
        elements.p1ScoreDisplay.innerText = GameState.p1Score;
        elements.p2ScoreDisplay.innerText = GameState.cpuScore;

        // Populate and show overlay
        elements.roundResultText.innerText = title;
        elements.roundResultSubtext.innerText = subtext;
        elements.resultOverlay.classList.remove('hidden');
        
    }, 500);
}

function resetBoardForNextRound() {
    playSound('click');
    GameState.isPlaying = false;
    GameState.round++;
    elements.roundCounter.innerText = `Round ${GameState.round}`;
    
    // Hide overlay
    elements.resultOverlay.classList.add('hidden');
    
    // Reset move displays to the pulsing animation
    elements.p1MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p2MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    
    // Remove animation classes so they can re-trigger next round
    elements.p1MoveDisplay.classList.remove('pop-in');
    elements.p2MoveDisplay.classList.remove('pop-in');
}

/**
 * ========================================================
 * UI HELPER: INJECT DIFFICULTY SELECTOR
 * ========================================================
 */
function injectDifficultySelector() {
    const selectHTML = `
        <select id="difficulty-select" class="glass-select">
            <option value="easy">Easy</option>
            <option value="normal" selected>Normal</option>
            <option value="hard">Hard (Predictive)</option>
            <option value="impossible">Impossible</option>
        </select>
    `;
    
    // Insert right after the game-mode-badge
    elements.gameStatusArea.insertAdjacentHTML('beforeend', selectHTML);

    // Listen for changes
    document.getElementById('difficulty-select').addEventListener('change', (e) => {
        GameState.difficulty = e.target.value;
        
        // Reset history if they change difficulty so the AI starts fresh
        GameState.playerHistory = { rock: 0, paper: 0, scissors: 0 }; 
    });
}