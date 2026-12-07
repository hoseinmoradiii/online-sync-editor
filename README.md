# CodeSync Studio — Real-Time Collaborative & Local Coding Platform

CodeSync Studio is a full-stack, Dockerized web IDE built with **Next.js (TypeScript)** and **NestJS (TypeScript)**. It supports both **Local Coding Mode** (instant offline-capable scratchpads stored in your browser with live preview and JS execution) and **Live Collaborative Mode** (authenticated multi-user workspaces synced in real time via WebSockets, with shareable invite links, live cursors, multi-file tree sync, and team chat).

---

## Core Features

- **User Authentication & Accounts**: Secure registration and login using JWT Bearer authentication and `bcryptjs` password hashing.
- **Project Management & Starter Templates**: Create projects from built-in templates (Web HTML/CSS/JS, TypeScript, Python, or Blank), manage owned and shared workspaces from a unified dashboard, and export projects.
- **Shareable Live Coding Spaces**: Every project has a unique shareable link (`/join/<shareToken>`). Any registered user with the link can join the workspace and edit code simultaneously with others. Owners can toggle live sharing, regenerate the invite token, or switch collaborator roles (`EDITOR` / `VIEWER`).
- **Real-Time Multi-User Editing**: Powered by Socket.IO + optional Redis pub/sub adapter for horizontal scaling:
  - Live code synchronization across all connected clients with echo-loop prevention and debounced PostgreSQL persistence.
  - Real-time remote cursor and selection indicators with per-user color badges inside the Monaco Editor.
  - Live file explorer synchronization (create, rename, and delete files in real time).
  - Active collaborator presence bar and real-time room chat.
- **Local Coding Mode**: Code immediately at `/local` without needing a server round-trip. Projects persist in browser `localStorage`, include a live HTML/CSS/JS preview and JavaScript console runner, and can be published directly into a live collaborative project with one click once signed in.
- **Built-In Live Preview & Console**: Preview HTML/CSS/JS projects inside a sandboxed `iframe` or run JavaScript snippets with captured `console.log` / `console.error` output.
- **Production-Ready Docker Setup**: Multi-stage Alpine Dockerfiles for Next.js (`standalone` output) and NestJS, PostgreSQL 16, Redis 7, healthchecks, and an optional Nginx reverse proxy config for TLS + WebSocket upgrades.

---

## Architecture & Technologies

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript 5, Tailwind CSS 3, Monaco Editor (`@monaco-editor/react`), `socket.io-client`, Axios, Lucide Icons |
| **Backend** | NestJS 10, TypeScript 5, TypeORM, Passport JWT, `bcryptjs`, `class-validator`, `@nestjs/websockets`, Socket.IO, `@socket.io/redis-adapter`, Swagger (`@nestjs/swagger`), Helmet |
| **Data & Scaling** | PostgreSQL 16 (persistent users, projects, files, collaborators), Redis 7 (Socket.IO pub/sub adapter for multi-instance scaling) |
| **Infrastructure** | Docker, Docker Compose, Nginx (production reverse proxy with WebSocket upgrade support) |

---

## Quick Start (Docker Compose)

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) 24+
- [Docker Compose](https://docs.docker.com/compose/) v2+

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
Update `JWT_SECRET` and `POSTGRES_PASSWORD` in `.env` before exposing to any network.

### 2. Build and Start All Services
```bash
docker compose up --build
```
Run in detached mode with:
```bash
docker compose up -d --build
```

### 3. Access the Application
- **Web App (Frontend)**: [http://localhost:3000](http://localhost:3000)
- **Local Coding Mode**: [http://localhost:3000/local](http://localhost:3000/local)
- **Backend REST API**: [http://localhost:4000/api](http://localhost:4000/api)
- **Swagger API Docs**: [http://localhost:4000/api/docs](http://localhost:4000/api/docs)
- **Health Check**: [http://localhost:4000/api/health](http://localhost:4000/api/health)

### 4. Stop Services
```bash
docker compose down
# Add -v to remove persisted PostgreSQL and Redis volumes:
# docker compose down -v
```

---

## Local Development (Without Docker)

Ensure PostgreSQL 16 (and optionally Redis 7) are running locally.

### Backend
```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```
The API and Socket.IO gateway will start on `http://localhost:4000`.

### Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
The Next.js app will start on `http://localhost:3000`.

---

## Environment Variables Reference

### Backend (`backend/.env` or root `.env`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `4000` | HTTP & WebSocket listening port |
| `NODE_ENV` | `production` | Runtime environment (`development` / `production`) |
| `DATABASE_HOST` | `postgres` | PostgreSQL hostname |
| `DATABASE_PORT` | `5432` | PostgreSQL port |
| `DATABASE_USER` | `codesync` | PostgreSQL username |
| `DATABASE_PASSWORD` | `codesync_password` | PostgreSQL password |
| `DATABASE_NAME` | `codesync_db` | PostgreSQL database name |
| `DB_SYNCHRONIZE` | `true` | Auto-sync TypeORM schema (`false` recommended in production with migrations) |
| `REDIS_URL` | `redis://redis:6379` | Optional Redis connection URI for Socket.IO adapter |
| `JWT_SECRET` | *(required)* | Secret key for signing JWT access tokens (use 32+ random bytes in prod) |
| `JWT_EXPIRES_IN` | `7d` | JWT token expiration window |
| `FRONTEND_URL` | `http://localhost:3000` | Allowed CORS origin(s), comma-separated |

### Frontend (`frontend/.env.local` or root `.env`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api` | Base URL for REST API calls |
| `NEXT_PUBLIC_WS_URL` | `http://localhost:4000` | Base URL for Socket.IO WebSocket connections |

---

## REST API & WebSocket Reference

### Key REST Endpoints (`/api`)
- `POST /api/auth/register` — Create a new user account and receive a JWT
- `POST /api/auth/login` — Authenticate and receive a JWT
- `GET /api/auth/me` — Get current authenticated user profile
- `GET /api/projects` — List owned and collaborated projects
- `POST /api/projects` — Create a new project (with optional template or imported local files)
- `GET /api/projects/:id` — Get full project details, files, and collaborators
- `PATCH /api/projects/:id` — Update project name, description, or live sharing status
- `DELETE /api/projects/:id` — Delete a project (owner only)
- `POST /api/projects/:id/share/regenerate` — Regenerate the share invite token (owner only)
- `POST /api/projects/join/:shareToken` — Join a shared coding space using its invite link
- `PATCH /api/projects/:id/collaborators/:userId` — Update collaborator role (`EDITOR` / `VIEWER`)
- `DELETE /api/projects/:id/collaborators/:userId` — Remove a collaborator
- `POST /api/projects/:id/files` — Create a file inside a project
- `PATCH /api/projects/:id/files/:fileId` — Update file content or rename file
- `DELETE /api/projects/:id/files/:fileId` — Delete a file

### WebSocket Events (Namespace: `/collaboration`)
Authenticate by passing `auth: { token: "<JWT>" }` during Socket.IO handshake.

- **Client → Server**:
  - `project:join` `{ projectId }` — Join a project room and receive active collaborator list
  - `project:leave` `{ projectId }` — Leave a project room
  - `code:change` `{ projectId, fileId, content, version }` — Broadcast real-time code edits & trigger debounced DB persistence
  - `cursor:move` `{ projectId, fileId, position, selection }` — Broadcast cursor & selection coordinates
  - `file:created` / `file:renamed` / `file:deleted` — Sync file explorer mutations across connected users
  - `chat:message` `{ projectId, message }` — Send a real-time chat message to the room
- **Server → Client**:
  - `room:users` — Updated list of online collaborators (id, username, color, activeFileId)
  - `code:updated` — Incoming code change from another user
  - `cursor:updated` — Incoming remote cursor/selection update
  - `file:created` / `file:renamed` / `file:deleted` — File tree sync events
  - `chat:message` — Incoming room chat message
  - `code:saved` — Confirmation timestamp after backend persists changes to PostgreSQL

---

## Production Deployment Checklist

1. **Secrets Management**: Generate a strong `JWT_SECRET` (`openssl rand -hex 64`) and strong `POSTGRES_PASSWORD`. Never commit `.env` files.
2. **Reverse Proxy & TLS**: Use `docker-compose.prod.yml` with Nginx (`nginx/nginx.conf`) and terminate HTTPS using Let's Encrypt / Certbot or a cloud load balancer. Ensure `Upgrade` and `Connection "upgrade"` headers are forwarded on `/socket.io/`.
3. **Build-Time Public URLs**: When deploying behind a domain (e.g., `https://code.example.com`), set:
   ```env
   FRONTEND_URL=https://code.example.com
   NEXT_PUBLIC_API_URL=https://code.example.com/api
   NEXT_PUBLIC_WS_URL=https://code.example.com
   ```
   and rebuild the `frontend` image so Next.js bakes in the production URLs.
4. **Database Migrations & Backups**: Set `DB_SYNCHRONIZE=false` after initial schema provisioning and schedule automated `pg_dump` backups of `postgres_data`.
5. **Horizontal Scaling**: Because Socket.IO uses `@socket.io/redis-adapter`, you can scale `backend` to multiple replicas behind Nginx with sticky sessions (`ip_hash`) and all rooms will stay synchronized via Redis pub/sub.
