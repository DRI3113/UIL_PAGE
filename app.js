const ENABLE_ONBOARDING_AND_LOCK = true;
const ALLOWED_SECTIONS = ['8C'];
const ADMIN_PIN = '1029';

const GAMES = [
  { id: 'basketball', title: 'Basketball Random 2P', icon: '🏀', file: 'games/basketball.html', desc: 'Green release swishes, blocks, steals, and animated legs.' },
  { id: 'soccer', title: 'Soccer Random 2P', icon: '⚽', file: 'games/soccer.html', desc: '2v2 striker + goalkeeper physics with kick meters.' },
  { id: 'snake', title: 'Neon Snake', icon: '🐍', file: 'games/snake.html', desc: 'Classic fast arcade snake.' },
  { id: 'pong', title: 'Void Pong 2P', icon: '🏓', file: 'games/pong.html', desc: 'Smooth two-player paddle battle.' }
];

let sessionSeconds = 0;
let timerInterval = null;
let isAdmin = false;

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function startTimeTracker() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    sessionSeconds++;
    const formatted = formatTime(sessionSeconds);
    const h = document.getElementById('headerTimer');
    const st = document.getElementById('settingsTimer');
    if (h) h.textContent = formatted;
    if (st) st.textContent = formatted;
  }, 1000);
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-view').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.toggle('active', el.dataset.tab === tabId));
  const target = document.getElementById(`tab-${tabId}`);
  if (target) target.classList.add('active');
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('fantom_theme', theme);
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
}

function loadSavedTheme() {
  applyTheme(localStorage.getItem('fantom_theme') || 'space');
  const savedBg = localStorage.getItem('fantom_custom_bg');
  if (savedBg) {
    document.getElementById('customBgLayer').style.backgroundImage = `url("${savedBg}")`;
    document.getElementById('customBgInput').value = savedBg;
  }
}

function renderGames(filter = '') {
  const grid = document.getElementById('gamesGrid');
  const q = filter.trim().toLowerCase();
  const list = GAMES.filter(g => g.title.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q));
  grid.innerHTML = list.map(g => `
    <div class="glass-card game-card">
      <h3>${g.icon} ${escapeHtml(g.title)}</h3>
      <p>${escapeHtml(g.desc)}</p>
      <button class="btn primary sm" onclick="launchGame('${escapeHtml(g.id)}')">Play</button>
    </div>
  `).join('') || '<p class="muted">No games match your search.</p>';
}

function launchGame(id) {
  const game = GAMES.find(g => g.id === id);
  if (!game) return;
  const frame = document.getElementById('gameFrame');
  document.getElementById('gameTitle').textContent = `${game.icon} ${game.title}`;
  frame.src = game.file;
  document.getElementById('gameModal').classList.remove('hidden');
  setTimeout(() => frame.focus(), 120);
}

function closeGame() {
  document.getElementById('gameFrame').src = 'about:blank';
  document.getElementById('gameWindow').classList.remove('theater');
  document.getElementById('gameModal').classList.add('hidden');
}

function toggleTheaterMode() {
  document.getElementById('gameWindow').classList.toggle('theater');
}

function openExternalSearch(engine) {
  const q = encodeURIComponent(document.getElementById('browserQueryInput').value.trim() || 'FANTOM');
  const urls = {
    ddg: `https://duckduckgo.com/?q=${q}`,
    google: `https://www.google.com/search?q=${q}`,
    bing: `https://www.bing.com/search?q=${q}`,
    wiki: `https://en.wikipedia.org/wiki/Special:Search?search=${q}`
  };
  window.open(urls[engine], '_blank', 'noopener');
}

async function runLiveSearch(e) {
  e.preventDefault();
  const query = document.getElementById('browserQueryInput').value.trim();
  const box = document.getElementById('browserResults');
  if (!query) return;
  box.innerHTML = '<p class="muted">Searching...</p>';
  try {
    const res = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`);
    const data = await res.json();
    const items = data?.query?.search || [];
    if (!items.length) {
      box.innerHTML = '<p class="muted">No Wikipedia previews found. Try DuckDuckGo or Google above!</p>';
      return;
    }
    box.innerHTML = items.slice(0, 6).map(item => `
      <div class="result-item">
        <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(item.title)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a>
        <p>${escapeHtml(item.snippet.replace(/<[^>]+>/g, ''))}...</p>
      </div>
    `).join('');
  } catch {
    box.innerHTML = '<p class="muted">Live preview unavailable. Use the quick-launch buttons above.</p>';
  }
}

function initLockScreen() {
  const saved = JSON.parse(localStorage.getItem('fantom_user') || 'null');
  if (!ENABLE_ONBOARDING_AND_LOCK) {
    document.getElementById('lockScreen').classList.add('hidden');
    return;
  }
  if (saved && saved.unlocked) {
    document.getElementById('settingsUserName').textContent = `${saved.first} ${saved.last} (${saved.section})`;
    document.getElementById('lockScreen').classList.add('hidden');
    return;
  }
  document.getElementById('lockScreen').classList.remove('hidden');
}

function submitLockScreen() {
  const first = document.getElementById('firstNameInput').value.trim();
  const last = document.getElementById('lastNameInput').value.trim();
  const section = document.getElementById('sectionSelect').value;
  const agreed = document.getElementById('termsCheckbox').checked;
  const err = document.getElementById('lockError');

  if (!first || !last || !section || !agreed) {
    err.textContent = 'Please complete every field and agree to the rules.';
    return;
  }
  err.textContent = '';

  if (!ALLOWED_SECTIONS.includes(section)) {
    document.getElementById('lockForm').classList.add('hidden');
    document.getElementById('lockedOutView').classList.remove('hidden');
    return;
  }

  localStorage.setItem('fantom_user', JSON.stringify({ first, last, section, unlocked: true }));
  document.getElementById('settingsUserName').textContent = `${first} ${last} (${section})`;
  document.getElementById('lockScreen').classList.add('hidden');
  showToast(`Welcome, ${first}!`);
}

function openAdminModal() {
  document.getElementById('adminModal').classList.remove('hidden');
  document.getElementById('adminLoginView').classList.toggle('hidden', isAdmin);
  document.getElementById('adminPanelView').classList.toggle('hidden', !isAdmin);
  if (!isAdmin) document.getElementById('adminPinInput').focus();
}

function closeAdminModal() {
  document.getElementById('adminModal').classList.add('hidden');
}

function loginAdmin() {
  const pin = document.getElementById('adminPinInput').value.trim();
  if (pin !== ADMIN_PIN) {
    document.getElementById('adminError').textContent = 'Incorrect PIN.';
    return;
  }
  isAdmin = true;
  document.getElementById('adminError').textContent = '';
  document.getElementById('adminPinInput').value = '';
  document.getElementById('adminLoginView').classList.add('hidden');
  document.getElementById('adminPanelView').classList.remove('hidden');
  showToast('Admin unlocked.');
}

document.addEventListener('DOMContentLoaded', () => {
  loadSavedTheme();
  startTimeTracker();
  renderGames();
  initLockScreen();

  document.getElementById('logoBtn').onclick = () => switchTab('home');
  document.querySelectorAll('.nav-btn').forEach(btn => btn.onclick = () => switchTab(btn.dataset.tab));
  document.querySelectorAll('[data-tab-jump]').forEach(btn => btn.onclick = () => switchTab(btn.dataset.tabJump));
  document.querySelectorAll('.theme-btn').forEach(btn => btn.onclick = () => applyTheme(btn.dataset.theme));

  document.getElementById('gameSearchInput').oninput = e => renderGames(e.target.value);
  document.getElementById('browserForm').onsubmit = runLiveSearch;

  document.getElementById('unlockBtn').onclick = submitLockScreen;
  document.getElementById('overridePinBtn').onclick = () => {
    if (document.getElementById('overridePinInput').value.trim() === ADMIN_PIN) {
      document.getElementById('lockScreen').classList.add('hidden');
      showToast('Unlocked with Admin PIN.');
    } else {
      showToast('Invalid Admin PIN.');
    }
  };
  document.getElementById('lockAdminLink').onclick = openAdminModal;
  document.getElementById('adminOpenBtn').onclick = openAdminModal;
  document.getElementById('closeAdminBtn').onclick = closeAdminModal;
  document.getElementById('adminLoginBtn').onclick = loginAdmin;
  document.getElementById('adminUnlockSiteBtn').onclick = () => {
    document.getElementById('lockScreen').classList.add('hidden');
    closeAdminModal();
  };
  document.getElementById('adminResetUserBtn').onclick = () => {
    localStorage.removeItem('fantom_user');
    location.reload();
  };
  document.getElementById('adminLogoutBtn').onclick = closeAdminModal;
  document.getElementById('relockBtn').onclick = () => {
    localStorage.removeItem('fantom_user');
    location.reload();
  };

  document.getElementById('closeGameBtn').onclick = closeGame;
  document.getElementById('theaterBtn').onclick = toggleTheaterMode;

  document.getElementById('fullscreenBtn').onclick = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      if (!document.getElementById('gameModal').classList.contains('hidden')) toggleTheaterMode();
      else showToast('Fullscreen blocked by browser iframe.');
    }
  };

  document.getElementById('applyBgBtn').onclick = () => {
    const url = document.getElementById('customBgInput').value.trim();
    if (!url) return;
    document.getElementById('customBgLayer').style.backgroundImage = `url("${url}")`;
    localStorage.setItem('fantom_custom_bg', url);
    showToast('Background applied.');
  };
  document.getElementById('clearBgBtn').onclick = () => {
    document.getElementById('customBgLayer').style.backgroundImage = '';
    document.getElementById('customBgInput').value = '';
    localStorage.removeItem('fantom_custom_bg');
    showToast('Background cleared.');
  };

  document.getElementById('playMusicBtn').onclick = () => {
    const url = document.getElementById('musicUrlInput').value.trim();
    const audio = document.getElementById('bgAudio');
    if (!url) return;
    audio.src = url;
    audio.play().catch(() => showToast('Could not auto-play audio URL.'));
  };
  document.getElementById('stopMusicBtn').onclick = () => {
    const audio = document.getElementById('bgAudio');
    audio.pause();
    audio.currentTime = 0;
  };

  // Keyboard navigation
  document.getElementById('adminPinInput').addEventListener('keydown', e => { if (e.key === 'Enter') loginAdmin(); });
  document.getElementById('overridePinInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('overridePinBtn').click();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!document.getElementById('gameModal').classList.contains('hidden')) closeGame();
      else if (!document.getElementById('adminModal').classList.contains('hidden')) closeAdminModal();
    }
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      openAdminModal();
    }
  });
});

window.launchGame = launchGame;
window.openExternalSearch = openExternalSearch;
