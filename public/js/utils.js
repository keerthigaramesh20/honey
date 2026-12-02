/**
 * HoneyChain — Shared Frontend Utilities
 */

const API = '/api';

// ── Auth ──────────────────────────────────────────────────────
function getToken() { return localStorage.getItem('hc_token'); }
function getUser()  { return JSON.parse(localStorage.getItem('hc_user') || 'null'); }

function requireAuth(allowedRole) {
  const token = getToken();
  const user  = getUser();
  if (!token || !user) { window.location.href = '/login'; return false; }
  if (allowedRole && user.role !== allowedRole) {
    window.location.href = '/login';
    return false;
  }
  return true;
}

function logout() {
  localStorage.removeItem('hc_token');
  localStorage.removeItem('hc_user');
  window.location.href = '/login';
}

// ── API helpers ───────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const token = getToken();
  const res = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ── Toast Notifications ───────────────────────────────────────
function createToastContainer() {
  if (document.getElementById('toast-container')) return;
  const div = document.createElement('div');
  div.id = 'toast-container';
  document.body.appendChild(div);
}

function showToast(message, type = 'info', duration = 4000) {
  createToastContainer();
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  document.getElementById('toast-container').appendChild(toast);
  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ── Status badge HTML ─────────────────────────────────────────
const STATUS_CONFIG = {
  HARVESTED:    { cls: 'badge-info',    icon: '🌿', label: 'Harvested' },
  LAB_PENDING:  { cls: 'badge-warning', icon: '⏳', label: 'Lab Pending' },
  LAB_VERIFIED: { cls: 'badge-success', icon: '✅', label: 'Lab Verified' },
  LAB_REJECTED: { cls: 'badge-danger',  icon: '❌', label: 'Lab Rejected' },
  PROCESSING:   { cls: 'badge-info',    icon: '⚙️', label: 'Processing' },
  PROCESSED:    { cls: 'badge-success', icon: '🏭', label: 'Processed' },
  DISTRIBUTED:  { cls: 'badge-info',    icon: '🚚', label: 'Distributed' },
  RETAIL_READY: { cls: 'badge-success', icon: '🏪', label: 'Retail Ready' },
};

function statusBadge(status) {
  const cfg = STATUS_CONFIG[status] || { cls: 'badge-neutral', icon: '❓', label: status };
  return `<span class="badge ${cfg.cls}">${cfg.icon} ${cfg.label}</span>`;
}

// ── Date formatting ───────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ── Supply chain timeline HTML ────────────────────────────────
const EVENT_ICONS = {
  HARVESTED:    '🌿', LAB_PENDING: '⏳', LAB_VERIFIED: '🧪', LAB_REJECTED: '❌',
  PROCESSING:   '⚙️', PROCESSED: '🏭', DISTRIBUTED: '🚚', RETAIL_READY: '🏪',
};

function renderTimeline(events) {
  if (!events || events.length === 0) {
    return `<div class="empty-state"><div class="empty-icon">📋</div><p>No events yet.</p></div>`;
  }
  return `<div class="timeline">${events.map(ev => {
    const isReject = ev.event_type === 'LAB_REJECTED';
    const dotCls = isReject ? 'fail' : 'done';
    const icon = EVENT_ICONS[ev.event_type] || '📌';
    return `
      <div class="timeline-item">
        <div class="timeline-dot ${dotCls}">${icon}</div>
        <div class="timeline-content">
          <div class="timeline-title">${ev.event_type.replace(/_/g, ' ')}</div>
          <div class="timeline-meta">
            ${ev.actor_name ? `<span>👤 ${ev.actor_name}</span> · ` : ''}
            ${ev.location ? `<span>📍 ${ev.location}</span> · ` : ''}
            <span>🕒 ${fmtDateTime(ev.timestamp)}</span>
          </div>
          ${ev.description ? `<div class="timeline-desc">${ev.description}</div>` : ''}
        </div>
      </div>`;
  }).join('')}</div>`;
}

// ── Blockchain blocks HTML ────────────────────────────────────
function renderLedgerBlocks(blocks, tampered = false) {
  if (!blocks || blocks.length === 0) return '<p class="text-muted">No ledger blocks yet.</p>';
  return blocks.map(b => `
    <div class="block-card ${tampered ? 'tampered' : ''}">
      <div class="block-number">⛓ Block #${b.block_number}</div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong>${b.event_type.replace(/_/g, ' ')}</strong>
        <span class="text-xs text-muted">${fmtDateTime(b.timestamp)}</span>
      </div>
      <div class="text-xs text-muted mb-1">Prev Hash:</div>
      <div class="hash-display mb-1">${b.previous_hash}</div>
      <div class="text-xs text-muted mb-1">Current Hash:</div>
      <div class="hash-display">${b.current_hash}</div>
    </div>
  `).join('');
}

// ── Populate user info in navbar ──────────────────────────────
function populateNavUser() {
  const user = getUser();
  if (!user) return;
  const nameEl = document.getElementById('nav-user-name');
  const roleEl = document.getElementById('nav-user-role');
  const avatarEl = document.getElementById('nav-avatar');
  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = user.role.toUpperCase();
  if (avatarEl) avatarEl.textContent = user.name.charAt(0).toUpperCase();
}

// ── Loading / Empty state helpers ────────────────────────────
function loadingHTML(msg = 'Loading...') {
  return `<div class="loading"><div class="spinner"></div><span>${msg}</span></div>`;
}
function emptyHTML(icon, title, sub = '') {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>`;
}

// ── Sidebar active link ───────────────────────────────────────
function setActiveSidebarLink(section) {
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  const active = document.querySelector(`.sidebar-link[data-section="${section}"]`);
  if (active) active.classList.add('active');
}

// ── Show/hide sections ────────────────────────────────────────
function showSection(sectionId, allSections) {
  allSections.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = id === sectionId ? 'block' : 'none';
  });
}
