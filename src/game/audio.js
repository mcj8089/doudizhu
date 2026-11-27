/**
 * audio.js — WebAudio 音频管理（全部音效/BGM 为 tools/gen_audio.py 原创合成）
 */
import GAME_CONFIG from "../../config/game.config.js";

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.bgmSource = null;
    this.master = null;
    this.unlocked = false;
  }

  /** 首次用户交互时解锁 */
  unlock() {
    if (this.unlocked) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") this.ctx.resume();
      this.master = this.ctx.createGain();
      this.master.gain.value = GAME_CONFIG.audio.master;
      this.master.connect(this.ctx.destination);
      this.unlocked = true;
    } catch (e) { /* 无音频环境时静默降级 */ }
  }

  setBuffers(buffers) { this.buffers = buffers; }

  play(name, volume) {
    if (!this.unlocked || !this.ctx || !this.buffers[name]) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers[name];
      const g = this.ctx.createGain();
      g.gain.value = (volume == null ? GAME_CONFIG.audio.sfx : volume);
      src.connect(g);
      g.connect(this.master);
      src.start(0);
    } catch (e) { /* ignore */ }
  }

  startBgm() {
    if (!this.unlocked || !this.ctx || !this.buffers.bgm || this.bgmSource) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.bgm;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = GAME_CONFIG.audio.bgm;
      src.connect(g);
      g.connect(this.master);
      src.start(0);
      this.bgmSource = src;
    } catch (e) { /* ignore */ }
  }

  stopBgm() {
    try {
      if (this.bgmSource) { this.bgmSource.stop(); this.bgmSource = null; }
    } catch (e) { /* ignore */ }
  }
}

export default AudioManager;
