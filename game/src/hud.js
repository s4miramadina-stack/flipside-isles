// The heads-up display: big dark plates so it reads small, hearts, flip charge, the climbing rift
// meter, anchor stock, the score at top centre, cores and clock, the hotbar with the Anchor Stone on 5,
// one-line puzzle hints, and the title, pause, win and lost panels.
import { FLIP_MAX, FLIP_RECHARGE, HEALTH_MAX, HOTBAR } from './config.js';

function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(whole / 60)).padStart(2, '0');
  const ss = String(whole % 60).padStart(2, '0');
  return mm + ':' + ss;
}

function formatScore(value) {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function createHud() {
  const hearts = document.getElementById('hearts');
  const coreCount = document.getElementById('core-count');
  const coreTotal = document.getElementById('core-total');
  const charge = document.getElementById('charge');
  const chargeFill = document.getElementById('charge-fill');
  const chargeTrack = document.getElementById('charge-track');
  const riftFill = document.getElementById('rift-fill');
  const anchorCount = document.getElementById('anchor-count');
  const scoreNum = document.getElementById('score-num');
  const scorePopEl = document.getElementById('score-pop');
  const sideEl = document.getElementById('side');
  const flashEl = document.getElementById('flash');
  const clock = document.getElementById('clock');
  const toastEl = document.getElementById('toast');
  const puzzleHintEl = document.getElementById('puzzle-hint');
  const crosshair = document.getElementById('crosshair');
  const levelNum = document.getElementById('level-num');
  const levelBest = document.getElementById('level-best');
  const levelBadge = document.getElementById('level-badge');
  const topbar = document.getElementById('topbar');
  const hotbar = document.getElementById('hotbar');
  const slots = [...document.querySelectorAll('#hotbar .slot')];
  const screens = {
    title: document.getElementById('title'),
    pause: document.getElementById('pause'),
    lost: document.getElementById('lost'),
    clear: document.getElementById('clear'),
  };
  const lostTitle = document.getElementById('lost-title');
  const lostNotes = document.getElementById('lost-notes');
  const lostStats = document.getElementById('lost-stats');
  const clearEyebrow = document.getElementById('clear-eyebrow');
  const clearBigScore = document.getElementById('clear-big-score');
  const clearStars = document.getElementById('clear-stars');
  const clearScore = document.getElementById('clear-score');
  const clearBest = document.getElementById('clear-best');
  const hint = document.getElementById('hint');

  let lastHealth = -1;
  let lastFound = -1;
  let lastTotal = -1;
  let lastCharge = -1;
  let lastClock = '';
  let lastClockState = '';
  let lastLevel = -1;
  let lastBest = -1;
  let lastScore = -1;
  let lastRift = -1;
  let lastAnchors = -1;
  let lastSelected = -99;
  let toastTimer = 0;
  let hintTimer = 0;
  let popTimer = 0;
  let lastScreen = '';
  let lastSide = 0;
  let flashTimer = 0;

  function drawHearts(health) {
    let html = '';
    for (let i = 0; i < HEALTH_MAX; i += 1) html += `<span class="heart${i < health ? '' : ' spent'}">◆</span>`;
    hearts.innerHTML = html;
  }

  function drawCharge(value) {
    let html = '';
    for (let i = 0; i < FLIP_MAX; i += 1) html += `<span class="pip${i < value ? ' lit' : ''}"></span>`;
    charge.innerHTML = html;
  }

  function showScreen(mode) {
    if (mode === lastScreen) return;
    lastScreen = mode;
    for (const [name, el] of Object.entries(screens)) el.classList.toggle('hidden', name !== mode);
    crosshair.classList.toggle('hidden', mode !== 'play');
    hint.classList.toggle('hidden', mode !== 'play');
    sideEl.classList.toggle('hidden', mode !== 'play');
    levelBadge.classList.toggle('hidden', mode !== 'play');
    hotbar.classList.toggle('hidden', mode !== 'play');
    topbar.classList.toggle('hidden', mode !== 'play' && mode !== 'pause');
    if (mode !== 'play') puzzleHintEl.classList.remove('show');
  }

  /** A brief wash of colour over the frame: mint for a flip, rose for a heart, violet for the rift. */
  function flash(kind = 'mint') {
    flashEl.classList.remove('on', 'rose', 'rift');
    flashEl.classList.toggle('rose', kind === 'rose');
    flashEl.classList.toggle('rift', kind === 'rift');
    void flashEl.offsetWidth;
    flashEl.classList.add('on');
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => flashEl.classList.remove('on'), 150);
  }

  function toast(text, seconds = 3.2) {
    if (!text) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), seconds * 1000);
  }

  /** One line about a puzzle, shown only the first time its kind appears. */
  function puzzleHint(text, seconds = 7) {
    if (!text) return;
    puzzleHintEl.innerHTML = `<b>Hint</b>${text}`;
    puzzleHintEl.classList.add('show');
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => puzzleHintEl.classList.remove('show'), seconds * 1000);
  }

  /** A short "+N" beside the score when a flip pays out. */
  function scorePop(gain) {
    if (!gain) return;
    scorePopEl.textContent = `+${formatScore(gain)}`;
    scorePopEl.classList.add('show');
    window.clearTimeout(popTimer);
    popTimer = window.setTimeout(() => scorePopEl.classList.remove('show'), 700);
  }

  function hideChrome() {
    crosshair.classList.add('hidden');
    hint.classList.add('hidden');
    sideEl.classList.add('hidden');
    levelBadge.classList.add('hidden');
    hotbar.classList.add('hidden');
    topbar.classList.add('hidden');
  }

  function showClear(summary) {
    clearEyebrow.textContent = `Isle ${summary.level} cleared`;
    clearBigScore.textContent = formatScore(summary.score);
    let stars = '';
    for (let i = 0; i < 3; i += 1) stars += `<span class="${i < summary.stars ? 'lit' : ''}">★</span>`;
    clearStars.innerHTML = stars;
    clearScore.textContent = `${summary.found}/${summary.total} cores · ${formatTime(summary.remaining)} left · +${formatScore(summary.timeBonus ?? 0)} for time`;
    const best = summary.newBest ? 'New best' : 'Best';
    clearBest.textContent = `${best} ${formatScore(summary.best)} · ${summary.held ?? 0} anchored blocks held`;
    lastScreen = 'clear';
    for (const [name, el] of Object.entries(screens)) el.classList.toggle('hidden', name !== 'clear');
    hideChrome();
  }

  function showLost({ reason, found, total, time, level, remaining, score = 0, best = 0 }) {
    if (reason === 'rift') {
      lostTitle.textContent = 'Swallowed by the rift';
      lostNotes.textContent = 'The glow climbs faster with every core. Flip to leave it behind — or stay anchored too long on one floor and it takes you.';
      lostStats.innerHTML = `Score ${formatScore(score)} · Best ${formatScore(best)}<br>Isle ${level} · ${found}/${total} cores · ${formatTime(time)} on the clock`;
    } else if (reason === 'time') {
      lostTitle.textContent = 'The clock ran out';
      lostNotes.textContent = 'The isle sinks back into the rift before the last core is yours. Gather faster, anchor earlier, flip when the glow gets close.';
      lostStats.innerHTML = `Score ${formatScore(score)} · Best ${formatScore(best)}<br>Isle ${level} · ${found}/${total} cores · ${formatTime(remaining)} left`;
    } else {
      lostTitle.textContent = 'Lost to the open sky';
      lostNotes.textContent = 'Nothing holds you between the islands once you leave them. The same isle waits, same shape, same cores.';
      lostStats.innerHTML = `Score ${formatScore(score)} · Best ${formatScore(best)}<br>Isle ${level} · ${found}/${total} cores · ${formatTime(time)} on the clock`;
    }
    lastScreen = 'lost';
    for (const [name, el] of Object.entries(screens)) el.classList.toggle('hidden', name !== 'lost');
    hideChrome();
  }

  function update(state) {
    showScreen(state.mode);
    if (state.side !== lastSide) {
      const top = state.side > 0;
      sideEl.textContent = top ? 'Top side' : 'Under side';
      sideEl.classList.toggle('under', !top);
      lastSide = state.side;
    }
    const full = state.flip.charge >= FLIP_MAX;
    const ratio = full ? 1 : Math.min(1, state.flip.timer / FLIP_RECHARGE);
    chargeFill.style.width = Math.round(ratio * 100) + '%';
    chargeTrack.classList.toggle('cooling', state.flip.cooldown > 0);
    if (state.health !== lastHealth) {
      drawHearts(state.health);
      lastHealth = state.health;
    }
    if (state.found !== lastFound || state.total !== lastTotal) {
      coreCount.textContent = String(state.found);
      coreTotal.textContent = String(state.total);
      lastFound = state.found;
      lastTotal = state.total;
    }
    if (state.flip.charge !== lastCharge) {
      drawCharge(state.flip.charge);
      lastCharge = state.flip.charge;
    }
    if (state.level !== lastLevel) {
      levelNum.textContent = `Isle ${state.level}`;
      lastLevel = state.level;
    }
    if (state.best !== lastBest) {
      levelBest.textContent = state.best > 0 ? `Best ${formatScore(state.best)}` : 'Best —';
      lastBest = state.best;
    }
    if (state.score !== lastScore) {
      scoreNum.textContent = formatScore(state.score);
      lastScore = state.score;
    }
    if (state.anchors !== lastAnchors) {
      anchorCount.textContent = String(state.anchors);
      lastAnchors = state.anchors;
    }
    const danger = Math.round((state.rift ?? 0) * 100);
    if (danger !== lastRift) {
      riftFill.style.width = danger + '%';
      lastRift = danger;
    }
    const selected = HOTBAR.indexOf(state.selected);
    if (selected !== lastSelected) {
      slots.forEach((slot, index) => slot.classList.toggle('active', index === selected));
      lastSelected = selected;
    }
    const shown = state.remaining ?? state.time;
    const time = formatTime(shown);
    const clockState = state.mode === 'play' ? (shown <= 10 ? 'critical' : shown <= 25 ? 'warn' : '') : '';
    if (time !== lastClock || clockState !== lastClockState) {
      clock.textContent = time;
      clock.classList.toggle('warn', clockState === 'warn');
      clock.classList.toggle('critical', clockState === 'critical');
      lastClock = time;
      lastClockState = clockState;
    }
  }

  return { update, toast, puzzleHint, scorePop, showScreen, showClear, showLost, flash };
}
