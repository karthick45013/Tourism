# Explore The Unknown

Explore The Unknown is a full-stack travel planning app for building destination-based trip plans, estimating costs, and saving journeys.

## Features

- Choose `From`, `Destination`, `Travel Month`, `Days`, and `Travelers`
- Generate activity-based itineraries
- Estimate round-trip flight costs from route distance
- Build a budget breakdown for flights, stay, food, local transport, and activities
- Sign up, sign in, and save trips
- Optional Google Sign-In support
- Admin tools and contact form support

## Project Structure

```text
tourism/
  frontend/   # HTML, CSS, and JavaScript pages
  backend/    # Express server and SQLite database
  package.json
  .env
```

## Tech Stack

- Frontend: HTML, CSS, Vanilla JavaScript
- Backend: Node.js, Express
- Database: SQLite

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create `.env`

Create a `.env` file in the project root:

```env
PORT=3000
ADMIN_PIN=1234
GOOGLE_CLIENT_ID=
```

`GOOGLE_CLIENT_ID` is optional and only needed for Google Sign-In.

## Run the App

Start the backend server:

```bash
npm run dev
```

Then open:

```text
http://localhost:3000
```

## Main Pages

- `index.html` - Home page
- `destinations.html` - Trip planning form
- `activities.html` - Activity selection and itinerary preview
- `results.html` - Final trip summary
- `signin.html` - Sign in
- `signup.html` - Sign up

## Backend

The Express server in `backend/server.js` serves both:

- frontend static pages
- API routes for auth, trips, admin actions, and contact messages

## Notes

- Trip data is stored in `localStorage` during the planning flow
- The backend uses SQLite for persistence
- If the UI does not update, hard refresh the browser

