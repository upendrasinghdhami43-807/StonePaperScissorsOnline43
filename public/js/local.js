/**
 * ========================================================
 * LOCAL.JS - 2 PLAYER (SAME DEVICE) LOGIC
 * ========================================================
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

const GameState = {
    p1Score: 0,
    p2Score: 0,
    currentGame: 1,
    totalMatches: 5,
    matchName: 'Quick Match',
    p1Move: null,
    p2Move: null,
    currentPlayer: 1,
    isRevealing: false,
    matchFinished: false
};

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

const moveIcons = {
    rock: '<i class="fa-regular fa-hand-back-fist text-neon-blue"></i>',
    paper: '<i class="fa-regular fa-hand text-neon-yellow"></i>',
    scissors: '<i class="fa-regular fa-hand-scissors text-neon-red"></i>',
    locked: '<i class="fa-solid fa-lock text-muted pop-in"></i>'
};

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('sps_mode') === 'local') {
        initLocalGame();
    }
});

function initLocalGame() {
    elements.p1Name.innerText = 'Player 1';
    elements.p1Name.style.color = 'var(--neon-blue)';
    elements.p2Name.innerText = 'Player 2';
    elements.p2Name.style.color = 'var(--neon-red)';

    document.getElementById('p2-avatar-img').src = 'assets/images/player2-avatar.png';
    const p2Fallback = document.querySelector('#player2-card .avatar-fallback');
    if (p2Fallback) p2Fallback.className = 'fa-solid fa-user-ninja avatar-fallback';

    elements.modeBadge.innerHTML = '🟡 Local Mode (2P)';
    elements.modeBadge.className = 'badge badge-local';

    applyMatchConfig();
    updateInstructionUI();

    playBackgroundMusic();
    setupMusicSelector();

    elements.moveButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            if (GameState.isRevealing || GameState.matchFinished) return;
            handleMoveSelection(e.currentTarget.getAttribute('data-move'));
        });
    });

    elements.btnNextRound.addEventListener('click', resetBoardForNextRound);

    elements.btnQuit.addEventListener('click', () => {
        playSound('click');
        stopBackgroundMusic();
        window.location.href = 'index.html';
    });

    window.addEventListener('sps:match-config-updated', () => {
        applyMatchConfig();
        showNotification('Match settings updated for next game.', 'success');
    });
}

function applyMatchConfig() {
    const cfg = getMatchConfig();
    GameState.matchName = cfg.matchName;
    GameState.totalMatches = cfg.totalMatches;
    if (GameState.currentGame > GameState.totalMatches) {
        GameState.currentGame = GameState.totalMatches;
    }
    elements.roundCounter.innerText = `Game ${GameState.currentGame}/${GameState.totalMatches}`;
}

function handleMoveSelection(move) {
    playSound('click');

    if (GameState.currentPlayer === 1) {
        GameState.p1Move = move;
        elements.p1MoveDisplay.innerHTML = moveIcons.locked;
        GameState.currentPlayer = 2;
        updateInstructionUI();
        return;
    }

    GameState.p2Move = move;
    elements.p2MoveDisplay.innerHTML = moveIcons.locked;
    resolveRound();
}

function updateInstructionUI() {
    if (GameState.currentPlayer === 1) {
        elements.instructionText.innerHTML = '<span style="color: var(--neon-blue);">Player 1 Turn</span> - Player 2 look away!';
    } else {
        elements.instructionText.innerHTML = '<span style="color: var(--neon-red);">Player 2 Turn</span> - Select your move!';
    }
}

function resolveRound() {
    GameState.isRevealing = true;
    elements.instructionText.innerText = 'Revealing...';

    setTimeout(() => {
        elements.p1MoveDisplay.innerHTML = moveIcons[GameState.p1Move];
        elements.p2MoveDisplay.innerHTML = moveIcons[GameState.p2Move];
        elements.p1MoveDisplay.classList.add('pop-in');
        elements.p2MoveDisplay.classList.add('pop-in');

        const result = determineWinner(GameState.p1Move, GameState.p2Move);
        showResultOverlay(result, GameState.p1Move, GameState.p2Move);
    }, 600);
}

function determineWinner(p1, p2) {
    if (p1 === p2) return 'draw';
    if (
        (p1 === 'rock' && p2 === 'scissors') ||
        (p1 === 'paper' && p2 === 'rock') ||
        (p1 === 'scissors' && p2 === 'paper')
    ) return 'p1';
    return 'p2';
}

function showResultOverlay(result, p1Move, p2Move) {
    setTimeout(() => {
        let title = '';
        let subtext = `${GameState.matchName} | ${p1Move.toUpperCase()} vs ${p2Move.toUpperCase()}`;

        if (result === 'p1') {
            title = 'Player 1 Wins!';
            GameState.p1Score += 1;
            playSound('win');
            playWinSound('matchWin');
            elements.roundResultText.style.color = 'var(--neon-blue)';
        } else if (result === 'p2') {
            title = 'Player 2 Wins!';
            GameState.p2Score += 1;
            playSound('win');
            playWinSound('matchWin');
            elements.roundResultText.style.color = 'var(--neon-red)';
        } else {
            title = 'Draw!';
            playSound('draw');
            elements.roundResultText.style.color = 'var(--neon-yellow)';
        }

        elements.p1ScoreDisplay.innerText = GameState.p1Score;
        elements.p2ScoreDisplay.innerText = GameState.p2Score;

        if (GameState.currentGame >= GameState.totalMatches) {
            finishMatch();
            title = getFinalTitle();
            subtext = `${GameState.matchName} | Final: ${GameState.p1Score}-${GameState.p2Score}`;
            elements.btnNextRound.innerText = 'Play Again';
        }

        elements.roundResultText.innerText = title;
        elements.roundResultSubtext.innerText = subtext;
        elements.resultOverlay.classList.remove('hidden');
    }, 500);
}

function getFinalTitle() {
    if (GameState.p1Score > GameState.p2Score) return 'Player 1 Won The Match!';
    if (GameState.p1Score < GameState.p2Score) return 'Player 2 Won The Match!';
    return 'Match Draw';
}

function finishMatch() {
    if (GameState.matchFinished) return;
    GameState.matchFinished = true;

    const result = GameState.p1Score > GameState.p2Score
        ? 'Player 1 Won'
        : GameState.p1Score < GameState.p2Score
            ? 'Player 2 Won'
            : 'Draw';

    if (GameState.p1Score !== GameState.p2Score) {
        playWinSound('gameWin');
        showNotification(`${result} | ${GameState.matchName}`, 'success');
    } else {
        showNotification(`Draw match | ${GameState.matchName}`, 'warning');
    }

    addGameHistory({
        mode: 'Local 2P',
        matchName: GameState.matchName,
        result,
        score: `${GameState.p1Score}-${GameState.p2Score}`,
        totalMatches: GameState.totalMatches
    });
}

function resetBoardForNextRound() {
    playSound('click');

    if (GameState.matchFinished) {
        GameState.p1Score = 0;
        GameState.p2Score = 0;
        GameState.currentGame = 1;
        GameState.matchFinished = false;
        elements.btnNextRound.innerText = 'Next Game';
    } else {
        GameState.currentGame += 1;
    }

    GameState.isRevealing = false;
    GameState.currentPlayer = 1;
    GameState.p1Move = null;
    GameState.p2Move = null;

    elements.roundCounter.innerText = `Game ${GameState.currentGame}/${GameState.totalMatches}`;
    updateInstructionUI();
    elements.resultOverlay.classList.add('hidden');

    elements.p1MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p2MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p1MoveDisplay.classList.remove('pop-in');
    elements.p2MoveDisplay.classList.remove('pop-in');
}
