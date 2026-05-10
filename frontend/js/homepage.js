const API_URL = window.OTOKWIKK_API_BASE_URL || (window.location.origin + '/api');

// LOADER
window.addEventListener('load', () => { setTimeout(() => { document.getElementById('page-loader').classList.add('hidden'); }, 1600); });

// HEADER SCROLL
window.addEventListener('scroll', () => { document.getElementById('header').classList.toggle('scrolled', window.scrollY > 60); });

function applyTheme() {
  const theme = localStorage.getItem('otokwikk_theme') || 'dark';
  document.body.classList.toggle('light-mode', theme === 'light');
  const toggle = document.getElementById('themeToggle');
  if (toggle) toggle.checked = theme === 'light';
}
function toggleTheme() {
  const current = localStorage.getItem('otokwikk_theme') || 'dark';
  localStorage.setItem('otokwikk_theme', current === 'dark' ? 'light' : 'dark');
  applyTheme();
}
applyTheme();

// DYNAMIC COUNTS - Fetch from API and update display
async function updateDynamicCounts() {
  try {
    const [services, bundles] = await Promise.all([
      fetch(API_URL + '/services').then(r => r.json()).catch(() => []),
      fetch(API_URL + '/bundles').then(r => r.json()).catch(() => [])
    ]);

    const serviceCount = Array.isArray(services) ? services.filter(s => s.isActive !== false).length : 14;
    const bundleCount = Array.isArray(bundles) ? bundles.filter(b => b.isActive !== false).length : 4;

    const serviceElement = document.querySelector('[data-count="14"]');
    const bundleElement = document.querySelector('[data-count="4"]');

    if (serviceElement) serviceElement.dataset.count = serviceCount;
    if (bundleElement) bundleElement.dataset.count = bundleCount;
  } catch (e) {
    console.log('Count update skipped');
  }
}

// Listen for real-time updates from admin panel
window.addEventListener('storage', (event) => {
  if (event.key === 'otokwikk_bundles_updated' || event.key === 'otokwikk_services_updated') {
    updateDynamicCounts();
  }
});

updateDynamicCounts();
setInterval(updateDynamicCounts, 30000);

// MOBILE NAV
function openMobileNav() { document.getElementById('mobileNav').classList.add('open'); document.getElementById('mobileNavOverlay').classList.add('open'); }
function closeMobileNav() { document.getElementById('mobileNav').classList.remove('open'); document.getElementById('mobileNavOverlay').classList.remove('open'); }

// SCROLL REVEAL
const reveals = document.querySelectorAll('.reveal');
const revealObs = new IntersectionObserver(entries => { entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }); }, { threshold: 0.1 });
reveals.forEach(r => revealObs.observe(r));

// COUNTER ANIMATION
const counters = document.querySelectorAll('[data-count]');
const cntObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting && !e.target._counted) {
      e.target._counted = true;
      const target = +e.target.dataset.count;
      let cur = 0; const step = Math.ceil(target / 50);
      const timer = setInterval(() => { cur = Math.min(cur + step, target); e.target.textContent = cur + (target >= 100 ? '+' : ''); if (cur >= target) clearInterval(timer); }, 30);
    }
  });
}, { threshold: 0.5 });
counters.forEach(c => cntObs.observe(c));

// VEHICLE TABS
function switchVehicleTab(id, btn) {
  document.querySelectorAll('.vehicle-tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.vtab').forEach(b => b.classList.remove('active'));
  document.getElementById('vtab-' + id).classList.add('active');
  btn.classList.add('active');
}

// BOOKING MODAL
let bookStep = 1, vehicleCount = 0;
let bookingMode = 'service';
let bookCurDate = new Date(), bookSelectedDate = null, bookSelectedTime = null;
let meetCurDate = new Date(), meetSelectedDate = null, meetSelectedTime = null;

function openBookingModal() { document.getElementById('bookingModal').classList.add('open'); resetBookingModal(); renderBookCal(); renderBookSlots(); }
function closeBookingModal() { document.getElementById('bookingModal').classList.remove('open'); }

function resetBookingModal() {
  bookStep = 1; vehicleCount = 0; bookSelectedDate = null; bookSelectedTime = null;
  document.getElementById('bookStep1').style.display = 'block';
  document.getElementById('bookStep2').style.display = 'none';
  document.getElementById('bookStep3').style.display = 'none';
  document.querySelectorAll('.step-dot').forEach((d, i) => { d.className = 'step-dot' + (i === 0 ? ' active' : ''); });
  document.getElementById('vehicleBlocks').innerHTML = '';
  addVehicleBlock();
  document.getElementById('b_name').value = '';
  document.getElementById('b_contact').value = '';
  document.getElementById('b_privacy').checked = false;
  setBookingMode('service');
}
function setBookingMode(mode) {
  bookingMode = mode;
  document.querySelectorAll('.booking-mode-btn').forEach((btn) => btn.classList.toggle('selected', btn.dataset.mode === mode));
  document.querySelectorAll('.vehicle-service-block').forEach((block) => {
    const id = block.id.split('_')[1];
    const bundleWrap = block.querySelector(`#vbundle_wrap_${id}`);
    const serviceWrap = block.querySelector(`#vservices_wrap_${id}`);
    if (bundleWrap) bundleWrap.style.display = mode === 'bundle' ? 'block' : 'none';
    if (serviceWrap) serviceWrap.style.display = mode === 'service' ? 'block' : 'none';
  });
}

function nextBookStep(step) {
  if (step === 2) {
    if (!document.getElementById('b_name').value.trim() || !document.getElementById('b_contact').value.trim()) { alert('Please fill in your name and contact number.'); return; }
    if (!document.getElementById('b_privacy').checked) { alert('Please agree to the data privacy policy.'); return; }
  }
  document.getElementById('bookStep' + bookStep).style.display = 'none';
  bookStep = step;
  document.getElementById('bookStep' + bookStep).style.display = 'block';
  document.querySelectorAll('.step-dot').forEach((d, i) => { d.className = 'step-dot' + (i + 1 < step ? ' done' : i + 1 === step ? ' active' : ''); });
}

const VEHICLE_OPTIONS = `<option value="">— Select Vehicle —</option><optgroup label="CARS"><option>Convertible Car</option><option>Coupe/Sports Car</option><option>Hatchback Car</option><option>Jeep Car</option><option>Pick-up Car</option><option>Sedan Car</option><option>SUV Car</option><option>Van Car</option><option>Wagon Car</option></optgroup><optgroup label="MOTORCYCLES"><option>ATV Motorcycle</option><option>Cruiser/Chopper Motorcycle</option><option>Off-road/Trail Motorcycle</option><option>Scooter Motorcycle</option><option>Touring/Sports Bike Motorcycle</option><option>Underbone Motorcycle</option></optgroup>`;
const DEFAULT_SERVICES = ['Acid Rain Removal','All Shine','Buffing','Ceramic Coating','Change Oil','Diagnostic Scanning','Engine Steamed Wash','Exterior Detailing','Headlight Restoration','Interior Detailing','PMS','PPF','Premium Carwash','Premium Hand Wax'];
let SERVICES_LIST = [...DEFAULT_SERVICES];
let BUNDLES_LIST = ['Daily Bundle', 'Weekly Bundle', 'Monthly Bundle', 'Otokwikk Special'];
const SERVICE_ICONS = {
  'Acid Rain Removal': '🌧',
  'All Shine': '✨',
  'Buffing': '💎',
  'Ceramic Coating': '🔶',
  'Change Oil': '🛢',
  'Diagnostic Scanning': '🔍',
  'Engine Steamed Wash': '💨',
  'Exterior Detailing': '🪞',
  'Headlight Restoration': '💡',
  'Interior Detailing': '🧽',
  'PMS': '🔧',
  'PPF': '🛡',
  'Premium Carwash': '🚿',
  'Premium Hand Wax': '🖐'
};
const SERVICE_INFO = {
  'Acid Rain Removal': 'This service removes acidic stains that can permanently damage paint. It restores gloss while protecting the clear coat from long-term etching.',
  'All Shine': 'All Shine gives your exterior a clean, reflective finish for everyday freshness. It enhances surface appearance and keeps your vehicle looking presentable.',
  'Buffing': 'Buffing smooths minor swirl marks and paint dullness through controlled polishing. It helps recover depth, clarity, and shine of the paint surface.',
  'Ceramic Coating': 'Ceramic Coating adds a durable protective layer against dirt, water, and UV exposure. It makes cleaning easier and helps preserve paint quality longer.',
  'Change Oil': 'Change Oil keeps engine lubrication fresh to reduce wear and overheating. Regular replacement improves performance and supports longer engine life.',
  'Diagnostic Scanning': 'Diagnostic Scanning reads electronic fault codes from your vehicle systems. It helps identify issues early and guides accurate maintenance decisions.',
  'Engine Steamed Wash': 'Engine Steamed Wash removes grease and built-up grime in the engine bay safely. It improves cleanliness and supports easier visual inspection of leaks.',
  'Exterior Detailing': 'Exterior Detailing deeply cleans paint, trims, wheels, and glass surfaces. It improves visual finish and helps protect the body from contaminants.',
  'Headlight Restoration': 'Headlight Restoration removes oxidation and yellowing from headlight lenses. It improves light output at night and restores cleaner vehicle appearance.',
  'Interior Detailing': 'Interior Detailing deep-cleans seats, carpets, panels, and cabin surfaces. It improves comfort, hygiene, and overall interior condition.',
  'PMS': 'Preventive Maintenance Service checks and services critical vehicle parts before major issues occur. It improves safety, reliability, and operating efficiency.',
  'PPF': 'Paint Protection Film applies a transparent shield over vulnerable paint areas. It helps prevent chips, scratches, and daily wear damage.',
  'Premium Carwash': 'Premium Carwash provides thorough exterior cleaning with high-quality products. It removes road dirt while preserving your vehicle finish.',
  'Premium Hand Wax': 'Premium Hand Wax adds gloss and a protective finish through careful hand application. It improves paint depth and helps repel dirt and water.'
};

function addVehicleBlock() {
  const id = vehicleCount++;
  const div = document.createElement('div');
  div.className = 'vehicle-service-block'; div.id = 'vblock_' + id;
  div.innerHTML = `<div class="vehicle-block-title">Vehicle ${id + 1}</div>
    ${id > 0 ? `<button class="remove-vehicle-btn" onclick="removeVehicle(${id})">✕ Remove</button>` : ''}
    <div class="form-group"><label class="form-label">Vehicle Type *</label><select class="form-select" id="vtype_${id}">${VEHICLE_OPTIONS}</select></div>
    <div class="form-group" id="vbundle_wrap_${id}" style="display:none"><label class="form-label">Bundle Type *</label><select class="form-select" id="vbundle_${id}"><option value="">— Select Bundle —</option>${BUNDLES_LIST.map((b) => `<option>${b}</option>`).join('')}</select></div>
    <div id="vservices_wrap_${id}"><label class="form-label">Service Type *</label><div class="service-chips" id="vservices_${id}">${SERVICES_LIST.map(s => `<button type="button" class="service-chip" onclick="toggleService(this)">${s}</button>`).join('')}</div></div>`;
  document.getElementById('vehicleBlocks').appendChild(div);
  setBookingMode(bookingMode);
}

function removeVehicle(id) { const el = document.getElementById('vblock_' + id); if (el) el.remove(); }
function toggleService(btn) { btn.classList.toggle('selected'); }
function openServiceInfo(name) {
  document.getElementById('serviceInfoTitle').textContent = name;
  document.getElementById('serviceInfoBody').textContent = SERVICE_INFO[name] || `${name} helps keep your vehicle clean, protected, and in reliable condition through professional care.`;
  document.getElementById('serviceInfoModal').classList.add('open');
}
function closeServiceInfo() { document.getElementById('serviceInfoModal').classList.remove('open'); }

// CALENDAR
function renderBookCal() {
  const yr = bookCurDate.getFullYear(), mo = bookCurDate.getMonth();
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  document.getElementById('bookMonthLabel').textContent = months[mo] + ' ' + yr;
  const firstDay = new Date(yr, mo, 1).getDay();
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  const today = new Date(); today.setHours(0,0,0,0);
  let html = '<tr>';
  for (let i = 0; i < firstDay; i++) html += '<td></td>';
  for (let d = 1; d <= daysInMonth; d++) {
    const thisDate = new Date(yr, mo, d);
    const isPast = thisDate < today;
    const isToday = thisDate.toDateString() === today.toDateString();
    const isSel = bookSelectedDate && thisDate.toDateString() === bookSelectedDate.toDateString();
    let cls = 'cal-day' + (isPast ? ' past' : '') + (isToday ? ' today' : '') + (isSel ? ' selected' : '');
    html += `<td><div class="${cls}" ${!isPast ? `onclick="selectBookDate(${yr},${mo},${d})"` : ''}>${d}</div></td>`;
    if ((firstDay + d) % 7 === 0) html += '</tr><tr>';
  }
  html += '</tr>';
  document.getElementById('bookCalBody').innerHTML = html;
}

function selectBookDate(y, m, d) { bookSelectedDate = new Date(y, m, d); renderBookCal(); renderBookSlots(); }
function changeBookMonth(dir) { bookCurDate.setMonth(bookCurDate.getMonth() + dir); renderBookCal(); }

async function renderBookSlots() {
  const slots = ['8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM','4:00 PM','5:00 PM','6:00 PM','7:00 PM','8:00 PM','9:00 PM','10:00 PM'];
  let slotCounts = {};
  if (bookSelectedDate) {
    try { slotCounts = await fetch(API_URL + '/bookings/slots/' + bookSelectedDate.toDateString()).then(r => r.json()); } catch(e) {}
  }
  const now = new Date();
  let html = '';
  slots.forEach(s => {
    const isSel = bookSelectedTime === s;
    const isFull = (slotCounts[s] || 0) >= 3;
    const isPast = !bookSelectedDate || (bookSelectedDate.toDateString() === now.toDateString() && isSlotPast(s));
    const disabled = isPast || isFull;
    let cls = 'time-slot' + (isSel ? ' selected' : '') + (disabled ? ' disabled' : '');
    html += `<div class="${cls}" onclick="${disabled ? '' : `selectBookTime('${s}')`}">${s}${isFull ? ' (Full)' : ''}</div>`;
  });
  document.getElementById('bookTimeSlots').innerHTML = html;
}

function isSlotPast(slot) {
  const now = new Date();
  const h = parseInt(slot); const pm = slot.includes('PM') && h !== 12;
  return now.getHours() >= (pm ? h + 12 : (h === 12 ? 12 : h));
}

function selectBookTime(t) { bookSelectedTime = t; renderBookSlots(); }

async function submitBooking() {
  const submitBtn = document.querySelector('#bookStep3 .btn-submit-booking');
  if (!bookSelectedDate || !bookSelectedTime) { alert('Please select a date and time.'); return; }
  const name = document.getElementById('b_name').value.trim();
  const contact = document.getElementById('b_contact').value.trim();
  if (!/^\d{11}$/.test(contact)) { alert('Contact number must be exactly 11 digits.'); return; }
  // Gather vehicles
  const vehicles = [];
  document.querySelectorAll('.vehicle-service-block').forEach(block => {
    const id = block.id.split('_')[1];
    const vtype = block.querySelector(`#vtype_${id}`)?.value;
    const bundle = bookingMode === 'bundle' ? block.querySelector(`#vbundle_${id}`)?.value : '';
    const services = bookingMode === 'service' ? [...block.querySelectorAll('.service-chip.selected')].map(c => c.textContent) : [];
    if (vtype) vehicles.push({ vehicleType: vtype, bundle: bundle || '', services });
  });
  if (!vehicles.length) {
    alert('Please add at least one vehicle.');
    return;
  }
  const invalidVehicle = vehicles.find(v => bookingMode === 'service' ? (!v.services || v.services.length === 0) : !v.bundle);
  if (invalidVehicle) {
    alert(bookingMode === 'service' ? 'Each vehicle must have at least one selected service.' : 'Each vehicle must have a selected bundle.');
    return;
  }
  const data = { fullName: name, contactNo: contact, vehicles, date: bookSelectedDate.toDateString(), time: bookSelectedTime };
  try {
    submitBtn.disabled = true; submitBtn.classList.add('btn-loading');
    const res = await fetch(API_URL + '/bookings', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) });
    const result = await res.json();
    if (result.error) { alert(result.error); return; }
  } catch(e) {
    alert('Booking submission failed. Please try again.');
    return;
  }
  finally { submitBtn.disabled = false; submitBtn.classList.remove('btn-loading'); }
  closeBookingModal();
  document.getElementById('successIcon').textContent = '✅';
  document.getElementById('successTitle').textContent = 'Booking Confirmed!';
  document.getElementById('successText').textContent = `Thank you, ${name}! Your booking for ${bookSelectedDate.toDateString()} at ${bookSelectedTime} has been received. We'll contact you shortly at ${contact}.`;
  document.getElementById('successPopup').classList.add('show');
}

// MEETING MODAL
function openMeetingModal() { document.getElementById('meetingModal').classList.add('open'); renderMeetCal(); renderMeetSlots(); }
function closeMeetingModal() { document.getElementById('meetingModal').classList.remove('open'); meetSelectedDate = null; meetSelectedTime = null; }

function renderMeetCal() {
  const yr = meetCurDate.getFullYear(), mo = meetCurDate.getMonth();
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  document.getElementById('meetMonthLabel').textContent = months[mo] + ' ' + yr;
  const firstDay = new Date(yr, mo, 1).getDay();
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  const today = new Date(); today.setHours(0,0,0,0);
  let html = '<tr>';
  for (let i = 0; i < firstDay; i++) html += '<td></td>';
  for (let d = 1; d <= daysInMonth; d++) {
    const thisDate = new Date(yr, mo, d);
    const isPast = thisDate < today;
    const isToday = thisDate.toDateString() === today.toDateString();
    const isSel = meetSelectedDate && thisDate.toDateString() === meetSelectedDate.toDateString();
    let cls = 'cal-day' + (isPast ? ' past' : '') + (isToday ? ' today' : '') + (isSel ? ' selected' : '');
    html += `<td><div class="${cls}" ${!isPast ? `onclick="selectMeetDate(${yr},${mo},${d})"` : ''}>${d}</div></td>`;
    if ((firstDay + d) % 7 === 0) html += '</tr><tr>';
  }
  html += '</tr>';
  document.getElementById('meetCalBody').innerHTML = html;
}

function selectMeetDate(y, m, d) { meetSelectedDate = new Date(y, m, d); renderMeetCal(); renderMeetSlots(); }
function changeMeetMonth(dir) { meetCurDate.setMonth(meetCurDate.getMonth() + dir); renderMeetCal(); }

async function renderMeetSlots() {
  const slots = ['8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM','4:00 PM','5:00 PM','6:00 PM'];
  let bookedSlots = [];
  if (meetSelectedDate) {
    try { bookedSlots = await fetch(API_URL + '/meetings/slots/' + meetSelectedDate.toDateString()).then(r => r.json()); } catch(e) {}
  }
  const now = new Date();
  let html = '';
  slots.forEach(s => {
    const isSel = meetSelectedTime === s;
    const isBooked = bookedSlots.includes(s);
    const isPast = !meetSelectedDate || (meetSelectedDate.toDateString() === now.toDateString() && isSlotPast(s));
    const disabled = isBooked || isPast;
    let cls = 'time-slot' + (isSel ? ' selected' : '') + (disabled ? ' disabled' : '');
    html += `<div class="${cls}" onclick="${disabled ? '' : `selectMeetTime('${s}')`}">${s}${isBooked ? ' (Taken)' : isPast ? ' (Past)' : ''}</div>`;
  });
  document.getElementById('meetTimeSlots').innerHTML = html;
}
function selectMeetTime(t) { meetSelectedTime = t; renderMeetSlots(); }

async function submitMeeting() {
  const submitBtn = document.querySelector('#meetingModal .btn-submit-booking');
  let emailWarning = false;
  const name = document.getElementById('m_name').value.trim();
  const email = document.getElementById('m_email').value.trim();
  const contact = document.getElementById('m_contact').value.trim();
  if (!name || !email || !contact) { alert('Please fill in all fields.'); return; }
  if (!/^\d{11}$/.test(contact)) { alert('Contact number must be exactly 11 digits.'); return; }
  if (!meetSelectedDate || !meetSelectedTime) { alert('Please select a date and time.'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert('Please use a valid email address.'); return; }
  const message = document.getElementById('m_message')?.value?.trim() || '';
  const data = { fullName: name, gmail: email, contactNo: contact, date: meetSelectedDate.toDateString(), time: meetSelectedTime, message };
  try {
    submitBtn.disabled = true; submitBtn.classList.add('btn-loading');
    const res = await fetch(API_URL + '/meetings', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) });
    const result = await res.json();
    if (result.error) { alert(result.error); return; }
    if (!result.emailSent && typeof sendMeetingNotificationEmail === 'function') {
      try {
        await sendMeetingNotificationEmail({ ...data, status: result.status || 'pending' });
      } catch (emailErr) {
        emailWarning = true;
        console.warn('Meeting saved, but EmailJS notification failed:', emailErr);
      }
    }
  } catch(e) {
    alert('Meeting submission failed. Please try again.');
    return;
  }

  finally { submitBtn.disabled = false; submitBtn.classList.remove('btn-loading'); }

  closeMeetingModal();
  document.getElementById('successIcon').textContent = '📧';
  document.getElementById('successTitle').textContent = 'Meeting Request Sent!';
  document.getElementById('successText').textContent = emailWarning
    ? `Thanks ${name}! We received your meeting request for ${meetSelectedDate.toDateString()} at ${meetSelectedTime}, but the email notification was not sent. Please check the EmailJS template settings.`
    : `Thanks ${name}! We received your meeting request for ${meetSelectedDate.toDateString()} at ${meetSelectedTime}. We'll send a confirmation to ${email} shortly.`;
  document.getElementById('successPopup').classList.add('show');
}

function closeSuccess() { document.getElementById('successPopup').classList.remove('show'); }

// Close modals on overlay click
document.getElementById('bookingModal').addEventListener('click', function(e) { if (e.target === this) closeBookingModal(); });
document.getElementById('meetingModal').addEventListener('click', function(e) { if (e.target === this) closeMeetingModal(); });
document.getElementById('serviceInfoModal')?.addEventListener('click', function(e) { if (e.target === this) closeServiceInfo(); });

// CHATBOT
let chatOpen = false;
function toggleChat() { chatOpen = !chatOpen; document.getElementById('chatWindow').classList.toggle('open', chatOpen); }

async function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';
  appendMsg('user', msg);
  const typingDiv = appendTyping();
  try {
    const res = await fetch(API_URL + '/chat', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ message: msg }) });
    const data = await res.json().catch(() => ({}));
    typingDiv.remove();
    const rawReply = String(data.reply || '').trim();
    const unsafeReply = !rawReply || /sorry,\s*try again!?/i.test(rawReply);
    appendMsg('bot', unsafeReply ? localChatFallback(msg) : rawReply);
  } catch(e) {
    typingDiv.remove();
    const fallback = localChatFallback(msg);
    appendMsg('bot', fallback);
  }
}

function localChatFallback(message) {
  const q = String(message || '').toLowerCase().trim()
    .replace(/[?!.]+$/g, '')
    .replace(/\s+/g, ' ');

  // Normalize Filipino/Tagalog + English keywords
  const hasTagalog = /\b(saan|nasaan|kumusta|kailangan|paano|bakit|ano|sino|kailan|magkano|tawagan|address|lokasyon|oras|ilan|bukas|sarado|tara|mag-book|booking)\b/i.test(q);

  // Location/Address questions (Tagalog + English)
  if (/saan|nasaan|location|address|lokasyon|saang lugar|kung nasaan/.test(q)) {
    return `📍 **Otokwikk Location:**\n77 General Tinio Street\nMorning Breeze Subdivision\nSouth Caloocan, Philippines\n\n**Hours:** Mon-Sun, 8 AM - 10 PM\n**Contact:** 09959944834`;
  }

  // Hours/Opening time (Tagalog + English)
  if (/oras|bukas|sarado|opening|closing|hours|what time|anong oras|kailan.*bukas|kailan.*sarado|tag\-araw|gabi/.test(q)) {
    return `⏰ **Service Hours:**\n📅 Monday - Sunday\n🕐 8:00 AM - 10:00 PM\n\n**Meeting Hours:** 8 AM - 6 PM\n\n✓ Open daily for online bookings!\n\nCall us: 09959944834`;
  }

  // Contact/Phone (Tagalog + English)
  if (/contact|tawagan|numero|phone|call|tawag|tulong|kausap/.test(q)) {
    return `📱 **Contact Otokwikk:**\n☎️ Phone: 09959944834\n📧 Email: otokwikk.autoservicecenter@gmail.com\n\n🌐 **Social Media:**\n📘 Facebook: facebook.com/otokwikk\n📷 Instagram: @otokwikk_southcaloocan\n\n💬 Available 8 AM - 10 PM daily!`;
  }

  // Facebook/Instagram (Tagalog + English)
  if (/facebook|instagram|social|media|follow|page/.test(q)) {
    return `🌐 **Follow Us:**\n📘 Facebook: facebook.com/profile.php?id=61572528405228\n📷 Instagram: @otokwikk_southcaloocan\n\nFollow for updates, promos & reviews!`;
  }

  // Booking process (Tagalog + English)
  if (/book|reserv|schedul|paano.*book|mag-book|mag-reserve|appointment|appointment|kumita|order/.test(q)) {
    return `📋 **How to Book Service:**\n\n**Step 1:** Click "Book a Service"\n**Step 2:** Enter name & 11-digit number\n**Step 3:** Pick vehicle & service\n**Step 4:** Choose date & time\n**Step 5:** Confirm!\n\n✓ Wait 24 hours for staff confirmation call\n✓ Track status: Pending → Confirmed → Done\n\nQuestions? Call 09959944834`;
  }

  // Bundle questions (Tagalog + English)
  if (/bundle|package|combo|deal|promotion|promo/.test(q)) {
    return `🎁 **Otokwikk Bundles:**\n\n**Daily** - Quick refresh 🚗\n**Weekly** - Regular maintenance 🛢️\n**Monthly** - Deep care 💎\n**Otokwikk Special** - BEST VALUE! ⭐\n\n✓ Save 20-40% vs individual services\n✓ Choose "Avail Bundle" when booking\n\nKalin ang maganda sa bundles? 👇\nMura + quality = win-win!`;
  }

  // Meeting/Consultation (Tagalog + English)
  if (/meet|konsulta|tanungan|advice|tulong|discussion|discuss/.test(q)) {
    return `📅 **Schedule a Meeting:**\n\n✓ Talk to our team\n✓ Ask questions\n✓ Get advice\n\n**Available:** 8 AM - 6 PM daily\n**How:** Click "Book a Meeting"\n\nWalang bayad, consultation lang! 😊`;
  }

  // After booking confirmation (Tagalog + English)
  if (/after|submit|submit.*booking|na-submit|wait|expectation|next/.test(q)) {
    return `⏳ **What Happens Next:**\n\n✓ After you submit → We receive it ✅\n✓ Within 24 hours → Staff calls to confirm ☎️\n✓ They'll verify date/time & payment\n✓ Once confirmed → You're all set!\n\n📞 Contact: 09959944834\n📧 Email: otokwikk.autoservicecenter@gmail.com\n\nStay tuned! 📱`;
  }

  // Services (Tagalog + English)
  if (/service|car wash|carwash|sikat|maintenance|ano.*serbisyo/.test(q)) {
    return `🔧 **Our Services (14+):**\n\n🚿 **Wash:** Premium Carwash, Detailing\n💎 **Protection:** Ceramic Coating, PPF, Waxing\n🛢️ **Maintenance:** Oil Change, PMS, Engine Wash\n✨ **Specialty:** Headlight, Acid Rain, Buffing\n\n📍 Every service = FREE Back-to-Zero Disinfection!\n\nClick "View Services" for details!`;
  }

  // Price (Tagalog + English)
  if (/price|cost|rate|magkano|bayad|presyo/.test(q)) {
    return `💰 **Pricing:**\n\n✓ Varies by service\n✓ Bundles save 20-40%\n✓ Online booking ready\n\n📞 For exact quote:\nCall 09959944834\nor\nBook a meeting for consultation\n\n✓ Transparent pricing!\n✓ No hidden charges!`;
  }

  // About Otokwikk (Tagalog + English)
  if (/otokwikk|about|company|sino|saan galing/.test(q)) {
    return `🏢 **About Otokwikk Auto Service Center:**\n\n✨ Professional carwash & detailing\n✨ 1000+ vehicles served\n✨ 14+ services offered\n✨ FREE Back-to-Zero Disinfection\n✨ Real-time booking & tracking\n✨ AI-powered assistance\n\n📍 South Caloocan, Philippines\n⏰ 8 AM - 10 PM daily\n\n👉 Ready to serve your car! 🚗`;
  }

  // Vehicles supported (Tagalog + English)
  if (/vehicle|car|motorcycle|motor|sasakyan|dalang/.test(q)) {
    return `🚗 **Vehicle Types We Service:**\n\n**Cars:** Sedan, SUV, Hatchback, Coupe, Van, Truck, Wagon\n**Motorcycles:** Underbone, Cruiser, Sports, Scooter, ATV\n\n✓ ANY vehicle type welcome!\n✓ Ask what fits your car best\n\nWhat vehicle do you have? 🏍️`;
  }

  // Default response with Filipino touch
  return `👋 **Hello! I'm OtoBot** 🤖\n\nI speak English & Filipino/Tagalog!\n\n💬 **Ask me about:**\n📍 Location & Address\n⏰ Hours & Schedule\n📱 Contact & Social Media\n🚗 How to Book Service\n🎁 Bundles & Packages\n📅 Schedule Meeting\n💰 Pricing\n🔧 Our Services\n\n**Important:** After booking, stay tuned - our staff calls within **24 hours** for confirmation! ☎️\n\nAnong gusto mong malaman? 😊`;
}


function appendMsg(role, text) {
  const msgs = document.getElementById('chatMsgs');
  const div = document.createElement('div');
  div.className = 'chat-msg ' + role;
  div.innerHTML = `<div class="chat-bubble">${text.replace(/\n/g,'<br>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')}</div>`;
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight;
  return div;
}

function appendTyping() {
  const msgs = document.getElementById('chatMsgs');
  const div = document.createElement('div');
  div.className = 'chat-msg bot';
  div.innerHTML = '<div class="chat-bubble chat-typing"><span></span><span></span><span></span></div>';
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight;
  return div;
}

// LOAD PROMOS
async function loadPromos() {
  try {
    const promos = await fetch(API_URL + '/promos').then(r => r.json());
    const grid = document.getElementById('promoGrid');
    if (grid && promos.length) {
      grid.innerHTML = promos.map(p => `<div class="promo-card reveal visible">${p.imageData ? `<img src="${p.imageData}" alt="${p.title}" class="promo-img-placeholder" style="object-fit:cover;width:100%;height:160px">` : `<div class="promo-img-placeholder">🎉</div>`}<div class="promo-body"><div class="promo-tag">${p.tag}</div><div class="promo-title">${p.title}</div><div class="promo-desc">${p.description}</div></div></div>`).join('');
    } else if (grid) {
      grid.innerHTML = `<div class="promo-card reveal visible"><div class="promo-img-placeholder">📢</div><div class="promo-body"><div class="promo-tag">Announcement</div><div class="promo-title">No Active Promotions</div><div class="promo-desc">Stay tuned for upcoming promos and exclusive discounts from Otokwikk.</div></div></div>`;
    }
  } catch(e) {
    const grid = document.getElementById('promoGrid');
    if (grid) grid.innerHTML = `<div class="promo-card reveal visible"><div class="promo-img-placeholder">📢</div><div class="promo-body"><div class="promo-tag">Announcement</div><div class="promo-title">No Active Promotions</div><div class="promo-desc">Stay tuned for upcoming promos and exclusive discounts from Otokwikk.</div></div></div>`;
  }
}
loadPromos();

async function loadActiveServices() {
  try {
    const [services, bundles] = await Promise.all([
      fetch(API_URL + '/services').then(r => r.json()).catch(() => []),
      fetch(API_URL + '/bundles').then(r => r.json()).catch(() => [])
    ]);
    if (Array.isArray(services) && services.length) {
      SERVICES_LIST = services.filter((service) => !/bundle/i.test(service.category || '')).map((service) => service.name).filter(Boolean).sort((a, b) => a.localeCompare(b));
    }
    const grid = document.querySelector('#services .services-grid');
    if (grid && SERVICES_LIST.length) {
      grid.innerHTML = SERVICES_LIST.map((name) => `<div class="service-card" onclick="openServiceInfo('${name.replace(/'/g, "\\'")}')"><div class="service-icon">${SERVICE_ICONS[name] || '🔧'}</div><div class="service-name">${name}</div><div class="service-tag">Available Service</div></div>`).join('');
    }
    const bundleCards = document.querySelector('#bundles .bundles-grid');
    if (bundleCards && Array.isArray(bundles) && bundles.length) {
      BUNDLES_LIST = bundles.map((b) => b.name);
      bundleCards.innerHTML = bundles.map((bundle) => `<div class="bundle-card ${bundle.isFeatured ? 'featured' : ''} reveal visible"><div class="bundle-period">${bundle.name}</div><div class="bundle-subtitle">${bundle.subtitle || 'Bundle package'}</div><ul class="bundle-services">${(bundle.items || ['Selected bundle services']).map((item) => `<li>${item}</li>`).join('')}</ul><a class="btn-bundle" href="login.html">Book Now</a></div>`).join('');
    } else if (bundleCards && BUNDLES_LIST.length) {
      bundleCards.innerHTML = BUNDLES_LIST.map((bundle, idx) => `<div class="bundle-card ${idx===3?'featured':''} reveal visible"><div class="bundle-period">${bundle}</div><div class="bundle-subtitle">Bundle package</div><ul class="bundle-services"><li>Selected bundle services</li></ul><a class="btn-bundle" href="login.html">Book Now</a></div>`).join('');
    }
  } catch (e) {
    SERVICES_LIST = [...DEFAULT_SERVICES];
  }
}

loadActiveServices();
setInterval(loadActiveServices, 3000);
