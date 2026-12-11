# Examly — Professional CBT Platform

A modern computer-based testing system with student & administrator roles.

## Features

- **Administrator account** with password (seeded on first start)
- **Create & publish exams** with multiple-choice questions
- **Activate / deactivate** exams so students only see live ones
- **Timed exam sessions** with question navigator and auto-submit
- **Results tracking** for students and full overview for admins
- **Secure password hashing** (bcrypt)
- Clean, professional UI

---

## Default Administrator Login

| Field    | Value      |
|----------|------------|
| Username | `admin`    |
| Password | `Admin@123`|

Use these credentials on the sign-in page. There is a **“Fill admin credentials”** button for convenience.

Students register normally (role = student). Only admins can create and manage exams.

---

## Quick start

### 1. Backend

```bash
cd cbt-exam/backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Backend runs at: http://127.0.0.1:8000  
API docs: http://127.0.0.1:8000/docs  

Uses **SQLite** (`examdb.db`) — no PostgreSQL setup required.

### 2. Frontend

```bash
cd cbt-exam/frontend
npm install
npm run dev
```

Open the URL shown (usually http://localhost:5173).

Optional: create `.env` from `.env.example` if the API is not on `127.0.0.1:8000`.

---

## How to use

1. Start backend, then frontend.
2. Sign in as **admin** / **Admin@123**.
3. Go to **Exam manager** → **Create exam**.
4. Add title, duration, questions, mark correct answers → **Publish exam for students**.
5. Under **Manage exams**, activate/deactivate or delete exams.
6. Students register, sign in, and take any **live** exam from Available exams.
7. Scores appear under **My results** (student) and **All results** (admin).

---

## Project structure

```
cbt-exam/
├── backend/
│   ├── main.py          # FastAPI routes
│   ├── models.py        # SQLAlchemy models
│   ├── database.py      # SQLite connection
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── pages/       # Login, Dashboard, Exam, Results, Admin
    │   ├── components/
    │   ├── api.js
    │   └── styles.css
    └── package.json
```
