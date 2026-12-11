# Secure Connect

**Secure Authentication, Notes API and Real-Time Communication Platform**
Web Development III - Unit 4 - Lab 4

## 1. Project Overview

Secure Connect is a Node.js backend where users can sign up, log in with JWT, manage their own private notes, and chat in real time. An admin-only route shows role-based access control, and a custom EventEmitter logs important events.

## 2. Features

| Module | Feature |
|---|---|
| 1 | Signup with validation, duplicate-email check, bcrypt hashing (10 salt rounds), default role `user` |
| 2 | Login with `bcrypt.compare`, JWT (id + role in payload, 1 hour expiry) |
| 3 | Reusable `authenticate` middleware (Bearer token, 401 missing / 403 invalid) |
| 4 | RBAC with `user` and `admin`, reusable `adminOnly` middleware, `GET /api/admin` |
| 5 | Notes CRUD, every route needs JWT, users can only touch their own notes |
| 6 | Socket.IO chat, JWT checked in `handshake.auth.token`, sender taken from the verified token |
| 7 | EventEmitter module with `userRegistered` and `noteCreated` events |

## 3. Technologies Used

Node.js, Express.js 5, MongoDB (official `mongodb` driver), bcrypt, jsonwebtoken, dotenv, Socket.IO, Node.js `events` module. `socket.io-client` is a dev dependency used only by the test client. Postman is used for API testing.

## 4. Folder Structure

```
secure-connect/
├── server.js                 entry point (Express + HTTP server + Socket.IO)
├── package.json
├── .env.example
├── .gitignore
├── README.md
├── VIVA_NOTES.md             viva preparation
├── config/db.js              MongoDB connection
├── middleware/
│   ├── auth.js               authenticate + adminOnly
│   └── errorHandler.js       404 + central error handler
├── routes/
│   ├── auth.js               signup + login
│   ├── notes.js              notes CRUD
│   └── admin.js              admin route
├── sockets/chat.js           Socket.IO chat logic
├── utils/events.js           EventEmitter
├── scripts/create-admin.js   creates an admin user
├── tests/socket-client.js    chat test client
└── postman/SecureConnect.postman_collection.json
```

## 5. Installation

Requirements: Node.js 20 or newer (Node 24 works) and MongoDB running locally.

```bash
cd secure-connect
npm install
```

## 6. MongoDB Configuration

Install MongoDB Community Server (or use MongoDB Atlas) and start it. Locally the default address is `mongodb://127.0.0.1:27017`. The database `secure_connect` and its collections (`users`, `notes`) are created automatically on first use.

## 7. Environment Variables

```bash
# Windows (cmd)
copy .env.example .env
# Mac / Linux
cp .env.example .env
```

Edit `.env`:

```
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017
DB_NAME=secure_connect
JWT_SECRET=put_a_long_random_string_here
```

Generate a good secret with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 8. Starting the Server

```bash
npm start          # normal
npm run dev        # auto-restart on file changes
```

Create an admin user (the signup API can never create admins):

```bash
npm run create-admin
# default login: admin@secureconnect.com / Admin@123
# or: node scripts/create-admin.js "Your Name" you@example.com YourPassword
```

Expected console output:

```
[DB] Connected to MongoDB database "secure_connect"
[SERVER] Running on http://localhost:5000
[SERVER] Socket.IO chat is ready
```

## 9. API Endpoints

All responses are JSON: `{ "success": true/false, "message": "...", "data": ... }`.
Protected routes need the header `Authorization: Bearer <token>`.

### POST /api/auth/signup
- Headers: `Content-Type: application/json`
- Body: `{ "name": "Alice", "email": "alice@example.com", "password": "secret123" }`
- Success **201**: `{ "success": true, "message": "User registered successfully", "data": { "id": "...", "name": "Alice", "email": "alice@example.com", "role": "user" } }`
- **400** missing field / invalid email / password not 6-72 characters
- **409** email already registered

### POST /api/auth/login
- Headers: `Content-Type: application/json`
- Body: `{ "email": "alice@example.com", "password": "secret123" }`
- Success **200**: `{ "success": true, "message": "Login successful", "data": { "token": "<JWT>", "user": { "id": "...", "name": "Alice", "email": "...", "role": "user" } } }`
- **400** missing fields, **401** wrong email or password

### POST /api/notes
- Headers: `Authorization: Bearer <token>`, `Content-Type: application/json`
- Body: `{ "title": "My note", "content": "Some text" }`
- **201** `{ "success": true, "message": "Note created", "data": { "_id": "...", "title": "...", "content": "...", "userId": "...", "createdAt": "...", "updatedAt": "..." } }`
- **400** invalid data, **401** no token, **403** bad/expired token

### GET /api/notes
- Headers: `Authorization: Bearer <token>`
- **200** `{ "success": true, "count": 1, "data": [ ...my notes ] }`

### GET /api/notes/:id
- Headers: `Authorization: Bearer <token>`
- **200** `{ "success": true, "data": { ...note } }`
- **400** invalid id, **404** not found, **403** note belongs to someone else

### PUT /api/notes/:id
- Headers: `Authorization: Bearer <token>`, `Content-Type: application/json`
- Body: `{ "title": "New title", "content": "New content" }` (send one or both)
- **200** `{ "success": true, "message": "Note updated", "data": { ...note } }`
- **400 / 403 / 404** as above

### DELETE /api/notes/:id
- Headers: `Authorization: Bearer <token>`
- **200** `{ "success": true, "message": "Note deleted" }`
- **400 / 403 / 404** as above

### GET /api/admin
- Headers: `Authorization: Bearer <admin token>`
- **200** `{ "success": true, "message": "Welcome, admin ...", "data": { "totalUsers": 3, "totalNotes": 5 } }`
- **403** normal user, **401** no token

## 10. Postman Testing Instructions

1. Start MongoDB and the server, then run `npm run create-admin`.
2. In Postman choose **Import** and select `postman/SecureConnect.postman_collection.json`.
3. The collection variable `baseUrl` is `http://localhost:5000`. Tokens and the note id are saved automatically by the test scripts.
4. Run the requests in order, or use **Run collection**. The numbers match the assignment's test sequence:

| # | Request | Expected |
|---|---|---|
| 1 | Register new user | 201 |
| 2 | Register same email again | 409 |
| 3 | Login correct credentials | 200 + token |
| 4 | Login wrong password | 401 |
| 5 | Notes without JWT | 401 |
| 6 | Notes with valid JWT | 200 |
| 7 | Create note | 201 |
| 8 | Get notes | 200 |
| 9 | Update note | 200 |
| 10 | Delete note | 200 |
| 11 | User B accesses User A's note | 403 |
| 12 | Admin endpoint as normal user | 403 |
| 13 | Admin endpoint with admin JWT | 200 |

Steps 14-17 (Socket.IO and EventEmitter) are below. Each request in the collection has Postman tests, so a green tick means the expected status was returned.

## 11. Socket.IO Testing Instructions

Copy a token from the login response (request 3 or 11b). Open **two terminals** in the project folder:

```bash
# Terminal 1 (User A)
node tests/socket-client.js <TOKEN_A>

# Terminal 2 (User B)
node tests/socket-client.js <TOKEN_B>
```

Type a message in either terminal and press Enter: both terminals print it.

- **Step 14 - valid token:** the client prints `Connected`.
- **Step 15 - no token:** `node tests/socket-client.js --no-token` prints `Connection rejected: Authentication required: token missing`.
- **Step 16 - send/receive:** type a message, or send a single one with `node tests/socket-client.js <TOKEN> "Hello everyone"`.
- **Step 17 - EventEmitter:** look at the **server** console after signup and after creating a note (see below).

The sender name always comes from the JWT. Even if a client sends its own `senderName`, it is ignored.

## 12. Expected Console Output

Server console during testing:

```
[EVENT] userRegistered -> New user registered: Alice (alice@example.com)
[EVENT] noteCreated -> Note "My first note" created by user 66f...
[CHAT] Alice connected (socket abc123). Online: 1
[CHAT] Alice: Hello everyone
[CHAT] Connection rejected: token missing
[CHAT] Alice disconnected (client namespace disconnect)
```

Client console:

```
[CLIENT] Connected to http://localhost:5000 (id: abc123)
[CHAT] 2026-12-11T10:15:30.000Z | Alice (66f...): Hello everyone
```

## 13. Security Features

- Passwords hashed with bcrypt (10 salt rounds); plain text and hashes are never returned
- JWT signed with a secret from `.env`, expires in 1 hour
- Login gives one generic error for wrong email or wrong password
- Role is set by the server only; `role` in the signup body is ignored
- `adminOnly` middleware protects admin routes
- Notes are always filtered by the authenticated user's id (ownership check)
- ObjectId format validated before querying MongoDB
- Socket.IO connections must carry a valid JWT; sender identity comes from the token
- Unique index on email in MongoDB
- Secrets kept in `.env`, which is listed in `.gitignore`
- Internal error details are logged on the server only; clients get a generic 500

## 14. HTTP Status Codes Used

200 OK, 201 Created, 400 Bad request, 401 Authentication required, 403 Forbidden, 404 Not found, 409 Duplicate email, 500 Internal server error.

## 15. Troubleshooting

| Problem | Fix |
|---|---|
| `Could not connect to MongoDB` | Start MongoDB; check `MONGODB_URI` in `.env` |
| `JWT_SECRET is missing` | Create `.env` from `.env.example` |
| `403 Invalid or expired token` | Login again (tokens last 1 hour) |
| Admin login fails | Run `npm run create-admin` first |
| Port already in use | Change `PORT` in `.env` |
