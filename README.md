# InAmigos Foundation — NGO Awareness Web App

A full-stack awareness and engagement platform for **InAmigos Foundation** — a Section 8 registered NGO (Chhattisgarh, India) working on education, women's empowerment, animal welfare, and environmental sustainability.

---

## 🚀 Quick Start (Run in 3 Steps)

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Server
```bash
npm start
```

### 3. Open in Browser
| Page | URL |
|---|---|
| 🌐 Main Website | http://localhost:3000 |
| 🛠️ Admin Panel | http://localhost:3000/admin |
| 📡 API | http://localhost:3000/api/stats |

---

## 📁 Project Structure

```
inamigos/
├── server.js       — Express backend (API routes + static serving)
├── database.js     — SQLite setup, tables, seed data, query helpers
├── index.html      — Full NGO awareness website (frontend)
├── admin.html      — Admin dashboard (new — completed)
├── app.js          — Frontend JavaScript (API integration)
├── styles.css      — Complete design system (dark + light theme)
├── package.json    — Dependencies
└── inamigos.db     — SQLite database (auto-created on first run)
```

---

## ✅ Features

### Frontend (index.html)
- Hero section with trust badges (NITI Aayog, 80G, 12A)
- About section with animated live impact counters
- 6 Project cards (Seva, Bachpanshala, Jeev, Udaan, Prakriti, Vikas)
- Project detail modals with likes & community comments
- Interactive Donation Impact Calculator with slider
- Filterable gallery with lightbox
- Volunteer registration form (real backend submission)
- Newsletter subscription
- Dark / Light theme toggle
- Fully responsive (mobile-first)

### Backend API (server.js)
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/volunteer | Submit volunteer application |
| POST | /api/donate | Register donation interest |
| POST | /api/newsletter | Subscribe to newsletter |
| POST | /api/like | Toggle project like |
| GET | /api/likes | Get all project likes |
| POST | /api/comment | Post a project comment |
| GET | /api/comments/:id | Get comments for project |
| GET | /api/stats | Live impact statistics |
| POST | /api/contact | Submit contact message |
| GET | /api/admin/all | Admin: full data dump |

### Admin Dashboard (admin.html)
- KPI cards: volunteers, donations, subscribers, comments, likes, messages
- Live impact stats (meals, children, animals, women)
- Analytics charts (bar charts by project)
- Searchable/filterable data tables
- CSV export for all data types
- Auto-refresh every 60 seconds
- Mobile responsive sidebar

---

## 🔗 Social Media
- Instagram: https://instagram.com/inamigos
- LinkedIn: https://www.linkedin.com/company/inamigos-foundation
- Twitter: https://twitter.com/InamigosF
- YouTube: https://youtube.com/@inamigosfoundation4296
- Facebook: https://www.facebook.com/109800320841732

---

## 🛠️ Tech Stack
- **Backend**: Node.js + Express.js
- **Database**: SQLite (via better-sqlite3) — zero setup required
- **Frontend**: Vanilla HTML/CSS/JavaScript
- **Design**: Custom CSS design system (dark/light themes, glassmorphism)
- **Icons**: Font Awesome 6
- **Fonts**: Google Fonts (Outfit + Inter)

---

## 📝 Notes
- SQLite database (`inamigos.db`) is auto-created on first run with seed data
- No environment variables required — runs out of the box
- All API routes are same-origin (no CORS issues)
- IP-based hashing used for like deduplication (privacy-safe)
