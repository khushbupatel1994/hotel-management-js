# StaySuite Hotel Management System

A complete starter hotel management project built with plain JavaScript and Node.js. It includes a responsive dashboard, room inventory, guest profiles, booking creation, check-in/check-out actions, booking cancellation, availability checks, and JSON file persistence.

## Run the project

1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run:

```bash
npm start
```

4. Open [http://localhost:3000](http://localhost:3000).

No external packages or database installation are required. The first run creates `data/db.json` with sample rooms, guests, and one booking.

## Main files

- `server.js` — Node.js server and REST API
- `public/index.html` — dashboard markup
- `public/styles.css` — responsive styling
- `public/app.js` — browser-side application logic
- `data/db.json` — local data store created on first run

## API endpoints

- `GET /api/summary`
- `GET /api/rooms`
- `POST /api/rooms`
- `GET /api/guests`
- `POST /api/guests`
- `GET /api/bookings`
- `POST /api/bookings`
- `PATCH /api/bookings/:id`
