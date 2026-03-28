/**
 * ========================================================
 * APP.JS - MAIN CONTROLLER & COMMON UI
 * ========================================================
 * Responsibilities:
 * 1. Page navigation & routing based on game mode.
 * 2. Manage LocalStorage state (theme, sound, current mode).
 * 3. Handle global UI features (Fullscreen, Theme toggle).
 */

// --- STATE MANAGEMENT ---
const AppState = {
    theme: localStorage.getItem('sps_theme') || 'dark',
    sound: localStorage.getItem('sps_sound') === 'true' || false,
    mode: localStorage.getItem('sps_mode') || null,
    bgMusic: localStorage.getItem('sps_bgmusic') || 'Aylex - Keep Pushing.mp3',
    bgMusicEnabled: localStorage.getItem('sps_bgmusic_enabled') !== 'false'
};

// --- BACKGROUND MUSIC PLAYER ---
let bgMusicPlayer = null;

const MATCH_CONFIG_KEY = 'sps_match_config';
const HISTORY_KEY = 'sps_game_history';
const WALLET_KEY = 'sps_wallet_balance';

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    applyTheme(AppState.theme);
    setupNavigation();
    setupGlobalControls();
    setupIndexSettingsButton();
    setupMatchSettingsButton();
    setupHistoryButton();
    updateUIBasedOnAuth();
});

/**
 * ========================================================
 * ROUTING LOGIC & MODE HANDLING
 * ========================================================
 * Listens for clicks on the main menu, stores the selected 
 * game mode in localStorage, and redirects to the correct page.
 */
function setupNavigation() {
    const btnOnline = document.getElementById('btn-online');
    const btnOffline = document.getElementById('btn-offline');
    const btnLocal = document.getElementById('btn-local');
    const btnMatch = document.getElementById('btn-match');
    const btnLeave = document.getElementById('btn-leave');

    // Online Mode -> Goes to Matchmaking first
    if (btnOnline) {
        btnOnline.addEventListener('click', () => {
            localStorage.setItem('sps_mode', 'online');
            playSound('click');
            window.location.href = 'matchmaking.html';
        });
    }

    // Offline Mode -> Goes directly to Game
    if (btnOffline) {
        btnOffline.addEventListener('click', () => {
            localStorage.setItem('sps_mode', 'offline');
            playSound('click');
            window.location.href = 'game.html';
        });
    }

    // Local Mode (2 Player) -> Goes directly to Game
    if (btnLocal) {
        btnLocal.addEventListener('click', () => {
            localStorage.setItem('sps_mode', 'local');
            playSound('click');
            window.location.href = 'game.html';
        });
    }

    // Match Mode (Host + Invite Link)
    if (btnMatch) {
        btnMatch.addEventListener('click', () => {
            localStorage.setItem('sps_mode', 'match');
            playSound('click');
            window.location.href = 'matchmaking.html';
        });
    }

    // Leave Match / Back to Menu
    if (btnLeave) {
        btnLeave.addEventListener('click', () => {
            playSound('click');
            // If they are in online mode, we should ideally alert the server they left,
            // but for navigation, we just send them home.
            window.location.href = 'index.html';
        });
    }
}

/**
 * ========================================================
 * GLOBAL UI CONTROLS (THEME, SOUND, FULLSCREEN)
 * ========================================================
 * These buttons might exist on the game.html page.
 */
function setupGlobalControls() {
    const btnTheme = document.getElementById('btn-theme');
    const btnSound = document.getElementById('btn-sound');
    const btnFullscreen = document.getElementById('btn-fullscreen');

    // Theme Toggle
    if (btnTheme) {
        // Set initial icon
        btnTheme.innerHTML = AppState.theme === 'dark' ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
        
        btnTheme.addEventListener('click', () => {
            AppState.theme = AppState.theme === 'dark' ? 'light' : 'dark';
            localStorage.setItem('sps_theme', AppState.theme);
            applyTheme(AppState.theme);
            btnTheme.innerHTML = AppState.theme === 'dark' ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
            playSound('click');
        });
    }

    // Sound Toggle
    if (btnSound) {
        // Set initial icon
        btnSound.innerHTML = AppState.sound ? '<i class="fa-solid fa-volume-high"></i>' : '<i class="fa-solid fa-volume-xmark"></i>';

        btnSound.addEventListener('click', () => {
            AppState.sound = !AppState.sound;
            localStorage.setItem('sps_sound', AppState.sound);
            btnSound.innerHTML = AppState.sound ? '<i class="fa-solid fa-volume-high"></i>' : '<i class="fa-solid fa-volume-xmark"></i>';
            
            // Stop or resume background music
            if (AppState.sound && AppState.bgMusicEnabled) {
                playBackgroundMusic();
            } else {
                stopBackgroundMusic();
            }
            
            playSound('click');
        });
    }

    // Fullscreen Toggle
    if (btnFullscreen) {
        btnFullscreen.addEventListener('click', () => {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.log(`Error attempting to enable fullscreen: ${err.message}`);
                });
                btnFullscreen.innerHTML = '<i class="fa-solid fa-compress"></i>';
            } else {
                document.exitFullscreen();
                btnFullscreen.innerHTML = '<i class="fa-solid fa-expand"></i>';
            }
            playSound('click');
        });
    }
}

/**
 * ========================================================
 * MUSIC SELECTOR SETUP
 * ========================================================
 * Initialize music selection modal/dropdown.
 */
export function setupMusicSelector() {
    const musicTracks = [
        'Aylex - Keep Pushing.mp3',
        'DRIVE.mp3',
        'Lukrembo - Cheese.mp3',
        'Moavii - Downtown.mp3',
        'Priya Phool.mp3',
        'Sakura-Girl.mp3'
    ];

    const btnMusic = document.getElementById('btn-music');
    if (!btnMusic) return;

    btnMusic.addEventListener('click', () => {
        playSound('click');
        showMusicSelectModal(musicTracks);
    });
}

// Show music selection modal
function showMusicSelectModal(tracks) {
    let existingModal = document.getElementById('music-select-modal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'music-select-modal';
    modal.className = 'modal-overlay';
    
    modal.innerHTML = `
        <div class="modal-content glass-card">
            <div class="modal-header">
                <h2>Select Background Music</h2>
                <button class="close-btn" onclick="document.getElementById('music-select-modal').remove()">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div class="music-list">
                    ${tracks.map(track => `
                        <button class="music-item ${AppState.bgMusic === track ? 'active' : ''}" data-track="${track}">
                            <i class="fa-solid fa-music"></i> ${track.replace('.mp3', '')}
                        </button>
                    `).join('')}
                </div>
                <label class="toggle-label" style="margin-top: 20px;">
                    <input type="checkbox" id="toggle-bg-music" ${AppState.bgMusicEnabled ? 'checked' : ''}>
                    <span>Enable Background Music</span>
                </label>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Close modal on overlay click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });

    // Track selection
    modal.querySelectorAll('.music-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const track = btn.dataset.track;
            AppState.bgMusic = track;
            localStorage.setItem('sps_bgmusic', track);
            
            // Update UI
            modal.querySelectorAll('.music-item').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Play preview if sound is enabled
            if (AppState.sound && AppState.bgMusicEnabled) {
                playBackgroundMusic(track);
            }
            
            playSound('click');
        });
    });

    // Toggle background music on/off
    const toggleBgMusic = modal.querySelector('#toggle-bg-music');
    if (toggleBgMusic) {
        toggleBgMusic.addEventListener('change', (e) => {
            AppState.bgMusicEnabled = e.target.checked;
            localStorage.setItem('sps_bgmusic_enabled', AppState.bgMusicEnabled);
            
            if (AppState.bgMusicEnabled && AppState.sound) {
                playBackgroundMusic();
            } else {
                stopBackgroundMusic();
            }
        });
    }
}

/**
 * ========================================================
 * UTILITY FUNCTIONS
 * ========================================================
 */

// Applies the dark or light class to the body
function applyTheme(theme) {
    if (theme === 'dark') {
        document.body.classList.add('theme-dark');
        document.body.classList.remove('theme-light');
    } else {
        document.body.classList.add('theme-light');
        document.body.classList.remove('theme-dark');
    }
}

// Global Sound Player to be used by other files (offline.js, online.js)
export function playSound(type) {
    if (!AppState.sound) return; // Don't play if muted

    const sounds = {
        click: 'assets/sounds/click.mp3',
        win: 'assets/sounds/win.mp3',
        lose: 'assets/sounds/lose.mp3',
        draw: 'assets/sounds/draw.mp3'
    };

    if (sounds[type]) {
        const audio = new Audio(sounds[type]);
        audio.volume = 0.5;
        audio.play().catch(e => console.log("Audio play blocked by browser."));
    }
}

// Play background music with loop
export function playBackgroundMusic(trackName = AppState.bgMusic) {
    if (!AppState.sound || !AppState.bgMusicEnabled) return;
    
    // Stop existing player
    if (bgMusicPlayer) {
        bgMusicPlayer.pause();
        bgMusicPlayer.currentTime = 0;
    }
    
    bgMusicPlayer = new Audio(`assets/auto_sound/${trackName}`);
    bgMusicPlayer.loop = true;
    bgMusicPlayer.volume = 0.3; // Lower volume for background music
    bgMusicPlayer.play().catch(e => console.log("Background music blocked by browser."));
}

// Stop background music
export function stopBackgroundMusic() {
    if (bgMusicPlayer) {
        bgMusicPlayer.pause();
        bgMusicPlayer.currentTime = 0;
    }
}

// Play special win sounds
export function playWinSound(type) {
    if (!AppState.sound) return;
    
    const sounds = {
        matchWin: 'assets/winnigmatch.wav', // Match win sound
        gameWin: 'assets/winninggame.wav'    // Game win sound
    };
    
    if (sounds[type]) {
        const audio = new Audio(sounds[type]);
        audio.volume = 0.7;
        audio.play().catch(e => console.log("Win sound blocked by browser."));
    }
}

// Show notification with sound
export function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type} pop-in`;
    notification.id = 'game-notification';
    notification.innerHTML = `
        <div class="notification-content">
            <p>${message}</p>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto remove after 4 seconds
    setTimeout(() => {
        notification.classList.add('fade-out');
        setTimeout(() => notification.remove(), 300);
    }, 4000);
}

// Basic profile update check (If user is logged in via Firebase)
function updateUIBasedOnAuth() {
    const profileSection = document.getElementById('user-profile-section');
    const storedUser = localStorage.getItem('sps_user');

    if (profileSection && storedUser) {
        try {
            const user = JSON.parse(storedUser);
            profileSection.innerHTML = `
                <div class="logged-in-badge">
                    <img src="${user.photoURL || 'assets/images/default-avatar.png'}" alt="Profile" class="header-avatar" onerror="this.src='assets/images/default-avatar.png'">
                    <span>${user.displayName || 'Player'}</span>
                    <button id="btn-logout" class="icon-btn text-muted"><i class="fa-solid fa-right-from-bracket"></i></button>
                </div>
            `;

            // Setup Logout listener
            document.getElementById('btn-logout').addEventListener('click', () => {
                localStorage.removeItem('sps_user');
                window.location.reload();
            });
        } catch (e) {
            console.error("Error parsing user data", e);
        }
    }
}

export function getMatchConfig() {
    const fallback = { matchName: 'Quick Match', totalMatches: 5 };
    const raw = localStorage.getItem(MATCH_CONFIG_KEY);

    if (!raw) return fallback;

    try {
        const parsed = JSON.parse(raw);
        const totalMatches = Number(parsed.totalMatches);
        const safeMatches = Number.isFinite(totalMatches)
            ? Math.min(20, Math.max(1, totalMatches))
            : fallback.totalMatches;

        const safeName = String(parsed.matchName || fallback.matchName).trim().slice(0, 40) || fallback.matchName;
        return { matchName: safeName, totalMatches: safeMatches };
    } catch {
        return fallback;
    }
}

export function setupMatchSettingsButton() {
    const btnMatchSettings = document.getElementById('btn-match-settings');
    if (!btnMatchSettings) return;

    btnMatchSettings.addEventListener('click', () => {
        playSound('click');
        showMatchSettingsModal();
    });
}

function showMatchSettingsModal() {
    const existing = document.getElementById('match-settings-modal');
    if (existing) existing.remove();

    const current = getMatchConfig();
    const modal = document.createElement('div');
    modal.id = 'match-settings-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content glass-card">
            <div class="modal-header">
                <h2>Match Settings</h2>
                <button class="close-btn" id="btn-close-match-settings">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="match-name-input">Match Name</label>
                    <input id="match-name-input" class="glass-input" type="text" maxlength="40" value="${current.matchName}">
                </div>
                <div class="form-group" style="margin-top: 12px;">
                    <label for="match-count-input">Number of Games (1-20)</label>
                    <input id="match-count-input" class="glass-input" type="number" min="1" max="20" value="${current.totalMatches}">
                </div>
                <div class="overlay-buttons" style="margin-top: 16px;">
                    <button id="btn-save-match-settings" class="btn btn-neon btn-neon-green">Save Match</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });

    document.getElementById('btn-close-match-settings').addEventListener('click', close);
    document.getElementById('btn-save-match-settings').addEventListener('click', () => {
        const name = document.getElementById('match-name-input').value.trim() || 'Quick Match';
        const countRaw = Number(document.getElementById('match-count-input').value);
        const totalMatches = Math.min(20, Math.max(1, Number.isFinite(countRaw) ? countRaw : 5));

        localStorage.setItem(MATCH_CONFIG_KEY, JSON.stringify({
            matchName: name.slice(0, 40),
            totalMatches
        }));

        window.dispatchEvent(new CustomEvent('sps:match-config-updated'));
        showNotification(`Match saved: ${name.slice(0, 40)} (${totalMatches} games)`, 'success');
        close();
    });
}

export function addGameHistory(entry) {
    const existing = getGameHistory();
    const next = [{
        ...entry,
        createdAt: new Date().toISOString()
    }, ...existing].slice(0, 100);

    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function getGameHistory() {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function setupHistoryButton() {
    const btnHistory = document.getElementById('btn-history');
    if (!btnHistory) return;

    btnHistory.addEventListener('click', () => {
        playSound('click');
        showHistoryModal();
    });
}

function showHistoryModal() {
    const existing = document.getElementById('history-modal');
    if (existing) existing.remove();

    const history = getGameHistory();
    const rows = history.length
        ? history.map((item) => `
            <div class="history-item">
                <strong>${item.mode || 'Mode'}</strong>
                <p>${item.matchName || 'Quick Match'} | ${item.result || 'Result'} | ${item.score || '-'}</p>
                <small>${new Date(item.createdAt).toLocaleString()}</small>
            </div>
          `).join('')
        : '<p class="text-muted">No game history yet.</p>';

    const modal = document.createElement('div');
    modal.id = 'history-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content glass-card">
            <div class="modal-header">
                <h2>Game History</h2>
                <button class="close-btn" id="btn-close-history">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div class="history-list">${rows}</div>
                <div class="overlay-buttons" style="margin-top: 14px;">
                    <button id="btn-clear-history" class="btn btn-outline">Clear History</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });

    document.getElementById('btn-close-history').addEventListener('click', close);
    document.getElementById('btn-clear-history').addEventListener('click', () => {
        localStorage.removeItem(HISTORY_KEY);
        close();
        showHistoryModal();
    });
}

function setupIndexSettingsButton() {
    const btnIndexSettings = document.getElementById('btn-index-settings');
    if (!btnIndexSettings) return;

    btnIndexSettings.addEventListener('click', () => {
        playSound('click');
        showIndexSettingsModal();
    });
}

function getWalletBalance() {
    const raw = Number(localStorage.getItem(WALLET_KEY));
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return raw;
}

function saveWalletBalance(value) {
    const safe = Math.max(0, Number(value) || 0);
    localStorage.setItem(WALLET_KEY, String(safe));
}

function showIndexSettingsModal() {
    const existing = document.getElementById('index-settings-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'index-settings-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content glass-card">
            <div class="modal-header">
                <h2>Settings</h2>
                <button class="close-btn" id="btn-close-index-settings">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="theme-select">Theme</label>
                    <select id="theme-select" class="glass-input">
                        <option value="dark" ${AppState.theme === 'dark' ? 'selected' : ''}>Dark</option>
                        <option value="light" ${AppState.theme === 'light' ? 'selected' : ''}>Light</option>
                    </select>
                </div>

                <div class="form-group" style="margin-top: 12px;">
                    <label for="wallet-amount-input">Wallet Amount</label>
                    <input id="wallet-amount-input" class="glass-input" type="number" min="1" step="1" placeholder="Enter amount">
                    <p class="text-muted" style="margin-top: 6px;">Balance: <span id="wallet-balance-text">${getWalletBalance()}</span></p>
                </div>

                <div class="overlay-buttons" style="margin-top: 12px; gap: 8px; display: flex;">
                    <button id="btn-load-money" class="btn btn-neon btn-neon-green">Load Money</button>
                    <button id="btn-withdraw-money" class="btn btn-outline">Withdraw Money</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    const balanceEl = modal.querySelector('#wallet-balance-text');

    const refreshBalance = () => {
        balanceEl.innerText = String(getWalletBalance());
    };

    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });

    modal.querySelector('#btn-close-index-settings').addEventListener('click', close);

    modal.querySelector('#theme-select').addEventListener('change', (e) => {
        AppState.theme = e.target.value;
        localStorage.setItem('sps_theme', AppState.theme);
        applyTheme(AppState.theme);
        showNotification(`Theme set to ${AppState.theme}`, 'success');
    });

    modal.querySelector('#btn-load-money').addEventListener('click', () => {
        const amount = Number(modal.querySelector('#wallet-amount-input').value);
        if (!Number.isFinite(amount) || amount <= 0) {
            showNotification('Enter a valid load amount.', 'warning');
            return;
        }

        const next = getWalletBalance() + amount;
        saveWalletBalance(next);
        refreshBalance();
        showNotification(`Loaded ${amount} coins.`, 'success');
    });

    modal.querySelector('#btn-withdraw-money').addEventListener('click', () => {
        const amount = Number(modal.querySelector('#wallet-amount-input').value);
        if (!Number.isFinite(amount) || amount <= 0) {
            showNotification('Enter a valid withdraw amount.', 'warning');
            return;
        }

        const current = getWalletBalance();
        if (amount > current) {
            showNotification('Insufficient balance to withdraw.', 'error');
            return;
        }

        saveWalletBalance(current - amount);
        refreshBalance();
        showNotification(`Withdrawn ${amount} coins.`, 'success');
    });
}