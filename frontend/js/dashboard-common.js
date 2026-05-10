const API = window.OTOKWIKK_API_BASE_URL || (window.location.origin + '/api');
let AUTH_TOKEN = localStorage.getItem('otokwikk_token');
let CURRENT_USER = JSON.parse(localStorage.getItem('otokwikk_user') || 'null');

function api(url, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (AUTH_TOKEN) headers['Authorization'] = 'Bearer ' + AUTH_TOKEN;
  return fetch(API + url, { ...opts, headers, cache: 'no-store' }).then(async (r) => {
    const data = await r.json();
    if (!r.ok) {
      const err = new Error(data?.error || 'Request failed');
      err.payload = data;
      throw err;
    }
    return data;
  });
}

function logout() {
  localStorage.removeItem('otokwikk_token');
  localStorage.removeItem('otokwikk_user');
  window.location.href = 'login.html';
}

function applyTheme() {
  const theme = localStorage.getItem('otokwikk_theme') || 'dark';
  document.body.classList.toggle('light-mode', theme === 'light');
  document.querySelectorAll('.theme-toggle-checkbox').forEach((input) => {
    input.checked = theme === 'light';
  });
}

function toggleTheme() {
  const current = localStorage.getItem('otokwikk_theme') || 'dark';
  localStorage.setItem('otokwikk_theme', current === 'dark' ? 'light' : 'dark');
  applyTheme();
}

function checkAuth(role) {
  if (!AUTH_TOKEN || !CURRENT_USER || CURRENT_USER.role !== role) {
    logout();
    return false;
  }
  return true;
}

function showToast(msg, icon = '✅') {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    t.innerHTML = '<span class="toast-icon"></span><span class="toast-msg"></span>';
    document.body.appendChild(t);
  }
  t.querySelector('.toast-icon').textContent = icon;
  t.querySelector('.toast-msg').textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

function timeAgo(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function statusClass(s) {
  return 'status status-' + (s || 'pending');
}

function isValidContactNo(value) {
  return /^\d{11}$/.test(String(value || '').trim());
}

function isValidGmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function setButtonLoading(button, loading) {
  if (!button) return;
  button.disabled = !!loading;
  button.classList.toggle('btn-loading', !!loading);
}

function navigateTo(section) {
  document.querySelectorAll('.page-section').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const sec = document.getElementById('section-' + section);
  const nav = document.querySelector('[data-section="' + section + '"]');
  if (sec) sec.classList.add('active');
  if (nav) nav.classList.add('active');
  const title = document.querySelector('.topbar-title');
  if (title && nav) title.textContent = nav.querySelector('.label')?.textContent || section;
  closeSidebar();
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  sidebar.classList.toggle('open');
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  sidebar.classList.remove('open');
}

let notifPanelOpen = false;
function toggleNotifPanel() {
  notifPanelOpen = !notifPanelOpen;
  const panel = document.getElementById('notifPanel');
  if (panel) panel.classList.toggle('open', notifPanelOpen);
}

async function loadNotifications() {
  try {
    const data = await api('/notifications');
    const countEl = document.getElementById('notifCount');
    if (countEl) {
      countEl.textContent = data.unreadCount || 0;
      countEl.style.display = data.unreadCount > 0 ? 'flex' : 'none';
    }
    const list = document.getElementById('notifList');
    if (list && data.notifications) {
      list.innerHTML = data.notifications.map(n => `
        <div class="notif-item ${n.isRead ? '' : 'unread'}">
          <div class="notif-title">${n.title}</div>
          <div class="notif-msg">${n.message}</div>
          <div class="notif-time" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span>${timeAgo(n.createdAt)}</span>
            <button class="btn btn-sm btn-outline" onclick="deleteNotification('${n._id}')">Delete</button>
          </div>
        </div>
      `).join('') || '<div class="empty-state"><div class="empty-text">No notifications</div></div>';
    }
  } catch (e) { console.log('Notifications unavailable'); }
}

async function markAllRead() {
  try { await api('/notifications/read', { method: 'PATCH' }); loadNotifications(); } catch (e) {}
}

async function deleteNotification(id) {
  try {
    await api('/notifications/' + id, { method: 'DELETE' });
    loadNotifications();
  } catch (e) {}
}

// Poll notifications every 30s
setInterval(loadNotifications, 30000);
applyTheme();

document.addEventListener('click', (e) => {
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.querySelector('.mobile-toggle');
  if (!sidebar || !sidebar.classList.contains('open')) return;
  if (sidebar.contains(e.target) || (toggleBtn && toggleBtn.contains(e.target))) return;
  closeSidebar();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSidebar();
});
