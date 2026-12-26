# ParkShare

[Live app](https://parkshare-psi.vercel.app) · [Parking lots API](https://parkshare-backend-d2lk.onrender.com/api/parking-lots) · [Source](https://github.com/guptaamank14/ParkShare-MERN)

ParkShare lets drivers compare hourly parking rates, choose a vehicle-compatible slot for a specific time window, and manage reservations. Administrators manage parking lots, slots and bookings.

## Try a reservation

1. Open **Explore Parking**, search for **Phagwara**, and choose a future time window.
2. Open **LPU Main Gate Parking** and select an available car slot. An active slot can still be reserved during your chosen hours.
3. Sign in or register, enter a vehicle number and review the estimate. At ₹40 per hour, a three-hour reservation costs ₹120.
4. Confirm and check **My Bookings**. Cancel your demo reservation before it starts to release the slot.

The dashboard shows booking counts, the next reservation and recent activity. Prices are calculated by the server. The demo does not collect payments.

## Screenshots

![ParkShare homepage and parking search](docs/screenshots/Homepage.png)

| Sign in | Explore parking |
| --- | --- |
| ![Login form](docs/screenshots/Login.png) | ![Parking search results](docs/screenshots/explore.png) |
| **Choose a slot** | **Confirm a reservation** |
| ![Parking slot selection](docs/screenshots/slots.png) | ![Reservation confirmation](docs/screenshots/confirmation.png) |
| **My bookings** | **Admin dashboard** |
| ![Booking history](docs/screenshots/booking.png) | ![Admin dashboard](docs/screenshots/admin.png) |

## Architecture

| Layer | Responsibilities |
| --- | --- |
| React, Vite, React Router, Tailwind CSS | Search, slot selection, user dashboard and admin screens |
| Axios | Shared API client and authenticated requests |
| Node.js, Express | Input validation, JWT authentication, role checks, rate limiting and booking rules |
| MongoDB, Mongoose | User, parking lot, parking slot and booking documents |

A parking lot contains multiple slots. Each booking references a user and a slot. The API checks access to booking details and cancellation requests.

### How reservations handle overlap

Creation runs inside a MongoDB transaction. The service updates version fields on the lot and then the slot, checks active status and looks for a confirmed booking where both conditions hold.

```text
existing.startTime < requested.endTime
existing.endTime   > requested.startTime
```

A reservation from 10 AM to 1 PM conflicts with noon to 2 PM. A second reservation can begin at 1 PM. Cancelled bookings do not block the slot. Related deactivation operations use the same locking order. Concurrent writes may trigger a transaction retry. The separate integration test below is needed to verify this under simultaneous requests.

## Run locally

Use Git, Node.js with npm and a dedicated development MongoDB replica set or Atlas cluster. The development environment used Node.js 24. Commands below use Windows PowerShell.

```powershell
git clone https://github.com/guptaamank14/ParkShare-MERN.git
Set-Location ParkShare-MERN
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Use the copy commands only on a fresh checkout. Edit the local files before starting either service.

| File | Setting | Local value |
| --- | --- | --- |
| backend/.env | MONGO_URI | Connection string for your development database |
| backend/.env | JWT_SECRET | A private, randomly generated secret |
| backend/.env | JWT_EXPIRES_IN | 1d |
| backend/.env | CLIENT_URL | http://localhost:5173 |
| backend/.env | PORT | 5000 |
| backend/.env | NODE_ENV | development |
| frontend/.env | VITE_API_URL | http://localhost:5000/api |

Keep credentials in the backend environment. Never commit local environment files or put secrets in Vite variables.

**Terminal 1** — from the repository root

```powershell
Set-Location backend
npm.cmd ci
npm.cmd run dev
```

**Terminal 2** — from the repository root

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [the local frontend](http://localhost:5173). Check [the parking API](http://localhost:5000/api/parking-lots) if listings fail to load.

### Optional demo data

From the backend directory, confirm the development database target and run `npm.cmd run seed:preview`. Review the counts before running `npm.cmd run seed`. The initial demo run added six lots and 108 slots. A subsequent preview skipped all six lots and 108 slots and proposed zero writes.

## Selected REST endpoints

Paths include the API prefix. Protected requests use the header `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/auth/register | Create a user account |
| POST | /api/auth/login | Sign in and obtain a token |
| GET | /api/auth/me | Retrieve the current profile |
| GET | /api/parking-lots | Search and paginate lots |
| GET | /api/parking-lots/:id | Read lot details |
| GET | /api/parking-lots/:id/slots | List slots for a lot |
| POST | /api/parking-lots | Create a lot as an admin |
| POST | /api/parking-lots/:id/slots | Add a slot as an admin |
| PATCH, DELETE | /api/parking-lots/:id | Update or deactivate a lot |
| PATCH, DELETE | /api/parking-slots/:id | Update or deactivate a slot |

See [booking routes](backend/src/routes/bookingRoutes.js) for creation, personal history, detail, cancellation and admin listing, and [lot routes](backend/src/routes/parkingLotRoutes.js) for availability.

## Verification

| Directory | Command | Last recorded result |
| --- | --- | --- |
| backend | npm.cmd test | 122 passed, 0 failed, 1 skipped |
| frontend | npm.cmd run lint | Passed |
| frontend | npm.cmd run build | Passed |

The ordinary backend tests mock database operations. The skipped [concurrency test](backend/tests/bookingConcurrency.integration.test.js) requires a dedicated transaction-capable test database. Follow the [integration instructions](backend/tests/booking-integration.md) and use only a separate test URI for `PARKSHARE_BOOKING_TEST_MONGO_URI`. Never use development or production data. The expected result is one successful creation and one conflict. This outcome remains unverified.

## Deployment

- **Render** runs the API from `backend` with `npm ci` and `npm start`. Set the backend environment variables and use the deployed frontend origin for `CLIENT_URL`.
- **Vercel** builds `frontend` with `npm run build` and serves `dist`. Set `VITE_API_URL` to the Render service URL ending in `/api`. The SPA rewrite supports refreshes on routes such as `/dashboard`.
- **MongoDB Atlas** stores the application data. Configure database access separately for each environment.

## Development with CodeZero

| Task | CodeZero contribution | Verification and outcome |
| --- | --- | --- |
| Booking workflow | Implemented transaction-aware booking logic and updated session mocks after ten test failures | The backend suite passed on rerun. Real concurrency remains a separate check. |
| Parking discovery | Refined search filters, slot selection and reservation cards | Browser checks covered search, booking and cancellation. |
| Demo data | Added a seeder with a preview mode | A second preview proposed zero new records. |
| Dashboard | Added role-based redirects and a dashboard backed by booking data | Local login redirected to the dashboard. Lint and build passed. |

Developed by [Aman Kumar Gupta](https://github.com/guptaamank14).
