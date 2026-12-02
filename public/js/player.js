/**
 * player.js
 * ---------
 * Defines the Player (batsman) class for the HTML5 Canvas Mini Cricket 2D Game.
 * Handles crease movement, bat swing animation, timing-based shot evaluation
 * (0, 1, 2, 3, 4, 6 runs or Caught), and AI batting logic for the 2nd innings.
 */

export class Player {
  constructor(pitchCx = 550, creaseY = 552) {
    this.pitchCx = pitchCx;
    this.creaseY = creaseY;
    this.minX = pitchCx - 64;
    this.maxX = pitchCx + 64;

    this.x = pitchCx;
    this.y = creaseY;
    this.moveSpeed = 265.0;

    this.isSwinging = false;
    this.swingTimer = 0.0;
    this.swingDuration = 0.27;
    this.swingAttemptedThisBall = false;
    this.batHitRegistered = false;

    this.jerseyColor = "#1c5ccd";
    this.accentColor = "#ffd444";
    this.helmetColor = "#1444a0";

    this.aiXError = 0.0;
    this.aiSwingTriggerY = 544.0;
  }

  setTeamColors(jerseyColor, accentColor, helmetColor) {
    this.jerseyColor = jerseyColor;
    this.accentColor = accentColor;
    this.helmetColor = helmetColor;
  }

  resetForBall() {
    this.isSwinging = false;
    this.swingTimer = 0.0;
    this.swingAttemptedThisBall = false;
    this.batHitRegistered = false;
    this.x = this.pitchCx;

    this.aiXError = Math.random() * 40 - 20;
    const triggerChoices = [516, 524, 532, 538, 546, 554, 564, 572];
    this.aiSwingTriggerY = triggerChoices[Math.floor(Math.random() * triggerChoices.length)];
  }

  moveLeft(dt) {
    this.x = Math.max(this.minX, this.x - this.moveSpeed * dt);
  }

  moveRight(dt) {
    this.x = Math.min(this.maxX, this.x + this.moveSpeed * dt);
  }

  swingBat() {
    if (!this.isSwinging) {
      this.isSwinging = true;
      this.swingTimer = 0.0;
      this.swingAttemptedThisBall = true;
    }
  }

  update(dt) {
    if (this.isSwinging) {
      this.swingTimer += dt;
      if (this.swingTimer >= this.swingDuration) {
        this.isSwinging = false;
        this.swingTimer = 0.0;
      }
    }
  }

  updateAI(dt, ball) {
    if (ball.state === "bowled") {
      if (ball.y > 245) {
        const desiredX = ball.x + this.aiXError;
        const diff = desiredX - this.x;
        const step = this.moveSpeed * 0.72 * dt;
        if (Math.abs(diff) > 3) {
          if (diff > 0) {
            this.x = Math.min(this.maxX, this.x + Math.min(step, diff));
          } else {
            this.x = Math.max(this.minX, this.x - Math.min(step, -diff));
          }
        }
      }

      if (!this.swingAttemptedThisBall && ball.y >= this.aiSwingTriggerY) {
        if (Math.random() > 0.15) {
          this.swingBat();
        }
      }
    }

    this.update(dt);
  }

  evaluateHit(ball) {
    if (this.batHitRegistered || !this.isSwinging || ball.state !== "bowled") {
      return null;
    }

    const progress = this.swingTimer / this.swingDuration;
    if (progress < 0.06 || progress > 0.68) {
      return null;
    }

    const dy = Math.abs(ball.y - (this.creaseY - 4));
    const dx = Math.abs(ball.x - this.x);

    if (dy <= 52 && dx <= 48 && ball.z <= 46) {
      this.batHitRegistered = true;

      const timingScore = Math.max(0.0, 1.0 - dy / 52.0);
      const alignScore = Math.max(0.0, 1.0 - dx / 48.0);
      const quality = 0.62 * timingScore + 0.38 * alignScore;

      const timingBias = (this.creaseY - 4 - ball.y) / 52.0;
      const lineBias = (ball.x - this.x) / 48.0;
      const angleOffset =
        -timingBias * 0.65 + lineBias * 0.55 + (Math.random() * 0.36 - 0.18);
      const shotAngle = -Math.PI / 2 + Math.max(-1.18, Math.min(1.18, angleOffset));

      let runs = 0;
      let label = "";

      if (quality >= 0.84) {
        runs = 6;
        const speed = 520 + Math.random() * 75;
        const loftVz = 410 + Math.random() * 55;
        label = "PERFECT TIMING! SIX!";
        ball.hit(shotAngle, speed, loftVz, runs, false, label);
      } else if (quality >= 0.66) {
        runs = 4;
        const speed = 470 + Math.random() * 65;
        const loftVz = 135 + Math.random() * 60;
        label = "GREAT SHOT! FOUR!";
        ball.hit(shotAngle, speed, loftVz, runs, false, label);
      } else if (quality >= 0.48) {
        runs = 3;
        const speed = 300 + Math.random() * 45;
        const loftVz = 120 + Math.random() * 55;
        label = "GOOD RUNNING! 3 RUNS";
        ball.hit(shotAngle, speed, loftVz, runs, false, label);
      } else if (quality >= 0.33) {
        runs = 2;
        const speed = 240 + Math.random() * 45;
        const loftVz = 95 + Math.random() * 50;
        label = "IN THE GAP! 2 RUNS";
        ball.hit(shotAngle, speed, loftVz, runs, false, label);
      } else if (quality >= 0.18) {
        runs = 1;
        const speed = 175 + Math.random() * 45;
        const loftVz = 60 + Math.random() * 50;
        label = "QUICK SINGLE! 1 RUN";
        ball.hit(shotAngle, speed, loftVz, runs, false, label);
      } else if (Math.random() < 0.36) {
        runs = 0;
        const speed = 165 + Math.random() * 60;
        const loftVz = 250 + Math.random() * 60;
        label = "MISTIMED! CAUGHT OUT!";
        ball.hit(shotAngle, speed, loftVz, runs, true, label);
      } else {
        runs = 0;
        const speed = 85 + Math.random() * 45;
        const loftVz = 35 + Math.random() * 35;
        label = "DEFENDED! DOT BALL";
        ball.hit(shotAngle, speed, loftVz, runs, false, label);
      }

      return { runs, quality, label };
    }

    return null;
  }

  getBatAngleRad() {
    if (!this.isSwinging) {
      return -2.35;
    }
    const progress = this.swingTimer / this.swingDuration;
    const eased = 1.0 - Math.pow(1.0 - progress, 2);
    return -2.35 + eased * 2.95;
  }

  draw(ctx) {
    const px = this.x;
    const py = this.y;

    // Ground shadow
    ctx.fillStyle = "rgba(15, 25, 15, 0.47)";
    ctx.beginPath();
    ctx.ellipse(px, py + 18, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Batting pads
    ctx.fillStyle = "#f2f5fa";
    ctx.beginPath();
    ctx.roundRect(px - 10, py - 2, 8, 17, 3);
    ctx.roundRect(px + 2, py - 2, 8, 17, 3);
    ctx.fill();

    ctx.strokeStyle = "#bec6d2";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - 6, py);
    ctx.lineTo(px - 6, py + 13);
    ctx.moveTo(px + 6, py);
    ctx.lineTo(px + 6, py + 13);
    ctx.stroke();

    // Jersey torso
    ctx.fillStyle = this.jerseyColor;
    ctx.beginPath();
    ctx.roundRect(px - 11, py - 21, 22, 20, 6);
    ctx.fill();

    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px - 9, py - 12);
    ctx.lineTo(px + 9, py - 12);
    ctx.stroke();

    // Bat swing arc trail
    if (this.isSwinging) {
      ctx.strokeStyle = "rgba(255, 255, 220, 0.43)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(px, py - 14, 40, -2.5, -0.2);
      ctx.stroke();
    }

    // Cricket Bat
    const batAngle = this.getBatAngleRad();
    const handX = px + 8;
    const handY = py - 11;
    const batLen = 36;

    const handleEndX = handX + Math.cos(batAngle) * 11;
    const handleEndY = handY + Math.sin(batAngle) * 11;
    ctx.strokeStyle = "#2d2d32";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handleEndX, handleEndY);
    ctx.stroke();

    const bladeEndX = handX + Math.cos(batAngle) * batLen;
    const bladeEndY = handY + Math.sin(batAngle) * batLen;
    const perpX = -Math.sin(batAngle) * 4.5;
    const perpY = Math.cos(batAngle) * 4.5;

    ctx.fillStyle = "#e2b876";
    ctx.strokeStyle = "#966c38";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(handleEndX - perpX, handleEndY - perpY);
    ctx.lineTo(handleEndX + perpX, handleEndY + perpY);
    ctx.lineTo(bladeEndX + perpX, bladeEndY + perpY);
    ctx.lineTo(bladeEndX - perpX, bladeEndY - perpY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Batting gloves
    ctx.fillStyle = "#f5f5f5";
    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(handX, handY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet & grille
    ctx.fillStyle = this.helmetColor;
    ctx.beginPath();
    ctx.arc(px, py - 29, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py - 31, 8.5, Math.PI + 0.15, -0.15);
    ctx.stroke();

    ctx.strokeStyle = "#cdd4de";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 5, py - 26);
    ctx.lineTo(px + 5, py - 26);
    ctx.stroke();
  }
}
