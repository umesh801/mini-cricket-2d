/**
 * bowler.js
 * ---------
 * Defines the Bowler class for the HTML5 Canvas Mini Cricket 2D Game.
 * Manages delivery selection, run-up animation, arm-swing release,
 * follow-through, and Innings-2 bowling aim support.
 */

export class Bowler {
  static DELIVERY_PROFILES = {
    Fast: { speed: 365, kmh: [134, 143] },
    Outswing: { speed: 325, kmh: [122, 130] },
    Inswing: { speed: 330, kmh: [124, 132] },
    Yorker: { speed: 395, kmh: [140, 148] },
    Bouncer: { speed: 355, kmh: [132, 140] },
    Spin: { speed: 280, kmh: [86, 96] },
  };

  constructor(pitchCx = 550, releaseY = 205) {
    this.pitchCx = pitchCx;
    this.startY = 132.0;
    this.releaseY = releaseY;
    this.followY = releaseY + 26;

    this.x = pitchCx + 14;
    this.y = this.startY;

    this.state = "ready";
    this.animTimer = 0.0;
    this.stridePhase = 0.0;
    this.armAngle = -2.2;
    this.released = false;

    this.deliveryType = "Fast";
    this.speedKmh = 136;
    this.targetX = pitchCx;
    this.bounceY = 420.0;
    this.speedY = 350.0;

    this.jerseyColor = "#b92a36";
    this.accentColor = "#ffd04a";
  }

  setTeamColors(jerseyColor, accentColor) {
    this.jerseyColor = jerseyColor;
    this.accentColor = accentColor;
  }

  resetForDelivery(aimX = null) {
    this.state = "ready";
    this.x = this.pitchCx + 15;
    this.y = this.startY;
    this.animTimer = 0.0;
    this.stridePhase = 0.0;
    this.armAngle = -2.2;
    this.released = false;
    if (aimX !== null) {
      this.targetX = aimX;
    }
  }

  startRunup(customTargetX = null) {
    this.state = "runup";
    this.animTimer = 0.0;
    this.released = false;

    const types = Object.keys(Bowler.DELIVERY_PROFILES);
    this.deliveryType = types[Math.floor(Math.random() * types.length)];
    const profile = Bowler.DELIVERY_PROFILES[this.deliveryType];

    this.speedY = profile.speed + (Math.random() * 26 - 12);
    const [minKmh, maxKmh] = profile.kmh;
    this.speedKmh = Math.floor(minKmh + Math.random() * (maxKmh - minKmh + 1));

    if (customTargetX !== null) {
      const jitter = Math.random() * 12 - 6;
      this.targetX = Math.max(
        this.pitchCx - 42,
        Math.min(this.pitchCx + 42, customTargetX + jitter)
      );
    } else {
      const lines = [-32, -18, -6, 0, 8, 18, 30];
      const baseLine = lines[Math.floor(Math.random() * lines.length)];
      this.targetX = this.pitchCx + baseLine + (Math.random() * 8 - 4);
    }

    if (this.deliveryType === "Yorker") {
      this.bounceY = 510 + Math.random() * 25;
    } else if (this.deliveryType === "Bouncer") {
      this.bounceY = 345 + Math.random() * 40;
    } else if (this.deliveryType === "Spin") {
      this.bounceY = 435 + Math.random() * 45;
    } else {
      this.bounceY = 395 + Math.random() * 70;
    }
  }

  update(dt, ball) {
    let justReleased = false;

    if (this.state === "ready") {
      this.stridePhase += dt * 3.0;
      return false;
    }

    if (this.state === "runup") {
      this.animTimer += dt;
      this.stridePhase += dt * 15.0;

      const runupDuration = 0.62;
      const progress = Math.min(1.0, this.animTimer / runupDuration);
      this.y = this.startY + (this.releaseY - this.startY) * progress;

      if (progress > 0.65) {
        const armT = (progress - 0.65) / 0.35;
        this.armAngle = -2.2 + armT * 3.8;
      } else {
        this.armAngle = -2.2 + Math.sin(this.stridePhase) * 0.25;
      }

      if (progress >= 1.0 && !this.released) {
        this.released = true;
        this.state = "follow_through";
        this.animTimer = 0.0;
        ball.bowl(
          this.x - 10,
          this.y + 4,
          this.targetX,
          this.bounceY,
          this.speedY,
          this.deliveryType
        );
        justReleased = true;
      }
    } else if (this.state === "follow_through") {
      this.animTimer += dt;
      this.stridePhase += dt * 9.0;
      const progress = Math.min(1.0, this.animTimer / 0.38);
      this.y = this.releaseY + (this.followY - this.releaseY) * progress;
      this.armAngle = 1.6 + progress * 1.1;

      if (progress >= 1.0) {
        this.state = "ready_after";
      }
    }

    return justReleased;
  }

  draw(ctx) {
    const bx = this.x;
    const by = this.y;

    // Ground shadow
    ctx.fillStyle = "rgba(20, 25, 20, 0.43)";
    ctx.beginPath();
    ctx.ellipse(bx, by + 19, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Leg stride animation
    const legOffset = Math.sin(this.stridePhase) * (this.state === "runup" ? 6 : 1.5);
    ctx.strokeStyle = "#eef0f5";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(bx - 4, by + 3);
    ctx.lineTo(bx - 5, by + 15 + legOffset);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx + 4, by + 3);
    ctx.lineTo(bx + 5, by + 15 - legOffset);
    ctx.stroke();

    // Shoes
    ctx.fillStyle = "#fafafa";
    ctx.beginPath();
    ctx.arc(bx - 5, by + 16 + legOffset, 3, 0, Math.PI * 2);
    ctx.arc(bx + 5, by + 16 - legOffset, 3, 0, Math.PI * 2);
    ctx.fill();

    // Jersey torso
    ctx.fillStyle = this.jerseyColor;
    ctx.beginPath();
    ctx.roundRect(bx - 9, by - 12, 18, 17, 5);
    ctx.fill();

    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by - 5);
    ctx.lineTo(bx + 7, by - 5);
    ctx.stroke();

    // Non-bowling arm
    ctx.strokeStyle = "#dcaf8c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx + 8, by - 9);
    ctx.lineTo(bx + 13, by - 1);
    ctx.stroke();

    // Bowling arm
    const shoulderX = bx - 8;
    const shoulderY = by - 9;
    const handX = shoulderX + Math.cos(this.armAngle) * 14;
    const handY = shoulderY + Math.sin(this.armAngle) * 14;

    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Ball in hand before release
    if (!this.released && (this.state === "ready" || this.state === "runup")) {
      ctx.fillStyle = "#b91920";
      ctx.beginPath();
      ctx.arc(handX, handY, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head & cap
    ctx.fillStyle = "#dcaf8c";
    ctx.beginPath();
    ctx.arc(bx, by - 19, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.jerseyColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(bx, by - 20, 6.5, Math.PI, 0);
    ctx.stroke();

    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by - 21);
    ctx.lineTo(bx + 6, by - 21);
    ctx.stroke();
  }
}
