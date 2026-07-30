# Explore The Unknown

A full-stack travel planner with:
- destination planning (`From`, `Destination`, `Travel Month`, `Days`, `Travelers`)
- activity-based itinerary generation
- seasonal pricing + route-based round-trip flight estimation
- cost breakdown (flight, stay, food, local transport, activities)
- auth (email/password + optional Google Sign-In)
- admin features and saved trips

## Project Structure

```text
tourism/
  frontend/
  backend/
  package.json
  .env
```

## Setup

```bash
npm install
```

Create `.env` in the project root:

```env
PORT=3000
ADMIN_PIN=1234
GOOGLE_CLIENT_ID=
```

## Run

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```
