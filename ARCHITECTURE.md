# Mirro Architecture

## Overview

Mirro is a collaborative whiteboard prototype built with React, Konva, Express, and Socket.IO. The application provides a browser-based canvas for creating and arranging visual objects, with comments, mock AI assistance, authentication endpoints, board APIs, and realtime Socket.IO updates.

## Runtime Components

### Frontend

The frontend is a React application built with Vite.

- `src/main.tsx` mounts the React application.
- `src/App.tsx` implements the complete whiteboard interface and state.
- `src/styles.css` contains the application layout and visual styles.
- `react-konva` and `konva` render the stage, layers, shapes, text, connectors, selection, and transformation controls.
- `socket.io-client` receives board updates and emits canvas changes.
- Browser `localStorage` persists the current board as `mirro-board`.

The frontend runs on port `5173` in development. Vite proxies `/api` and `/socket.io` requests to the Express server on port `3001`.

### Backend

`server.ts` creates an Express application and HTTP server.

- Express serves REST API endpoints and the production frontend.
- CORS and JSON request parsing are enabled.
- Socket.IO provides realtime board events.
- `bcryptjs` hashes passwords.
- `jsonwebtoken` creates and signs JWT-compatible login tokens.
- Zod validates login and registration request bodies.
- In-memory `Map` objects store users and boards for this prototype.

The backend runs on port `3001` by default and can use the `PORT` and `JWT_SECRET` environment variables.

## Frontend Architecture

### Canvas

The canvas is rendered through a Konva `Stage` and `Layer`.

Supported object types are:

- Sticky notes
- Rectangles
- Ellipses
- Text
- Connectors

Users can select, drag, resize, pan, zoom, delete, undo, and redo objects. The React state stores the board object list, selected object, active tool, canvas position, zoom level, comments, AI input, and authentication modal state.

Canvas updates are saved to `localStorage` and emitted through Socket.IO. Incoming `board:update` events replace the current object list.

### Comments

Comments are stored in React component state. The comment panel supports adding comments with the current profile name or `Guest`.

### AI Facilitator

The AI facilitator is a local mock implementation in `src/App.tsx`. It generates:

- Board and meeting summaries
- Theme clustering suggestions
- Architecture diagrams

It currently uses prompt keyword matching and does not call an external AI service.

### Authentication

The login modal submits credentials to `POST /api/auth/login`. Successful responses provide a JWT and user display name. Registration is available through `POST /api/auth/register`.

## REST API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Reports backend availability |
| POST | `/api/auth/register` | Registers a user |
| POST | `/api/auth/login` | Logs in or creates a demo guest session |
| GET | `/api/boards` | Lists boards |
| POST | `/api/boards` | Creates a board |
| GET | `/api/boards/:id` | Gets a board |
| PATCH | `/api/boards/:id` | Updates board title or objects |

JWT tokens expire after seven days. The current prototype does not enforce authentication middleware on board routes.

## Realtime Architecture

Socket.IO is attached to the same HTTP server as Express.

- Clients join a board room with `board:join`.
- Clients emit `board:update` with the complete object list.
- Updates are broadcast to other clients.
- Board API updates emit `board:update` to the requested board room.

The current broadcast implementation does not require database persistence and is suitable for prototype collaboration.

## Persistence

Current persistence is intentionally lightweight:

- Canvas objects are persisted in browser `localStorage`.
- Users and boards are stored in process memory on the Express server.
- Server state resets when the process restarts.
- Board objects received by the API are held in memory, not in a database.

## Development Flow

`npm run dev` starts both processes with `concurrently`:

1. `tsx watch server.ts` starts the Express and Socket.IO server.
2. `vite` starts the React development server.

Vite forwards API and Socket.IO traffic to the backend.

## Production Flow

`npm run build` runs TypeScript validation and creates the Vite `dist` bundle.

`npm start` runs `server.ts`. In production, Express serves the `dist` directory and returns `dist/index.html` for unmatched frontend routes.

## Technology Stack

- React 19
- TypeScript
- Vite
- Konva and React Konva
- Express 5
- Socket.IO
- bcryptjs
- JSON Web Tokens
- Zod
- Zustand dependency available in the package set

## Current Limitations

- No database or durable server-side board persistence
- No external AI provider integration
- No authorization checks on board endpoints
- No team membership or role model
- No Redis or message broker for scaled realtime delivery
- In-memory users and boards are lost after server restart
