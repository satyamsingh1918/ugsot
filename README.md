# UgSOT — upGrad School of Technology Campus Portal

Responsive, PWA-ready full-stack web application for **upGrad School of Technology (B.E. CSE — AI & ML)** covering both campuses (**Tumkur inside SSIT — 300 students, 15 faculty** and **Pune inside DY Patil University — 150 students, 15 faculty**), Batch 2026–30 (orientation: 5 September 2026).

Built strictly in **Red, Black, and White** (plus pure grayscale shades) matching the UgSOT notes-PDF identity.

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The Express + Vite server automatically seeds `data/ugsot-db.json` with clearly labelled demo data on first boot.

For a production build:

```bash
npm run build
NODE_ENV=production npm start
```

---

## Environment Variables

Copy `.env.example` to `.env`:

- `GEMINI_API_KEY` *(optional)*: Enables live server-side Gemini responses inside **AI Chat**, the **Assistant drawer**, and per-course **Ask AI**. The 4 quick-answer chips work directly from the database without any API key.
- `APP_URL` *(optional)*: Public deployment URL.
- `SESSION_SECRET` *(optional)*: Signing secret for session tokens (auto-generated securely per process if omitted).

---

## Demo Logins (No Real Personal Data)

| Role | Campus | Email | Password |
| :--- | :--- | :--- | :--- |
| **Student** | Tumkur (SSIT) | `aarav.sharma@demo.ugsot.edu.in` | `Student@2026` |
| **Student** | Pune (DY Patil) | `diya.patel@demo.ugsot.edu.in` | `Student@2026` |
| **Teacher** | Tumkur | `dr.meera.nair@demo.ugsot.edu.in` | `Teacher@2026` |
| **HOD** | Pune | `prof.rohan.kulkarni@demo.ugsot.edu.in` | `Hod@2026` |
| **Campus Head** | Tumkur | `dr.vikram.rao@demo.ugsot.edu.in` | `Head@2026` |
| **Super Admin** | Both Campuses | `admin@demo.ugsot.edu.in` | `Admin@2026` |

You can also register a new demo student account directly from the sign-in page.

---

## Architecture Highlights

- **Frontend**: React 19, Vite, Tailwind CSS v4, Recharts (strict R/B/W), `qrcode.react` (scannable event QR passes), Lucide icons, PWA Web App Manifest + Service Worker + PNG icons.
- **Backend**: Express + TypeScript (`server.ts`) with persistent atomic JSON database (`data/ugsot-db.json`), scrypt-hashed passwords, HMAC-signed HTTP-only cookies & in-memory Bearer tokens, server-side RBAC, Zod validation, and immutable admin audit logs.
- **Student Isolation**: Every personal endpoint (attendance, assessments, fees, documents, leave, QRS, saved items) scopes strictly to the authenticated user's `id` — never looked up by name.
- **Instant Sync**: Any teacher/HOD/head/admin action (marking attendance, posting lectures/homework, publishing notices/PULSE ticker, approving leave/fests, resolving QRS, verifying docs) writes directly to the server database and reflects instantly in the student portal.
- **Exam-Week Clash Protection**: Creating or RSVPing to events during End-Term Exam Week (`18–26 Jan 2027`) is blocked server-side.

---

## What Works Out of the Box vs Needs Production Integrations

### Fully Working Out of the Box
- Complete Student App navigation, Global Search (`⌘K`), Assistant quick-answer chips, Feedback tab, Dark mode, Mobile bottom nav + More sheet, PWA installability.
- All 11 Semester 1 courses, Semester 2–8 tabs, lecture player UI, Notes-PDF viewer, spaced-repetition Revise queue, quiz grading, project/homework submission, Coding Lab submission tracking, Calendar (`Day/Week/Month/Term`) + 14-week roadmap.
- Attendance donut vs 75% + recovery calculator, Exams & scorecards, Notice, Messages, Mentor, Office hours, Leave, QRS, Badges, Arena, Events with scannable QR entry pass, Fees, Hostel, Documents, What's New, Support, Profile, Settings.
- Complete Teacher / HOD / Campus Head / Super Admin Command Center with Tumkur vs Pune comparison, At-Risk students, Fest Planner (checklist, budget, approval), and Audit Log.

### Needs Real Integrations / Keys for Production
- **Live AI Tutor**: Requires `GEMINI_API_KEY` set on the server.
- **Video Streaming & PDF Storage**: Uses interactive player preview & structured Notes-PDF renderer; connect real HLS/CDN video URLs and object storage (S3/GCS) for uploaded student files and real PDFs.
- **Payment Gateway**: Fee payment uses a clearly marked Demo Pay action; integrate Razorpay/Stripe webhooks for real transactions.
- **Sandboxed Code Execution**: Coding Lab validates structural solutions safely without executing untrusted server code; connect Judge0/Piston container runners for arbitrary Python/SQL execution.
- **Database Scale**: Uses persistent file-backed JSON DB (`data/ugsot-db.json`) so the project runs immediately with zero setup; migrate to PostgreSQL/Firestore for multi-instance cloud scaling.
