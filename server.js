const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

const initialData = {
  rooms: [
    { id: 'room-101', number: '101', type: 'Single', price: 75, floor: 1, status: 'Available' },
    { id: 'room-102', number: '102', type: 'Double', price: 110, floor: 1, status: 'Available' },
    { id: 'room-103', number: '103', type: 'Suite', price: 190, floor: 1, status: 'Available' },
    { id: 'room-201', number: '201', type: 'Single', price: 80, floor: 2, status: 'Available' },
    { id: 'room-202', number: '202', type: 'Double', price: 120, floor: 2, status: 'Available' },
    { id: 'room-203', number: '203', type: 'Suite', price: 225, floor: 2, status: 'Maintenance' }
  ],
  guests: [
    { id: 'guest-1', name: 'Aarav Sharma', email: 'aarav@example.com', phone: '+91 98765 43210', country: 'India' },
    { id: 'guest-2', name: 'Maya Patel', email: 'maya@example.com', phone: '+91 91234 56789', country: 'India' }
  ],
  bookings: [
    {
      id: 'booking-1',
      guestId: 'guest-1',
      roomId: 'room-102',
      checkIn: todayOffset(0),
      checkOut: todayOffset(2),
      guests: 2,
      total: 220,
      status: 'Checked-in',
      createdAt: new Date().toISOString()
    }
  ]
};

function todayOffset(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function ensureDataFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
  }
}

function readData() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function id(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Request body is too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Request body must be valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function dateIsValid(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function overlaps(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

function getRoomState(room, bookings) {
  if (room.status === 'Maintenance') return 'Maintenance';
  const occupied = bookings.some(booking =>
    booking.roomId === room.id &&
    booking.status === 'Checked-in' &&
    booking.checkIn <= todayOffset(0) &&
    booking.checkOut > todayOffset(0)
  );
  return occupied ? 'Occupied' : 'Available';
}

function enrichBooking(booking, data) {
  const room = data.rooms.find(item => item.id === booking.roomId);
  const guest = data.guests.find(item => item.id === booking.guestId);
  return { ...booking, roomNumber: room?.number || 'Unknown', roomType: room?.type || '', guestName: guest?.name || 'Unknown guest' };
}

function summary(data) {
  const states = data.rooms.map(room => getRoomState(room, data.bookings));
  return {
    totalRooms: data.rooms.length,
    availableRooms: states.filter(state => state === 'Available').length,
    occupiedRooms: states.filter(state => state === 'Occupied').length,
    maintenanceRooms: states.filter(state => state === 'Maintenance').length,
    totalGuests: data.guests.length,
    activeBookings: data.bookings.filter(booking => ['Confirmed', 'Checked-in'].includes(booking.status)).length,
    revenue: data.bookings.filter(booking => booking.status !== 'Cancelled').reduce((sum, booking) => sum + Number(booking.total || 0), 0)
  };
}

async function handleApi(req, res, url) {
  const data = readData();
  const parts = url.pathname.split('/').filter(Boolean);
  const resource = parts[1];
  const resourceId = parts[2];

  if (req.method === 'GET' && resource === 'summary') return sendJson(res, 200, summary(data));
  if (req.method === 'GET' && resource === 'rooms') {
    return sendJson(res, 200, data.rooms.map(room => ({ ...room, currentState: getRoomState(room, data.bookings) })));
  }
  if (req.method === 'GET' && resource === 'guests') return sendJson(res, 200, data.guests);
  if (req.method === 'GET' && resource === 'bookings') return sendJson(res, 200, data.bookings.map(booking => enrichBooking(booking, data)));

  if (req.method === 'POST' && resource === 'rooms') {
    const body = await parseBody(req);
    const number = String(body.number || '').trim();
    const type = String(body.type || '').trim();
    const price = Number(body.price);
    const floor = Number(body.floor);
    if (!number || !type || !Number.isFinite(price) || price <= 0 || !Number.isInteger(floor) || floor < 1) {
      return sendError(res, 400, 'Room number, type, positive price, and floor are required.');
    }
    if (data.rooms.some(room => room.number === number)) return sendError(res, 409, 'That room number already exists.');
    const room = { id: id('room'), number, type, price, floor, status: body.status === 'Maintenance' ? 'Maintenance' : 'Available' };
    data.rooms.push(room);
    writeData(data);
    return sendJson(res, 201, room);
  }

  if (req.method === 'POST' && resource === 'guests') {
    const body = await parseBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    if (!name || !email || !phone) return sendError(res, 400, 'Name, email, and phone are required.');
    const guest = { id: id('guest'), name, email, phone, country: String(body.country || '').trim() || 'Not specified' };
    data.guests.push(guest);
    writeData(data);
    return sendJson(res, 201, guest);
  }

  if (req.method === 'POST' && resource === 'bookings') {
    const body = await parseBody(req);
    const room = data.rooms.find(item => item.id === body.roomId);
    const guest = data.guests.find(item => item.id === body.guestId);
    const checkIn = String(body.checkIn || '');
    const checkOut = String(body.checkOut || '');
    if (!room || !guest) return sendError(res, 400, 'A valid guest and room are required.');
    if (room.status === 'Maintenance') return sendError(res, 400, 'This room is under maintenance.');
    if (!dateIsValid(checkIn) || !dateIsValid(checkOut) || checkIn >= checkOut) return sendError(res, 400, 'Check-out must be after check-in, using valid dates.');
    const conflict = data.bookings.some(item => item.roomId === room.id && item.status !== 'Cancelled' && item.status !== 'Checked-out' && overlaps(checkIn, checkOut, item.checkIn, item.checkOut));
    if (conflict) return sendError(res, 409, 'This room is already booked for those dates.');
    const nights = Math.max(1, Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000));
    const booking = {
      id: id('booking'), guestId: guest.id, roomId: room.id, checkIn, checkOut,
      guests: Math.max(1, Number(body.guests) || 1), total: nights * room.price,
      status: 'Confirmed', createdAt: new Date().toISOString()
    };
    data.bookings.push(booking);
    writeData(data);
    return sendJson(res, 201, enrichBooking(booking, data));
  }

  if (req.method === 'PATCH' && resource === 'bookings' && resourceId) {
    const body = await parseBody(req);
    const booking = data.bookings.find(item => item.id === resourceId);
    if (!booking) return sendError(res, 404, 'Booking not found.');
    const allowed = ['Confirmed', 'Checked-in', 'Checked-out', 'Cancelled'];
    if (!allowed.includes(body.status)) return sendError(res, 400, 'Invalid booking status.');
    booking.status = body.status;
    writeData(data);
    return sendJson(res, 200, enrichBooking(booking, data));
  }

  return sendError(res, 404, 'API route not found.');
}

function serveStatic(req, res, url) {
  let requested = url.pathname === '/' ? '/index.html' : url.pathname;
  requested = decodeURIComponent(requested);
  const filePath = path.resolve(PUBLIC_DIR, `.${requested}`);
  if (!filePath.startsWith(path.resolve(PUBLIC_DIR))) return sendError(res, 403, 'Forbidden.');
  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) return sendError(res, 404, 'Page not found.');
    const ext = path.extname(filePath);
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
    res.writeHead(200, { 'Content-Type': `${types[ext] || 'application/octet-stream'}; charset=utf-8` });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    sendError(res, 500, error.message || 'Internal server error.');
  }
});

server.listen(PORT, () => {
  ensureDataFile();
  console.log(`Hotel Management System running at http://localhost:${PORT}`);
});
