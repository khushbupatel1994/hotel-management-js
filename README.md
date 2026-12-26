# StaySuite Hotel Management System

A starter hotel management application built with plain JavaScript and Node.js. It provides a responsive dashboard for rooms, guests, bookings, check-in/check-out actions, and availability tracking.

## Features

- Room inventory management
- Guest profiles
- Booking creation and cancellation
- Check-in and check-out workflows
- Availability checks
- Dashboard summary data
- JSON file persistence with sample data on first run

## Tech Stack

`JavaScript` `Node.js` `REST API` `HTML` `CSS` `JSON`

## Run the Project

Prerequisite: Node.js 18 or newer.

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000). No external database or package installation is required for the current starter setup. The first run creates `data/db.json` with sample rooms, guests, and one booking.

## Project Structure

```text
hotel-management-js/
├── server.js              # Node.js server and REST API
├── public/
│   ├── index.html         # Dashboard markup
│   ├── styles.css         # Responsive styling
│   └── app.js             # Browser-side application logic
├── data/db.json           # Local data store created on first run
├── package.json
└── README.md
```

## API Endpoints

- `GET /api/summary`
- `GET|POST /api/rooms`
- `GET|POST /api/guests`
- `GET|POST /api/bookings`
- `PATCH /api/bookings/:id`

## Notes

This project is designed as a clear, beginner-friendly example of a Node.js application with a browser dashboard, REST endpoints, and file-based persistence.
