/**
 * main.js
 * -------
 * Entry point for the HTML5 Canvas Mini Cricket 2D browser game.
 */

import { Game } from "./game.js";

window.addEventListener("DOMContentLoaded", () => {
  try {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) {
      throw new Error("Could not find #gameCanvas element.");
    }
    const game = new Game(canvas);
    window.__miniCricketGame = game;
    game.start();
  } catch (err) {
    console.error("Failed to initialize Mini Cricket 2D:", err);
    const message = document.createElement("p");
    message.setAttribute("role", "alert");
    message.textContent = "The game could not start. Please refresh the page or try a modern browser.";
    message.style.cssText = "max-width: 680px; margin: 24px auto; padding: 16px; color: #eef4fb; background: #7f1d1d; border-radius: 10px; text-align: center;";
    document.querySelector(".app-shell")?.append(message);
  }
});
