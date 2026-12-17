// Studio Gemini 3.8 Flash TTS Voice Narrator for 《星果弹射团 · Critter Slingshot》
// Plays pre-synthesized gentle storybook MP3 clips from assets/voice/<key>.mp3,
// with automatic BGM ducking, autoplay-unlock queuing, and Web Speech fallback.

import { VOICE_LINES } from './voice-lines.js?v=6';

export class VoiceNarrator {
  constructor(opts = {}) {
    this.onStateChange = opts.onStateChange || null;
    this.onSubtitle = opts.onSubtitle || null;
    this.muted = false;
    this.speaking = false;
    this.currentKey = null;
    this.pendingKey = null;
    this.pendingShowSubtitle = false;
    this.delayTimer = null;
    this.audio = null;
  }

  _ensureAudio() {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
      this.audio.addEventListener('playing', () => this._setSpeaking(true));
      this.audio.addEventListener('ended', () => this._setSpeaking(false));
      this.audio.addEventListener('pause', () => {
        if (!this.audio || this.audio.ended || this.audio.currentTime === 0) {
          this._setSpeaking(false);
        }
      });
    }
    return this.audio;
  }

  _setSpeaking(flag) {
    if (this.speaking === flag) return;
    this.speaking = flag;
    this.onStateChange?.(flag, this.currentKey);
  }

  unlock() {
    this._ensureAudio();
    if (this.pendingKey && !this.muted) {
      const k = this.pendingKey;
      const show = this.pendingShowSubtitle;
      this.pendingKey = null;
      this.say(k, { showSubtitle: show });
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.muted) {
      this.pendingKey = null;
      this.stop();
    }
  }

  getText(key) {
    return VOICE_LINES[key] || '';
  }

  stop() {
    if (this.delayTimer) {
      clearTimeout(this.delayTimer);
      this.delayTimer = null;
    }
    this.pendingKey = null;
    if (this.audio) {
      try {
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // ignore audio reset errors
      }
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech synthesis errors
      }
    }
    this._setSpeaking(false);
  }

  _speakFallback(text) {
    if (this.muted || !text || typeof window === 'undefined' || !window.speechSynthesis) {
      this._setSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = 0.96;
      u.pitch = 1.1;
      u.onstart = () => this._setSpeaking(true);
      u.onend = () => this._setSpeaking(false);
      u.onerror = () => this._setSpeaking(false);
      window.speechSynthesis.speak(u);
    } catch {
      this._setSpeaking(false);
    }
  }

  say(key, opts = {}) {
    const { showSubtitle = false, delayMs = 0 } = opts;
    const text = VOICE_LINES[key];
    if (!text) return;

    this.stop();
    this.currentKey = key;

    if (showSubtitle && this.onSubtitle) {
      this.onSubtitle(text, key);
    }
    if (this.muted) return;

    const run = () => {
      this.delayTimer = null;
      if (this.muted) return;
      const a = this._ensureAudio();
      const url = `./assets/voice/${key}.mp3?v=6`;
      a.onerror = () => {
        if (this.currentKey === key) {
          this._speakFallback(text);
        }
      };
      a.src = url;
      const playPromise = a.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          if (err && err.name === 'NotAllowedError') {
            // Autoplay blocked before first user gesture — queue for first click/tap!
            this.pendingKey = key;
            this.pendingShowSubtitle = showSubtitle;
            this._setSpeaking(false);
          } else if (this.currentKey === key) {
            this._speakFallback(text);
          }
        });
      }
    };

    if (delayMs > 0) {
      this.delayTimer = window.setTimeout(run, delayMs);
    } else {
      run();
    }
  }
}
