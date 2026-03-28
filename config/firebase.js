/**
 * ========================================================
 * CONFIG/FIREBASE.JS - BACKEND ADMIN SETUP
 * ========================================================
 * Initializes the Firebase Admin SDK. 
 * This allows the Node.js server to securely interact with 
 * Firestore (e.g., updating user stats after a match).
 */

const admin = require('firebase-admin');
require('dotenv').config();

let db = null;

try {
    const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

    if (!rawServiceAccount) {
        console.warn('⚠️ FIREBASE_SERVICE_ACCOUNT_KEY not found. Firebase Admin features are disabled until you add it.');
    } else {
        // Parse the secure service account key from the .env file
        const serviceAccount = JSON.parse(rawServiceAccount);

        // Initialize the Admin SDK
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });

        db = admin.firestore();
        console.log('✅ Firebase Admin SDK initialized successfully.');
    }

} catch (error) {
    console.error('❌ Error initializing Firebase Admin SDK:', error.message);
    console.warn('⚠️ Make sure your .env file contains a valid FIREBASE_SERVICE_ACCOUNT_KEY JSON string.');
}

// Export the initialized database instance so the server can use it.
// When not configured yet, db remains null by design.

module.exports = { admin, db };