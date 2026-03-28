import { playSound } from './app.js';
import socket from './socket.js';

const elements = {
    hostSetupView: document.getElementById('host-setup-view'),
    inviteView: document.getElementById('invite-view'),
    joinerView: document.getElementById('joiner-view'),
    setupSubtitle: document.getElementById('setup-subtitle'),
    form: document.getElementById('match-setup-form'),
    matchName: document.getElementById('match-name'),
    matchRounds: document.getElementById('match-rounds'),
    matchAmount: document.getElementById('match-amount'),
    btnCreate: document.getElementById('btn-create-match'),
    inviteLink: document.getElementById('invite-link'),
    btnCopy: document.getElementById('btn-copy-link'),
    waitingStatus: document.getElementById('waiting-status'),
    joinerStatus: document.getElementById('joiner-status'),
    btnCancel: document.getElementById('btn-cancel-match'),
    setupError: document.getElementById('setup-error')
};

const joinRoomId = getRoomIdFromPath();

window.addEventListener('DOMContentLoaded', () => {
    if (joinRoomId) {
        localStorage.setItem('sps_mode', 'match');
        enterJoinerMode(joinRoomId);
    } else {
        localStorage.setItem('sps_mode', 'match');
        enterHostMode();
    }

    bindCommonEvents();
});

function bindCommonEvents() {
    if (elements.form) {
        elements.form.addEventListener('submit', (event) => {
            event.preventDefault();
            createMatch();
        });
    }

    if (elements.btnCopy) {
        elements.btnCopy.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(elements.inviteLink.value);
                playSound('click');
                elements.waitingStatus.innerText = 'Invite link copied. Share it with Player 2.';
            } catch (error) {
                showError('Could not copy automatically. Please copy the link manually.');
            }
        });
    }

    if (elements.btnCancel) {
        elements.btnCancel.addEventListener('click', () => {
            playSound('click');
            const roomId = sessionStorage.getItem('sps_room_id');
            if (roomId) {
                socket.emit('leave_room', { roomId });
            }
            sessionStorage.removeItem('sps_room_id');
            sessionStorage.removeItem('sps_role');
            window.location.href = 'index.html';
        });
    }

    socket.on('room_error', ({ message }) => {
        showError(message || 'Unable to join this match.');
        if (elements.joinerStatus) {
            elements.joinerStatus.innerText = 'Join failed. Use a valid invite link.';
        }
    });

    socket.on('waiting_status', ({ message, playersConnected, maxPlayers }) => {
        const text = `${message} (${playersConnected}/${maxPlayers})`;
        if (elements.waitingStatus && !elements.waitingStatus.classList.contains('hidden')) {
            elements.waitingStatus.innerText = text;
        }
        if (elements.joinerStatus && !elements.joinerStatus.classList.contains('hidden')) {
            elements.joinerStatus.innerText = text;
        }
    });

    socket.on('match_start', (payload) => {
        const roomId = payload.roomId;
        sessionStorage.setItem('sps_room_id', roomId);
        if (!sessionStorage.getItem('sps_role')) {
            // Role is set by room_joined, but keep a fallback in case the event order differs.
            sessionStorage.setItem('sps_role', joinRoomId ? 'guest' : 'host');
        }

        playSound('win');
        window.location.href = `game.html?room=${encodeURIComponent(roomId)}`;
    });

    socket.on('room_joined', ({ roomId, role }) => {
        sessionStorage.setItem('sps_room_id', roomId);
        sessionStorage.setItem('sps_role', role);
    });
}

function enterHostMode() {
    hide(elements.joinerView);
    show(elements.hostSetupView);
    elements.setupSubtitle.innerText = 'Create a private match and share your invite link.';
}

function enterJoinerMode(roomId) {
    hide(elements.hostSetupView);
    hide(elements.inviteView);
    show(elements.joinerView);
    elements.setupSubtitle.innerText = 'Private invite detected. Joining room...';
    if (elements.joinerStatus) {
        elements.joinerStatus.innerText = 'Connecting to room...';
    }

    socket.emit('join_room', { roomId });
}

function createMatch() {
    clearError();

    const matchName = elements.matchName.value.trim();
    const totalRounds = Number(elements.matchRounds.value);
    const matchAmount = elements.matchAmount.value.trim();

    if (!matchName) {
        showError('Match Name is required.');
        return;
    }

    elements.btnCreate.disabled = true;
    elements.btnCreate.innerText = 'Creating...';

    socket.emit('create_room', {
        matchName,
        totalRounds,
        matchAmount: matchAmount || null
    });

    socket.once('room_created', ({ roomId }) => {
        sessionStorage.setItem('sps_room_id', roomId);
        sessionStorage.setItem('sps_role', 'host');

        hide(elements.hostSetupView);
        show(elements.inviteView);

        const inviteLink = `${window.location.origin}/match/${roomId}`;
        elements.inviteLink.value = inviteLink;
        elements.waitingStatus.innerText = 'Waiting for second player... (1/2)';

        elements.btnCreate.disabled = false;
        elements.btnCreate.innerText = 'Create Match';
        playSound('click');
    });
}

function getRoomIdFromPath() {
    const parts = window.location.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && parts[0] === 'match') {
        return parts[1];
    }

    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('roomId');
}

function showError(message) {
    if (!elements.setupError) return;
    elements.setupError.innerText = message;
    elements.setupError.classList.remove('hidden');
}

function clearError() {
    if (!elements.setupError) return;
    elements.setupError.innerText = '';
    elements.setupError.classList.add('hidden');
}

function show(element) {
    if (!element) return;
    element.classList.remove('hidden');
}

function hide(element) {
    if (!element) return;
    element.classList.add('hidden');
}
