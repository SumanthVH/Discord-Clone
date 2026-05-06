# Fullstack MERN Discord Clone

A fully functional, real-time Discord clone built with the MERN stack (MongoDB, Express, React, Node.js) and Vite.

## Features
- Real-time messaging and communication
- Server management and channel creation
- Responsive, modern UI inspired by Discord

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, Zustand, Socket.io-client
- **Backend:** Node.js, Express, MongoDB, Socket.io, JWT Authentication

## Getting Started

### Prerequisites
- Node.js installed
- MongoDB URI

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/javeed3186/Discord-clone.git
   cd Discord-clone
   ```

2. Install dependencies for backend:
   ```bash
   cd server
   npm install
   ```

3. Install dependencies for frontend:
   ```bash
   cd ../client
   npm install
   ```

4. Set up environment variables in `server/.env`:
   ```env
   MONGO_URI=your_mongodb_uri
   JWT_SECRET=your_jwt_secret
   PORT=5000
   ```

### Running the App
Run both servers concurrently.
- **Start backend:** `cd server && npm run dev`
- **Start frontend:** `cd client && npm run dev`

Navigate to `http://localhost:5173` to view the app!
