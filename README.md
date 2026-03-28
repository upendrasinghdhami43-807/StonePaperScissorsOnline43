# 🪨 📄 ✂️ Stone Paper Scissors Online - Real-Time Multiplayer

A premium, full-stack web application featuring real-time multiplayer gameplay, built with a modular Node.js backend and a glassmorphic Vanilla JavaScript frontend.

## 🚀 Features

-   **Three Gameplay Modes:**
    -   **Online Multiplayer:** Real-time matchmaking using Socket.io rooms.
    -   **Offline (vs CPU):** 4 difficulty levels (Easy, Normal, Hard, and Impossible).
    -   **Local (2-Player):** Shared-device mode with a "blind-pick" mechanism for fairness.
-   **Authentication:** Firebase Auth (Email/Password & Google Login).
-   **Persistent Stats:** Firestore integration to track wins, losses, and match history.
-   **Premium UI/UX:**
    -   Dark/Light mode toggle.
    -   Responsive "Glassmorphism" design.
    -   Radar-style matchmaking animation.
    -   Fullscreen support and immersive sound effects.

## 🛠️ Technology Stack

-   **Frontend:** HTML5, CSS3 (Custom Variables & Animations), Vanilla JavaScript (ES6 Modules).
-   **Backend:** Node.js, Express.js.
-   **Real-Time:** Socket.io (WebSockets).
-   **Database/Auth:** Firebase (Authentication & Firestore).

## 📁 Project Structure

```text
rps-game/
├── public/                # Client-side assets
│   ├── css/style.css      # Custom Neon-Dark styles
│   ├── js/                # Modular JS logic
│   │   ├── app.js         # Navigation & UI Controller
│   │   ├── online.js      # Socket.io Client logic
│   │   └── auth.js        # Firebase Auth logic
│   └── index.html         # Main Entry Point
├── server/                # Server-side logic
│   ├── server.js          # Express & Socket.io setup
│   ├── socketHandler.js   # Real-time event routing
│   ├── matchMaker.js      # Player pairing logic
│   └── gameLogic.js       # Authoritative win/loss rules
├── config/                # Configuration
│   └── firebase.js        # Firebase Admin SDK setup
└── .env                   # Sensitive Environment Variables