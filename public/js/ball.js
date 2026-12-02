/**
 * ball.js
 * -------
 * Defines the Ball class for the HTML5 Canvas Mini Cricket 2D Game.
 * Handles 3D-projected ball physics (x, y, height z), bowling trajectories,
 * bouncing, bat-hit trajectories, boundary detection, motion trails, and rendering.
 */

export class Ball {
  static GRAVITY = 980.0;

  constructor(pitchCx = 550, groundCy = 395, boundaryRx = 405, boundaryRy = 258) {
    this.pitchCx = pitchCx;
    this.groundCy = groundCy;
    this.boundaryRx = boundaryRx;
    this.boundaryRy = boundaryRy;

    this.radius = 7;
    this.sprite = null;
    this.state = "idle";
    this.reset();
  }

  setSprite(image) {
    if (image) {
      this.sprite = image;
    }
  }

  reset(x = null, y = 205) {
    this.x = x !== null ? x : this.pitchCx;
    this.y = y;
    this.z = 22.0;

    this.vx = 0.0;
    this.vy = 0.0;
    this.vz = 0.0;
    this.spinVx = 0.0;
    this.restitution = 0.56;

    this.state = "idle";
    this.hasBounced = false;
    this.justBounced = false;
    this.passedCrease = false;

    this.pendingRuns = 0;
    this.pendingWicket = false;
    this.pendingReason = "";
    this.crossedBoundary = false;
    this.hitTimer = 0.0;
    this.maxHitDuration = 1.65;
    this.trail = [];
    this.seamAngle = 0.0;
  }

  bowl(startX, startY, targetX, bounceY, speedY, deliveryType = "Fast") {
    this.reset(startX, startY);
    this.z = 26.0;
    this.state = "bowled";

    const dyBounce = Math.max(40.0, bounceY - startY);
    const tBounce = dyBounce / Math.max(120.0, speedY);

    const dyCrease = Math.max(80.0, 552.0 - startY);
    const tTotal = dyCrease / Math.max(120.0, speedY);

    this.vy = speedY;

    if (deliveryType === "Outswing") {
      this.vx = (targetX - startX) / tTotal - 24.0;
      this.spinVx = 38.0;
    } else if (deliveryType === "Inswing") {
      this.vx = (targetX - startX) / tTotal + 24.0;
      this.spinVx = -38.0;
    } else if (deliveryType === "Spin") {
      this.vx = (targetX - startX) / tTotal;
      this.spinVx = targetX >= this.pitchCx ? 68.0 : -68.0;
    } else {
      this.vx = (targetX - startX) / tTotal;
      this.spinVx = 0.0;
    }

    this.vz = (0.5 * Ball.GRAVITY * (tBounce * tBounce) - this.z) / tBounce;

    if (deliveryType === "Bouncer") {
      this.restitution = 0.72;
    } else if (deliveryType === "Yorker") {
      this.restitution = 0.34;
    } else {
      this.restitution = 0.56;
    }
  }

  hit(angleRad, groundSpeed, loftVz, runs, isWicket = false, reason = "") {
    this.state = "hit";
    this.vx = Math.cos(angleRad) * groundSpeed;
    this.vy = Math.sin(angleRad) * groundSpeed;
    this.vz = loftVz;
    this.z = Math.max(this.z, 10.0);
    this.spinVx = 0.0;
    this.restitution = 0.52;

    this.pendingRuns = runs;
    this.pendingWicket = isWicket;
    this.pendingReason = reason;
    this.crossedBoundary = false;
    this.hitTimer = 0.0;
    this.trail = [];
  }

  isOutsideBoundary() {
    const dx = (this.x - this.pitchCx) / this.boundaryRx;
    const dy = (this.y - this.groundCy) / this.boundaryRy;
    return dx * dx + dy * dy >= 1.0;
  }

  update(dt) {
    const events = { bounced: false, finishedHit: false };
    this.justBounced = false;

    if (this.state === "idle" || this.state === "dead") {
      return events;
    }

    this.trail.push({ x: this.x, y: this.y - this.z, z: this.z });
    if (this.trail.length > 14) {
      this.trail.shift();
    }

    this.seamAngle += dt * 18.0;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.state === "bowled") {
      if (!this.hasBounced && Math.abs(this.spinVx) > 0 && Math.abs(this.spinVx) < 55) {
        this.vx += this.spinVx * dt;
      }

      this.vz -= Ball.GRAVITY * dt;
      this.z += this.vz * dt;

      if (this.z <= 0.0) {
        this.z = 0.0;
        if (!this.hasBounced) {
          this.hasBounced = true;
          this.justBounced = true;
          events.bounced = true;
          if (Math.abs(this.spinVx) >= 55) {
            this.vx += this.spinVx * 0.55;
          }
        }
        this.vz = Math.max(65.0, Math.abs(this.vz) * this.restitution);
      }
    } else if (this.state === "hit") {
      this.hitTimer += dt;
      this.vz -= Ball.GRAVITY * dt;
      this.z += this.vz * dt;

      if (this.z <= 0.0) {
        this.z = 0.0;
        if (Math.abs(this.vz) > 55.0) {
          this.vz = Math.abs(this.vz) * this.restitution;
          this.justBounced = true;
          events.bounced = true;
        } else {
          this.vz = 0.0;
        }

        const friction = this.pendingRuns >= 4 ? 0.985 : 0.955;
        this.vx *= friction;
        this.vy *= friction;
      }

      if ((this.pendingRuns === 4 || this.pendingRuns === 6) && this.isOutsideBoundary()) {
        this.crossedBoundary = true;
        this.state = "dead";
        events.finishedHit = true;
        return events;
      }

      const speedSq = this.vx * this.vx + this.vy * this.vy;
      if (this.pendingWicket && this.hitTimer >= 0.72) {
        this.state = "dead";
        events.finishedHit = true;
        return events;
      }

      if (
        this.hitTimer >= this.maxHitDuration ||
        (this.hitTimer > 0.45 && speedSq < 2200 && this.z <= 1.0 && this.pendingRuns < 4)
      ) {
        this.state = "dead";
        events.finishedHit = true;
        return events;
      }

      if (this.x < -80 || this.x > 1180 || this.y < -80 || this.y > 800) {
        this.state = "dead";
        events.finishedHit = true;
      }
    }

    return events;
  }

  draw(ctx) {
    if (this.state === "idle") return;

    // Ground shadow
    const shadowScale = Math.max(0.45, 1.0 - this.z / 260.0);
    const shadowRx = 7 * shadowScale;
    const shadowRy = 3.5 * shadowScale;
    ctx.save();
    ctx.fillStyle = `rgba(15, 25, 15, ${(0.5 * shadowScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Motion trail
    if (this.trail.length > 2) {
      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        const ratio = (i + 1) / this.trail.length;
        const tRadius = Math.max(2, this.radius * ratio * 0.75);
        const alpha = (0.33 * ratio).toFixed(3);
        ctx.fillStyle =
          this.state === "hit"
            ? `rgba(255, 230, 160, ${alpha})`
            : `rgba(235, 95, 95, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, tRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const drawX = this.x;
    const drawY = this.y - this.z;
    const visualRadius = Math.min(13, Math.max(6, this.radius + this.z * 0.035));

    if (this.sprite && visualRadius <= 10) {
      ctx.drawImage(
        this.sprite,
        drawX - visualRadius,
        drawY - visualRadius,
        visualRadius * 2,
        visualRadius * 2
      );
    } else {
      ctx.fillStyle = "#af141c";
      ctx.beginPath();
      ctx.arc(drawX, drawY, visualRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#dc2a30";
      ctx.beginPath();
      ctx.arc(drawX - 1, drawY - 1, Math.max(2, visualRadius - 2), 0, Math.PI * 2);
      ctx.fill();

      // White stitched seam
      const dx = Math.cos(this.seamAngle) * (visualRadius * 0.65);
      const dy = Math.sin(this.seamAngle) * (visualRadius * 0.65);
      ctx.strokeStyle = "#f5f0e6";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(drawX - dx, drawY - dy);
      ctx.lineTo(drawX + dx, drawY + dy);
      ctx.stroke();

      // Specular highlight
      ctx.fillStyle = "#ffbebe";
      ctx.beginPath();
      ctx.arc(
        drawX - Math.max(1, visualRadius / 3),
        drawY - Math.max(1, visualRadius / 3),
        Math.max(1, visualRadius / 4),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
}
