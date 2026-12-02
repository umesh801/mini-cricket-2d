/**
 * sound.js
 * --------
 * Manages game sound effects using preloaded WAV files in assets/sounds/
 * with Web Audio unlocking on first user interaction and mute toggling.
 */

export class SoundManager {
  constructor() {
    this.muted = false;
    this.unlocked = false;
    this.sounds = {};
    this.audioCtx = null;

    const soundFiles = {
      bat_hit: { file: "assets/sounds/bat_hit.wav", volume: 0.75 },
      ball_bounce: { file: "assets/sounds/ball_bounce.wav", volume: 0.65 },
      crowd_cheer: { file: "assets/sounds/crowd_cheer.wav", volume: 0.55 },
      wicket: { file: "assets/sounds/wicket.wav", volume: 0.8 },
      victory: { file: "assets/sounds/victory.wav", volume: 0.75 },
      defeat: { file: "assets/sounds/defeat.wav", volume: 0.7 },
      click: { file: "assets/sounds/button_click.wav", volume: 0.5 },
    };

    for (const [key, cfg] of Object.entries(soundFiles)) {
      try {
        const audio = new Audio(cfg.file);
        audio.preload = "auto";
        audio.volume = cfg.volume;
        this.sounds[key] = { base: audio, volume: cfg.volume };
      } catch (err) {
        console.warn(`[Audio Warning] Failed to initialize ${cfg.file}:`, err);
      }
    }
  }

  /** Unlock audio playback after a user click/keypress (browser autoplay policy). */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx && !this.audioCtx) {
        this.audioCtx = new AudioCtx();
        if (this.audioCtx.state === "suspended") {
          this.audioCtx.resume().catch(() => {});
        }
      }
    } catch {
      // Ignore if AudioContext is unavailable
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  play(key) {
    if (this.muted || !this.sounds[key]) return;
    try {
      // Clone audio node so overlapping impacts (bounce -> bat hit) never cut off
      const { base, volume } = this.sounds[key];
      const instance = base.cloneNode();
      instance.volume = volume;
      const promise = instance.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {});
      }
    } catch {
      // Ignore transient playback errors
    }
  }
}
