# Marquee Cinema

A full-stack cinema booking application built with React, Node.js/Express, and Supabase.

---

## Screenshots

| Now Playing | Showtimes |
|---|---|
| ![Now Playing](src/assets/first-screen.png) | ![Showtimes](src/assets/second-screen.png) |

| Seat Selection | Checkout |
|---|---|
| ![Seat Selection](src/assets/third-screen.png) | ![Checkout](src/assets/fourth-screen.png) |

| Booking Confirmed |
|---|
| ![Booking Confirmed](src/assets/fifth-screen.png) |

---

## Getting Started

### Prerequisites

- Node.js 18+
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- Docker (required by Supabase CLI for local development)

### 1. Install dependencies

```bash
# Frontend
npm install

# Backend
cd server && npm install
```

### 2. Start local Supabase

```bash
supabase start
```

This starts a local Postgres instance with PostgREST, Auth, and Realtime. On first run it will apply all migrations under `supabase/migrations/` automatically.

Take note of the output — you'll need the **API URL**, **anon key**, and **service_role key**.

### 3. Configure environment variables

**Frontend** — create `.env` in the project root:

```
VITE_API_URL=http://localhost:3001
```

**Backend** — create `server/.env`:

```
PORT=3001
SUPABASE_URL=http://localhost:54321
SUPABASE_SERVICE_ROLE_KEY=<service_role key from supabase start>
CLIENT_URL=http://localhost:5173
```

### 4. Seed the database (optional)

To populate the app with sample movies, theaters, and showtimes:

```bash
supabase db reset
```

This runs all migrations and then `supabase/seed.sql`.

### 5. Start the backend

```bash
cd server && npm run dev
```

The API server starts at `http://localhost:3001`.

### 6. Start the frontend

```bash
npm run dev
```

The app is available at `http://localhost:5173`.

---

## Running Tests

The integration test suite runs against the local Supabase instance.

```bash
# Make sure local Supabase is running first
supabase start

# Run all tests
cd server && npm test
```

---

## Questions from recruiter email

### Overall application architecture and design approach
React UI frontend, Node.js/express backend, Supabase db

1) Read through problem description several times to ensure I understood what was being asked.
2) Create simple frontend that directly queries Supabase with seeded data for proof of concept
3) Add express js backend to query db and change frontend to call this backend
4) Add supabase function that prevents double booking a given seat and error messaging on serverside
5) Add automated tests to ensure that this functionality actually works as expected when many users try to book the same seat at the same time (and other errors)
6) Improve frontend UI to look nicer and more professional (use Gemini Nano Banana to generate png assets and page design ideas)
7) Add Supabase realtime functionality to show special color on seats that are currently being checked-out by another user
8) Add rate limiter, supabase auth, and caching to improve scalability and security

### How the application solves the cinema booking problem
Locks database row when booking seats, so that another user cannot simultaneously book the same seat. Additionally, uses Supabase realtime to show which seats are currently being checked-out.

### Key technical decisions and the reasoning behind them
1) What data structures/tables would be needed in order to store the data necessary for a seat booking? And what type of db?
    Theaters, screen, movies, showtimes, seats, customers, bookings, booking_seats
    relational database so that we can link all these tables together

2) What tech stack should I use? 
    React, Typescript, Express, Supabase because they are easy to use and quick to build a web app with.

3) How do we prevent a user from spamming the server with requests?
    express-rate-limit 

4) How does the server verify the origin of the incoming request?
    Supabase auth jwt with anonynmous sign-in so that user's can do guest checkout 

5) How can we handle high server load?
    in-memory caching for movies and showtimes, NO caching for seats (if I did this then users would erreneously think booked seats were available)


### Assumptions and trade-offs made during development
- Assumptions
    1) Guest checkout is preferred in this case
    2) Theater/screen/seat layout is pre-seeded
    3) Bookings are immediately confirmed with no payment step
- Tradeoffs
    1) Anonymous auth vs full user accounts: removes sign up friction but means no booking history 
    2) In-memory cache vs redis - in-memory cache does not scale horizontally, but I can't imagine this is really needed for a local cinema.

### Additional considerations and potential improvements
1) Add ability for users to create accounts, view booking history, change/cancel bookings
2) End-to-end tests
3) Admin dashboard for adding/changing movies and showtimes and for allowing customers to purchase tickets at front desk
4) Third-party API integrations (if this were a real product...): Email confirmation, Stripe payment
5) Server-side seat holds: currently Supabase Realtime Presence is used to broadcast which seats are being checked out by other users, but more robust constraints would
be a seat_holds table that enforces this hold at the database level for a certain amount of time while a user is checking out a seat.