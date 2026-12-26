# Mirro Collaborative Whiteboard

Mirro is a working collaborative whiteboard prototype built from the supplied project brief.

## Features

- Infinite-style Konva canvas with pan and zoom
- Sticky notes, rectangles, ellipses, text, and connectors
- Selection, drag, delete, undo, and redo controls
- Comments panel
- Local browser persistence
- Socket.IO-ready realtime updates
- JWT-compatible Express authentication and board APIs
- Mock AI facilitator for clustering, architecture diagrams, and summaries

## Run locally

Requirements:

- Node.js 22 or newer
- npm 10 or newer

```powershell
cd "C:\Users\Soniya Ukey\Desktop\Jobs"
npm install
npm run dev
```

Open `http://localhost:5173`. The API and WebSocket server run on `http://localhost:3001`.

## Production build

```powershell
npm run build
$env:NODE_ENV="production"
npm start
```

Open `http://localhost:3001`.

## API

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/boards`
- `POST /api/boards`
- `GET /api/boards/:id`
- `PATCH /api/boards/:id`

## link
 https://3001-io37r46uggkwcs8zfykcx-7cdab4f4e655a4b3.preview.raccoonai.tech
