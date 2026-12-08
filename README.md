# MediSlot — Clinic Appointment Booking System

> **ITUE301 · Open-Book Practical Examination (Set B) · CSPIT, CHARUSAT**
> **GitHub Repository:** `https://github.com/Harikesh0501/24cs064_Set-B` (Exam naming pattern: `itue301-exam-[roll-number]-[batch]`)
> **Report Filename:** `24cs064_SetB_Report.pdf`

---

## Table of Contents

1. [Project Overview & Architecture](#1-project-overview--architecture)
2. [Tech Stack & Project Folder Structure](#2-tech-stack--project-folder-structure)
3. [Environment Variables & MongoDB Atlas Setup](#3-environment-variables--mongodb-atlas-setup)
4. [Database Schema Design & Validation Rules (Task 4)](#4-database-schema-design--validation-rules-task-4)
5. [UI Schema, Wireframes & Component Architecture (Tasks 1 & 2)](#5-ui-schema-wireframes--component-architecture-tasks-1--2)
6. [REST API Contract, Middleware Pipeline & Security (Task 3)](#6-rest-api-contract-middleware-pipeline--security-task-3)
7. [Caching, Event-Driven Background Jobs & Error Handling (Tasks 4 & 5)](#7-caching-event-driven-background-jobs--error-handling-tasks-4--5)
8. [Curated Bonus Features (Exam-Safe Enhancements)](#8-curated-bonus-features-exam-safe-enhancements)
9. [Step-by-Step Build & Verification Plan](#9-step-by-step-build--verification-plan)
10. [Exam Measurement Tables & Analysis (Tasks 2, 3 & 5)](#10-exam-measurement-tables--analysis-tasks-2-3--5)
11. [Submission, Screenshots & Viva Checklist](#11-submission-screenshots--viva-checklist)

---

## 1. Project Overview & Architecture

**MediSlot** is a multi-speciality clinic appointment booking platform built to replace manual phone/register scheduling. It eliminates double-booking conflicts, gives patients live booking and self-service tracking, enables doctors to control availability and move visits through clinical stages, and accelerates frequently accessed doctor directory reads via in-memory caching while dispatching SMS reminders asynchronously without blocking HTTP responses.

### Core Business Rules (Enforced on Client & Server)

| Rule | Specification |
| :--- | :--- |
| **Consultation Fee Calculation** | `in-person` = `doctor.consultationFee`; `video` = `Math.round(doctor.consultationFee * 0.8)` (80%, rounded to nearest rupee). **Computed authoritatively on the server** (client payload fee is ignored) and **derived during render** on the frontend (never stored in separate React state). |
| **Allowed Time Slots** | Fixed 8 slots: `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`. |
| **Date Normalization** | Booking dates are stored at **UTC midnight (`YYYY-MM-DDT00:00:00.000Z`)** so same-day clash comparisons are deterministic across timezones. Frontend formats dates as `DD/MM/YYYY` using UTC getters. |
| **Double-Booking Prevention** | No two non-cancelled appointments (`status !== 'cancelled'`) may exist for the same `(doctorId, date, timeSlot)`. Cancelled slots immediately reopen for booking by other patients. |
| **Cancellation Rule** | Patients can cancel **only their own** appointments (`403` otherwise) and **only when `status === 'booked'`** (`400` otherwise). |
| **Visit Status State Machine** | Strict forward-only transitions by role `doctor`: `booked` → `checked-in` → `in-consultation` → `completed`. Any backward, same-state, or skipped transition returns `400`. |
| **Role Security** | Public registration always forces `role = 'patient'` (ignores client-supplied role). Doctor accounts are provisioned directly in MongoDB (`role: 'doctor'`). |

### High-Level System Architecture

```mermaid
flowchart LR
    U["Patient / Doctor Browser<br/>React + Vite + Router"] -->|"HTTPS / JSON + Bearer JWT"| API["Express REST API<br/>(/api/v1)"]
    subgraph Backend Pipeline
        RL["requestLogger<br/>(Global)"] --> RT["Express Router"]
        RT -->|"Public"| DR["GET /doctors"]
        RT -->|"authGuard + authorize"| PR["Protected Endpoints"]
        PR --> VAL["validateAppointment<br/>(No DB Call)"]
        DR <-->|"key: doctors:all (60s TTL)"| NC["node-cache"]
        PR -->|"POST /appointments -> emit"| EV["appointmentEvents<br/>(EventEmitter)"]
        EV -.->|"Async 2000ms non-blocking"| RM["reminderListener<br/>([REMINDER] start/done)"]
    end
    DR <-->|"MISS / Invalidate"| DB[("MongoDB Atlas<br/>Collections: User, Doctor, Appointment")]
    PR <--> DB
```

---

## 2. Tech Stack & Project Folder Structure

### Technology Stack (Exam-Mandated)

- **Frontend:** React 18+, Vite, React Router v6 (`react-router-dom`), Axios, CSS3 (clean custom medical design system)
- **Backend:** Node.js, Express.js (`^4.21.x`), Mongoose (`^8.x`), `jsonwebtoken`, `bcryptjs`, `node-cache`, `cors`, `dotenv`
- **Database:** MongoDB Atlas (collections strictly named `User`, `Doctor`, `Appointment`)

### Planned Monorepo Folder Structure

```text
itue301-exam-[roll-number]-[batch]/
├── README.md
├── .gitignore
├── backend/
│   ├── .env                          # Local secrets (NEVER committed)
│   ├── .env.example                  # Committed template: MONGO_URI, JWT_SECRET, PORT, CLIENT_URL
│   ├── package.json                  # "start": "node server.js"
│   ├── server.js                     # Entry point: DB connect, register listeners, start HTTP server
│   ├── app.js                        # Express app wiring: middleware, routes, 404 & error handlers
│   ├── seed.js                       # Idempotent script: seeds 4+ doctors (>=1 unavailable) & demo users
│   ├── config/
│   │   ├── db.js                     # Mongoose connection helper
│   │   └── cache.js                  # Single shared node-cache instance (TTL = 60s)
│   ├── constants/
│   │   └── appointmentConstants.js   # ALLOWED_SLOTS, VISIT_TYPES, STATUS_FLOW, NEXT_STATUS_MAP
│   ├── models/
│   │   ├── User.js                   # User schema (collection: 'User')
│   │   ├── Doctor.js                 # Doctor schema (collection: 'Doctor')
│   │   └── Appointment.js            # Appointment schema (collection: 'Appointment') + compound indexes
│   ├── middleware/
│   │   ├── requestLogger.js          # Global [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms] via res.on('finish')
│   │   ├── authGuard.js              # Bearer JWT verifier -> attaches req.user = { id, role }
│   │   ├── authorize.js              # Role guard factory authorize(...roles) -> 403
│   │   ├── validateAppointment.js    # Pre-DB validation for POST /appointments -> 400
│   │   └── errorHandler.js           # notFoundHandler (404) + global errorHandler (ValidationError/11000/CastError)
│   ├── events/
│   │   └── appointmentEvents.js      # Custom class extending EventEmitter (singleton export)
│   ├── listeners/
│   │   └── reminderListener.js       # Listens for 'appointment-booked', 2s async SMS simulation + try/catch
│   ├── controllers/
│   │   ├── authController.js         # register, login, getMe (bonus)
│   │   ├── doctorController.js       # listDoctors (cached), toggleAvailability (invalidates cache)
│   │   └── appointmentController.js  # book, getMy, cancel, advanceStatus, doctorQueue (bonus), bookedSlots (bonus)
│   └── routes/
│       ├── authRoutes.js
│       ├── doctorRoutes.js
│       └── appointmentRoutes.js
└── frontend/
    ├── .env                          # VITE_API_URL=http://localhost:5000 (NEVER committed if customized)
    ├── .env.example                  # Committed template: VITE_API_URL=http://localhost:5000
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx                   # BrowserRouter, AuthProvider, Routes, Suspense + lazy DoctorPanel
        ├── index.css                 # Medical theme tokens, layout, responsive cards, status pills
        ├── constants/
        │   └── appointment.js        # TIME_SLOTS, STATUS_COLORS, STATUS_LABELS, formatDateDDMMYYYY, calculateFee
        ├── services/
        │   └── api.js                # Axios client using import.meta.env.VITE_API_URL + 401 handler
        ├── context/
        │   └── AuthContext.jsx       # { user, token, role, login, logout } backed by localStorage
        ├── components/
        │   ├── NavBar.jsx            # SPA <Link> / <NavLink> navigation, role-aware links, Logout
        │   ├── ProtectedRoute.jsx    # Token check -> '/' ; optional allowedRoles -> '/my-appointments'
        │   └── AppointmentCard.jsx   # Presentational card with exact 8 props & DD/MM/YYYY formatting
        └── pages/
            ├── LoginPage.jsx         # Login + Patient Register toggle, quick validation & role redirect
            ├── BookAppointmentPage.jsx # Controlled inputs, derived payableFee, slot grid, booking confirmation
            ├── MyAppointmentsPage.jsx  # useEffect fetch, loading/error/401, dual filters, cancel state update
            └── DoctorPanel.jsx       # Lazy-loaded chunk: availability toggle + appointment status progression
```

---

## 3. Environment Variables & MongoDB Atlas Setup

### Backend Environment (`backend/.env.example`)

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/medislot?retryWrites=true&w=majority&appName=MediSlot
JWT_SECRET=replace_with_a_strong_64_char_random_secret
CLIENT_URL=http://localhost:5173
```

### Frontend Environment (`frontend/.env.example`)

```env
VITE_API_URL=http://localhost:5000
```

> **URL Normalization Rule:** The frontend Axios instance strips any trailing slash from `import.meta.env.VITE_API_URL` and sets `baseURL: `${base}/api/v1`` so requests never suffer from double-slash (`//api/v1`) or missing-prefix issues.

### MongoDB Atlas Setup Steps

1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) (or use an existing cluster).
2. Under **Database Access**, create a database user with **Read and Write** privileges on the `medislot` database.
3. Under **Network Access**, allow your current machine IP (or `0.0.0.0/0` temporarily during exam verification).
4. Copy the Node.js driver connection string into `backend/.env` as `MONGO_URI` (include the `/medislot` database name before `?`).
5. Run the seed script once to populate doctors and test accounts:
   ```bash
   cd backend
   npm run seed
   ```
6. **To test Doctor Role (per Task 3 Hint):** Register or insert a `User` document and ensure `role: "doctor"` is set directly in MongoDB Atlas / Compass (or via `seed.js`). Public `/auth/register` always creates `patient` accounts.

### Running Locally

```bash
# 1. Start Backend (from /backend)
npm install
npm start          # executes: node server.js

# 2. Start Frontend (from /frontend)
npm install
npm run dev        # starts Vite dev server on http://localhost:5173

# 3. Production Bundle Check (for Task 2 Lazy Loading evidence)
npm run build
```

---

## 4. Database Schema Design & Validation Rules (Task 4)

All three schemas enable `{ timestamps: true }` and explicitly bind exact MongoDB collection names (`collection: 'User'`, `'Doctor'`, `'Appointment'`) so Compass/Atlas displays exact entity names while Mongoose `ref` relationships continue working seamlessly.

### Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Appointment : "books (patientId)"
    Doctor ||--o{ Appointment : "receives (doctorId)"

    User {
        ObjectId _id PK
        string name "required"
        string email "required, unique, lowercase"
        string password "required, select:false, bcrypt"
        string phone "required, 10 digits /^\\d{10}$/"
        string role "enum: patient|doctor|admin, default: patient"
        date createdAt
        date updatedAt
    }

    Doctor {
        ObjectId _id PK
        string name "required"
        string specialization "required"
        number consultationFee "required, min:100, max:5000"
        boolean isAvailable "default:true"
        date createdAt
        date updatedAt
    }

    Appointment {
        ObjectId _id PK
        string appointmentNo "required, unique (MS...)"
        ObjectId patientId FK "ref User, required"
        ObjectId doctorId FK "ref Doctor, required"
        date date "required, stored at UTC midnight"
        string timeSlot "required, enum(8 slots)"
        string visitType "enum: in-person|video, default:in-person"
        number fee "required, min:0, server-computed"
        string status "enum(5 states), default:booked"
        string notes "optional, max:300 (bonus)"
        date createdAt
        date updatedAt
    }
```

### Detailed Mongoose Schema Specifications

#### 4.1 `User` (`backend/models/User.js`, collection: `'User'`)

| Field | Type | Constraints & Validation | Notes |
| :--- | :--- | :--- | :--- |
| `name` | `String` | `required`, `trim: true`, `minlength: 2`, `maxlength: 80` | Patient/Doctor full name |
| `email` | `String` | `required`, `unique: true`, `lowercase: true`, `trim: true`, `match: /^\S+@\S+\.\S+$/` | Duplicate email triggers Mongo code `11000` → HTTP `409` |
| `password` | `String` | `required`, `minlength: 6`, `select: false` | Hashed in `pre('save')` via `bcryptjs` (10 salt rounds); excluded from queries & `toJSON` |
| `phone` | `String` | `required`, `trim: true`, `match: [/^\d{10}$/, 'Phone number must be exactly 10 digits']` | Strict 10-digit validation |
| `role` | `String` | `enum: ['patient', 'doctor', 'admin']`, `default: 'patient'` | `/auth/register` always sets `'patient'` |

> **Security Safeguard:** Even with `select: false`, `User.create()` returns the full in-memory document. Both the `toJSON` transform on `userSchema` and explicit response DTOs strip `password` and `__v` so the hash is **never** returned in any response.

#### 4.2 `Doctor` (`backend/models/Doctor.js`, collection: `'Doctor'`)

| Field | Type | Constraints & Validation | Notes |
| :--- | :--- | :--- | :--- |
| `name` | `String` | `required`, `trim: true`, `minlength: 2`, `maxlength: 100` | e.g., `Dr. Ananya Sharma` |
| `specialization` | `String` | `required`, `trim: true`, `minlength: 2`, `maxlength: 80` | e.g., `Cardiology`, `Dermatology`, `Orthopedics` |
| `consultationFee` | `Number` | `required`, `min: 100`, `max: 5000` | In INR (₹); validated by Mongoose |
| `isAvailable` | `Boolean` | `default: true` | Toggled by `PATCH /api/v1/doctors/:id` |

#### 4.3 `Appointment` (`backend/models/Appointment.js`, collection: `'Appointment'`)

| Field | Type | Constraints & Validation | Notes |
| :--- | :--- | :--- | :--- |
| `appointmentNo` | `String` | `required`, `unique: true`, `trim: true` | Server-generated, e.g., `MS2612084912` (`MS` + timestamp digits + random 3 digits) |
| `patientId` | `ObjectId` | `ref: 'User'`, `required` | Extracted strictly from `req.user.id` |
| `doctorId` | `ObjectId` | `ref: 'Doctor'`, `required` | Validated via `mongoose.isValidObjectId` first |
| `date` | `Date` | `required` | Normalized to `YYYY-MM-DDT00:00:00.000Z` |
| `timeSlot` | `String` | `required`, `enum: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30']` | 8 allowed clinic slots |
| `visitType` | `String` | `enum: ['in-person', 'video']`, `default: 'in-person'` | Determines 100% vs 80% fee |
| `fee` | `Number` | `required`, `min: 0` | Computed on server; client `fee` ignored |
| `status` | `String` | `enum: ['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled']`, `default: 'booked'` | Forward-only progression |
| `notes` *(bonus)* | `String` | `trim: true`, `maxlength: 300`, `default: ''` | Optional patient reason for visit |

**Required Indexes on `Appointment`:**
1. `appointmentSchema.index({ doctorId: 1, date: 1, timeSlot: 1 })` — accelerates doctor slot clash checks (`findOne({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } })`) while allowing cancelled slots to be re-booked.
2. `appointmentSchema.index({ patientId: 1, date: -1 })` — accelerates `GET /api/v1/appointments/my` filtered by `patientId` and sorted newest first.

*(Note for Production Scaling in Task 5(d): In multi-instance deployments, a partial unique index `{ doctorId: 1, date: 1, timeSlot: 1 }` with `partialFilterExpression: { status: { $in: ['booked', 'checked-in', 'in-consultation', 'completed'] } }` enforces uniqueness atomically inside MongoDB even when cancelled slots remain in history.)*

### Seed Dataset (`backend/seed.js`)

Seeds at least **4 doctors** (1 with `isAvailable: false` to test unavailable-doctor rejection `400` in Task 4):
1. `Dr. Aarav Mehta` — `Cardiology` — ₹800 (`isAvailable: true`)
2. `Dr. Priya Nair` — `Dermatology` — ₹500 (`isAvailable: true`)
3. `Dr. Rohan Desai` — `Orthopedics` — ₹650 (`isAvailable: true`)
4. `Dr. Kavita Iyer` — `Pediatrics` — ₹450 (`isAvailable: false`)

Plus development test accounts created idempotently by `seed.js` for rapid testing:
- **Demo Patient:** `patient@medislot.in` / `Password@123` (`role: 'patient'`)
- **Demo Doctor:** `doctor@medislot.in` / `Password@123` (`role: 'doctor'`)

---

## 5. UI Schema, Wireframes & Component Architecture (Tasks 1 & 2)

### 5.1 Visual Design Tokens & Monochrome Status Color Map

- **Primary Palette (Strict Monochrome Black & White):** Pure Black (`#000000` / `#0A0A0A`), Pure White (`#FFFFFF`), Neutral Canvas (`#F6F6F6`), Subtle Grayscale Borders (`#E5E5E5` / `#D4D4D4`), Secondary Ink (`#525252` / `#737373`) — zero non-monochrome hue accents.
- **Typography:** Inter / system sans-serif for crisp editorial readability; `tabular-nums` for fees, times, and appointment numbers.
- **Status Pill Style Map (`STATUS_COLOR_MAP` inside `AppointmentCard`):**

| Status | Badge Background | Text & Border Treatment | Allowed User Action |
| :--- | :--- | :--- | :--- |
| `booked` | `#0A0A0A` (Solid Black) | `#FFFFFF` text, solid `#0A0A0A` border | Patient sees **Cancel Appointment** button; Doctor can move to `checked-in` |
| `checked-in` | `#404040` (Dark Charcoal) | `#FFFFFF` text, solid `#404040` border | Doctor can move to `in-consultation` |
| `in-consultation` | `#FFFFFF` (Pure White) | `#0A0A0A` text, solid `#0A0A0A` border | Doctor can move to `completed` |
| `completed` | `#E5E5E5` (Light Gray) | `#171717` text, solid `#A3A3A3` border | Terminal state (no actions) |
| `cancelled` | `#FAFAFA` (Soft White) | `#737373` text, dashed `#D4D4D4` border | Terminal state (slot freed) |

- **Visit Type Badge:** Outlined monochrome `"VIDEO"` pill (`#FFFFFF` bg, `#000000` border & ink + camera SVG) rendered **only when** `visitType === 'video'`.

### 5.2 Routing & Access Control Matrix

| Route | Component | Loading Mode | Guard / Redirect Rule |
| :--- | :--- | :--- | :--- |
| `/` | `LoginPage` | Eager | Public login & patient registration; redirects to `/my-appointments` (or `/doctor` if doctor) once signed in |
| `/book` | `BookAppointmentPage` | Eager | `ProtectedRoute` — redirects to `/` if `!token` |
| `/my-appointments` | `MyAppointmentsPage` | Eager | `ProtectedRoute` — redirects to `/` if `!token` |
| `/doctor` | `DoctorPanel` | **`React.lazy` + `Suspense`** (`fallback="Loading doctor tools…"`) | `ProtectedRoute` (`allowedRoles={['doctor']}`) — redirects to `/` if `!token`; redirects to `/my-appointments` if `role !== 'doctor'` |

### 5.3 UI Page Wireframes (Page Layouts)

#### Navigation Bar (`NavBar.jsx`) — Uses React Router `<Link>` / `<NavLink>` (Zero Full-Page Reloads)

```text
+---------------------------------------------------------------------------------------------------+
| [+] MediSlot Clinic    |  Book Appointment  |  My Appointments  |  Doctor Panel*  |  [User] Logout|
+---------------------------------------------------------------------------------------------------+
  * Doctor Panel link shown when role === 'doctor' (or always protected by route guard).
```

#### Page 1: `LoginPage` (`/`)

```text
+-------------------------------------------------------------------+
|                        MediSlot Clinic                            |
|           Smart Multi-Speciality Appointment Portal               |
|                                                                   |
|   [ Sign In ]   [ Create Patient Account ]   <-- Mode Tabs        |
|   ------------------------------------------------------------    |
|   Email:     [ patient@example.com                           ]    |
|   Password:  [ •••••••••••                                   ]    |
|   (Register mode also shows: Full Name, 10-digit Phone)           |
|                                                                   |
|   [ Error Banner if invalid credentials / validation error ]      |
|                                                                   |
|   [                Sign In / Register                        ]    |
+-------------------------------------------------------------------+
```

#### Page 2: `BookAppointmentPage` (`/book`)

```text
+-------------------------------------------------------------------+
|  Book an Appointment                                              |
|  Select a specialist, choose a date & time slot, and confirm.     |
+---------------------------------+---------------------------------+
|  BOOKING FORM                   |  LIVE SUMMARY & FEE PREVIEW     |
|  Doctor (select)                |  Doctor: Dr. Priya Nair         |
|  [ Dr. Priya Nair - Derm (₹500)]|  Specialization: Dermatology    |
|  *(Shows Availability badge)*   |  Visit Mode: Video Consultation |
|                                 |  Date & Slot: 12/12/2026 @ 10:00|
|  Visit Date (min = today)       |  -----------------------------  |
|  [ 2026-12-12                 ] |  Payable fee: ₹400              |
|                                 |  (Derived live during render!)  |
|  Time Slot (8 clinic slots)     |                                 |
|  [09:00][09:30][10:00*][10:30]  |  * 20% discount applied for     |
|  [11:00][11:30][12:00][12:30]   |    video consultations          |
|                                 |                                 |
|  Visit Type                     |  [ Confirm Booking ]            |
|  (•) In-Person   ( ) Video      |                                 |
|                                 |  Success: MS2612084912 booked!  |
|  Notes (optional)               |  Error: Slot already booked /   |
|  [ Routine skin checkup       ] |         Doctor unavailable      |
+---------------------------------+---------------------------------+
```

#### Page 3: `MyAppointmentsPage` (`/my-appointments`)

```text
+-------------------------------------------------------------------+
|  My Appointments                        [ + Book New Appointment ]|
|  Summary:  Total: 4  |  Booked: 2  |  Completed: 1  |  Cancelled:1|
+-------------------------------------------------------------------+
|  Filters (Client-side instant filtering — no extra API call):     |
|  Status: [ All v ]   Visit Type: [ All v ]   Search: [ MS...    ] |
+-------------------------------------------------------------------+
|  +-----------------------------+  +-----------------------------+ |
|  | MS2612084912       [BOOKED] |  | MS2612071104    [COMPLETED] | |
|  | Dr. Priya Nair     [VIDEO]  |  | Dr. Aarav Mehta             | |
|  | Dermatology                 |  | Cardiology                  | |
|  | Date: 12/12/2026   10:00    |  | Date: 08/12/2026   09:30    | |
|  | Fee: ₹400                   |  | Fee: ₹800                   | |
|  |                  [ Cancel ] |  |                             | |
|  +-----------------------------+  +-----------------------------+ |
+-------------------------------------------------------------------+
```

#### Page 4: `DoctorPanel` (`/doctor` — Lazy-Loaded Chunk)

```text
+-------------------------------------------------------------------+
|  Doctor Panel — Clinic Operations & Visit Status Updates          |
+-------------------------------------------------------------------+
|  1. Doctor Availability Management (Invalidates GET /doctors cache)|
|  +---------------------------------------------------------------+|
|  | Dr. Aarav Mehta (Cardiology)   • ₹800  [Available]  [Toggle]  ||
|  | Dr. Kavita Iyer (Pediatrics)   • ₹450  [Unavailable][Toggle]  ||
|  +---------------------------------------------------------------+|
|                                                                   |
|  2. Appointment Status Progression (Placeholder + Live Queue)       |
|  Flow: booked -> checked-in -> in-consultation -> completed       |
|  +---------------------------------------------------------------+|
|  | MS2612084912 | Patient: Rahul | 12/12/2026 10:00 | [BOOKED]   ||
|  |                                     [ Move to checked-in -> ] ||
|  +---------------------------------------------------------------+|
|  Manual Quick Update: ID [____________] Next Status [ Advance ]   |
+-------------------------------------------------------------------+
```

### 5.4 Component Prop, State & Hook Contracts (UI Schema)

#### `AuthContext` (`frontend/src/context/AuthContext.jsx`)
- **State:** `{ user: Object | null, token: string | null, role: 'patient' | 'doctor' | 'admin' | null }`
- **Persistence:** Hydrated synchronously from `localStorage` (`medislot_auth`) so page reloads keep auth state without a flash redirect to `/`.
- **Methods:**
  - `login({ user, token })`: saves state + persists to `localStorage`.
  - `logout()`: clears state + removes `medislot_auth` from `localStorage`.

#### `ProtectedRoute` (`frontend/src/components/ProtectedRoute.jsx`)
- **Props:** `{ children?: ReactNode, allowedRoles?: string[] }`
- **Logic:**
  - If `!token` → `<Navigate to="/" replace />`
  - If `allowedRoles && !allowedRoles.includes(role)` → `<Navigate to="/my-appointments" replace />`
  - Else → renders `children || <Outlet />`

#### `AppointmentCard` (`frontend/src/components/AppointmentCard.jsx`)
- **Presentational Only:** Never imports Axios or calls APIs directly.
- **Exact Props Schema:**
  ```js
  {
    appointmentNo: string,      // e.g. "MS2612084912"
    doctorName: string,         // e.g. "Dr. Priya Nair"
    specialization?: string,    // optional bonus subtitle e.g. "Dermatology"
    date: string | Date,        // formatted strictly as DD/MM/YYYY (UTC)
    timeSlot: string,           // e.g. "10:00"
    visitType: 'in-person' | 'video',
    status: 'booked' | 'checked-in' | 'in-consultation' | 'completed' | 'cancelled',
    fee: number,                // displayed as ₹{fee}
    onCancel: (appointmentNo: string) => void
  }
  ```
- **Critical Integration Detail (Task 1 + Task 2 Alignment):**
  - Task 1 specifies calling `onCancel(appointmentNo)` inside `AppointmentCard`.
  - Task 2 specifies calling `PATCH /api/v1/appointments/:id/cancel`.
  - **Resolution:** `AppointmentCard` invokes `onCancel(appointmentNo)`. `MyAppointmentsPage` handles `handleCancel(appointmentNo)` by looking up `const appt = appointments.find(a => a.appointmentNo === appointmentNo)` to get `appt._id`, calling `PATCH /api/v1/appointments/${appt._id}/cancel`, and replacing that single matching item in `appointments` state with the updated object from the response (no full re-fetch!).

#### `BookAppointmentPage` (`frontend/src/pages/BookAppointmentPage.jsx`)
- **Controlled State (`useState`):** `doctors`, `doctorId`, `date`, `timeSlot`, `visitType`, `notes`, `loadingDoctors`, `submitting`, `bookingSuccess`, `bookingError`.
- **Derived Value During Render (NO `useState` for fee):**
  ```js
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;
  ```
- **Live Render Output:** `Payable fee: ₹{payableFee}`

#### `MyAppointmentsPage` (`frontend/src/pages/MyAppointmentsPage.jsx`)
- **Required States:** `appointments` (`[]`), `loading` (`true`), `error` (`''`), `statusFilter` (`'All'`), `typeFilter` (`'All'`).
- **Fetch Lifecycle:** `useEffect` requests `GET /api/v1/appointments/my` with `Authorization: Bearer ${token}`; resets `setLoading(false)` inside `finally`.
- **Error Handling:**
  - HTTP `401` → calls `logout()` and `navigate('/', { replace: true })`.
  - Any other error → displays exact required message: `"Unable to load your appointments. Please try again."`
- **Client-Side Combined Filtering:**
  ```js
  const filteredAppointments = appointments.filter(
    (a) =>
      (statusFilter === 'All' || a.status === statusFilter) &&
      (typeFilter === 'All' || a.visitType === typeFilter)
  );
  ```

---

## 6. REST API Contract, Middleware Pipeline & Security (Task 3)

### Middleware Execution Order (`backend/app.js`)

1. `cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', exposedHeaders: ['X-Cache'] })`
2. `express.json({ limit: '100kb' })`
3. `requestLogger` (Global — measures `process.hrtime.bigint()`, hooks `res.on('finish', ...)` to print `[METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]`)
4. Route Mounting (`/api/v1/auth`, `/api/v1/doctors`, `/api/v1/appointments`)
5. `notFoundHandler` (`404` `{ success: false, message }`)
6. `errorHandler` (Global last — structured `{ success: false, message }` with **zero stack trace**)

### The 4 Required Custom Middleware Files (`/backend/middleware/`)

| File | Scope | Responsibilities & Status Codes |
| :--- | :--- | :--- |
| `requestLogger.js` | Global (`app.use`) | Logs `[METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]` on `res.on('finish')` |
| `authGuard.js` | Protected routes | Extracts `Bearer <token>`, verifies with `JWT_SECRET`, sets `req.user = { id, role }`; returns `401` if missing, invalid, or expired |
| `authorize.js` | Role-restricted routes | `authorize(...roles)` verifies `roles.includes(req.user?.role)`; returns `403` otherwise |
| `validateAppointment.js` | `POST /api/v1/appointments` | **Pre-DB validation:** checks `mongoose.isValidObjectId(doctorId)`, valid `YYYY-MM-DD` date not in the past, `timeSlot` in 8 allowed slots, valid `visitType`; returns `400` before any MongoDB query |

### REST Endpoint Specification (`/api/v1`)

| # | Method | Endpoint | Access / Middleware | Request Payload / Params | Success & Error Codes |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `POST` | `/api/v1/auth/register` | Public | `{ name, email, password, phone }` (any `role` ignored; forced `'patient'`) | `201` (JWT + safe user), `400` (ValidationError), `409` (duplicate email) |
| 2 | `POST` | `/api/v1/auth/login` | Public | `{ email, password }` | `200` (`token`, `user: { id, name, email, phone, role }`, JWT `expiresIn: '1h'`), `400`, `401` |
| 3 | `GET` | `/api/v1/doctors` | Public | Optional `?available=true` | `200` + `X-Cache: MISS` or `HIT` |
| 4 | `PATCH` | `/api/v1/doctors/:id` | `authGuard`, `authorize('doctor')` | Optional `{ isAvailable }` (toggles `!doctor.isAvailable` if omitted) | `200` + deletes `'doctors:all'` cache key, `400`, `401`, `403`, `404` |
| 5 | `POST` | `/api/v1/appointments` | `authGuard`, `authorize('patient')`, `validateAppointment` | `{ doctorId, date, timeSlot, visitType, notes? }` (server computes `fee` & `appointmentNo`) | `201` (returns saved doc + `appointmentNo`, emits `appointment-booked`), `400` (missing/unavailable doctor or invalid body), `401`, `403`, `409` (slot clash) |
| 6 | `GET` | `/api/v1/appointments/my` | `authGuard`, `authorize('patient')` | Uses `req.user.id`, sorted `date: -1`, `.populate('doctorId', 'name specialization')` | `200`, `401`, `403` |
| 7 | `PATCH` | `/api/v1/appointments/:id/cancel` | `authGuard` (Owner check inside controller) | `:id` = Appointment `_id` | `200` (`status: 'cancelled'`), `400` (not `booked` / bad ID), `401`, `403` (not owner), `404` |
| 8 | `PATCH` | `/api/v1/appointments/:id/status` | `authGuard`, `authorize('doctor')` | Optional `{ status }` (validates next step: `booked → checked-in → in-consultation → completed`) | `200`, `400` (skipped/backward/terminal), `401`, `403`, `404` |
| 9 *(Bonus)* | `GET` | `/api/v1/auth/me` | `authGuard` | Bearer token | `200` current safe user profile |
| 10 *(Bonus)* | `GET` | `/api/v1/appointments` | `authGuard`, `authorize('doctor', 'admin')` | Optional `?status=...` | `200` clinic queue populated with patient & doctor info |
| 11 *(Bonus)* | `GET` | `/api/v1/appointments/booked-slots` | `authGuard` | `?doctorId=...&date=YYYY-MM-DD` | `200` array of non-cancelled `timeSlot` strings for slot UI badges |
| 12 *(Bonus)* | `GET` | `/api/v1/health` | Public | — | `200` DB connection state + uptime |

---

## 7. Caching, Event-Driven Background Jobs & Error Handling (Tasks 4 & 5)

### 7.1 In-Memory Doctor Caching (`node-cache`)

- **Cache Configuration:** `new NodeCache({ stdTTL: 60, checkperiod: 120 })` in `backend/config/cache.js`.
- **Cache Key:** `'doctors:all'`
- **`GET /api/v1/doctors` Flow:**
  1. Check `cache.get('doctors:all')`.
  2. **HIT:** `res.setHeader('X-Cache', 'HIT')` → return cached JSON immediately without querying MongoDB.
  3. **MISS:** Query `Doctor.find({}).sort({ name: 1 }).lean()`, store in `cache.set('doctors:all', doctors)`, set `res.setHeader('X-Cache', 'MISS')`, return JSON.
- **Invalidation (`PATCH /api/v1/doctors/:id`):** Immediately calls `cache.del('doctors:all')` after saving updated `isAvailable` so the very next `GET /api/v1/doctors` is a `MISS` with fresh availability.

### 7.2 Event-Driven SMS Reminder (`EventEmitter`)

- **`backend/events/appointmentEvents.js`:**
  ```js
  const EventEmitter = require('events');

  class AppointmentEmitter extends EventEmitter {}

  module.exports = new AppointmentEmitter();
  ```
- **`backend/listeners/reminderListener.js`:** (required once in `server.js`)
  - Subscribes to `'appointment-booked'` with `{ appointmentNo, doctorName, date, timeSlot }`.
  - Wraps the async handler in `try { ... } catch (err) { console.error(...) }` AND attaches an `'error'` listener so listener failures never crash the Node process.
  - Logs `[REMINDER] start | appointmentNo=... | doctor=... | date=... | slot=... | timestamp=...`
  - Awaits a non-blocking `2000 ms` delay (`new Promise((resolve) => setTimeout(resolve, 2000))`)
  - Logs `[REMINDER] done  | appointmentNo=... | timestamp=...`
- **Non-Blocking Proof:** `POST /api/v1/appointments` emits `appointmentEvents.emit('appointment-booked', ...)` and returns `201` immediately, so `requestLogger` prints `[POST] /api/v1/appointments 201 <~20-120> ms` **before** `[REMINDER] done`.

### 7.3 Mongoose & Server Error Mapping (`middleware/errorHandler.js`)

| Error Source | Detection | HTTP Status | JSON Response Format |
| :--- | :--- | :---: | :--- |
| Mongoose Schema Validation | `err.name === 'ValidationError'` | `400` | `{ success: false, message: "msg1; msg2", errors: ["msg1", "msg2"] }` |
| Duplicate Unique Key (Email / AppointmentNo) | `err.code === 11000` | `409` | `{ success: false, message: "Email is already registered" }` |
| Malformed MongoDB ObjectId | `err.name === 'CastError'` | `400` | `{ success: false, message: "Invalid id format" }` |
| Invalid / Expired JWT | `JsonWebTokenError` / `TokenExpiredError` | `401` | `{ success: false, message: "Invalid or expired token" }` |
| Unknown Route | `notFoundHandler` | `404` | `{ success: false, message: "Route /api/v1/... not found" }` |
| Unhandled Error | Fallback | `500` | `{ success: false, message: "Internal server error" }` *(no stack trace)* |

---

## 8. Curated Bonus Features (Exam-Safe Enhancements)

All enhancements below preserve 100% compatibility with every mandatory exam rule and grading check:

1. **Interactive Doctor Queue & One-Click Progression (`DoctorPanel`):** Beyond the required heading and status-update area, doctors see live patient appointments (`GET /api/v1/appointments`), toggle clinic availability (`PATCH /api/v1/doctors/:id`), and advance visits step-by-step (`booked` → `checked-in` → `in-consultation` → `completed`).
2. **Real-Time Slot Availability Indicators (`BookAppointmentPage`):** Fetches `GET /api/v1/appointments/booked-slots` when a doctor & date are selected and visually tags taken time slots so patients see open windows immediately (while the backend still enforces `409` on race/API double-bookings).
3. **Patient Booking Summary Metrics & Search (`MyAppointmentsPage`):** Client-side KPI chips (Total, Booked, Completed, Cancelled) and instant search by `appointmentNo` or doctor name layered cleanly alongside the required Status and Visit-Type dropdowns without extra network calls.
4. **Role-Aware Seamless Auth UX (`LoginPage` + `AuthContext`):** Tabbed Sign-In / Patient Registration form with inline 10-digit phone & email validation, password visibility toggle, and automatic post-login routing (`doctor` → `/doctor`, `patient` → `/book`).
5. **Cancellation Safety Prompt:** Confirmation dialog/inline guard before dispatching `PATCH /api/v1/appointments/:id/cancel` to prevent accidental clicks.
6. **CORS `exposedHeaders: ['X-Cache']`:** Ensures cache HIT/MISS headers are inspectable both in Postman/Thunder Client and browser DevTools Network tab.

---

## 9. Step-by-Step Build & Verification Plan

*(To be executed sequentially once the MongoDB Atlas URI is configured in `backend/.env`.)*

1. **Step 1 — Backend Foundation & Database Connection:** Initialize `backend/package.json` (`"start": "node server.js"`), `.env.example`, `.env`, `config/db.js`, and verify connection to MongoDB Atlas.
2. **Step 2 — Mongoose Schemas, Indexes & Seeding:** Implement `User`, `Doctor`, `Appointment` models with `{ timestamps: true }`, exact collection names, validation, compound indexes, and run `seed.js`.
3. **Step 3 — Middleware Pipeline & Error Mapper:** Implement `requestLogger`, `authGuard`, `authorize`, `validateAppointment`, `notFoundHandler`, and `errorHandler`.
4. **Step 4 — Caching & EventEmitter Subsystems:** Implement `config/cache.js`, `events/appointmentEvents.js`, and `listeners/reminderListener.js` (registered in `server.js`).
5. **Step 5 — Controllers & Routes (`/api/v1`):** Implement auth, doctors, and appointments controllers + routes with strict status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`).
6. **Step 6 — API Verification:** Test every endpoint, cache MISS/HIT, invalidation, 409 clash, 403 ownership/role, 400 validation/status skip, and non-blocking `[REMINDER]` log ordering.
7. **Step 7 — Frontend Scaffold & Baseline Bundle Build:** Initialize `frontend/` via Vite (`React`), configure `VITE_API_URL`, `AuthContext`, `NavBar`, `ProtectedRoute`, `AppointmentCard`, `LoginPage`, `BookAppointmentPage`, `MyAppointmentsPage`, and an initially eager `DoctorPanel` to measure the **before lazy-loading** main bundle size.
8. **Step 8 — Add `React.lazy` + `Suspense` & Re-Measure Bundle:** Switch `DoctorPanel` to `React.lazy` + `Suspense`, run `npm run build`, verify separate `DoctorPanel` chunk emission, and capture before/after metrics.
9. **Step 9 — End-to-End Integration & Polish:** Verify all UI flows against the live Express + MongoDB Atlas server, update Section 10 measurement tables with real observed data, and verify `git status` keeps `.env` excluded.

---

## 10. Exam Measurement Tables & Analysis (Tasks 2, 3 & 5)

### Task 2: Lazy Loading Bundle Size Comparison

Measured directly from `vite build` (`frontend/`):

| Build Variant | Main JS Bundle Filename | Main JS Size (Raw / Gzip) | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- | :--- |
| **Before `React.lazy`** (eager import) | `dist/assets/index-DBBnrm7I.js` | `267.26 kB` / `87.31 kB` | None |
| **After `React.lazy + Suspense`** | `dist/assets/index-4JGTfu52.js` | `259.50 kB` / `86.06 kB` | `dist/assets/DoctorPanel-ndc6V172.js` (`9.28 kB` / `2.89 kB` gzip) |

Splitting `DoctorPanel` with `React.lazy` + `Suspense` moves the doctor-only dashboard out of the initial bundle so patients downloading `/` or `/book` never fetch doctor panel code until `/doctor` is opened.

### Task 3: Richardson Maturity Model Level & Justification

**Level Reached:** **Level 2 (Resources + HTTP Verbs + Meaningful Status Codes)**

The MediSlot API models distinct domain resources under URI nouns (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/auth`) and uses appropriate HTTP methods (`GET` for safe reads, `POST` for creation, `PATCH` for partial state updates such as availability toggles, cancellations, and visit status transitions) paired with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not implement HATEOAS hypermedia links in payloads, which would be required for Level 3.

### Task 5(b): `GET /api/v1/doctors` Cache Response-Time Evidence

Measured across 3 fresh `MISS` requests (after startup and cache invalidation via `PATCH /api/v1/doctors/:id`) and 3 immediate `HIT` requests against MongoDB Atlas:

| Trial # | `X-Cache: MISS` Client Round-Trip (ms) | `X-Cache: HIT` Client Round-Trip (ms) | Server `requestLogger` (MISS → HIT ms) |
| :---: | :---: | :---: | :---: |
| 1 | `131.49` | `2.58` | `119.90` → `1.33` |
| 2 | `72.96` | `1.18` | `49.23` → `0.55` |
| 3 | `102.47` | `18.57` | `86.14` → `0.96` |
| **Average** | **`102.31 ms`** | **`7.44 ms`** | **`85.09 ms` → `0.95 ms`** |

**Interpretation:** Serving `GET /api/v1/doctors` from `node-cache` (`X-Cache: HIT`) bypasses the remote MongoDB Atlas query and network round-trip required on a `MISS`, cutting average HTTP latency from `102.31 ms` to `7.44 ms` (and server processing from `85.09 ms` down to `0.95 ms`).

### Task 5(c): Non-Blocking EventEmitter Console Evidence

Observed server stdout log proving `POST /api/v1/appointments` responds (`201`) immediately without awaiting the 2-second SMS reminder delay:

```text
[REMINDER] start | appointmentNo=MS854335997 | doctor="Dr. Aarav Mehta" | date=2026-12-25 | slot=10:00 | time=2026-12-08T08:17:34.654Z
[POST] /api/v1/appointments 201 508.91 ms
...
[REMINDER] done  | appointmentNo=MS854335997 | doctor="Dr. Aarav Mehta" | date=2026-12-25 | slot=10:00 | time=2026-12-08T08:17:36.669Z
```

### Task 5(d): Multi-Instance Scaling Analysis (3 Backend Instances Behind a Load Balancer)

Running 3 backend instances behind a load balancer breaks all three in-process mechanisms because the API ceases to be **stateless**: (1) each instance maintains an isolated `node-cache`, so `PATCH /doctors/:id` invalidates only one instance's cache while the other two serve stale availability until their 60s TTL expires — replace with a shared external cache such as **Redis**; (2) an in-process `EventEmitter` fires only inside the instance handling the request and drops queued reminders if that process crashes or restarts — replace with a durable message broker/queue such as **BullMQ (Redis), RabbitMQ, or Cloud Pub/Sub**; and (3) application-level `findOne()` slot checks suffer from a check-then-act race condition when two instances check the same empty slot simultaneously — enforce atomicity at the shared database layer using a **MongoDB partial unique index** on `{ doctorId, date, timeSlot }` (where `status` is non-cancelled) or a **distributed Redis lock**.

---

## 11. Submission, Screenshots & Viva Checklist

### Required Screenshots for `[RollNo]_SetB_Report.pdf`

- [ ] **1. `MyAppointmentsPage`:** Showing `AppointmentCard`s with colour-coded status pill badges, `"VIDEO"` tag, and both client-side filters (`Status` & `Visit Type`).
- [ ] **2. `POST /api/v1/appointments` (201):** Postman/Thunder Client showing `201 Created`, server-calculated `fee`, and generated `appointmentNo`.
- [ ] **3. Double-Booked Slot (`409`):** Postman/Thunder Client showing `409 Conflict` when booking the same doctor, date, and time slot again.
- [ ] **4. Lazy Loading Proof:** (a) Vite `npm run build` terminal output showing the separate `DoctorPanel` chunk, and (b) Chrome DevTools Network tab (**Slow 3G**) showing the chunk downloads only upon visiting `/doctor`.
- [ ] **5. Caching Proof:** Postman response headers showing `X-Cache: MISS` on the first `GET /api/v1/doctors` and `X-Cache: HIT` on the subsequent call.
- [ ] **6. Non-Blocking EventEmitter Console Proof:** Server terminal showing `[POST] /api/v1/appointments 201 ... ms` logged **before** `[REMINDER] done`.
- [ ] **7. MongoDB Compass / Atlas Proof:** Saved document in the `Appointment` collection (plus optional `ValidationError` / `11000` / `CastError` JSON error mapping screenshot).

### Final Submission Checklist

- [ ] Public GitHub repository named `itue301-exam-[roll-number]-[batch]` containing `/frontend`, `/backend`, `README.md`, and `.env.example` files.
- [ ] Verified `.env` is gitignored and **never** committed.
- [ ] Submitted GitHub repository URL + final commit SHA + `[RollNo]_SetB_Report.pdf` via faculty Google Form.
