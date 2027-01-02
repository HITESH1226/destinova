# Destinova — Easy Code Guide

This guide explains the whole **Destinova** project in simple English so you can read any file quickly and explain it clearly during your presentation.

---

## 1. How the Whole Project Works (1 Picture)

```text
User clicks a button in React (frontend/)
        ↓
frontend/src/api.js  (attaches login token + sends HTTP request)
        ↓
backend/config/urls.py  (routes /api/... to the right Django app)
        ↓
backend/<app>/views.py  (checks permissions + runs business logic)
        ↓
backend/<app>/serializers.py  (validates input + formats JSON)
        ↓
backend/<app>/models.py  (reads/writes database tables in db.sqlite3)
        ↓
JSON response goes back → React updates the screen
```

---

## 2. Folder Map (What Lives Where)

### Backend (`backend/` — Python, Django, REST API)
| Folder / File | What it does |
| --- | --- |
| `config/urls.py` | Main switchboard connecting all `/api/...` routes, `/media/`, and the React app |
| `config/settings.py` | Database (`db.sqlite3`), password validators, CORS, media & static settings |
| `accounts/models.py` | `User` table (email, phone, role `user`/`admin`, verified, suspended) |
| `accounts/permissions.py` | `IsActiveMember` (logged-in & not suspended) and `IsAdminRole` (admin only) |
| `accounts/serializers.py` | `calculate_age()`, `validate_adult_dob()` (18+), `validate_strong_password()`, `RegisterSerializer`, `LoginSerializer`, `ChangePasswordSerializer` |
| `accounts/views.py` | Register, Login, Logout, Me, Change Password, Deactivate APIs |
| `profiles/models.py` | `Profile` (auto ID `DST-1001`, `age`, `completeness_score`), `ProfilePhoto`, `PartnerPreference` |
| `profiles/matching.py` | `compute_match_score()` — calculates 0–100% compatibility score |
| `profiles/serializers.py` | Validates uploaded images (≤5 MB, real JPG/PNG/WEBP) and hides private photos/contacts |
| `profiles/views.py` | View/edit own profile, preferences, upload/delete photos, view another member |
| `matchmaking/models.py` | `Interest`, `Shortlist`, `IgnoredProfile`, `Block`, `ProfileView`, `Conversation`, `Message`, `Notification`, `Report`, `ContactUnlock` |
| `matchmaking/views.py` | Dashboard, Discover filters, Interests, Chat (with `FREE_MESSAGE_LIMIT = 3`), Blocks, Reports, Contact Unlocks, Notifications |
| `core/models.py` | `MembershipPlan`, `Coupon`, `Subscription`, `Payment`, `SuccessStory` |
| `core/views.py` | Public landing stats, plans, stories, promo code check, and 2-step UPI payment (`initiate` → `confirm`) |
| `adminpanel/views.py` | Admin-only APIs: overview KPIs, user actions, approval queue, report resolution, payment verify/refund, coupons, stories CMS |

### Frontend (`frontend/src/` — React 19 + Vite)
| File / Folder | What it does |
| --- | --- |
| `main.jsx` | Starts the React app |
| `App.jsx` | Maps every browser URL (`/`, `/login`, `/dashboard`, `/admin`, etc.) to its page |
| `api.js` | Shared `fetch` wrapper (`api.get`, `api.post`, `api.patch`, `api.put`, `api.del`) |
| `context/AuthContext.jsx` | Shares logged-in `user`, `login`, `register`, `logout`, and toast popups everywhere |
| `components/` | Reusable pieces: `Navbar`, `Footer`, `ProfileCard`, `Avatar`, `Modal`, `InvoiceModal`, `PasswordRules`, `ProtectedRoute`, `ToastStack` |
| `pages/LandingPage.jsx` | Public homepage (hero, stats, features, success stories, plans) |
| `pages/AuthPages.jsx` | `LoginPage` and `RegisterPage` (10-digit phone, 18+ DOB, strong password checklist) |
| `pages/user/` | 9 member screens: Dashboard, Discover, Profile Detail, My Profile (6 tabs), Preferences, Interests, Messages, Notifications, Membership |
| `pages/admin/` | 7 admin files: Layout sidebar, Dashboard, Users, Approvals, Reports, Plans & Payments, Stories CMS |

---

## 3. Top 5 Core Flows (Easy to Explain in Viva / Presentation)

### Flow 1 — Register New Account (with Validation)
1. User fills `RegisterPage` in [AuthPages.jsx](frontend/src/pages/AuthPages.jsx).
2. Frontend checks **18+ DOB**, **10-digit phone**, and **strong password** (8–64 chars, upper, lower, digit, special char, no spaces) via [PasswordRules.jsx](frontend/src/components/PasswordRules.jsx).
3. `RegisterSerializer` in [serializers.py](backend/accounts/serializers.py) re-checks the exact same rules on the backend so nobody can bypass them.
4. Django creates `User`, `Profile` (`approval_status='pending'`), and default `PartnerPreference`, then returns a login token.

### Flow 2 — Login & Authorization
1. `LoginPage` calls `POST /api/auth/login/` with email/username + password.
2. `LoginSerializer` checks password, suspended status, and 18+ age (skipped for admin).
3. Token is saved in `localStorage` under `destinova_token` and sent on every API call as `Authorization: Token <key>`.
4. `ProtectedRoute.jsx` (frontend) and `IsActiveMember` / `IsAdminRole` (backend) stop regular users from opening Admin APIs.

### Flow 3 — Match Score (0–100%)
1. `compute_match_score()` in [matching.py](backend/profiles/matching.py) compares a candidate's profile with your `PartnerPreference`.
2. Points are awarded for Age (20), Height (10), Marital Status (15), Religion (15), Mother Tongue (10), City/Country (15/10), Diet (5), Income (10), and Education (10).
3. Score = `round((earned / possible) * 100)`.

### Flow 4 — 3 Free Messages Paywall
1. `FREE_MESSAGE_LIMIT = 3` in [views.py](backend/matchmaking/views.py).
2. `_chat_quota(user, conversation)` counts messages sent by that user in that chat.
3. On the 4th message, if the user has no active paid `Subscription`, Django returns HTTP **`402 Payment Required`**.
4. [MessagesPage.jsx](frontend/src/pages/user/MessagesPage.jsx) replaces the text box with an upgrade banner.

### Flow 5 — Direct UPI Payment & Admin Activation
1. User clicks a plan on [MembershipPage.jsx](frontend/src/pages/user/MembershipPage.jsx) → frontend calls `coupons/validate/` to preview price (Silver is ₹1.00 GST-inclusive).
2. Backend builds a free standard `upi://pay?...` link pointing directly to `8766668704@fam`.
3. After paying, user enters their UTR number → `payments/initiate/` + `payments/confirm/` saves the payment as **`awaiting_verification`**.
4. Admin opens **Admin → Plans & Payments**, checks the UTR, and clicks **Verify & Activate** → `AdminPaymentVerifyView` marks it `success`, generates `INV-...`, creates an active `Subscription`, and unlocks unlimited chat.

---

## 4. Quick Reading Tip

Every major `.py`, `.js`, and `.jsx` file now starts with a 1–3 line plain-English comment explaining its job, and longer view files are grouped with clear section headers (`# ---- ... ----`). If you ever want to check what an endpoint does, start at `backend/config/urls.py` and follow the arrow to `urls.py` → `views.py` → `serializers.py` → `models.py`.
