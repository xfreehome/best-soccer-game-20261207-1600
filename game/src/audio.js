// Synthesized sound for Kampung Kickoff — WebAudio only, no audio files.
// Every play function is a no-op until the first user gesture creates the
// AudioContext, so screenshot staging stays silent.

import { G } from './state.js';

let ctx = null;
let master = null;
let crowdNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

export function setMuted(m) {
  G.muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

export function isMuted() {
  return G.muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || G.muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (!ctx || G.muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

// A boot hitting the ball: low thump, harder with power.
export function playKick(power) {
  noiseBurst(0.09, 0.25 + power * 0.45, 900);
  tone(120 + power * 60, 0.1, 'sine', 0.35, 55);
}

export function playBounce() {
  tone(180, 0.06, 'sine', 0.12, 90);
}

export function playClick() {
  tone(660, 0.05, 'square', 0.12);
}

export function playSave() {
  noiseBurst(0.12, 0.3, 1400);
  tone(300, 0.12, 'triangle', 0.2, 180);
}

// Referee whistle: count short blasts.
export function playWhistle(count) {
  if (!ctx || G.muted) return;
  for (let i = 0; i < count; i++) {
    const start = i * 0.28;
    setTimeout(() => tone(2350, 0.22, 'square', 0.16), start * 1000);
    setTimeout(() => tone(2480, 0.22, 'square', 0.1), start * 1000);
  }
}

// Goal: crowd roar + rising happy arpeggio.
export function playGoal() {
  noiseBurst(1.4, 0.5, 2600);
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.28), i * 110));
}

export function playWin() {
  const notes = [523, 659, 784, 1047, 1319];
  notes.forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 140));
}

// Soft looped crowd murmur during play.
export function startCrowd() {
  if (!ctx || crowdNodes || G.muted) return;
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 500;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start();
  crowdNodes = { src, gain };
  G.crowdOn = true;
}

export function stopCrowd() {
  if (!crowdNodes) return;
  try {
    crowdNodes.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    crowdNodes.src.stop(ctx.currentTime + 0.3);
  } catch { /* already stopped */ }
  crowdNodes = null;
  G.crowdOn = false;
}
