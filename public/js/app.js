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
    mode: localStorage.getItem('sps_mode') || null
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    applyTheme(AppState.theme);
    setupNavigation();
    setupGlobalControls();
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