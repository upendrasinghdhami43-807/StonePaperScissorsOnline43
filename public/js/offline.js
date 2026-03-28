/**
 * ========================================================
 * OFFLINE.JS - PLAYER VS CPU LOGIC
 * ========================================================
 * CPU levels:
 * 1. basic    - mostly easy for player
 * 2. medium   - balanced random
 * 3. friendly - slightly favors player
 * 4. hard     - predictive and stronger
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
    cpuScore: 0,
    currentGame: 1,
    totalMatches: 5,
    matchName: 'Quick Match',
    difficulty: 'medium',
    playerHistory: { rock: 0, paper: 0, scissors: 0 },
    isPlaying: false,
    matchFinished: false
};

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

const moveIcons = {
    rock: '<i class="fa-regular fa-hand-back-fist text-neon-blue"></i>',
    paper: '<i class="fa-regular fa-hand text-neon-yellow"></i>',
    scissors: '<i class="fa-regular fa-hand-scissors text-neon-red"></i>'
};

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('sps_mode') === 'offline') {
        initOfflineGame();
    }
});

function initOfflineGame() {
    document.getElementById('p2-name').innerText = 'CPU';
    document.getElementById('game-mode-badge').innerHTML = '🔵 Offline Mode';
    document.getElementById('game-mode-badge').className = 'badge badge-offline';

    applyMatchConfig();
    injectDifficultySelector();

    playBackgroundMusic();
    setupMusicSelector();

    elements.moveButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            if (GameState.isPlaying || GameState.matchFinished) return;
            const playerMove = e.currentTarget.getAttribute('data-move');
            handleRound(playerMove);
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

function getComputerMove(playerMove) {
    const choices = ['rock', 'paper', 'scissors'];

    const getWinningMove = (move) => {
        if (move === 'rock') return 'paper';
        if (move === 'paper') return 'scissors';
        return 'rock';
    };

    const getLosingMove = (move) => {
        if (move === 'rock') return 'scissors';
        if (move === 'paper') return 'rock';
        return 'paper';
    };

    const randomMove = () => choices[Math.floor(Math.random() * choices.length)];

    switch (GameState.difficulty) {
        case 'basic': {
            const r = Math.random();
            if (r < 0.7) return getLosingMove(playerMove);
            if (r < 0.9) return randomMove();
            return getWinningMove(playerMove);
        }
        case 'friendly': {
            const r = Math.random();
            if (r < 0.45) return getLosingMove(playerMove);
            if (r < 0.8) return randomMove();
            return getWinningMove(playerMove);
        }
        case 'medium':
            return randomMove();
        case 'hard': {
            let mostUsedMove = 'rock';
            let highestCount = 0;

            for (const [move, count] of Object.entries(GameState.playerHistory)) {
                if (count > highestCount) {
                    highestCount = count;
                    mostUsedMove = move;
                }
            }

            if (highestCount < 2) return randomMove();
            return Math.random() < 0.7 ? getWinningMove(mostUsedMove) : randomMove();
        }
        default:
            return randomMove();
    }
}

function handleRound(playerMove) {
    GameState.isPlaying = true;
    GameState.playerHistory[playerMove] += 1;

    elements.p1MoveDisplay.innerHTML = moveIcons[playerMove];
    elements.p1MoveDisplay.classList.add('pop-in');
    playSound('click');

    elements.p2MoveDisplay.innerHTML = '<div class="loader"></div>';

    setTimeout(() => {
        const cpuMove = getComputerMove(playerMove);
        elements.p2MoveDisplay.innerHTML = moveIcons[cpuMove];
        elements.p2MoveDisplay.classList.add('pop-in');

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
    setTimeout(() => {
        let title = '';
        let subtext = `${GameState.matchName} | ${p1Move.toUpperCase()} vs ${p2Move.toUpperCase()}`;

        if (result === 'win') {
            title = 'You Win!';
            GameState.p1Score += 1;
            playSound('win');
            playWinSound('matchWin');
            elements.roundResultText.style.color = 'var(--neon-green)';
        } else if (result === 'lose') {
            title = 'CPU Wins!';
            GameState.cpuScore += 1;
            playSound('lose');
            elements.roundResultText.style.color = 'var(--neon-red)';
        } else {
            title = 'Draw!';
            playSound('draw');
            elements.roundResultText.style.color = 'var(--neon-yellow)';
        }

        elements.p1ScoreDisplay.innerText = GameState.p1Score;
        elements.p2ScoreDisplay.innerText = GameState.cpuScore;

        if (GameState.currentGame >= GameState.totalMatches) {
            finishMatch();
            const finalTitle = getFinalTitle();
            title = finalTitle;
            subtext = `${GameState.matchName} | Final: ${GameState.p1Score}-${GameState.cpuScore}`;
            elements.btnNextRound.innerText = 'Play Again';
        }

        elements.roundResultText.innerText = title;
        elements.roundResultSubtext.innerText = subtext;
        elements.resultOverlay.classList.remove('hidden');
    }, 450);
}

function getFinalTitle() {
    if (GameState.p1Score > GameState.cpuScore) return 'You Won The Match!';
    if (GameState.p1Score < GameState.cpuScore) return 'CPU Won The Match';
    return 'Match Draw';
}

function finishMatch() {
    if (GameState.matchFinished) return;
    GameState.matchFinished = true;

    const didWin = GameState.p1Score > GameState.cpuScore;
    const result = didWin ? 'Won' : GameState.p1Score < GameState.cpuScore ? 'Lost' : 'Draw';

    if (didWin) {
        playWinSound('gameWin');
        showNotification(`Match won: ${GameState.matchName}`, 'success');
    } else {
        showNotification(`Match finished: ${result}`, 'warning');
    }

    addGameHistory({
        mode: 'Offline CPU',
        matchName: GameState.matchName,
        result,
        score: `${GameState.p1Score}-${GameState.cpuScore}`,
        difficulty: GameState.difficulty,
        totalMatches: GameState.totalMatches
    });
}

function resetBoardForNextRound() {
    playSound('click');

    if (GameState.matchFinished) {
        GameState.p1Score = 0;
        GameState.cpuScore = 0;
        GameState.currentGame = 1;
        GameState.matchFinished = false;
        GameState.playerHistory = { rock: 0, paper: 0, scissors: 0 };
        elements.btnNextRound.innerText = 'Next Game';
    } else {
        GameState.currentGame += 1;
    }

    elements.roundCounter.innerText = `Game ${GameState.currentGame}/${GameState.totalMatches}`;
    elements.resultOverlay.classList.add('hidden');

    elements.p1MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p2MoveDisplay.innerHTML = '<div class="waiting-pulse"></div>';
    elements.p1MoveDisplay.classList.remove('pop-in');
    elements.p2MoveDisplay.classList.remove('pop-in');

    GameState.isPlaying = false;
}

function injectDifficultySelector() {
    const selectHTML = `
        <select id="difficulty-select" class="glass-select" title="CPU Level">
            <option value="basic">Basic</option>
            <option value="medium" selected>Medium</option>
            <option value="friendly">Friendly</option>
            <option value="hard">Hard</option>
        </select>
    `;

    if (!document.getElementById('difficulty-select')) {
        elements.gameStatusArea.insertAdjacentHTML('beforeend', selectHTML);
    }

    document.getElementById('difficulty-select').addEventListener('change', (e) => {
        GameState.difficulty = e.target.value;
        GameState.playerHistory = { rock: 0, paper: 0, scissors: 0 };
        showNotification(`Difficulty: ${e.target.value}`, 'success');
    });
}
