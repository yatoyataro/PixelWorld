/**
 * Zero-asset procedural 16-bit Web Audio SFX synthesizer.
 * Muted by default to respect browser autoplay rules and visitor preference.
 */
class PixelAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensureCtx();
      this.playChime();
    }
    return this.enabled;
  }

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    durMs: number,
    type: OscillatorType = 'square',
    gainPeak = 0.04,
    slideTo?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + durMs / 1000);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durMs / 1000 + 0.01);
  }

  playClick() {
    this.tone(520, 45, 'square', 0.025, 680);
  }

  playChime() {
    this.tone(587, 70, 'triangle', 0.045, 880);
    window.setTimeout(() => this.tone(880, 95, 'triangle', 0.04, 1175), 65);
  }

  playPurr() {
    this.tone(420, 90, 'sine', 0.04, 620);
    window.setTimeout(() => this.tone(620, 110, 'sine', 0.035, 760), 80);
  }

  playBounce() {
    this.tone(240, 65, 'triangle', 0.035, 130);
  }

  playSticker() {
    this.tone(720, 55, 'square', 0.028, 980);
  }

  playCurtain() {
    this.tone(310, 120, 'triangle', 0.03, 460);
  }

  playSuccess() {
    this.tone(523, 75, 'square', 0.03);
    window.setTimeout(() => this.tone(659, 75, 'square', 0.03), 70);
    window.setTimeout(() => this.tone(784, 120, 'square', 0.032), 140);
  }

  playError() {
    this.tone(210, 110, 'sawtooth', 0.03, 130);
  }

  playShoot(powered = false) {
    this.tone(powered ? 940 : 780, 70, 'square', 0.026, powered ? 360 : 280);
    if (powered) {
      this.tone(1320, 60, 'triangle', 0.022, 660);
    }
  }

  playEnemyPop(airshot = false) {
    this.tone(airshot ? 660 : 480, 65, 'square', 0.032, airshot ? 1240 : 880);
    window.setTimeout(() => this.tone(airshot ? 1120 : 720, 80, 'triangle', 0.028, 320), 45);
  }

  playClink() {
    this.tone(1180, 42, 'triangle', 0.022, 920);
  }

  playSlam() {
    this.tone(160, 110, 'sawtooth', 0.04, 58);
  }

  playCombo(streak: number) {
    const base = 520 + Math.min(6, streak) * 85;
    this.tone(base, 65, 'triangle', 0.035, base * 1.25);
  }

  playShieldAcquire() {
    this.tone(523.25, 80, 'triangle', 0.036, 659.25); // C5 -> E5 crystalline rise
    window.setTimeout(() => this.tone(783.99, 90, 'sine', 0.034, 1046.5), 55); // G5 -> C6
    window.setTimeout(() => this.tone(1318.5, 130, 'triangle', 0.028, 1568), 115); // E6 -> G6 shimmer
  }

  playShieldCrack() {
    this.tone(860, 90, 'sawtooth', 0.036, 220);
    window.setTimeout(() => this.tone(420, 130, 'triangle', 0.032, 140), 70);
  }

  playHurt() {
    // Distinct retro descending damage crunch
    this.tone(280, 95, 'sawtooth', 0.042, 110);
    this.tone(180, 130, 'square', 0.036, 72);
    window.setTimeout(() => this.tone(120, 110, 'triangle', 0.038, 52), 55);
  }

  playBossDefeat() {
    this.tone(330, 90, 'square', 0.038, 660);
    window.setTimeout(() => this.tone(523, 95, 'square', 0.038, 784), 80);
    window.setTimeout(() => this.tone(784, 180, 'triangle', 0.042, 1046), 165);
  }

  /**
   * Signature unified 16-bit RPG Achievement Fanfare — identical across every
   * unlocked achievement so players immediately recognize the thrill of unlocking one!
   */
  playAchievement() {
    // Rising triumphant major-9th chiptune arpeggio with harmonic sparkle
    this.tone(523.25, 85, 'square', 0.036); // C5
    this.tone(261.63, 120, 'triangle', 0.03); // C4 bass warmth
    window.setTimeout(() => {
      this.tone(659.25, 85, 'square', 0.038); // E5
    }, 75);
    window.setTimeout(() => {
      this.tone(783.99, 95, 'square', 0.04); // G5
      this.tone(392.0, 140, 'triangle', 0.03); // G4
    }, 150);
    window.setTimeout(() => {
      this.tone(987.77, 100, 'square', 0.038); // B5
    }, 230);
    window.setTimeout(() => {
      this.tone(1046.5, 290, 'square', 0.044); // C6 triumph sustain!
      this.tone(523.25, 310, 'triangle', 0.036); // C5 octave harmony
    }, 310);
  }
}

export const pixelAudio = new PixelAudioEngine();

export const playClickSfx = () => pixelAudio.playClick();
export const playDiscoverySfx = () => pixelAudio.playSuccess();
export const playPurrSfx = () => pixelAudio.playPurr();
export const playHopSfx = () => pixelAudio.playBounce();
export const playShootSfx = (powered = false) => pixelAudio.playShoot(powered);
export const playEnemyPopSfx = (airshot = false) => pixelAudio.playEnemyPop(airshot);
export const playClinkSfx = () => pixelAudio.playClink();
export const playSlamSfx = () => pixelAudio.playSlam();
export const playComboSfx = (streak: number) => pixelAudio.playCombo(streak);
export const playShieldAcquireSfx = () => pixelAudio.playShieldAcquire();
export const playShieldCrackSfx = () => pixelAudio.playShieldCrack();
export const playHurtSfx = () => pixelAudio.playHurt();
export const playBossDefeatSfx = () => pixelAudio.playBossDefeat();
