/**
 * game.js
 * -------
 * Main Game controller for the HTML5 Canvas Mini Cricket 2D Game.
 * Coordinates states (MENU, INSTRUCTIONS, PLAYING, INNINGS_BREAK, PAUSED, RESULT, EXIT),
 * stadium rendering, animated crowd, fielders, scoreboard HUD, sound effects,
 * keyboard + mouse + mobile touch controls, and both innings of play.
 */

import { Ball } from "./ball.js";
import { Bowler } from "./bowler.js";
import { Player } from "./player.js";
import { SoundManager } from "./sound.js";

class Button {
  constructor(rect, text, bgColor = "#208a56", hoverColor = "#2cac6c", textColor = "#ffffff") {
    this.x = rect[0];
    this.y = rect[1];
    this.w = rect[2];
    this.h = rect[3];
    this.text = text;
    this.bgColor = bgColor;
    this.hoverColor = hoverColor;
    this.textColor = textColor;
    this.isHovered = false;
  }

  contains(px, py) {
    return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
  }

  update(px, py) {
    this.isHovered = this.contains(px, py);
  }

  draw(ctx, font = "bold 21px 'Segoe UI', system-ui, sans-serif") {
    // Drop shadow
    ctx.fillStyle = "#0a121c";
    ctx.beginPath();
    ctx.roundRect(this.x, this.y + 4, this.w, this.h, 12);
    ctx.fill();

    const dy = this.isHovered ? this.y - 1 : this.y;
    ctx.fillStyle = this.isHovered ? this.hoverColor : this.bgColor;
    ctx.beginPath();
    ctx.roundRect(this.x, dy, this.w, this.h, 12);
    ctx.fill();

    ctx.strokeStyle = this.isHovered ? "#ffe06e" : "#d2e6dc";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = this.textColor;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.text, this.x + this.w / 2, dy + this.h / 2 + 1);
  }
}

export class Game {
  static SCREEN_WIDTH = 1100;
  static SCREEN_HEIGHT = 720;

  static PITCH_CX = 550;
  static GROUND_CY = 395;
  static BOUNDARY_RX = 405;
  static BOUNDARY_RY = 258;
  static BOWLER_CREASE_Y = 205;
  static BATSMAN_CREASE_Y = 552;
  static TOP_STUMPS_Y = 192;
  static BOTTOM_STUMPS_Y = 578;

  static MAX_OVERS = 2;
  static BALLS_PER_OVER = 6;
  static MAX_BALLS = Game.MAX_OVERS * Game.BALLS_PER_OVER;
  static MAX_WICKETS = 3;

  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    if (!this.ctx) {
      throw new Error("This browser could not create a 2D canvas context.");
    }
    this.sound = new SoundManager();

    this.images = this._loadImages();
    this.stadiumCanvas = this._buildStadiumCanvas();
    this.crowdMembers = this._createCrowd();

    this.fielders = [
      [320, 275],
      [780, 275],
      [255, 420],
      [845, 420],
      [385, 195],
      [715, 195],
    ];

    this.ball = new Ball(
      Game.PITCH_CX,
      Game.GROUND_CY,
      Game.BOUNDARY_RX,
      Game.BOUNDARY_RY
    );
    this.bowler = new Bowler(Game.PITCH_CX, Game.BOWLER_CREASE_Y);
    this.player = new Player(Game.PITCH_CX, Game.BATSMAN_CREASE_Y);

    const cx = Game.SCREEN_WIDTH / 2;
    this.btnPlay = new Button([cx - 135, 345, 270, 56], "PLAY MATCH", "#1c9458", "#28b66e");
    this.btnInstructions = new Button([cx - 135, 418, 270, 54], "INSTRUCTIONS", "#2262b2", "#347ed6");
    this.btnExit = new Button([cx - 135, 489, 270, 54], "EXIT", "#af3038", "#d4444c");
    this.btnBack = new Button([cx - 125, 608, 250, 50], "BACK TO MENU", "#2262b2", "#347ed6");

    this.btnResume = new Button([cx - 130, 305, 260, 52], "RESUME", "#1c9458", "#28b66e");
    this.btnPauseRestart = new Button([cx - 130, 372, 260, 52], "RESTART MATCH", "#2262b2", "#347ed6");
    this.btnPauseMenu = new Button([cx - 130, 439, 260, 52], "MAIN MENU", "#af3038", "#d4444c");

    this.btnStartInnings2 = new Button([cx - 145, 455, 290, 56], "START 2ND INNINGS", "#1c9458", "#28b66e");
    this.btnResultRestart = new Button([cx - 255, 555, 235, 54], "PLAY AGAIN", "#1c9458", "#28b66e");
    this.btnResultMenu = new Button([cx + 20, 555, 235, 54], "MAIN MENU", "#2262b2", "#347ed6");
    this.btnGoodbyeMenu = new Button([cx - 135, 405, 270, 54], "RETURN TO MENU", "#1c9458", "#28b66e");

    this.allButtons = [
      this.btnPlay,
      this.btnInstructions,
      this.btnExit,
      this.btnBack,
      this.btnResume,
      this.btnPauseRestart,
      this.btnPauseMenu,
      this.btnStartInnings2,
      this.btnResultRestart,
      this.btnResultMenu,
      this.btnGoodbyeMenu,
    ];

    this.keysDown = new Set();
    this.touchLeft = false;
    this.touchRight = false;
    this.pointerPos = { x: -1, y: -1 };

    this.state = "MENU";
    this.menuTime = 0;
    this.lastFrameTime = 0;
    this.rafId = null;

    this._resetMatchState();
    this._bindInputs();
  }

  _loadImages() {
    const map = {
      ball: "assets/images/ball.png",
      trophy: "assets/images/trophy.png",
      bat_icon: "assets/images/bat_icon.png",
    };
    const loaded = {};
    for (const [key, src] of Object.entries(map)) {
      const img = new Image();
      img.onload = () => {
        loaded[key] = img;
        if (key === "ball") {
          this.ball.setSprite(img);
        }
      };
      img.onerror = () => {
        loaded[key] = null;
      };
      img.src = src;
    }
    return loaded;
  }

  _toCanvasCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: -1, y: -1 };
    return {
      x: ((clientX - rect.left) / rect.width) * Game.SCREEN_WIDTH,
      y: ((clientY - rect.top) / rect.height) * Game.SCREEN_HEIGHT,
    };
  }

  _bindInputs() {
    window.addEventListener("keydown", (e) => {
      this.sound.unlock();
      if (["ArrowLeft", "ArrowRight", "Space", " "].includes(e.key) || e.code === "Space") {
        e.preventDefault();
      }
      this.keysDown.add(e.code);

      if (e.repeat) return;

      if (e.code === "Escape") {
        if (this.state === "PLAYING") {
          this.sound.play("click");
          this.state = "PAUSED";
        } else if (this.state === "PAUSED") {
          this.sound.play("click");
          this.state = "PLAYING";
        } else if (this.state === "INSTRUCTIONS") {
          this.sound.play("click");
          this.state = "MENU";
        }
      } else if (e.code === "Space" || e.code === "Enter") {
        this._handlePrimaryAction();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keysDown.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keysDown.clear();
      this.touchLeft = false;
      this.touchRight = false;
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.keysDown.clear();
        this.touchLeft = false;
        this.touchRight = false;
        if (this.state === "PLAYING") this.state = "PAUSED";
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      this.pointerPos = this._toCanvasCoords(e.clientX, e.clientY);
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      this.sound.unlock();
      const pos = this._toCanvasCoords(e.clientX, e.clientY);
      this.pointerPos = pos;
      this._handleCanvasClick(pos.x, pos.y);
    });

    // External HTML UI controls (Mute, Pause, Mobile Touch buttons)
    const btnMute = document.getElementById("btnMute");
    if (btnMute) {
      btnMute.addEventListener("click", () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        btnMute.textContent = muted ? "🔇 Muted" : "🔊 Sound On";
        btnMute.setAttribute("aria-pressed", String(muted));
      });
    }

    const btnTopPause = document.getElementById("btnTopPause");
    if (btnTopPause) {
      btnTopPause.addEventListener("click", () => {
        this.sound.unlock();
        if (this.state === "PLAYING") {
          this.sound.play("click");
          this.state = "PAUSED";
        } else if (this.state === "PAUSED") {
          this.sound.play("click");
          this.state = "PLAYING";
        }
      });
    }

    const bindHoldButton = (id, onStart, onEnd) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.sound.unlock();
        el.classList.add("active");
        onStart();
      });
      const release = (e) => {
        if (e) e.preventDefault();
        el.classList.remove("active");
        onEnd();
      };
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      el.addEventListener("pointerleave", release);
    };

    bindHoldButton(
      "btnTouchLeft",
      () => {
        this.touchLeft = true;
      },
      () => {
        this.touchLeft = false;
      }
    );

    bindHoldButton(
      "btnTouchRight",
      () => {
        this.touchRight = true;
      },
      () => {
        this.touchRight = false;
      }
    );

    bindHoldButton(
      "btnTouchAction",
      () => {
        this._handlePrimaryAction();
      },
      () => {}
    );
  }

  _handlePrimaryAction() {
    if (this.state === "PLAYING") {
      if (this.innings === 1) {
        if (this.deliveryPhase === "bowling" || this.deliveryPhase === "ball_in_play") {
          this.player.swingBat();
        }
      } else if (this.deliveryPhase === "waiting_to_bowl") {
        this.deliveryPhase = "bowling";
        this.bowler.startRunup(this.bowlAimX);
      }
    } else if (this.state === "INNINGS_BREAK") {
      this.sound.play("click");
      this._startSecondInnings();
    }
  }

  _handleCanvasClick(px, py) {
    if (this.state === "MENU") {
      if (this.btnPlay.contains(px, py)) {
        this.sound.play("click");
        this._resetMatchState();
        this.state = "PLAYING";
      } else if (this.btnInstructions.contains(px, py)) {
        this.sound.play("click");
        this.state = "INSTRUCTIONS";
      } else if (this.btnExit.contains(px, py)) {
        this.sound.play("click");
        this.state = "EXIT";
      }
    } else if (this.state === "INSTRUCTIONS") {
      if (this.btnBack.contains(px, py)) {
        this.sound.play("click");
        this.state = "MENU";
      }
    } else if (this.state === "INNINGS_BREAK") {
      if (this.btnStartInnings2.contains(px, py)) {
        this.sound.play("click");
        this._startSecondInnings();
      }
    } else if (this.state === "PAUSED") {
      if (this.btnResume.contains(px, py)) {
        this.sound.play("click");
        this.state = "PLAYING";
      } else if (this.btnPauseRestart.contains(px, py)) {
        this.sound.play("click");
        this._resetMatchState();
        this.state = "PLAYING";
      } else if (this.btnPauseMenu.contains(px, py)) {
        this.sound.play("click");
        this.state = "MENU";
      }
    } else if (this.state === "RESULT") {
      if (this.btnResultRestart.contains(px, py)) {
        this.sound.play("click");
        this._resetMatchState();
        this.state = "PLAYING";
      } else if (this.btnResultMenu.contains(px, py)) {
        this.sound.play("click");
        this.state = "MENU";
      }
    } else if (this.state === "EXIT") {
      if (this.btnGoodbyeMenu.contains(px, py)) {
        this.sound.play("click");
        this.state = "MENU";
      }
    }
  }

  _buildStadiumCanvas() {
    const off = document.createElement("canvas");
    off.width = Game.SCREEN_WIDTH;
    off.height = Game.SCREEN_HEIGHT;
    const ctx = off.getContext("2d");

    // 1. Twilight stadium sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, Game.SCREEN_HEIGHT);
    skyGrad.addColorStop(0, "#0e182a");
    skyGrad.addColorStop(1, "#1e304c");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, Game.SCREEN_WIDTH, Game.SCREEN_HEIGHT);

    // 2. Stepped seating stands
    ctx.fillStyle = "#262e42";
    ctx.strokeStyle = "#3a4660";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(550, 387, 505, 311, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#303a52";
    ctx.beginPath();
    ctx.ellipse(550, 387, 478, 295, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Ad boards ring
    ctx.fillStyle = "#185636";
    ctx.strokeStyle = "#f5c642";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(550, 388, 454, 280, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. Green cricket outfield with mowed stripes clipped inside oval
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      Game.PITCH_CX,
      Game.GROUND_CY,
      Game.BOUNDARY_RX + 32,
      Game.BOUNDARY_RY + 20,
      0,
      0,
      Math.PI * 2
    );
    ctx.clip();

    ctx.fillStyle = "#2c9252";
    ctx.fillRect(0, 0, Game.SCREEN_WIDTH, Game.SCREEN_HEIGHT);

    const stripeW = 44;
    ctx.fillStyle = "rgba(54, 162, 92, 0.45)";
    for (let sx = 0, idx = 0; sx < Game.SCREEN_WIDTH; sx += stripeW, idx++) {
      if (idx % 2 === 0) {
        ctx.fillRect(sx, 0, stripeW, Game.SCREEN_HEIGHT);
      }
    }
    ctx.restore();

    // 5. White boundary rope
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(Game.PITCH_CX, Game.GROUND_CY, Game.BOUNDARY_RX, Game.BOUNDARY_RY, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 6. Dotted 30-yard fielding circle
    ctx.fillStyle = "#dcf5e1";
    for (let deg = 0; deg < 360; deg += 7) {
      const rad = (deg * Math.PI) / 180;
      const dx = Game.PITCH_CX + Math.cos(rad) * 228;
      const dy = Game.GROUND_CY + Math.sin(rad) * 146;
      ctx.beginPath();
      ctx.arc(dx, dy, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Center Cricket Pitch
    const pitchW = 108;
    const pitchTop = 174;
    const pitchBottom = 602;
    ctx.fillStyle = "#ceb688";
    ctx.strokeStyle = "#b69e70";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(Game.PITCH_CX - pitchW / 2, pitchTop, pitchW, pitchBottom - pitchTop, 6);
    ctx.fill();
    ctx.stroke();

    // Wear patches
    ctx.fillStyle = "#bca276";
    ctx.beginPath();
    ctx.ellipse(Game.PITCH_CX, 419, 28, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c0a87c";
    ctx.beginPath();
    ctx.ellipse(Game.PITCH_CX, 233, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crease markings
    ctx.strokeStyle = "#f8f8f8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Bowler end
    ctx.moveTo(Game.PITCH_CX - 46, Game.TOP_STUMPS_Y);
    ctx.lineTo(Game.PITCH_CX + 46, Game.TOP_STUMPS_Y);
    ctx.moveTo(Game.PITCH_CX - 54, Game.BOWLER_CREASE_Y);
    ctx.lineTo(Game.PITCH_CX + 54, Game.BOWLER_CREASE_Y);
    // Batsman end
    ctx.moveTo(Game.PITCH_CX - 46, Game.BOTTOM_STUMPS_Y);
    ctx.lineTo(Game.PITCH_CX + 46, Game.BOTTOM_STUMPS_Y);
    ctx.moveTo(Game.PITCH_CX - 42, Game.BATSMAN_CREASE_Y - 12);
    ctx.lineTo(Game.PITCH_CX - 42, Game.BOTTOM_STUMPS_Y + 12);
    ctx.moveTo(Game.PITCH_CX + 42, Game.BATSMAN_CREASE_Y - 12);
    ctx.lineTo(Game.PITCH_CX + 42, Game.BOTTOM_STUMPS_Y + 12);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Game.PITCH_CX - 54, Game.BATSMAN_CREASE_Y);
    ctx.lineTo(Game.PITCH_CX + 54, Game.BATSMAN_CREASE_Y);
    ctx.stroke();

    // 8. Corner Floodlights
    const towers = [
      [78, 92],
      [1022, 92],
      [78, 678],
      [1022, 678],
    ];
    for (const [tx, ty] of towers) {
      ctx.fillStyle = "rgba(255, 250, 210, 0.16)";
      ctx.beginPath();
      ctx.arc(tx, ty, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 252, 230, 0.3)";
      ctx.beginPath();
      ctx.arc(tx, ty, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#dce6f5";
      ctx.beginPath();
      ctx.roundRect(tx - 10, ty - 6, 20, 12, 3);
      ctx.fill();

      ctx.fillStyle = "#ffffeb";
      ctx.beginPath();
      ctx.arc(tx - 5, ty, 3, 0, Math.PI * 2);
      ctx.arc(tx + 5, ty, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    return off;
  }

  _createCrowd() {
    const palette = ["#eb5252", "#4498f5", "#facd41", "#f2f4f8", "#48cd84", "#eb843e"];
    const members = [];
    for (const ringOffset of [14, 30]) {
      const rx = Game.BOUNDARY_RX + 48 + ringOffset;
      const ry = Game.BOUNDARY_RY + 26 + Math.floor(ringOffset * 0.72);
      for (let deg = 0; deg < 360; deg += 7) {
        const rad = ((deg + (ringOffset % 5)) * Math.PI) / 180;
        const x = Game.PITCH_CX + Math.cos(rad) * rx;
        const y = Game.GROUND_CY + Math.sin(rad) * ry;
        if (y > 74 && y < Game.SCREEN_HEIGHT - 14 && x > 24 && x < Game.SCREEN_WIDTH - 24) {
          members.push({
            x,
            y,
            color: palette[Math.floor(Math.random() * palette.length)],
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
    }
    return members;
  }

  _resetMatchState() {
    this.innings = 1;
    this.targetScore = null;

    this.scores = {
      1: { runs: 0, wickets: 0, balls: 0, fours: 0, sixes: 0, history: [] },
      2: { runs: 0, wickets: 0, balls: 0, fours: 0, sixes: 0, history: [] },
    };

    this.deliveryPhase = "waiting_to_bowl";
    this.phaseTimer = 0.0;
    this.bowlAimX = Game.PITCH_CX;
    this.stumpsBroken = false;
    this.stumpScatterT = 0.0;

    this.calloutText = "";
    this.calloutColor = "#ffe060";
    this.calloutTimer = 0.0;

    this.crowdExcitement = 0.0;
    this.particles = [];
    this.matchResultType = "win";
    this.matchResultHeadline = "";
    this.matchResultDetail = "";

    this._configureInningsKits();
    this.bowler.resetForDelivery();
    this.player.resetForBall();
    this.ball.reset();
  }

  _configureInningsKits() {
    if (this.innings === 1) {
      this.player.setTeamColors("#1c5ccd", "#ffd444", "#1444a0");
      this.bowler.setTeamColors("#b92a36", "#ffd04a");
    } else {
      this.player.setTeamColors("#b92a36", "#ffd04a", "#911c26");
      this.bowler.setTeamColors("#1c5ccd", "#ffd444");
    }
  }

  _startSecondInnings() {
    this.innings = 2;
    this.targetScore = this.scores[1].runs + 1;
    this.deliveryPhase = "waiting_to_bowl";
    this.phaseTimer = 0.0;
    this.bowlAimX = Game.PITCH_CX;
    this.stumpsBroken = false;
    this.calloutText = `AI NEEDS ${this.targetScore} RUNS!`;
    this.calloutColor = "#78dcff";
    this.calloutTimer = 2.0;

    this._configureInningsKits();
    this.bowler.resetForDelivery();
    this.player.resetForBall();
    this.ball.reset();
    this.state = "PLAYING";
  }

  _spawnConfetti(x, y, count = 36) {
    const colors = ["#ffd741", "#41dc91", "#55b9ff", "#ff6973", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.7 + Math.random() * 0.7,
        size: 3 + Math.floor(Math.random() * 4),
      });
    }
  }

  _recordDeliveryOutcome(runs, isWicket, bannerText, isBowled = false) {
    const inn = this.scores[this.innings];
    inn.balls += 1;
    inn.runs += runs;
    if (runs === 4) inn.fours += 1;
    else if (runs === 6) inn.sixes += 1;

    if (isWicket) {
      inn.wickets += 1;
      inn.history.push("W");
    } else if (runs === 0) {
      inn.history.push("•");
    } else {
      inn.history.push(String(runs));
    }

    this.calloutText = bannerText;
    this.calloutTimer = 1.45;

    if (isWicket) {
      this.calloutColor = "#ff5f5f";
      this.stumpsBroken = isBowled;
      this.stumpScatterT = 0.0;
      this.crowdExcitement = 1.5;
      this.sound.play("wicket");
      if (this.innings === 2) this.sound.play("crowd_cheer");
    } else if (runs === 4 || runs === 6) {
      this.calloutColor = runs === 6 ? "#ffd844" : "#5ff09b";
      this.crowdExcitement = runs === 6 ? 1.8 : 1.2;
      this.sound.play("crowd_cheer");
      this._spawnConfetti(this.ball.x, this.ball.y, runs === 6 ? 44 : 26);
    } else {
      this.calloutColor = "#e1f0ff";
    }

    this.deliveryPhase = "post_ball";
    this.phaseTimer = 0.0;
  }

  _checkInningsOrMatchEnd() {
    const inn = this.scores[this.innings];

    if (this.innings === 1) {
      if (inn.wickets >= Game.MAX_WICKETS || inn.balls >= Game.MAX_BALLS) {
        this.targetScore = inn.runs + 1;
        this.state = "INNINGS_BREAK";
        return true;
      }
    } else {
      if (inn.runs >= this.targetScore) {
        const wicketsLeft = Game.MAX_WICKETS - inn.wickets;
        this.matchResultType = "lose";
        this.matchResultHeadline = "DEFEAT! AI TEAM WINS";
        this.matchResultDetail = `AI chased ${this.targetScore} with ${wicketsLeft} wicket(s) remaining.`;
        this.state = "RESULT";
        this.sound.play("defeat");
        return true;
      }

      if (inn.wickets >= Game.MAX_WICKETS || inn.balls >= Game.MAX_BALLS) {
        const playerScore = this.scores[1].runs;
        const aiScore = inn.runs;
        if (aiScore < playerScore) {
          const margin = playerScore - aiScore;
          this.matchResultType = "win";
          this.matchResultHeadline = "VICTORY! YOU WON THE MATCH!";
          this.matchResultDetail = `You defended ${playerScore} and won by ${margin} run(s)!`;
          this.state = "RESULT";
          this.sound.play("victory");
          this._spawnConfetti(Game.SCREEN_WIDTH / 2, 240, 75);
        } else if (aiScore === playerScore) {
          this.matchResultType = "tie";
          this.matchResultHeadline = "MATCH TIED!";
          this.matchResultDetail = `Both teams finished locked at ${playerScore} runs!`;
          this.state = "RESULT";
          this.sound.play("crowd_cheer");
        }
        return true;
      }
    }

    return false;
  }

  _prepareNextBall() {
    if (this._checkInningsOrMatchEnd()) return;
    this.deliveryPhase = "waiting_to_bowl";
    this.phaseTimer = 0.0;
    this.stumpsBroken = false;
    this.bowler.resetForDelivery();
    this.player.resetForBall();
    this.ball.reset();
  }

  _formatOvers(balls) {
    return `${Math.floor(balls / Game.BALLS_PER_OVER)}.${balls % Game.BALLS_PER_OVER}`;
  }

  update(dt) {
    this.menuTime += dt;

    for (const btn of this.allButtons) {
      btn.update(this.pointerPos.x, this.pointerPos.y);
    }

    if (this.crowdExcitement > 0) {
      this.crowdExcitement = Math.max(0.0, this.crowdExcitement - dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240.0 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0.0, this.calloutTimer - dt);
    }

    if (this.state !== "PLAYING") return;

    if (this.stumpsBroken) {
      this.stumpScatterT = Math.min(1.0, this.stumpScatterT + dt * 4.5);
    }

    const moveLeft = this.keysDown.has("ArrowLeft") || this.touchLeft;
    const moveRight = this.keysDown.has("ArrowRight") || this.touchRight;

    if (this.innings === 1) {
      if (moveLeft) this.player.moveLeft(dt);
      if (moveRight) this.player.moveRight(dt);
    } else if (this.deliveryPhase === "waiting_to_bowl") {
      if (moveLeft) this.bowlAimX = Math.max(Game.PITCH_CX - 42, this.bowlAimX - 120 * dt);
      if (moveRight) this.bowlAimX = Math.min(Game.PITCH_CX + 42, this.bowlAimX + 120 * dt);
    }

    if (this.deliveryPhase === "waiting_to_bowl") {
      this.phaseTimer += dt;
      const waitLimit = this.innings === 1 ? 0.85 : 1.55;
      if (this.phaseTimer >= waitLimit) {
        this.deliveryPhase = "bowling";
        this.phaseTimer = 0.0;
        const targetAim = this.innings === 2 ? this.bowlAimX : null;
        this.bowler.startRunup(targetAim);
      }
    } else if (this.deliveryPhase === "bowling") {
      const released = this.bowler.update(dt, this.ball);
      if (this.innings === 1) this.player.update(dt);
      else this.player.updateAI(dt, this.ball);

      if (released) {
        this.deliveryPhase = "ball_in_play";
      }
    } else if (this.deliveryPhase === "ball_in_play") {
      this.bowler.update(dt, this.ball);
      if (this.innings === 1) this.player.update(dt);
      else this.player.updateAI(dt, this.ball);

      const ballEvents = this.ball.update(dt);
      if (ballEvents.bounced) {
        this.sound.play("ball_bounce");
      }

      if (this.ball.state === "bowled") {
        const hitResult = this.player.evaluateHit(this.ball);
        if (hitResult !== null) {
          this.sound.play("bat_hit");
        }

        if (this.ball.state === "bowled") {
          // LBW check
          if (
            !this.ball.passedCrease &&
            this.ball.y >= Game.BATSMAN_CREASE_Y + 4 &&
            Math.abs(this.ball.x - this.player.x) <= 12 &&
            Math.abs(this.ball.x - Game.PITCH_CX) <= 15 &&
            this.ball.z <= 28 &&
            !this.player.swingAttemptedThisBall
          ) {
            this.ball.state = "dead";
            this._recordDeliveryOutcome(0, true, "OUT! LBW!", false);
            return;
          }

          if (this.ball.y >= Game.BATSMAN_CREASE_Y + 8) {
            this.ball.passedCrease = true;
          }

          // Clean Bowled check
          if (this.ball.y >= Game.BOTTOM_STUMPS_Y - 2) {
            if (Math.abs(this.ball.x - Game.PITCH_CX) <= 19 && this.ball.z <= 34) {
              this.ball.state = "dead";
              this._recordDeliveryOutcome(0, true, "OUT! CLEAN BOWLED!", true);
              return;
            }
          }

          // Past stumps to keeper -> Caught Behind or Dot Ball
          if (this.ball.y >= Game.BOTTOM_STUMPS_Y + 34) {
            this.ball.state = "dead";
            if (
              this.player.swingAttemptedThisBall &&
              Math.abs(this.ball.x - Game.PITCH_CX) <= 28 &&
              Math.random() < 0.25
            ) {
              this._recordDeliveryOutcome(0, true, "OUT! CAUGHT BEHIND!", false);
            } else {
              this._recordDeliveryOutcome(0, false, "DOT BALL • 0 RUNS");
            }
            return;
          }
        }
      } else if (this.ball.state === "dead" || ballEvents.finishedHit) {
        this._recordDeliveryOutcome(
          this.ball.pendingRuns,
          this.ball.pendingWicket,
          this.ball.pendingReason,
          false
        );
      }
    } else if (this.deliveryPhase === "post_ball") {
      this.phaseTimer += dt;
      if (this.phaseTimer >= 1.15) {
        this._prepareNextBall();
      }
    }
  }

  _drawCrowd(ctx) {
    const bounceSpeed = this.crowdExcitement > 0 ? 13.0 : 2.4;
    const bounceAmp = this.crowdExcitement > 0 ? 4.5 : 1.0;

    for (const m of this.crowdMembers) {
      const offsetY = Math.sin(this.menuTime * bounceSpeed + m.phase) * bounceAmp;
      const cx = m.x;
      const cy = m.y + offsetY;

      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ebc3a5";
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFielders(ctx) {
    const kitColor = this.innings === 1 ? "#b92a36" : "#1c5ccd";
    const capColor = "#ffd04a";

    for (const [fx, fy] of this.fielders) {
      const bob = Math.sin(this.menuTime * 3.0 + fx) * 1.2;

      ctx.fillStyle = "#142814";
      ctx.beginPath();
      ctx.ellipse(fx, fy + 8.5, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = kitColor;
      ctx.beginPath();
      ctx.roundRect(fx - 5, fy - 6 + bob, 10, 12, 3);
      ctx.fill();

      ctx.fillStyle = "#dcaf8c";
      ctx.beginPath();
      ctx.arc(fx, fy - 10 + bob, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = capColor;
      ctx.beginPath();
      ctx.arc(fx, fy - 12 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wicketkeeper
    const kx = Game.PITCH_CX;
    const ky = Game.BOTTOM_STUMPS_Y + 34;

    ctx.fillStyle = "#142814";
    ctx.beginPath();
    ctx.ellipse(kx, ky + 10, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = kitColor;
    ctx.beginPath();
    ctx.roundRect(kx - 8, ky - 5, 16, 12, 4);
    ctx.fill();

    ctx.fillStyle = "#dcaf8c";
    ctx.beginPath();
    ctx.arc(kx, ky - 9, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = kitColor;
    ctx.beginPath();
    ctx.arc(kx, ky - 11, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawStumps(ctx, centerX, baseY, broken = false) {
    const offsets = [-10, 0, 10];
    ctx.lineCap = "round";

    if (!broken) {
      for (const ox of offsets) {
        const sx = centerX + ox;
        ctx.strokeStyle = "#eed494";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, baseY);
        ctx.lineTo(sx, baseY - 26);
        ctx.stroke();

        ctx.strokeStyle = "#af8c4e";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx + 1, baseY);
        ctx.lineTo(sx + 1, baseY - 26);
        ctx.stroke();
      }

      ctx.strokeStyle = "#fae2a2";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX - 10, baseY - 26);
      ctx.lineTo(centerX + 10, baseY - 26);
      ctx.stroke();
    } else {
      const t = this.stumpScatterT;
      const tilts = [
        [-14 * t, -0.8 * t],
        [3 * t, 0.25 * t],
        [16 * t, 0.95 * t],
      ];

      for (let i = 0; i < 3; i++) {
        const sx = centerX + offsets[i] + tilts[i][0];
        const sy = baseY + 4 * t;
        const angle = tilts[i][1];
        const tx = sx + Math.sin(angle) * 26;
        const ty = sy - Math.cos(angle) * 26;

        ctx.strokeStyle = "#eed494";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      ctx.fillStyle = "#ffe18c";
      ctx.beginPath();
      ctx.arc(centerX - 18 * t, baseY - 32 - 14 * t, 3, 0, Math.PI * 2);
      ctx.arc(centerX + 22 * t, baseY - 28 - 18 * t, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTimingRing(ctx) {
    if (this.innings !== 1 || this.ball.state !== "bowled") return;
    if (this.ball.y < 360 || this.ball.y > 590) return;

    const dy = Math.abs(this.ball.y - (Game.BATSMAN_CREASE_Y - 4));
    let color = "rgba(255, 255, 255, 0.25)";
    let radius = 46;

    if (dy <= 24) {
      color = "rgba(75, 255, 140, 0.72)";
      radius = 30;
    } else if (dy <= 52) {
      color = "rgba(255, 220, 75, 0.52)";
      radius = 38;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.player.x, Game.BATSMAN_CREASE_Y - 4, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  _drawBowlingAimMarker(ctx) {
    if (this.innings === 2 && this.deliveryPhase === "waiting_to_bowl") {
      const ax = this.bowlAimX;
      const ay = Game.BATSMAN_CREASE_Y - 12;
      const pulse = 10 + Math.sin(this.menuTime * 7.0) * 2;

      ctx.strokeStyle = "#5fe1ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ax, ay, pulse, 0, Math.PI * 2);
      ctx.moveTo(ax - 14, ay);
      ctx.lineTo(ax + 14, ay);
      ctx.moveTo(ax, ay - 14);
      ctx.lineTo(ax, ay + 14);
      ctx.stroke();
    }
  }

  _drawScoreboardHUD(ctx) {
    // Top bar
    ctx.fillStyle = "rgba(12, 22, 38, 0.88)";
    ctx.strokeStyle = "rgba(70, 135, 195, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(14, 8, Game.SCREEN_WIDTH - 28, 62, 12);
    ctx.fill();
    ctx.stroke();

    const inn = this.scores[this.innings];
    const battingName = this.innings === 1 ? "YOU (BAT)" : "AI XI (BAT)";
    const badgeColor = this.innings === 1 ? "#1c6cdc" : "#c3303a";

    // Team badge
    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.roundRect(26, 17, 138, 44, 9);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(battingName, 95, 39);

    // Score & wickets
    ctx.fillStyle = "#ffe15c";
    ctx.font = "bold 28px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${inn.runs} / ${inn.wickets}`, 182, 39);

    // Overs
    ctx.fillStyle = "#d7e8f8";
    ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`OVERS: ${this._formatOvers(inn.balls)} / ${Game.MAX_OVERS}.0`, 300, 39);

    // Target / Innings status
    let infoText = "";
    let infoColor = "#91ebb4";
    if (this.innings === 1) {
      infoText = `1ST INNINGS  •  WICKETS LEFT: ${Game.MAX_WICKETS - inn.wickets}`;
    } else {
      const needed = Math.max(0, this.targetScore - inn.runs);
      const ballsLeft = Game.MAX_BALLS - inn.balls;
      infoText = `TARGET: ${this.targetScore}  •  NEED ${needed} IN ${ballsLeft} BALLS`;
      infoColor = "#ffc46e";
    }
    ctx.fillStyle = infoColor;
    ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(infoText, 482, 39);

    // Delivery speed
    if (this.bowler.state !== "ready" || this.ball.state !== "idle") {
      ctx.fillStyle = "#b9e1ff";
      ctx.font = "bold 15px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(
        `${this.bowler.deliveryType.toUpperCase()} • ${this.bowler.speedKmh} km/h`,
        Game.SCREEN_WIDTH - 28,
        39
      );
    }

    // Bottom strip
    ctx.fillStyle = "rgba(12, 22, 38, 0.85)";
    ctx.beginPath();
    ctx.roundRect(14, Game.SCREEN_HEIGHT - 42, Game.SCREEN_WIDTH - 28, 36, 10);
    ctx.fill();

    ctx.fillStyle = "#b9cde1";
    ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("THIS INNINGS:", 28, Game.SCREEN_HEIGHT - 24);

    let px = 148;
    for (const item of inn.history.slice(-12)) {
      if (item === "W") ctx.fillStyle = "#d2303a";
      else if (item === "4" || item === "6") ctx.fillStyle = "#24a560";
      else if (item === "•") ctx.fillStyle = "#404e62";
      else ctx.fillStyle = "#2d73c3";

      ctx.beginPath();
      ctx.arc(px, Game.SCREEN_HEIGHT - 24, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(item, px, Game.SCREEN_HEIGHT - 23);
      px += 28;
    }

    const hint =
      this.innings === 1
        ? "LEFT / RIGHT: Move Bat   •   SPACE: Hit Ball   •   ESC: Pause"
        : "LEFT / RIGHT: Aim Line   •   SPACE: Bowl Now   •   ESC: Pause";
    ctx.fillStyle = "#d7e6f5";
    ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(hint, Game.SCREEN_WIDTH - 28, Game.SCREEN_HEIGHT - 24);
  }

  _drawCalloutBanner(ctx) {
    if (this.calloutTimer <= 0 || !this.calloutText) return;

    const bannerW = 430;
    const bannerH = 54;
    const bx = Game.SCREEN_WIDTH / 2 - bannerW / 2;
    const by = 100;
    const alpha = Math.min(0.92, this.calloutTimer * 1.5);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#0f1a2c";
    ctx.strokeStyle = this.calloutColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bannerW, bannerH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.calloutColor;
    ctx.font = "bold 22px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.calloutText, Game.SCREEN_WIDTH / 2, by + bannerH / 2);
    ctx.restore();
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawPlayScene(ctx) {
    ctx.drawImage(this.stadiumCanvas, 0, 0);
    this._drawCrowd(ctx);
    this._drawFielders(ctx);

    this._drawStumps(ctx, Game.PITCH_CX, Game.TOP_STUMPS_Y, false);
    this._drawTimingRing(ctx);
    this._drawBowlingAimMarker(ctx);

    this.bowler.draw(ctx);
    this._drawStumps(ctx, Game.PITCH_CX, Game.BOTTOM_STUMPS_Y, this.stumpsBroken);
    this.player.draw(ctx);
    this.ball.draw(ctx);

    this._drawParticles(ctx);
    this._drawScoreboardHUD(ctx);
    if (this.state === "PLAYING") {
      this._drawCalloutBanner(ctx);
    }
  }

  _drawGlassPanel(ctx, x, y, w, h) {
    ctx.fillStyle = "rgba(14, 24, 42, 0.91)";
    ctx.strokeStyle = "rgba(88, 165, 225, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 20);
    ctx.fill();
    ctx.stroke();
  }

  _drawMenu(ctx) {
    ctx.drawImage(this.stadiumCanvas, 0, 0);
    this._drawCrowd(ctx);
    this._drawStumps(ctx, Game.PITCH_CX, Game.TOP_STUMPS_Y);
    this._drawStumps(ctx, Game.PITCH_CX, Game.BOTTOM_STUMPS_Y);

    const cx = Game.SCREEN_WIDTH / 2;
    this._drawGlassPanel(ctx, cx - 260, 120, 520, 470);

    if (this.images.bat_icon) {
      ctx.drawImage(this.images.bat_icon, cx - 32, 146, 64, 64);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffdc52";
    ctx.font = "bold 48px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("MINI CRICKET 2D", cx, 246);

    ctx.fillStyle = "#cde4f5";
    ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("2-Over Stadium Showdown  •  3 Wickets Per Innings", cx, 294);

    this.btnPlay.draw(ctx);
    this.btnInstructions.draw(ctx);
    this.btnExit.draw(ctx);
  }

  _drawInstructions(ctx) {
    ctx.drawImage(this.stadiumCanvas, 0, 0);
    this._drawCrowd(ctx);

    const cx = Game.SCREEN_WIDTH / 2;
    const panelX = cx - 360;
    this._drawGlassPanel(ctx, panelX, 58, 720, 622);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffdc52";
    ctx.font = "bold 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("HOW TO PLAY", cx, 108);

    const sections = [
      {
        title: "CONTROLS",
        color: "#5fe1a5",
        lines: [
          "LEFT / RIGHT ARROW (or Touch): Move bat left/right (or aim bowl in 2nd inn.).",
          "SPACEBAR (or HIT / BOWL button): Swing bat to hit (or bowl in 2nd innings).",
          "ESC (or Pause button): Pause / Resume the match at any time.",
        ],
      },
      {
        title: "SCORING & TIMING",
        color: "#73c8ff",
        lines: [
          "Watch the glowing ring at your crease and hit SPACE as the ball arrives.",
          "Perfect timing & alignment scores 6 or 4 runs!",
          "Good / early / late contact scores 1, 2, or 3 runs (or risks a catch).",
          "Missing straight deliveries can get you CLEAN BOWLED, LBW, or CAUGHT BEHIND!",
        ],
      },
      {
        title: "MATCH FORMAT",
        color: "#ffc369",
        lines: [
          "Each innings lasts 2 overs (12 balls) or until 3 wickets fall.",
          "1st Innings: You bat against the AI bowler to set a target score.",
          "2nd Innings: AI bats to chase your target. Defend your total to win!",
        ],
      },
    ];

    ctx.textAlign = "left";
    let y = 158;
    for (const sec of sections) {
      ctx.fillStyle = sec.color;
      ctx.font = "bold 21px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(sec.title, panelX + 46, y);
      y += 32;

      ctx.fillStyle = "#e8f0f8";
      ctx.font = "17px 'Segoe UI', system-ui, sans-serif";
      for (const line of sec.lines) {
        ctx.fillText("•  " + line, panelX + 54, y);
        y += 28;
      }
      y += 18;
    }

    this.btnBack.draw(ctx);
  }

  _drawInningsBreak(ctx) {
    this._drawPlayScene(ctx);

    ctx.fillStyle = "rgba(8, 14, 24, 0.62)";
    ctx.fillRect(0, 0, Game.SCREEN_WIDTH, Game.SCREEN_HEIGHT);

    const cx = Game.SCREEN_WIDTH / 2;
    this._drawGlassPanel(ctx, cx - 270, 175, 540, 370);

    const p1 = this.scores[1];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#ffdc52";
    ctx.font = "bold 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("INNINGS BREAK", cx, 232);

    ctx.fillStyle = "#ebf4ff";
    ctx.font = "bold 22px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      `YOUR SCORE: ${p1.runs} / ${p1.wickets}  (${this._formatOvers(p1.balls)} overs)`,
      cx,
      298
    );

    ctx.fillStyle = "#5ff09b";
    ctx.font = "bold 28px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`TARGET FOR AI: ${this.targetScore} RUNS`, cx, 355);

    ctx.fillStyle = "#c3d7eb";
    ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Use LEFT/RIGHT to aim line & SPACE to bowl in 2nd Innings", cx, 412);

    this.btnStartInnings2.draw(ctx);
  }

  _drawPaused(ctx) {
    this._drawPlayScene(ctx);

    ctx.fillStyle = "rgba(8, 14, 24, 0.65)";
    ctx.fillRect(0, 0, Game.SCREEN_WIDTH, Game.SCREEN_HEIGHT);

    const cx = Game.SCREEN_WIDTH / 2;
    this._drawGlassPanel(ctx, cx - 210, 200, 420, 330);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffdc52";
    ctx.font = "bold 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("GAME PAUSED", cx, 254);

    this.btnResume.draw(ctx);
    this.btnPauseRestart.draw(ctx);
    this.btnPauseMenu.draw(ctx);
  }

  _drawResult(ctx) {
    this._drawPlayScene(ctx);

    ctx.fillStyle = "rgba(8, 14, 24, 0.68)";
    ctx.fillRect(0, 0, Game.SCREEN_WIDTH, Game.SCREEN_HEIGHT);

    const cx = Game.SCREEN_WIDTH / 2;
    this._drawGlassPanel(ctx, cx - 310, 110, 620, 525);

    let headlineY = 190;
    if (this.matchResultType === "win" && this.images.trophy) {
      ctx.drawImage(this.images.trophy, cx - 48, 130, 96, 96);
      headlineY = 248;
    }

    const headlineColor =
      this.matchResultType === "win"
        ? "#5ff59b"
        : this.matchResultType === "lose"
        ? "#ff6969"
        : "#ffda5c";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = headlineColor;
    ctx.font = "bold 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(this.matchResultHeadline, cx, headlineY);

    ctx.fillStyle = "#e6f0fa";
    ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(this.matchResultDetail, cx, headlineY + 44);

    const p1 = this.scores[1];
    const p2 = this.scores[2];
    const cards = [
      { label: "YOU (1ST INN)", data: p1, x: cx - 260, hdr: "#205cb9" },
      { label: "AI XI (2ND INN)", data: p2, x: cx + 20, hdr: "#af2d38" },
    ];

    for (const card of cards) {
      ctx.fillStyle = "#16223a";
      ctx.strokeStyle = "#73a5dc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(card.x, 332, 240, 185, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = card.hdr;
      ctx.beginPath();
      ctx.roundRect(card.x, 332, 240, 40, [14, 14, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(card.label, card.x + 120, 353);

      ctx.fillStyle = "#ffdc58";
      ctx.font = "bold 28px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`${card.data.runs} / ${card.data.wickets}`, card.x + 120, 405);

      ctx.fillStyle = "#d7e4f2";
      ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        `Overs: ${this._formatOvers(card.data.balls)} / ${Game.MAX_OVERS}.0`,
        card.x + 120,
        445
      );

      ctx.fillStyle = "#a5e8c3";
      ctx.fillText(`4s: ${card.data.fours}   •   6s: ${card.data.sixes}`, card.x + 120, 480);
    }

    this.btnResultRestart.draw(ctx);
    this.btnResultMenu.draw(ctx);
  }

  _drawGoodbye(ctx) {
    ctx.drawImage(this.stadiumCanvas, 0, 0);
    this._drawCrowd(ctx);

    const cx = Game.SCREEN_WIDTH / 2;
    this._drawGlassPanel(ctx, cx - 260, 220, 520, 280);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffdc52";
    ctx.font = "bold 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("THANKS FOR PLAYING!", cx, 290);

    ctx.fillStyle = "#d7e8f8";
    ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Click below anytime to jump back into the stadium.", cx, 345);

    this.btnGoodbyeMenu.draw(ctx);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, Game.SCREEN_WIDTH, Game.SCREEN_HEIGHT);

    if (this.state === "MENU") this._drawMenu(ctx);
    else if (this.state === "INSTRUCTIONS") this._drawInstructions(ctx);
    else if (this.state === "PLAYING") this._drawPlayScene(ctx);
    else if (this.state === "INNINGS_BREAK") this._drawInningsBreak(ctx);
    else if (this.state === "PAUSED") this._drawPaused(ctx);
    else if (this.state === "RESULT") this._drawResult(ctx);
    else if (this.state === "EXIT") this._drawGoodbye(ctx);
  }

  start() {
    this.lastFrameTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000.0));
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }
}
