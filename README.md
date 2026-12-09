# Mini Cricket 2D — HTML5 Canvas Edition

A complete, responsive HTML5/CSS/JavaScript browser port of **Mini Cricket 2D**, ready for local play and static deployment on **Vercel**.

## Features
- **HTML5 Canvas 2D Stadium**: Mowed turf stripes, boundary rope, 30-yard dotted circle, center clay pitch with creases, floodlights, animated cheering audience, fielders, and scattering wooden stumps.
- **Full 2-Innings Match**:
  - **1st Innings**: Bat against 6 AI bowling styles (`Fast`, `Outswing`, `Inswing`, `Yorker`, `Bouncer`, `Spin`).
  - **2nd Innings**: Aim your bowling line and defend your target against the AI batsman.
  - **Scoring & Wickets**: `0, 1, 2, 3, 4, 6` runs, `2 overs` (12 balls) per innings, `3 wickets` (`Clean Bowled`, `LBW`, `Caught`, `Caught Behind`).
- **Desktop & Mobile Responsive**:
  - Keyboard controls: `ArrowLeft` / `ArrowRight`, `Space`, `Escape`.
  - Mobile touch controls: On-screen `LEFT`, `HIT / BOWL`, `RIGHT`, `Pause`, and `Sound` buttons.
- **Sound Effects**: Preloaded `.wav` audio effects (`bat_hit`, `ball_bounce`, `crowd_cheer`, `wicket`, `victory`, `defeat`, `button_click`) with mute toggle.

## Controls

| Action | Desktop | Mobile / Tablet |
| --- | --- | --- |
| Move or aim | `ArrowLeft` / `ArrowRight` | LEFT / RIGHT buttons |
| Hit or bowl | `Space` | HIT / BOWL button |
| Pause or resume | `Escape` or Pause button | Pause button |
| Sound | Sound button | Sound button |

## Project Structure
```text
MiniCricketWeb/
├── vercel.json
├── README.md
└── public/
    ├── index.html
    ├── css/
    │   └── style.css
    ├── js/
    │   ├── main.js
    │   ├── game.js
    │   ├── player.js
    │   ├── ball.js
    │   ├── bowler.js
    │   └── sound.js
    └── assets/
        ├── images/
        └── sounds/
```

## Browser Support
The game uses JavaScript ES modules, the Canvas 2D API, pointer events, and `CanvasRenderingContext2D.roundRect()`. Use a recent version of Chrome, Edge, Firefox, or Safari for the best experience.

## Requirements
- A modern browser with HTML5 Canvas and ES module support.
- Python 3 (only if using the local server command below), or another static HTTP server.
- No package installation or build step is required for the game itself.

## Match Format
Each match has two innings of two overs each. Bat first against the computer, then bowl to defend the target. The innings and result screens guide you through the match; use the on-screen buttons or keyboard controls to continue.

## Code Overview
- `main.js` starts the game after the page has loaded.
- `game.js` manages match states, input, the stadium scene, and scoring flow.
- `player.js`, `bowler.js`, and `ball.js` contain the player, bowling, and ball behaviour.
- `sound.js` loads and plays the game's sound effects.
- `css/style.css` contains the responsive page and control styling.

## Run Locally
Serve the `public/` folder with any static HTTP server:
```powershell
cd C:\Users\sekar\mini cricket\mini-cricket-2d
python -m http.server 4173 --directory public
```
Then open **http://localhost:4173** in your browser.

## Troubleshooting
- If the game does not load from a file opened with `file://`, start the local HTTP server described above.
- If sound is silent at first, click or press a key in the game once to allow the browser to enable audio.
- If the page looks out of date after deployment, refresh the browser and clear the site's cached files if needed.

## Accessibility
- The page includes a keyboard skip link and a text fallback for the game canvas.
- Mobile browsers can zoom the page, and controls have visible keyboard focus styles.
- Reduced-motion preferences and high-contrast display modes are respected.
- The match pauses automatically when the browser tab is hidden during play.

## Deploy to Vercel
1. Push this repository to GitHub. The included `vercel.json` publishes the `public/` directory, so deploy from the repository root or import the repository in the Vercel dashboard:
   ```powershell
   cd C:\Users\sekar\.gemini\antigravity\scratch\MiniCricketWeb
   npx vercel --prod
   ```
2. `vercel.json` configures `"outputDirectory": "public"` and `"cleanUrls": true`, so Vercel serves `public/index.html` automatically at `/`.
