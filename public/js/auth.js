/**
 * ========================================================
 * AUTH.JS - FIREBASE AUTHENTICATION & FIRESTORE
 * ========================================================
 * Handles Email/Password login, Google login, and creating 
 * user database records in Firestore.
 */

// --- 1. IMPORT FIREBASE SDKs ---
// These match the script tags we put in login.html
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    GoogleAuthProvider, 
    signInWithPopup, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDoc 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// --- 2. FIREBASE CONFIGURATION ---
const isFirebaseConfigured = !Object.values(firebaseConfig).some((value) =>
    typeof value === 'string' && value.startsWith('YOUR_')
);

let auth = null;
let db = null;

if (isFirebaseConfigured) {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
} else {
    console.warn('Firebase client config is not set yet. Update public/js/firebase-config.js to enable login.');
}

// --- 3. DOM ELEMENTS ---
const elements = {
    tabLogin: document.getElementById('tab-login'),
    tabSignup: document.getElementById('tab-signup'),
    nameGroup: document.getElementById('name-group'),
    authTitle: document.getElementById('auth-title'),
    authForm: document.getElementById('auth-form'),
    userName: document.getElementById('user-name'),
    userEmail: document.getElementById('user-email'),
    userPassword: document.getElementById('user-password'),
    btnSubmit: document.getElementById('btn-auth-submit'),
    btnGoogle: document.getElementById('btn-google'),
    authMessage: document.getElementById('auth-message')
};

// State variable to track if we are logging in or signing up
let isSignupMode = false;

// Only run DOM logic if we are actually on the login page
if (elements.authForm) {
    initUIControls();
}

/**
 * ========================================================
 * UI TOGGLE LOGIC (LOGIN VS SIGNUP)
 * ========================================================
 */
function initUIControls() {
    if (!isFirebaseConfigured) {
        showMessage('Add your Firebase web config in public/js/firebase-config.js before using login.', 'error');
    }

    elements.tabLogin.addEventListener('click', () => {
        isSignupMode = false;
        elements.tabLogin.classList.add('active');
        elements.tabSignup.classList.remove('active');
        elements.nameGroup.classList.add('hidden');
        elements.authTitle.innerText = "Welcome Back";
        elements.btnSubmit.innerText = "Login";
        elements.userName.removeAttribute('required');
        clearMessage();
    });

    elements.tabSignup.addEventListener('click', () => {
        isSignupMode = true;
        elements.tabSignup.classList.add('active');
        elements.tabLogin.classList.remove('active');
        elements.nameGroup.classList.remove('hidden');
        elements.authTitle.innerText = "Create Account";
        elements.btnSubmit.innerText = "Sign Up";
        elements.userName.setAttribute('required', 'true');
        clearMessage();
    });

    // Form Submission Handler
    elements.authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = elements.userEmail.value.trim();
        const password = elements.userPassword.value.trim();
        const name = elements.userName.value.trim();

        elements.btnSubmit.innerText = "Processing...";
        elements.btnSubmit.disabled = true;

        if (isSignupMode) {
            handleEmailSignup(email, password, name);
        } else {
            handleEmailLogin(email, password);
        }
    });

    // Google Login Handler
    elements.btnGoogle.addEventListener('click', handleGoogleLogin);
}

/**
 * ========================================================
 * AUTHENTICATION LOGIC
 * ========================================================
 */
async function handleEmailSignup(email, password, name) {
    if (!auth || !db) {
        showMessage('Firebase is not configured yet.', 'error');
        resetSubmitButton('Sign Up');
        return;
    }

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Save user profile to Firestore
        await createUserProfile(user, name);
        
        showMessage("Account created successfully! Redirecting...", "success");
    } catch (error) {
        showMessage(getErrorMessage(error.code), "error");
        resetSubmitButton("Sign Up");
    }
}

async function handleEmailLogin(email, password) {
    if (!auth) {
        showMessage('Firebase is not configured yet.', 'error');
        resetSubmitButton('Login');
        return;
    }

    try {
        await signInWithEmailAndPassword(auth, email, password);
        showMessage("Logged in successfully! Redirecting...", "success");
    } catch (error) {
        showMessage("Invalid email or password.", "error");
        resetSubmitButton("Login");
    }
}

async function handleGoogleLogin() {
    if (!auth || !db) {
        showMessage('Firebase is not configured yet.', 'error');
        return;
    }

    const provider = new GoogleAuthProvider();
    try {
        const userCredential = await signInWithPopup(auth, provider);
        const user = userCredential.user;

        // Check if user exists in Firestore, if not, create profile
        const userDoc = await getDoc(doc(db, "Users", user.uid));
        if (!userDoc.exists()) {
            await createUserProfile(user, user.displayName || "Google User");
        }
        
        showMessage("Google Login successful! Redirecting...", "success");
    } catch (error) {
        showMessage(error.message, "error");
    }
}

/**
 * ========================================================
 * DATABASE LOGIC (FIRESTORE)
 * ========================================================
 */
async function createUserProfile(user, displayName) {
    if (!db) return;

    const userRef = doc(db, "Users", user.uid);
    const userData = {
        userId: user.uid,
        name: displayName,
        email: user.email,
        wins: 0,
        losses: 0,
        matchesPlayed: 0,
        createdAt: new Date().toISOString()
    };
    
    await setDoc(userRef, userData);
}

/**
 * ========================================================
 * GLOBAL AUTH STATE LISTENER
 * ========================================================
 * This runs on every page load to check if the user is logged in.
 * It passes user data to localStorage so app.js can show the profile avatar.
 */
if (auth) {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            // Create a simple object to store in localStorage for the UI
            const minimalUser = {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || "Player",
                photoURL: user.photoURL || 'assets/images/default-avatar.png'
            };
            localStorage.setItem('sps_user', JSON.stringify(minimalUser));

            // If we are on the login page and logged in, redirect to home
            if (window.location.pathname.includes('login.html')) {
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1000);
            }
        } else {
            // User is logged out
            localStorage.removeItem('sps_user');
        }
    });
}

/**
 * ========================================================
 * HELPER FUNCTIONS
 * ========================================================
 */
function showMessage(msg, type) {
    if (!elements.authMessage) return;
    elements.authMessage.innerText = msg;
    elements.authMessage.className = `message-box ${type === 'error' ? 'text-neon-red' : 'text-neon-green'}`;
    elements.authMessage.classList.remove('hidden');
}

function clearMessage() {
    if (!elements.authMessage) return;
    elements.authMessage.innerText = "";
    elements.authMessage.classList.add('hidden');
}

function resetSubmitButton(text) {
    elements.btnSubmit.innerText = text;
    elements.btnSubmit.disabled = false;
}

function getErrorMessage(errorCode) {
    switch (errorCode) {
        case 'auth/email-already-in-use': return 'This email is already registered.';
        case 'auth/weak-password': return 'Password should be at least 6 characters.';
        case 'auth/invalid-email': return 'Please enter a valid email address.';
        default: return 'An error occurred. Please try again.';
    }
}