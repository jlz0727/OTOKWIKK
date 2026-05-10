if (!checkAuth('admin')) throw 'Not authorized';
document.getElementById('adminName').textContent = CURRENT_USER.fullName || 'Admin';
loadOverview(); loadNotifications();

async function loadOverview() {
  try {
    const [bookings, meetings] = await Promise.all([
      api('/bookings?status=all'), api('/meetings')
    ]);
    const pending = bookings.filter(b => b.status === 'pending').length;
    const completed = bookings.filter(b => b.status === 'completed').length;
    const meetPending = meetings.filter(m => m.status === 'pending').length;
    document.getElementById('pendingBadge').textContent = pending;
    document.getElementById('meetBadge').textContent = meetPending;

    document.getElementById('statsGrid').innerHTML = `
      <div class="stat-card"><div class="stat-icon">📋</div><div class="stat-label">Total Bookings</div><div class="stat-value">${bookings.length}</div><div class="stat-sub">All time</div></div>
      <div class="stat-card"><div class="stat-icon">⏳</div><div class="stat-label">Pending</div><div class="stat-value">${pending}</div><div class="stat-sub">Needs attention</div></div>
      <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-label">Completed</div><div class="stat-value">${completed}</div><div class="stat-sub">Services done</div></div>
      <div class="stat-card"><div class="stat-icon">📅</div><div class="stat-label">Meetings</div><div class="stat-value">${meetings.length}</div><div class="stat-sub">${meetPending} pending</div></div>
    `;
    document.getElementById('recentBookings').innerHTML = bookings.slice(0, 5).map(b => `
      <tr><td class="name">${b.fullName}</td><td>${b.date}</td><td>${b.time}</td><td><span class="${statusClass(b.status)}">${b.status}</span></td></tr>
    `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--gray)">No bookings yet</td></tr>';
    document.getElementById('recentMeetings').innerHTML = meetings.slice(0, 5).map(m => `
      <tr><td class="name">${m.fullName}</td><td>${m.date}</td><td>${m.time}</td><td><span class="${statusClass(m.status)}">${m.status}</span></td></tr>
    `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--gray)">No meetings yet</td></tr>';
  } catch (e) { console.log('Overview load error:', e); }
}

let currentBookingFilter = 'all';
let analyticsPeriod = 'daily';
let adminBookingMode = 'service';
const ADMIN_DEFAULT_SERVICES = ['Acid Rain Removal','All Shine','Buffing','Ceramic Coating','Change Oil','Diagnostic Scanning','Engine Steamed Wash','Exterior Detailing','Headlight Restoration','Interior Detailing','PMS','PPF','Premium Carwash','Premium Hand Wax'];
document.getElementById('bk_service').innerHTML = '<option value="">Select service</option>' + ADMIN_DEFAULT_SERVICES.map((s) => `<option>${s}</option>`).join('');
let activeServices = [...ADMIN_DEFAULT_SERVICES];
let activeBundles = ['Daily Bundle', 'Weekly Bundle', 'Monthly Bundle', 'Otokwikk Special'];
let bundleArrange = [];
let featuredBundleId = null;

// LocalStorage keys for bundle state persistence
const BUNDLE_STATE_KEY = 'otokwikk_bundle_state';
const BUNDLE_FEATURED_KEY = 'otokwikk_bundle_featured';

// Save bundle arrangement to localStorage
function saveBundleStateLocal() {
  const state = {
    ids: bundleArrange.map(b => b._id),
    names: bundleArrange.map(b => b.name),
    timestamp: Date.now()
  };
  localStorage.setItem(BUNDLE_STATE_KEY, JSON.stringify(state));
  localStorage.setItem(BUNDLE_FEATURED_KEY, featuredBundleId || '');
}

// Restore bundle state from localStorage if available
function restoreBundleStateLocal() {
  try {
    const savedState = localStorage.getItem(BUNDLE_STATE_KEY);
    if (savedState) {
      const state = JSON.parse(savedState);
      const savedFeatured = localStorage.getItem(BUNDLE_FEATURED_KEY);
      if (savedFeatured) featuredBundleId = savedFeatured;
      return true;
    }
  } catch (e) {}
  return false;
}

async function refreshServiceAndBundleOptions() {
  try {
    const services = await api('/services');
    if (Array.isArray(services) && services.length) activeServices = services.map((s) => s.name).filter(Boolean);
  } catch (e) {}
  try {
    const bundles = await api('/bundles');
    if (Array.isArray(bundles) && bundles.length) activeBundles = bundles.map((b) => b.name).filter(Boolean);
  } catch (e) {}
  const svcSelect = document.getElementById('bk_service');
  if (svcSelect) svcSelect.innerHTML = '<option value="">Select service</option>' + activeServices.map((s) => `<option>${s}</option>`).join('');
  const bundleSelect = document.getElementById('bk_bundle');
  if (bundleSelect) bundleSelect.innerHTML = '<option value="">Select bundle</option>' + activeBundles.map((b) => `<option>${b}</option>`).join('');
}
async function loadBookings() {
  try {
    const search = document.getElementById('bookingSearch')?.value?.trim() || '';
    let url = currentBookingFilter === 'all' ? '/bookings' : '/bookings?status=' + currentBookingFilter;
    if (search) url += (url.includes('?') ? '&' : '?') + 'search=' + encodeURIComponent(search);
    const bookings = await api(url);
    document.getElementById('bookingsTable').innerHTML = bookings.map(b => {
      const vehicles = (b.vehicles || []).map(v => `${v.vehicleType} (${(v.services||[]).join(', ')||v.bundle||'N/A'})`).join('<br>');
      return `<tr>
        <td class="name">${b.fullName}</td><td>${b.contactNo}</td>
        <td style="font-size:11px">${vehicles || 'N/A'}</td>
        <td>${b.date}</td><td>${b.time}</td>
        <td><span class="${statusClass(b.status)}">${b.status}</span></td>
        <td><div style="display:flex;gap:4px;flex-wrap:wrap">
          ${b.status==='pending'?`<button class="btn btn-sm btn-green" onclick="updateBooking('${b._id}','confirmed')">✓</button><button class="btn btn-sm btn-danger" onclick="updateBooking('${b._id}','rejected')">✕</button>`:''}
          ${b.status==='confirmed'?`<button class="btn btn-sm btn-blue" onclick="updateBooking('${b._id}','waiting')">Start</button>`:''}
          ${b.status==='waiting'?`<button class="btn btn-sm btn-blue" onclick="updateBooking('${b._id}','washing')">Wash</button>`:''}
          ${b.status==='washing'?`<button class="btn btn-sm btn-blue" onclick="updateBooking('${b._id}','drying')">Dry</button>`:''}
          ${b.status==='drying'?`<button class="btn btn-sm btn-green" onclick="updateBooking('${b._id}','completed')">Done</button>`:''}
          <button class="btn btn-sm btn-danger" onclick="deleteBooking('${b._id}')">🗑</button>
        </div></td></tr>`;
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--gray)">No bookings found</td></tr>';
  } catch (e) { console.log(e); }
}

function filterBookings(status, el) {
  currentBookingFilter = status;
  document.querySelectorAll('#bookingFilters .filter-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  loadBookings();
}

async function updateBooking(id, status) {
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/bookings/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
    showToast('Booking updated to ' + status);
    loadBookings(); loadOverview();
  } finally { setButtonLoading(btn, false); }
}

async function deleteBooking(id) {
  if (!confirm('Delete this booking?')) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/bookings/' + id, { method: 'DELETE' });
    showToast('Booking deleted', '🗑');
    loadBookings(); loadOverview();
  } finally { setButtonLoading(btn, false); }
}

async function loadMeetings() {
  try {
    const meetings = await api('/meetings');
    const search = document.getElementById('meetingSearch')?.value?.trim().toLowerCase() || '';
    const filtered = meetings.filter((m) => !search || [m.fullName, m.gmail, m.contactNo, m.date, m.time, m.status].join(' ').toLowerCase().includes(search));
    document.getElementById('meetingsTable').innerHTML = filtered.map(m => `<tr>
      <td class="name">${m.fullName}</td><td>${m.gmail}</td><td>${m.contactNo}</td>
      <td>${m.date}</td><td>${m.time}</td>
      <td><span class="${statusClass(m.status)}">${m.status}</span></td>
      <td><div style="display:flex;gap:4px">
        ${m.status==='pending'?`<button class="btn btn-sm btn-green" onclick="updateMeeting('${m._id}','confirmed')">✓</button><button class="btn btn-sm btn-danger" onclick="updateMeeting('${m._id}','rejected')">✕</button>`:''}
        ${m.status==='confirmed'?`<button class="btn btn-sm btn-green" onclick="updateMeeting('${m._id}','completed')">Done</button>`:''}
        <button class="btn btn-sm btn-danger" onclick="deleteMeeting('${m._id}')">🗑</button>
      </div></td></tr>`
    ).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--gray)">No meetings</td></tr>';
  } catch (e) { console.log(e); }
}

async function updateMeeting(id, status) {
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/meetings/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
    showToast('Meeting updated'); loadMeetings(); loadOverview();
  } finally { setButtonLoading(btn, false); }
}
async function deleteMeeting(id) {
  if (!confirm('Delete?')) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/meetings/' + id, { method: 'DELETE' });
    showToast('Deleted', '🗑'); loadMeetings(); loadOverview();
  } finally { setButtonLoading(btn, false); }
}

async function loadAnalytics() {
  try {
    const d = await api('/analytics?period=' + analyticsPeriod);
    document.getElementById('analyticsStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-label">Completed Bookings</div><div class="stat-value">${d.completedBookingCount}</div></div>
      <div class="stat-card"><div class="stat-icon">🔧</div><div class="stat-label">Accomplished Services</div><div class="stat-value">${d.totalAccomplishedServices}</div></div>
      <div class="stat-card"><div class="stat-icon">🎁</div><div class="stat-label">Accomplished Bundles</div><div class="stat-value">${d.totalAccomplishedBundles}</div></div>
      <div class="stat-card"><div class="stat-icon">📈</div><div class="stat-label">View</div><div class="stat-value">${d.period}</div></div>
    `;
    const maxSvc = Math.max(...(d.timeline||[]).map(s=>s.services), 1);
    document.getElementById('serviceChart').innerHTML = (d.timeline||[]).map(s =>
      `<div class="chart-bar-row"><div class="chart-bar-label">${s.label}</div><div class="chart-bar-track"><div class="chart-bar-fill" style="width:${(s.services/maxSvc)*100}%">${s.services}</div></div></div>`
    ).join('') || '<div class="empty-state"><div class="empty-text">No data yet</div></div>';

    const maxBn = Math.max(...(d.timeline||[]).map(h=>h.bundles), 1);
    document.getElementById('bundleChart').innerHTML = (d.timeline||[]).map(h =>
      `<div class="chart-bar-row"><div class="chart-bar-label">${h.label}</div><div class="chart-bar-track"><div class="chart-bar-fill" style="width:${(h.bundles/maxBn)*100}%">${h.bundles}</div></div></div>`
    ).join('') || '<div class="empty-state"><div class="empty-text">No data yet</div></div>';
    document.getElementById('aiInsight').innerHTML = `<div style="white-space:pre-wrap;line-height:1.6;color:var(--gray-light)">${d.businessInsight || 'No AI insight available yet.'}</div>`;
  } catch (e) { console.log(e); }
}

function setAnalyticsPeriod(period, el) {
  analyticsPeriod = period;
  document.querySelectorAll('#analyticsFilters .filter-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  loadAnalytics();
}

async function loadStaff() {
  try {
    const staff = await api('/staff');
    const search = document.getElementById('staffSearch')?.value?.trim().toLowerCase() || '';
    const filtered = staff.filter((s) => !search || [s.fullName, s.username, s.contactNo].join(' ').toLowerCase().includes(search));
    document.getElementById('staffTable').innerHTML = filtered.map(s => `<tr>
      <td class="name">${s.fullName}</td><td>${s.username}</td><td>${s.contactNo||'—'}</td>
      <td><span class="${s.isActive?'status status-completed':'status status-rejected'}">${s.isActive?'Active':'Disabled'}</span></td>
      <td><div style="display:flex;gap:4px">
        <button class="btn btn-sm btn-outline" onclick="toggleStaffStatus('${s._id}',${!s.isActive})">${s.isActive?'Disable':'Enable'}</button>
        <button class="btn btn-sm btn-danger" onclick="deleteStaff('${s._id}')">🗑</button>
      </div></td></tr>`
    ).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--gray)">No staff accounts</td></tr>';
  } catch (e) { console.log(e); }
}

function openStaffModal() { document.getElementById('staffModal').classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

async function saveStaff() {
  const btn = document.activeElement;
  const name = document.getElementById('sf_name').value.trim();
  const user = document.getElementById('sf_user').value.trim();
  const pass = document.getElementById('sf_pass').value;
  const contact = document.getElementById('sf_contact').value.trim();
  if (!name||!user||!pass) { alert('Fill all required fields'); return; }
  if (contact && !isValidContactNo(contact)) { alert('Contact number must be exactly 11 digits.'); return; }
  try {
    setButtonLoading(btn, true);
    await api('/staff', { method:'POST', body:JSON.stringify({ fullName:name, username:user, password:pass, contactNo:contact }) });
    closeModal('staffModal'); showToast('Staff account created'); loadStaff();
    document.getElementById('sf_name').value=''; document.getElementById('sf_user').value='';
    document.getElementById('sf_pass').value=''; document.getElementById('sf_contact').value='';
  } catch (e) {
    alert(e?.message || 'Failed to create staff account');
  } finally { setButtonLoading(btn, false); }
}
async function toggleStaffStatus(id, active) {
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/staff/'+id, { method:'PATCH', body:JSON.stringify({ isActive:active }) });
    showToast(active?'Staff enabled':'Staff disabled'); loadStaff();
  } finally { setButtonLoading(btn, false); }
}
async function deleteStaff(id) {
  if (!confirm('Delete this staff account?')) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/staff/'+id, { method:'DELETE' }); showToast('Staff deleted','🗑'); loadStaff();
  } finally { setButtonLoading(btn, false); }
}

async function loadServices() {
  try {
    const svcs = await api('/services/all');
    const search = document.getElementById('serviceSearch')?.value?.trim().toLowerCase() || '';
    const filtered = svcs.filter((s) => !search || [s.name, s.category].join(' ').toLowerCase().includes(search));
    document.getElementById('servicesTable').innerHTML = filtered.map(s => `<tr>
      <td class="name">${s.name}</td><td>${s.category||'General'}</td>
      <td><span class="${s.isActive?'status status-completed':'status status-rejected'}">${s.isActive?'Active':'Disabled'}</span></td>
      <td><div style="display:flex;gap:4px">
        <button class="btn btn-sm btn-outline" onclick="toggleSvc('${s._id}',${!s.isActive})">${s.isActive?'Disable':'Enable'}</button>
        <button class="btn btn-sm btn-danger" onclick="deleteSvc('${s._id}')">🗑</button>
      </div></td></tr>`
    ).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--gray)">No services</td></tr>';
  } catch (e) { console.log(e); }
}

async function loadBundles() {
  try {
    const bundles = await api('/bundles/all');
    bundleArrange = [...bundles].sort((a, b) => (a.order || 0) - (b.order || 0));

    // Restore featured bundle from localStorage if available
    const savedFeatured = localStorage.getItem(BUNDLE_FEATURED_KEY);
    if (savedFeatured) {
      featuredBundleId = savedFeatured;
    } else {
      featuredBundleId = (bundleArrange.find((b) => b.isFeatured)?._id) || null;
    }

    // Save current state to localStorage
    saveBundleStateLocal();
    renderBundleArrangeList();

    const search = document.getElementById('bundleSearch')?.value?.trim().toLowerCase() || '';
    const filtered = bundles.filter((b) => !search || [b.name, b.subtitle, (b.items || []).join(', ')].join(' ').toLowerCase().includes(search));
    document.getElementById('bundlesTable').innerHTML = filtered.map((b) => `<tr>
      <td class="name">${b.name}</td><td>${b.subtitle || 'Bundle package'}</td>
      <td style="font-size:12px">${(b.items || []).join(', ') || '—'}</td>
      <td><span class="${b.isActive ? 'status status-completed' : 'status status-rejected'}">${b.isActive ? 'Active' : 'Disabled'}</span>${b.isFeatured ? ' <span class="status status-pending">Special</span>' : ''}</td>
      <td><div style="display:flex;gap:4px"><button class="btn btn-sm btn-outline" onclick="toggleBundle('${b._id}', ${!b.isActive})">${b.isActive ? 'Disable' : 'Enable'}</button><button class="btn btn-sm btn-danger" onclick="deleteBundle('${b._id}')">🗑</button></div></td>
    </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--gray)">No bundles</td></tr>';
  } catch (e) { console.log(e); }
}

function renderBundleArrangeList() {
  const wrap = document.getElementById('bundleArrangeList');
  if (!wrap) return;
  wrap.innerHTML = bundleArrange.map((b, idx) => `
    <div draggable="true" data-id="${b._id}" ondragstart="onBundleDragStart(event)" ondragover="onBundleDragOver(event)" ondrop="onBundleDrop(event)" ondragend="onBundleDragEnd(event)" class="bundle-drag-item" style="border:1px solid rgba(255,255,255,0.08);padding:8px 10px;border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;background:rgba(255,255,255,0.02);cursor:grab;transition:background 0.2s">
      <div style="display:flex;align-items:center;gap:8px">
        <span style="cursor:grab;font-size:14px">↕</span>
        <span style="font-weight:700">${idx + 1}. ${b.name}</span>
      </div>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin:0">
        <input type="radio" name="featuredBundle" value="${b._id}" ${featuredBundleId === b._id ? 'checked' : ''} onchange="setFeaturedBundle('${b._id}')">
        <span>Highlight as Special</span>
      </label>
    </div>
  `).join('');
}

let draggingBundleId = null;
let draggedFromIndex = null;

function onBundleDragStart(event) {
  draggingBundleId = event.currentTarget.dataset.id;
  draggedFromIndex = bundleArrange.findIndex((b) => String(b._id) === String(draggingBundleId));
  event.currentTarget.style.opacity = '0.5';
  event.dataTransfer.effectAllowed = 'move';
}

function onBundleDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  const item = event.currentTarget;
  if (item.classList.contains('bundle-drag-item')) {
    item.style.borderTop = '2px solid var(--red)';
  }
}

function onBundleDragEnd(event) {
  event.currentTarget.style.opacity = '1';
  document.querySelectorAll('.bundle-drag-item').forEach(item => {
    item.style.borderTop = 'none';
  });
}

function onBundleDrop(event) {
  event.preventDefault();
  event.currentTarget.style.borderTop = 'none';

  const targetId = event.currentTarget.dataset.id;
  if (!draggingBundleId || draggingBundleId === targetId) {
    draggingBundleId = null;
    draggedFromIndex = null;
    return;
  }

  const toIndex = bundleArrange.findIndex((b) => String(b._id) === String(targetId));
  if (draggedFromIndex < 0 || toIndex < 0) return;

  const [moved] = bundleArrange.splice(draggedFromIndex, 1);
  bundleArrange.splice(toIndex, 0, moved);

  draggingBundleId = null;
  draggedFromIndex = null;

  renderBundleArrangeList();
  const checkedRadio = document.querySelector('input[name="featuredBundle"]:checked');
  if (checkedRadio) {
    featuredBundleId = checkedRadio.value;
  }
}

function setFeaturedBundle(id) {
  featuredBundleId = id;
}

async function saveBundleArrangement() {
  if (!bundleArrange.length) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/bundles/reorder/all', {
      method: 'PATCH',
      body: JSON.stringify({ orderIds: bundleArrange.map((b) => b._id), featuredId: featuredBundleId })
    });

    // Broadcast change to homepage via localStorage event
    localStorage.setItem('otokwikk_bundles_updated', Date.now().toString());

    showToast('✓ Bundle arrangement saved & homepage updated');
    loadBundles();
    refreshServiceAndBundleOptions();
  } catch (e) {
    alert(e?.message || 'Failed to save arrangement');
  } finally {
    setButtonLoading(btn, false);
  }
}

function openBundleModal() { document.getElementById('bundleModal').classList.add('open'); }
async function saveBundle() {
  const btn = document.activeElement;
  const name = document.getElementById('bd_name').value.trim();
  const subtitle = document.getElementById('bd_subtitle').value.trim();
  const items = document.getElementById('bd_items').value.split(',').map((x) => x.trim()).filter(Boolean);
  if (!name) return alert('Bundle name required');
  try {
    setButtonLoading(btn, true);
    await api('/bundles', { method: 'POST', body: JSON.stringify({ name, subtitle, items }) });
    closeModal('bundleModal');
    showToast('Bundle added');
    loadBundles();
    refreshServiceAndBundleOptions();
  } catch (e) { alert(e?.message || 'Failed to save bundle'); }
  finally { setButtonLoading(btn, false); }
}

async function toggleBundle(id, active) {
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/bundles/' + id, { method: 'PATCH', body: JSON.stringify({ isActive: active }) });
    showToast(active ? 'Bundle enabled' : 'Bundle disabled');
    loadBundles();
    refreshServiceAndBundleOptions();
  } finally { setButtonLoading(btn, false); }
}

async function deleteBundle(id) {
  if (!confirm('Delete this bundle?')) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/bundles/' + id, { method: 'DELETE' });
    showToast('Bundle deleted', '🗑');
    loadBundles();
    refreshServiceAndBundleOptions();
  } finally { setButtonLoading(btn, false); }
}

function openServiceModal() { document.getElementById('serviceModal').classList.add('open'); }
async function saveService() {
  const btn = document.activeElement;
  const name = document.getElementById('svc_name').value.trim();
  const cat = document.getElementById('svc_cat').value.trim();
  if (!name) { alert('Service name required'); return; }
  try {
    setButtonLoading(btn, true);
    await api('/services', { method:'POST', body:JSON.stringify({ name, category:cat||'General' }) });
    closeModal('serviceModal'); showToast('Service added'); loadServices();
    document.getElementById('svc_name').value=''; document.getElementById('svc_cat').value='';
  } catch (e) {
    alert(e?.message || 'Failed to add service');
  } finally { setButtonLoading(btn, false); }
}
async function toggleSvc(id, active) {
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/services/'+id, { method:'PATCH', body:JSON.stringify({ isActive:active }) });
    showToast(active?'Service enabled':'Service disabled'); loadServices();
  } finally { setButtonLoading(btn, false); }
}
async function deleteSvc(id) {
  if (!confirm('Delete?')) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/services/'+id, { method:'DELETE' }); showToast('Deleted','🗑'); loadServices();
  } finally { setButtonLoading(btn, false); }
}

async function loadPromos() {
  try {
    const promos = await api('/promos/all');
    const search = document.getElementById('promoSearch')?.value?.trim().toLowerCase() || '';
    const filtered = promos.filter((p) => !search || [p.title, p.tag, p.description].join(' ').toLowerCase().includes(search));
    document.getElementById('promosGrid').innerHTML = filtered.map(p => `
      <div class="promo-card-dash">
        ${p.imageData?`<img src="${p.imageData}" class="promo-card-img">`:'<div class="promo-card-img" style="display:flex;align-items:center;justify-content:center;font-size:2rem;color:var(--red);opacity:0.3">📢</div>'}
        <div class="promo-card-body">
          <div class="promo-card-tag">${p.tag}</div>
          <div class="promo-card-title">${p.title}</div>
          <div class="promo-card-desc">${p.description}</div>
          <div style="margin-top:8px;display:flex;gap:4px">
            <button class="btn btn-sm btn-outline" onclick="togglePromo('${p._id}',${!p.isActive})">${p.isActive?'Hide':'Show'}</button>
            <button class="btn btn-sm btn-danger" onclick="deletePromo('${p._id}')">🗑</button>
          </div>
        </div>
      </div>
    `).join('') || '<div class="empty-state"><div class="empty-icon">📢</div><div class="empty-text">No promotions yet</div></div>';
  } catch (e) { console.log(e); }
}

function openPromoModal() { document.getElementById('promoModal').classList.add('open'); }
async function savePromo() {
  const btn = document.activeElement;
  const title = document.getElementById('pm_title').value.trim();
  const tag = document.getElementById('pm_tag').value.trim();
  const desc = document.getElementById('pm_desc').value.trim();
  if (!title||!desc) { alert('Title and description required'); return; }
  const imageInput = document.getElementById('pm_image');
  let imageData = '';
  if (imageInput?.files?.[0]) {
    imageData = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(imageInput.files[0]);
    });
  }
  try {
    setButtonLoading(btn, true);
    await api('/promos', { method:'POST', body:JSON.stringify({ title, tag:tag||'Announcement', description:desc, imageData }) });
    closeModal('promoModal'); showToast('Promotion published'); loadPromos();
    document.getElementById('pm_title').value=''; document.getElementById('pm_tag').value=''; document.getElementById('pm_desc').value=''; if (imageInput) imageInput.value = '';
  } catch (e) {
    alert(e?.message || 'Failed to publish announcement');
  } finally { setButtonLoading(btn, false); }
}
async function togglePromo(id, active) {
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/promos/'+id, { method:'PATCH', body:JSON.stringify({ isActive:active }) });
    showToast(active?'Promo visible':'Promo hidden'); loadPromos();
  } finally { setButtonLoading(btn, false); }
}
async function deletePromo(id) {
  if (!confirm('Delete?')) return;
  const btn = document.activeElement;
  try {
    setButtonLoading(btn, true);
    await api('/promos/'+id, { method:'DELETE' }); showToast('Deleted','🗑'); loadPromos();
  } finally { setButtonLoading(btn, false); }
}

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});

function openBookingModal() {
  document.getElementById('bookingModal').classList.add('open');
  setAdminBookingMode('service');
  document.getElementById('bk_time').innerHTML = '<option value="">Select time</option>';
  refreshServiceAndBundleOptions();
}
function openMeetingModal() { document.getElementById('meetingModal').classList.add('open'); loadAdminMeetingSlots(); }
function setAdminBookingMode(mode) {
  adminBookingMode = mode;
  document.querySelectorAll('.admin-book-mode').forEach((btn) => btn.classList.toggle('selected', btn.dataset.mode === mode));
  document.getElementById('bk_service_wrap').style.display = mode === 'service' ? 'block' : 'none';
  document.getElementById('bk_bundle_wrap').style.display = mode === 'bundle' ? 'block' : 'none';
}
async function loadAdminBookingSlots() {
  const dateVal = document.getElementById('bk_date').value;
  const slots = ['8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM','4:00 PM','5:00 PM','6:00 PM','7:00 PM','8:00 PM','9:00 PM','10:00 PM'];
  let counts = {};
  if (dateVal) {
    try { counts = await api('/bookings/slots/' + new Date(dateVal).toDateString()); } catch (e) {}
  }
  const select = document.getElementById('bk_time');
  select.innerHTML = '<option value="">Select time</option>' + slots.filter((s) => (counts[s] || 0) < 3).map((s) => `<option>${s}</option>`).join('');
}
async function saveManualBooking() {
  const btn = document.activeElement;
  const fullName = document.getElementById('bk_name').value.trim();
  const contactNo = document.getElementById('bk_contact').value.trim();
  const vehicleType = document.getElementById('bk_vehicle').value.trim();
  const bundle = document.getElementById('bk_bundle').value.trim();
  const service = document.getElementById('bk_service').value.trim();
  const services = service ? [service] : [];
  const dateInput = document.getElementById('bk_date').value;
  const time = document.getElementById('bk_time').value.trim();
  if (!fullName || !contactNo || !vehicleType || !dateInput || !time) return alert('Please fill all required fields');
  if (!isValidContactNo(contactNo)) return alert('Contact number must be exactly 11 digits');
  if (adminBookingMode === 'service' && !services.length) return alert('Please select a service type');
  if (adminBookingMode === 'bundle' && !bundle) return alert('Please select a bundle type');
  const date = new Date(dateInput).toDateString();
  try {
    setButtonLoading(btn, true);
    await api('/bookings/internal', { method: 'POST', body: JSON.stringify({ fullName, contactNo, date, time, vehicles: [{ vehicleType, bundle: adminBookingMode === 'bundle' ? bundle : '', services: adminBookingMode === 'service' ? services : [] }] }) });
    closeModal('bookingModal');
    showToast('Booking added and auto-confirmed');
    loadBookings(); loadOverview();
  } catch (e) {
    alert(e?.message || 'Failed to save booking');
  } finally { setButtonLoading(btn, false); }
}
async function saveManualMeeting() {
  const btn = document.activeElement;
  const fullName = document.getElementById('mt_name').value.trim();
  const gmail = document.getElementById('mt_gmail').value.trim();
  const contactNo = document.getElementById('mt_contact').value.trim();
  const dateInput = document.getElementById('mt_date').value;
  const time = document.getElementById('mt_time').value.trim();
  const message = document.getElementById('mt_message').value.trim();
  if (!fullName || !gmail || !contactNo || !dateInput || !time) return alert('Please fill all required fields');
  if (!isValidContactNo(contactNo)) return alert('Contact number must be exactly 11 digits');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) return alert('Email must be valid');
  const date = new Date(dateInput).toDateString();
  try {
    setButtonLoading(btn, true);
    const result = await api('/meetings/internal', { method: 'POST', body: JSON.stringify({ fullName, gmail, contactNo, date, time, message }) });
    let emailSent = !!result.emailSent;
    if (!emailSent && typeof sendMeetingNotificationEmail === 'function') {
      try {
        await sendMeetingNotificationEmail({ fullName, gmail, contactNo, date, time, message, status: result.status || 'confirmed' });
        emailSent = true;
      } catch (emailErr) {
        console.warn('Meeting saved, but EmailJS notification failed:', emailErr);
      }
    }
    closeModal('meetingModal');
    showToast(emailSent ? 'Meeting added, auto-confirmed, and email sent' : 'Meeting added, but email notification was not sent');
    loadMeetings(); loadOverview();
  } catch (e) {
    alert(e?.message || 'Failed to save meeting');
  } finally { setButtonLoading(btn, false); }
}

async function loadAdminMeetingSlots() {
  const dateVal = document.getElementById('mt_date').value;
  const slots = ['8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM','4:00 PM','5:00 PM','6:00 PM'];
  let booked = [];
  if (dateVal) {
    try { booked = await api('/meetings/slots/' + new Date(dateVal).toDateString()); } catch (e) {}
  }
  document.getElementById('mt_time').innerHTML = '<option value="">Select time</option>' + slots.filter((s) => !booked.includes(s)).map((s) => `<option>${s}</option>`).join('');
}

async function clearNotifications() {
  try {
    await api('/notifications', { method: 'DELETE' });
    showToast('Notifications cleared');
    loadNotifications();
  } catch (e) {
    alert(e?.message || 'Failed to clear notifications');
  }
}

async function clearNotificationsByType(type) {
  try {
    await api('/notifications?type=' + encodeURIComponent(type), { method: 'DELETE' });
    showToast('Filtered notifications cleared');
    loadNotifications();
  } catch (e) {
    alert(e?.message || 'Failed to clear notification type');
  }
}

function clearSelectedNotificationType() {
  const type = document.getElementById('notifTypeSelect')?.value || 'booking';
  clearNotificationsByType(type);
}

async function changeAdminPassword() {
  const btn = document.activeElement;
  const username = document.getElementById('cp_username').value.trim();
  const currentPassword = document.getElementById('cp_current').value;
  const newPassword = document.getElementById('cp_new').value;

  if (!username || !currentPassword || !newPassword) {
    alert('Please fill in Username, Current Password, and New Password.');
    return;
  }
  if (currentPassword === newPassword) {
    alert('New password must be different from current password.');
    return;
  }

  try {
    setButtonLoading(btn, true);
    await api('/auth/change-password', {
      method: 'PATCH',
      body: JSON.stringify({ username, currentPassword, newPassword })
    });
    showToast('Admin password updated successfully');
    document.getElementById('cp_current').value = '';
    document.getElementById('cp_new').value = '';
  } catch (e) {
    alert(e?.message || 'Failed to update password');
  } finally { setButtonLoading(btn, false); }
}

setInterval(() => {
  loadOverview();
  if (document.getElementById('section-bookings')?.classList.contains('active')) loadBookings();
  if (document.getElementById('section-meetings')?.classList.contains('active')) loadMeetings();
  if (document.getElementById('section-staff')?.classList.contains('active')) loadStaff();
  if (document.getElementById('section-services')?.classList.contains('active')) loadServices();
  if (document.getElementById('section-bundles')?.classList.contains('active')) loadBundles();
  if (document.getElementById('section-promos')?.classList.contains('active')) loadPromos();
  refreshServiceAndBundleOptions();
}, 3000);
