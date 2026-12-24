const state = { rooms: [], guests: [], bookings: [], summary: {} };
const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value || 0);
const date = value => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T00:00:00`));
const initials = name => name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase();
const byId = id => document.getElementById(id);

async function api(path, options = {}) {
  const response = await fetch(`/api/${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong');
  return result;
}

async function refresh() {
  [state.rooms, state.guests, state.bookings, state.summary] = await Promise.all([
    api('rooms'), api('guests'), api('bookings'), api('summary')
  ]);
  renderAll();
}

function renderAll() { renderStats(); renderRecentBookings(); renderBookings(); renderRooms(); renderGuests(); fillBookingOptions(); }

function renderStats() {
  const s = state.summary;
  byId('stat-grid').innerHTML = `
    <div class="stat-card"><span class="stat-icon blue-bg">▦</span><span class="stat-label">Total rooms</span><strong>${s.totalRooms}</strong><span class="stat-note">${s.availableRooms} available now</span></div>
    <div class="stat-card"><span class="stat-icon green-bg">♙</span><span class="stat-label">Total guests</span><strong>${s.totalGuests}</strong><span class="stat-note">Registered profiles</span></div>
    <div class="stat-card"><span class="stat-icon orange-bg">▣</span><span class="stat-label">Active bookings</span><strong>${s.activeBookings}</strong><span class="stat-note">Confirmed or checked-in</span></div>
    <div class="stat-card"><span class="stat-icon purple-bg">$</span><span class="stat-label">Booking revenue</span><strong>${money(s.revenue)}</strong><span class="stat-note">All non-cancelled stays</span></div>`;
  byId('available-count').textContent = s.availableRooms;
  byId('occupied-count').textContent = s.occupiedRooms;
  byId('maintenance-count').textContent = s.maintenanceRooms;
  const percent = s.totalRooms ? Math.round((s.occupiedRooms / s.totalRooms) * 100) : 0;
  byId('occupancy-percent').textContent = `${percent}%`;
  byId('occupancy-donut').style.setProperty('--percent', `${percent}%`);
}

function bookingRow(booking, includeAction = false) {
  const actions = includeAction && ['Confirmed', 'Checked-in'].includes(booking.status)
    ? `<button class="text-btn status-action" data-id="${booking.id}" data-next="${booking.status === 'Confirmed' ? 'Checked-in' : 'Checked-out'}">${booking.status === 'Confirmed' ? 'Check in' : 'Check out'}</button>`
    : includeAction && booking.status !== 'Cancelled' ? `<button class="text-btn status-action" data-id="${booking.id}" data-next="Cancelled">Cancel</button>` : '';
  return `<tr><td><div class="guest-cell"><span class="mini-avatar">${initials(booking.guestName)}</span>${booking.guestName}</div></td><td>Room ${booking.roomNumber}</td><td>${date(booking.checkIn)}</td><td>${date(booking.checkOut)}</td>${includeAction ? `<td>${booking.guests}</td><td>${money(booking.total)}</td>` : ''}<td><span class="badge ${booking.status.toLowerCase().replace(' ', '-')}">${booking.status}</span></td>${includeAction ? `<td>${actions}</td>` : ''}</tr>`;
}

function renderRecentBookings() {
  const rows = [...state.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(item => bookingRow(item)).join('');
  byId('recent-bookings').innerHTML = rows || `<tr><td colspan="4" class="empty">No bookings yet.</td></tr>`;
}

function renderBookings() {
  const search = (byId('booking-search').value || '').toLowerCase();
  const filter = byId('booking-status-filter').value;
  const bookings = state.bookings.filter(item => (!filter || item.status === filter) && (!search || `${item.guestName} ${item.roomNumber}`.toLowerCase().includes(search)));
  byId('bookings-table').innerHTML = bookings.map(item => bookingRow(item, true)).join('') || `<tr><td colspan="8" class="empty">No matching bookings.</td></tr>`;
  document.querySelectorAll('.status-action').forEach(button => button.addEventListener('click', async () => {
    try { await api(`bookings/${button.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ status: button.dataset.next }) }); await refresh(); toast(`Booking ${button.dataset.next.toLowerCase()}.`); } catch (error) { toast(error.message, true); }
  }));
}

function renderRooms() {
  byId('room-grid').innerHTML = state.rooms.map(room => `<article class="room-card"><div class="room-card-top"><div><div class="room-number">${room.number}</div><div class="room-type">${room.type} room</div></div><span class="room-state ${room.currentState.toLowerCase()}">${room.currentState}</span></div><div class="room-meta"><span>Floor ${room.floor}</span><strong>${money(room.price)} <small>/ night</small></strong></div></article>`).join('');
}

function renderGuests() {
  byId('guests-table').innerHTML = state.guests.map(guest => {
    const count = state.bookings.filter(booking => booking.guestId === guest.id).length;
    return `<tr><td><div class="guest-cell"><span class="mini-avatar">${initials(guest.name)}</span>${guest.name}</div></td><td>${guest.email}</td><td>${guest.phone}</td><td>${guest.country}</td><td>${count}</td></tr>`;
  }).join('') || `<tr><td colspan="5" class="empty">No guests yet.</td></tr>`;
}

function fillBookingOptions() {
  byId('booking-guest').innerHTML = state.guests.map(guest => `<option value="${guest.id}">${guest.name}</option>`).join('');
  const available = state.rooms.filter(room => room.currentState === 'Available');
  byId('booking-room').innerHTML = available.map(room => `<option value="${room.id}">Room ${room.number} — ${room.type} (${money(room.price)}/night)</option>`).join('') || '<option value="">No rooms available</option>';
}

function openModal(id) { byId(id).classList.add('open'); }
function closeModals() { document.querySelectorAll('.modal-backdrop').forEach(modal => modal.classList.remove('open')); }
let toastTimer;
function toast(message, error = false) { const el = byId('toast'); el.textContent = message; el.style.background = error ? '#b94b55' : 'var(--ink)'; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3000); }

function formObject(form) { return Object.fromEntries(new FormData(form).entries()); }

document.querySelectorAll('.nav-link, [data-view-link]').forEach(button => button.addEventListener('click', () => {
  const view = button.dataset.view || button.dataset.viewLink;
  document.querySelectorAll('.view').forEach(item => item.classList.remove('active-view'));
  byId(`${view}-view`).classList.add('active-view');
  document.querySelectorAll('.nav-link').forEach(item => item.classList.toggle('active', item.dataset.view === view));
  byId('page-title').textContent = view[0].toUpperCase() + view.slice(1);
}));
document.querySelectorAll('[data-open-modal]').forEach(button => button.addEventListener('click', () => openModal(button.dataset.openModal)));
document.querySelectorAll('[data-close-modal]').forEach(button => button.addEventListener('click', closeModals));
document.querySelectorAll('.modal-backdrop').forEach(backdrop => backdrop.addEventListener('click', event => { if (event.target === backdrop) closeModals(); }));
byId('booking-search').addEventListener('input', renderBookings);
byId('booking-status-filter').addEventListener('change', renderBookings);

byId('booking-form').addEventListener('submit', async event => { event.preventDefault(); try { await api('bookings', { method: 'POST', body: JSON.stringify(formObject(event.target)) }); event.target.reset(); closeModals(); await refresh(); toast('Booking created successfully.'); } catch (error) { toast(error.message, true); } });
byId('room-form').addEventListener('submit', async event => { event.preventDefault(); try { await api('rooms', { method: 'POST', body: JSON.stringify(formObject(event.target)) }); event.target.reset(); closeModals(); await refresh(); toast('Room added successfully.'); } catch (error) { toast(error.message, true); } });
byId('guest-form').addEventListener('submit', async event => { event.preventDefault(); try { await api('guests', { method: 'POST', body: JSON.stringify(formObject(event.target)) }); event.target.reset(); closeModals(); await refresh(); toast('Guest added successfully.'); } catch (error) { toast(error.message, true); } });

byId('today-label').textContent = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());
refresh().catch(error => toast(error.message, true));
