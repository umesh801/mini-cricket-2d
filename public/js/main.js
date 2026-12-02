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
  }
});
