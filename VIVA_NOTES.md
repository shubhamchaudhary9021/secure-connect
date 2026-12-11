# Viva Preparation Notes - Secure Connect

## 1. Explanation of every file

| File | Purpose |
|---|---|
| `server.js` | Entry point. Loads `.env`, creates the Express app, mounts routes, adds 404 + error handlers, connects to MongoDB, creates the HTTP server, attaches Socket.IO and starts listening. |
| `config/db.js` | Connects to MongoDB with the official driver. Exports `connectDB`, `getDb`, `closeDB`. Creates a unique index on `users.email`. |
| `middleware/auth.js` | `authenticate` (verifies JWT, sets `req.user`) and `adminOnly` (allows only role `admin`). |
| `middleware/errorHandler.js` | `notFound` (404 for unknown routes) and `errorHandler` (400 for bad JSON, 500 for everything else without leaking details). |
| `routes/auth.js` | `POST /signup` and `POST /login`. |
| `routes/notes.js` | Notes CRUD, protected by `authenticate`; `loadOwnNote` does id check, existence check and ownership check. |
| `routes/admin.js` | `GET /api/admin`, protected by `authenticate` + `adminOnly`. |
| `sockets/chat.js` | Socket.IO server: JWT handshake check, `sendMessage` / `receiveMessage`, connect and disconnect logs. |
| `utils/events.js` | Custom `EventEmitter` with `userRegistered` and `noteCreated` listeners. |
| `scripts/create-admin.js` | Creates (or promotes) an admin from the command line. |
| `tests/socket-client.js` | Command-line Socket.IO client for demonstrating chat. |
| `.env.example` | Template for environment variables. |
| `.gitignore` | Keeps `node_modules` and `.env` out of Git. |
| `package.json` | Dependencies and npm scripts. |
| `postman/...json` | Postman collection with the test sequence. |

## 2. Explanation of every major function

- **connectDB()** - creates a `MongoClient`, connects, selects the database, creates indexes. If MongoDB is down, it throws and `server.js` exits with a clear message.
- **getDb()** - returns the connected database object so routes can call `getDb().collection('users')`.
- **signup handler** - validates input, lowercases the email, checks for a duplicate, hashes the password with `bcrypt.hash(password, 10)`, inserts the user with role `user`, emits `userRegistered`, returns 201 without the hash.
- **login handler** - finds the user, `bcrypt.compare`, then `jwt.sign({ id, role, name }, secret, { expiresIn: '1h' })`.
- **authenticate()** - reads `Authorization`, splits `Bearer <token>`, `jwt.verify`, sets `req.user`, calls `next()`. Missing token gives 401; invalid or expired gives 403.
- **adminOnly()** - checks `req.user.role === 'admin'`, else 403.
- **validateNoteFields()** - checks title and content type, emptiness and length.
- **loadOwnNote()** - validates the id format (400), finds the note (404), compares `note.userId` with `req.user.id` (403).
- **initChat()** - attaches Socket.IO to the HTTP server, `io.use()` verifies the token, `io.on('connection')` handles messages.
- **sendMessage handler** - validates text (non-empty, at most 500 characters), builds `{ senderId, senderName, message, timestamp }` from the verified token, broadcasts `receiveMessage` to everyone.
- **appEvents.on / emit** - `on` registers a listener, `emit` triggers all listeners of that event.

## 3. Concept answers

**Authentication vs authorization** - Authentication asks "who are you?" (login, JWT check). Authorization asks "what are you allowed to do?" (admin-only route, owning a note). Authentication comes first. Wrong credentials give 401; being known but not allowed gives 403.

**Hashing vs encryption** - Hashing is one-way: you cannot get the password back, and the same input always gives the same hash (bcrypt adds a random salt so the output differs). Encryption is two-way: with the key you can decrypt. Passwords should be hashed, not encrypted.

**JWT working process** - 1) User logs in with email and password. 2) Server verifies and signs a token containing the user id and role using the secret. 3) Client stores the token and sends `Authorization: Bearer <token>` on each request. 4) Middleware verifies the signature and expiry, then trusts the payload. A JWT has three parts: header, payload, signature (`xxxxx.yyyyy.zzzzz`). The payload is only encoded, not encrypted, so never put passwords in it.

**Why bcrypt** - It is deliberately slow and adds a unique salt to every password, which defeats rainbow tables and makes brute force expensive. Salt rounds 10 means 2^10 iterations of work.

**What middleware does** - A function `(req, res, next)` that runs between the request and the final route handler. It can modify `req`/`res`, stop the request (send a response) or pass on with `next()`. Examples here: `express.json()`, `authenticate`, `adminOnly`, `errorHandler`.

**What RBAC means** - Role-Based Access Control: permissions depend on the user's role (`user` or `admin`) rather than on the individual. The role is stored in the database and in the JWT.

**What Socket.IO does** - A library for real-time, two-way communication between client and server (built on WebSockets with fallbacks). The server can push data to clients without a request. Used here for chat.

**What EventEmitter does** - A Node.js class that implements the observer pattern: code can listen for named events (`on`) and other code can announce them (`emit`), so parts of the app stay loosely coupled.

**Why dotenv is important** - It loads secrets (JWT secret, DB URI) from a `.env` file into `process.env`, keeping them out of source code and out of Git, and allows different settings for each environment.

**Why userId ownership checking is necessary** - A valid JWT only proves who you are. Without comparing `note.userId` to `req.user.id`, any logged-in user could read, edit or delete anyone's notes just by guessing an id (an IDOR / broken access control vulnerability).

## 4. 25 viva questions and answers

1. **What is Node.js?** A JavaScript runtime built on Chrome's V8 engine that runs JavaScript outside the browser, with an event-driven, non-blocking I/O model.
2. **What is Express.js?** A minimal web framework for Node.js providing routing and middleware.
3. **Why use the official MongoDB driver instead of Mongoose?** The assignment requires it; it teaches raw MongoDB operations (`insertOne`, `findOne`, `updateOne`) without an ODM layer.
4. **What does `require` vs `import` mean?** `require` is CommonJS (used in this project); `import` is ES modules.
5. **What is `process.env`?** An object holding environment variables; dotenv fills it from `.env`.
6. **What is a salt?** Random data added to a password before hashing so equal passwords give different hashes.
7. **What does `bcrypt.compare` do?** Hashes the supplied password using the salt stored in the saved hash and checks whether it matches.
8. **Why is the same error shown for wrong email and wrong password?** So attackers cannot find out which emails are registered (user enumeration).
9. **What is in the JWT payload here?** User id, role and name, plus `iat` and `exp` added automatically.
10. **Can anyone read a JWT payload?** Yes, it is Base64 encoded. But nobody can change it without breaking the signature.
11. **What happens when the JWT expires?** `jwt.verify` throws, the middleware returns 403, and the user must log in again.
12. **401 vs 403?** 401: no (or no usable) credentials, authentication required. 403: credentials present but invalid/expired, or the user is not allowed.
13. **Why can users not become admin through signup?** The server ignores any `role` in the body and always stores `user`. Admins are created only with the `create-admin` script.
14. **What is `req.user`?** An object set by `authenticate` with the verified token data, so later handlers know who is calling.
15. **Why `next()`?** It passes control to the next middleware or route handler; without it the request hangs.
16. **How are invalid MongoDB ids handled?** A regex checks for 24 hex characters; otherwise 400 is returned before the database is queried.
17. **Why return 404 vs 403 for notes?** 404 when the note does not exist, 403 when it exists but belongs to another user.
18. **What is `409`?** Conflict, used for a duplicate email.
19. **How does Express 5 handle async errors?** Rejected promises and thrown errors in async handlers are passed to the error-handling middleware automatically, so no try/catch is needed everywhere.
20. **What is an error-handling middleware?** A middleware with four parameters `(err, req, res, next)`, placed after all routes.
21. **How is Socket.IO authenticated?** The client sends `auth: { token }` in the handshake; `io.use()` verifies it with `jwt.verify` and rejects with an error if invalid.
22. **Why is the sender not taken from the client message?** A client could pretend to be someone else. The server uses the identity from the verified token.
23. **Difference between `io.emit` and `socket.emit`?** `io.emit` sends to all connected clients; `socket.emit` sends only to that one client.
24. **Why a unique index on email?** The database itself prevents duplicates, even if two signups arrive at the same moment (error code 11000).
25. **Why is `.env` in `.gitignore`?** To avoid publishing secrets like `JWT_SECRET` to GitHub.

## 5. Every API request and response

See section 9 of `README.md` for the method, URL, headers, body, response and status code of every endpoint. Quick summary:

| Request | Success | Failure cases |
|---|---|---|
| POST /api/auth/signup | 201 user without password | 400 validation, 409 duplicate |
| POST /api/auth/login | 200 token + user | 400 missing, 401 wrong credentials |
| POST /api/notes | 201 note | 400, 401, 403 |
| GET /api/notes | 200 list of own notes | 401, 403 |
| GET /api/notes/:id | 200 note | 400 bad id, 401, 403 (not owner or bad token), 404 |
| PUT /api/notes/:id | 200 updated note | 400, 401, 403, 404 |
| DELETE /api/notes/:id | 200 message | 400, 401, 403, 404 |
| GET /api/admin | 200 stats | 401 no token, 403 not admin |

## 6. Demo flow for the practical (about 10 minutes)

1. Start MongoDB, `npm start`, show the three startup lines.
2. Import the Postman collection and run steps 1 to 13.
3. Point at the server console: `[EVENT] userRegistered` and `[EVENT] noteCreated`.
4. Open two terminals with `socket-client.js`, chat between two users.
5. Run `--no-token` to show the rejection.
6. Open `middleware/auth.js` and `routes/notes.js` to explain the JWT check and ownership check.
