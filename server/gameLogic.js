/**
 * ========================================================
 * GAMELOGIC.JS - SERVER-SIDE RULES ENGINE
 * ========================================================
 * Responsibilities:
 * 1. Calculate the winner between two moves.
 * 2. Return a standardized result object for the socket handler.
 * 3. Prevent client-side cheating by strictly enforcing rules here.
 */

/**
 * Determines the outcome of a Rock-Paper-Scissors match.
 *
 * @param {string} move1 - The move chosen by Player 1 ('rock', 'paper', 'scissors')
 * @param {string} move2 - The move chosen by Player 2 ('rock', 'paper', 'scissors')
 * @returns {Object} An object containing the win/lose/draw status for both players.
 */
function calculateWinner(move1, move2) {
    // 1. Handle the Draw Condition first to save processing time
    if (move1 === move2) {
        return {
            p1Result: 'draw',
            p2Result: 'draw'
        };
    }

    // 2. Define all the ways Player 1 can win
    const p1Wins =
        (move1 === 'rock' && move2 === 'scissors') ||
        (move1 === 'paper' && move2 === 'rock') ||
        (move1 === 'scissors' && move2 === 'paper');

    // 3. Evaluate and return the results
    if (p1Wins) {
        return {
            p1Result: 'win',
            p2Result: 'lose'
        };
    } else {
        // If it's not a draw, and P1 didn't win, P2 must be the winner
        return {
            p1Result: 'lose',
            p2Result: 'win'
        };
    }
}

// Export the function so socketHandler.js can use it
module.exports = {
    calculateWinner
};