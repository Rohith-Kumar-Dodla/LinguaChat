# LinguaChat-MVP (Phase-1)

A WhatsApp-like 1-to-1 real-time chat application built with React and Socket.IO.

## Project Structure
- `/client`: React (Vite) frontend with Tailwind CSS.
- `/server`: Node.js + Express + Socket.IO backend.

## How to Run

### 1. Prerequisites
- Node.js installed on your system.

### 2. Setup and Run Backend
Navigate to the `server` directory and run:
```bash
cd server
npm install
npm run dev
```
The server will start on `http://localhost:5000`.

### 3. Setup and Run Frontend
Navigate to the `client` directory and run:
```bash
cd client
npm install
npm run dev
```
The frontend will start on `http://localhost:5173`.

## Mock Users
Use the following credentials to log in:

| Name | Username | Password |
|------|----------|----------|
| Rohith | rohith | 1234 |
| Raja   | raja   | 1234 |

## Features (Phase-1)
- Real-time messaging between Rohith and Raja.
- WhatsApp-like UI (Layout, Alignment, Colors).
- Mock Authentication.
- Message Persistence (In-memory).
- Mobile-friendly layout.

## Phase-2 Preparation
The backend message handler is designed to easily incorporate a translation layer between receiving and delivery.
