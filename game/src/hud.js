// The heads-up display and the four screens, wired to plain DOM over the canvas: hearts, the glide
// core count that is the goal, the flip charge the twist runs on, a run clock, one-line messages, and
// the title, pause, lost and won panels.
import { FLIP_MAX, FLIP_RECHARGE, HEALTH_MAX } from './config.js';

export function createHud() {
  const hearts = document.getElementById('hearts');
  const coreCount = document.getElementById('core-count');
  const coreTotal = document.getElementById('core-total');
  const charge = document.getElementById('charge');
  const chargeFill = document.getElementById('charge-fill');
  const chargeTrack = document.getElementById('charge-track');
  const sideEl = document.getElementById('side');
  const flashEl = document.getElementById('flash');
  const clock = document.getElementById('clock');
  const toastEl = document.getElementById('toast');
  const crosshair = document.getElementById('crosshair');
  const screens = {
    title: document.getElementById('title'),
    pause: document.getElementById('pause'),
    lost: document.getElementById('lost'),
    won: document.getElementById('won'),
  };
  const lostStats = document.getElementById('lost-stats');
  const wonStats = document.getElementById('won-stats');
  const hint = document.getElementById('hint');

  let lastHealth = -1;
  let lastFound = -1;
  let lastTotal = -1;
  let lastCharge = -1;
  let lastClock = '';
  let toastTimer = 0;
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

  function formatTime(seconds) {
    const whole = Math.max(0, Math.floor(seconds));
    const mm = String(Math.floor(whole / 60)).padStart(2, '0');
    const ss = String(whole % 60).padStart(2, '0');
    return mm + ':' + ss;
  }

  function showScreen(mode) {
    if (mode === lastScreen) return;
    lastScreen = mode;
    for (const [name, el] of Object.entries(screens)) el.classList.toggle('hidden', name !== mode);
    crosshair.classList.toggle('hidden', mode !== 'play');
    hint.classList.toggle('hidden', mode !== 'play');
    sideEl.classList.toggle('hidden', mode !== 'play');
  }

  /** A brief wash of colour over the frame: mint when gravity turns, rose when a heart is lost. */
  function flash(kind = 'mint') {
    flashEl.classList.remove('on', 'rose');
    flashEl.classList.toggle('rose', kind === 'rose');
    // Force a reflow so a second flash in the same frame restarts the fade.
    void flashEl.offsetWidth;
    flashEl.classList.add('on');
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => flashEl.classList.remove('on'), 140);
  }

  function toast(text, seconds = 3.2) {
    if (!text) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), seconds * 1000);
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
    const time = formatTime(state.time);
    if (time !== lastClock) {
      clock.textContent = time;
      lastClock = time;
    }
    if (state.mode === 'lost') lostStats.textContent = `${state.found} of ${state.total} cores · ${formatTime(state.time)} adrift`;
    if (state.mode === 'won') wonStats.textContent = `${state.total} cores in ${formatTime(state.time)}`;
  }

  return { update, toast, showScreen, flash };
}
