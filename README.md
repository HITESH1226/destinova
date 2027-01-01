# Destinova — Matrimonial Platform (Django + DRF + React)
#Live link:https://hitesh1226.pythonanywhere.com/

A full-stack matrimonial platform featuring both a **User Module** and an **Admin Module** built with **Python, Django 6, Django REST Framework (REST API), SQLite, and React (Vite)**.

---

## Project Structure

```
Destinova/
├── backend/                  # Django + DRF REST API
│   ├── config/               # Settings, URLs, WSGI/ASGI
│   ├── accounts/             # Custom User model, Token auth, Register/Login/Me
│   ├── profiles/             # Profile, Photos (Pillow), PartnerPreferences, Match Score
│   ├── matchmaking/          # Discover/Filter, Interests, Chat, Shortlist, Block, Report, Notifications
│   ├── core/                 # Plans, Subscriptions, Success Stories, seed_data command, API tests
│   └── adminpanel/           # Admin-only REST APIs (Analytics, Moderation, Users, Plans, CMS)
└── frontend/                 # React + Vite SPA (proxies /api and /media to Django)
    └── src/
        ├── pages/user/       # Member dashboard, Discover, Profile, Preferences, Interests, Chat, Alerts, Plans
        └── pages/admin/      # Admin overview, Members, Approvals Queue, Reports, Plans & Revenue, Stories CMS
```

---

## Quick Start

### 1. Start the Backend (Django REST API)

```powershell
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data
python manage.py runserver 8000
```

API runs at `http://127.0.0.1:8000/api/` (Django admin at `http://127.0.0.1:8000/django-admin/`).

### 2. Start the Frontend (React + Vite)

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`.

---

## Demo Credentials (Seeded by `seed_data`)

| Role | Email | Password |
| --- | --- | --- |
| **Admin Panel** | `admin@destinova.demo` | `Admin@1234` |
| **Member (Ananya)** | `ananya@destinova.demo` | `Demo@1234` |
| **Member (Arjun)** | `arjun@destinova.demo` | `Demo@1234` |

*(The login page also includes one-click autofill buttons for these demo accounts.)*

---

## REST API Overview

### Auth (`/api/auth/`)
- `POST /api/auth/register/` — Create member account & pending profile
- `POST /api/auth/login/` — Sign in (returns DRF token + user summary)
- `POST /api/auth/logout/` — Revoke token
- `GET / PATCH /api/auth/me/` — Current user summary
- `POST /api/auth/change-password/` — Update password & rotate token
- `POST /api/auth/deactivate/` — Deactivate own account

### Profiles & Preferences (`/api/profiles/`)
- `GET / PATCH / PUT /api/profiles/me/` — Own full profile
- `GET / PATCH / PUT /api/profiles/preferences/` — Partner preferences
- `POST /api/profiles/photos/` — Upload photo (Pillow-validated, max 5 MB, moderated)
- `PATCH / DELETE /api/profiles/photos/<id>/` — Set primary or delete photo
- `GET /api/profiles/<id_or_code>/` — Public profile detail with match score & privacy rules

### Matchmaking (`/api/match/`)
- `GET /api/match/dashboard/` — Member dashboard KPIs, top matches & alerts
- `GET /api/match/discover/` — Filter & search (`tab`, `q`, `religion`, `city`, `diet`, `min_age`, `max_age`, `verified_only`)
- `GET / POST /api/match/interests/` — List (`box=received|sent|accepted|declined`) or send interest
- `POST /api/match/interests/<id>/respond/` — `accept`, `decline`, or `withdraw`
- `POST /api/match/shortlist/<user_id>/` — Toggle shortlist
- `POST /api/match/ignore/<user_id>/` — Toggle ignore
- `POST /api/match/block/<user_id>/` & `GET /api/match/blocks/` — Block/unblock & list
- `POST /api/match/report/` — Report member to Admin safety queue
- `POST /api/match/unlock-contact/<user_id>/` — Unlock phone/email (accepted match or subscription unlocks)
- `GET /api/match/conversations/` — List accepted-match conversations
- `GET / POST /api/match/conversations/<user_id>/messages/` — Read or send private messages
- `GET /api/match/notifications/` & `POST /api/match/notifications/mark-read/`
- `GET /api/match/views/` — Who viewed my profile

### Public & Membership (`/api/public/`)
- `GET /api/public/landing/` — Stats, published stories, and plans
- `GET /api/public/plans/` · `GET /api/public/stories/`
- `POST /api/public/subscribe/` — Activate a plan (demo checkout)
- `GET /api/public/my-subscriptions/`

### Admin Module (`/api/admin/` — Admin role required)
- `GET /api/admin/overview/` — KPIs, distributions, recent signups
- `GET /api/admin/users/` — Search/filter member directory
- `POST / DELETE /api/admin/users/<user_id>/action/` — Verify, unverify, approve/reject profile, suspend/unsuspend, delete
- `GET /api/admin/approvals/` — Pending profile & photo moderation queues
- `POST /api/admin/photos/<photo_id>/moderate/` — Approve/reject uploaded photo
- `GET /api/admin/reports/` & `POST /api/admin/reports/<report_id>/resolve/`
- `GET / POST /api/admin/plans/` & `PATCH / DELETE /api/admin/plans/<plan_id>/`
- `GET / POST /api/admin/stories/` & `PATCH / DELETE /api/admin/stories/<story_id>/`

---

## Running Backend Tests

```powershell
cd backend
python manage.py test
```
