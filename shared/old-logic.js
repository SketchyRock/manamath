// Pure game rules: no DOM, so node can test them.
'use strict';
const ROUND_SECONDS = 60;
const WORDS = ('the of and to in is you that it he was for on are as with his they at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left late run while close night real life few north magic tower rune spell wizard tavern guild lantern potion scroll ember frost storm village dungeon').split(' ');

// Seeded random numbers, so everyone gets the same daily challenge.
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), h | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

function problem(r = Math.random) {
  const op = int(r, 0, 3);
  if (op < 2) {
    const a = int(r, 2, 100), b = int(r, 2, 100);
    return op === 0 ? { text: a + ' + ' + b, answer: a + b } : { text: (a + b) + ' − ' + a, answer: b };
  }
  const a = int(r, 2, 12), b = int(r, 2, 100);
  return op === 2 ? { text: a + ' × ' + b, answer: a * b } : { text: (a * b) + ' ÷ ' + a, answer: b };
}
const word = (r = Math.random) => WORDS[int(r, 0, WORDS.length - 1)];
const wpm = (correctChars, seconds) => Math.round((correctChars / 5) * (60 / seconds));

// score is correct answers (math) or words per minute (typing).
const performanceRating = (track, score) => 400 + score * (track === 'math' ? 20 : 16);
// The first run places you; later runs move a fifth of the way to how you just played.
const nextRating = (old, perf) => (old === null ? perf : Math.round(old + (perf - old) * 0.2));
const rank = (rating) =>
  rating === null ? 'Unranked' : rating < 800 ? 'Apprentice' : rating < 1200 ? 'Adept' : rating < 1600 ? 'Mage' : 'Archmage';
const level = (xp) => 1 + Math.floor(Math.sqrt(xp / 100));

// Monster health: correct answers or words needed, a little under your rating.
function monsterHp(track, rating) {
  const score = Math.max(0, ((rating ?? 800) - 400) / (track === 'math' ? 20 : 16));
  return Math.max(track === 'math' ? 5 : 10, Math.round(score * 0.9));
}

function freshSave() {
  const t = () => ({ rating: null, best: 0, runs: 0, daily: '' });
  return { name: 'Wizard', xp: 0, math: t(), typing: t() };
}
// localStorage is editable and can be stale: keep only well-typed fields.
function loadSave(text) {
  const save = freshSave();
  let data;
  try { data = JSON.parse(text); } catch { return save; }
  if (!data || typeof data !== 'object') return save;
  const num = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d);
  if (typeof data.name === 'string' && data.name.trim()) save.name = data.name.trim().slice(0, 16);
  save.xp = num(data.xp, 0);
  for (const k of ['math', 'typing']) {
    const s = data[k] || {};
    save[k] = { rating: num(s.rating, null), best: num(s.best, 0), runs: num(s.runs, 0), daily: typeof s.daily === 'string' ? s.daily : '' };
  }
  return save;
}

if (typeof module !== 'undefined') {
  module.exports = { ROUND_SECONDS, rng, problem, word, wpm, performanceRating, nextRating, rank, level, monsterHp, freshSave, loadSave };
}
