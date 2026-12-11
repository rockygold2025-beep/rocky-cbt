from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from database import SessionLocal, engine, Base
import models
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
import bcrypt
import hashlib
import random

Base.metadata.create_all(bind=engine)
app = FastAPI(title="Examly CBT", version="4.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def hash_password(password: str) -> str:
    digest = hashlib.sha256(password.encode("utf-8")).hexdigest().encode("utf-8")
    return bcrypt.hashpw(digest, bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        digest = hashlib.sha256(plain.encode("utf-8")).hexdigest().encode("utf-8")
        return bcrypt.checkpw(digest, hashed.encode("utf-8"))
    except Exception:
        return False


def get_setting(db: Session, key: str, default: str = "true") -> str:
    row = db.query(models.SiteSetting).filter(models.SiteSetting.key == key).first()
    return row.value if row else default


def set_setting(db: Session, key: str, value: str):
    row = db.query(models.SiteSetting).filter(models.SiteSetting.key == key).first()
    if row:
        row.value = value
    else:
        db.add(models.SiteSetting(key=key, value=value))
    db.commit()


def seed(db: Session):
    if not db.query(models.User).filter(models.User.role == "admin").first():
        db.add(models.User(username="admin", password=hash_password("Admin@123"), role="admin"))
        db.commit()
        print("Default admin ready")
    if not db.query(models.SiteSetting).filter(models.SiteSetting.key == "site_enabled").first():
        set_setting(db, "site_enabled", "true")


@app.on_event("startup")
def on_startup():
    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()


def require_admin(user_id: int, db: Session):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user or user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user


def site_must_be_on(db: Session):
    if get_setting(db, "site_enabled", "true") != "true":
        raise HTTPException(status_code=503, detail="The assessment portal is currently offline. Please try again later.")


# ---- schemas ----
class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6)
    role: str = "student"
    admin_secret: Optional[str] = None

class UserLogin(BaseModel):
    username: str
    password: str

class QuestionCreate(BaseModel):
    question_text: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str

class QuestionUpdate(BaseModel):
    id: Optional[int] = None
    question_text: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str

class ExamCreate(BaseModel):
    title: str
    description: Optional[str] = None
    duration_minutes: int = Field(..., ge=1, le=600)
    questions: List[QuestionCreate]
    is_active: bool = True
    shuffle_questions: bool = False
    shuffle_options: bool = False

class ExamUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    duration_minutes: Optional[int] = None
    is_active: Optional[bool] = None
    shuffle_questions: Optional[bool] = None
    shuffle_options: Optional[bool] = None
    questions: Optional[List[QuestionUpdate]] = None

class AnswerSubmit(BaseModel):
    question_id: int
    selected_option: str

class ExamSubmit(BaseModel):
    exam_id: int
    user_id: int
    answers: List[AnswerSubmit]

class ExamToggle(BaseModel):
    is_active: bool

class SiteToggle(BaseModel):
    enabled: bool

class ShuffleFlags(BaseModel):
    shuffle_questions: bool
    shuffle_options: bool


@app.get("/")
def home(db: Session = Depends(get_db)):
    return {
        "message": "Examly CBT Backend",
        "version": "4.0",
        "site_enabled": get_setting(db, "site_enabled") == "true",
    }


@app.get("/site-status")
def site_status(db: Session = Depends(get_db)):
    return {"enabled": get_setting(db, "site_enabled") == "true"}
@app.post("/register")
def register(user: UserCreate, db: Session = Depends(get_db)):
    site_must_be_on(db)
    if db.query(models.User).filter(models.User.username == user.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    role = "student"
    if user.role == "admin":
        if user.admin_secret != "ExamlyAdminSecret2026":
            raise HTTPException(status_code=403, detail="Invalid administrator registration")
        role = "admin"
    u = models.User(username=user.username.strip(), password=hash_password(user.password), role=role)
    db.add(u)
    db.commit()
    db.refresh(u)
    return {"message": "User created", "user_id": u.id, "username": u.username, "role": u.role}


@app.post("/login")
def login(user: UserLogin, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    ok = db_user and verify_password(user.password, db_user.password)
    if not ok and db_user and db_user.password == user.password:
        db_user.password = hash_password(user.password)
        ok = True
    if not ok:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    if db_user.role != "admin":
        site_must_be_on(db)
    db_user.last_login = datetime.utcnow()
    db.commit()
    return {"message": "Login successful", "user_id": db_user.id, "username": db_user.username, "role": db_user.role}


@app.post("/exams")
def create_exam(exam: ExamCreate, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    if not exam.questions:
        raise HTTPException(status_code=400, detail="Add at least one question")
    e = models.Exam(
        title=exam.title.strip(),
        description=(exam.description or "").strip() or None,
        duration_minutes=exam.duration_minutes,
        is_active=exam.is_active,
        shuffle_questions=exam.shuffle_questions,
        shuffle_options=exam.shuffle_options,
        created_by=user_id,
    )
    db.add(e)
    db.commit()
    db.refresh(e)
    for q in exam.questions:
        c = q.correct_option.upper().strip()
        if c not in "ABCD":
            raise HTTPException(status_code=400, detail="Correct option must be A–D")
        db.add(models.Question(
            exam_id=e.id, question_text=q.question_text.strip(),
            option_a=q.option_a.strip(), option_b=q.option_b.strip(),
            option_c=q.option_c.strip(), option_d=q.option_d.strip(), correct_option=c,
        ))
    db.commit()
    return {"message": "Exam published", "exam_id": e.id}


@app.put("/exams/{exam_id}")
def update_exam(exam_id: int, body: ExamUpdate, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    e = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    if body.title is not None:
        e.title = body.title.strip()
    if body.description is not None:
        e.description = body.description.strip() or None
    if body.duration_minutes is not None:
        e.duration_minutes = body.duration_minutes
    if body.is_active is not None:
        e.is_active = body.is_active
    if body.shuffle_questions is not None:
        e.shuffle_questions = body.shuffle_questions
    if body.shuffle_options is not None:
        e.shuffle_options = body.shuffle_options
    if body.questions is not None:
        db.query(models.Question).filter(models.Question.exam_id == exam_id).delete()
        for q in body.questions:
            c = q.correct_option.upper().strip()
            if c not in "ABCD":
                raise HTTPException(status_code=400, detail="Correct option must be A–D")
            db.add(models.Question(
                exam_id=exam_id, question_text=q.question_text.strip(),
                option_a=q.option_a.strip(), option_b=q.option_b.strip(),
                option_c=q.option_c.strip(), option_d=q.option_d.strip(), correct_option=c,
            ))
    db.commit()
    return {"message": "Exam updated", "exam_id": exam_id}


@app.patch("/exams/{exam_id}/shuffle")
def set_shuffle(exam_id: int, body: ShuffleFlags, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    e = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    e.shuffle_questions = body.shuffle_questions
    e.shuffle_options = body.shuffle_options
    db.commit()
    return {"message": "Shuffle settings saved", "shuffle_questions": e.shuffle_questions, "shuffle_options": e.shuffle_options}


@app.get("/exams")
def get_exams(active_only: bool = True, db: Session = Depends(get_db)):
    q = db.query(models.Exam)
    if active_only:
        q = q.filter(models.Exam.is_active == True)
    exams = q.order_by(models.Exam.created_at.desc()).all()
    out = []
    for e in exams:
        out.append({
            "id": e.id, "title": e.title, "description": e.description,
            "duration_minutes": e.duration_minutes, "is_active": e.is_active,
            "shuffle_questions": e.shuffle_questions, "shuffle_options": e.shuffle_options,
            "question_count": db.query(models.Question).filter(models.Question.exam_id == e.id).count(),
            "created_at": e.created_at.isoformat() if e.created_at else None,
        })
    return out


@app.get("/exams/{exam_id}/admin")
def get_exam_admin(exam_id: int, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    e = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    qs = db.query(models.Question).filter(models.Question.exam_id == exam_id).all()
    return {
        "id": e.id, "title": e.title, "description": e.description,
        "duration_minutes": e.duration_minutes, "is_active": e.is_active,
        "shuffle_questions": e.shuffle_questions, "shuffle_options": e.shuffle_options,
        "questions": [{
            "id": q.id, "question_text": q.question_text,
            "option_a": q.option_a, "option_b": q.option_b,
            "option_c": q.option_c, "option_d": q.option_d,
            "correct_option": q.correct_option,
        } for q in qs],
    }
@app.get("/exams/{exam_id}")
def get_exam(exam_id: int, user_id: int = Query(None), db: Session = Depends(get_db)):
    site_must_be_on(db)
    e = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    if not e.is_active:
        raise HTTPException(status_code=403, detail="This exam is not available")
    if user_id:
        u = db.query(models.User).filter(models.User.id == user_id).first()
        if u and u.role == "admin":
            raise HTTPException(status_code=403, detail="Administrators cannot take exams")
    qs = list(db.query(models.Question).filter(models.Question.exam_id == exam_id).all())
    items = []
    for q in qs:
        if e.shuffle_options and user_id:
            opts = [("A", q.option_a), ("B", q.option_b), ("C", q.option_c), ("D", q.option_d)]
            rng = random.Random(user_id * 10007 + q.id)
            rng.shuffle(opts)
            items.append({
                "id": q.id,
                "question_text": q.question_text,
                "option_a": opts[0][1],
                "option_b": opts[1][1],
                "option_c": opts[2][1],
                "option_d": opts[3][1],
            })
        else:
            items.append({
                "id": q.id,
                "question_text": q.question_text,
                "option_a": q.option_a,
                "option_b": q.option_b,
                "option_c": q.option_c,
                "option_d": q.option_d,
            })
    if e.shuffle_questions and user_id:
        rng = random.Random(user_id * 7919 + exam_id)
        rng.shuffle(items)
    return {
        "id": e.id,
        "title": e.title,
        "description": e.description,
        "duration_minutes": e.duration_minutes,
        "shuffle_questions": e.shuffle_questions,
        "shuffle_options": e.shuffle_options,
        "questions": items,
    }


@app.post("/sessions/start")
def start_session(exam_id: int = Query(...), user_id: int = Query(...), db: Session = Depends(get_db)):
    site_must_be_on(db)
    u = db.query(models.User).filter(models.User.id == user_id).first()
    if not u or u.role == "admin":
        raise HTTPException(status_code=403, detail="Only students can start exams")
    for s in db.query(models.ExamSession).filter(models.ExamSession.user_id == user_id, models.ExamSession.is_active == True):
        s.is_active = False
    sess = models.ExamSession(user_id=user_id, exam_id=exam_id, is_active=True)
    db.add(sess)
    db.commit()
    return {"message": "Session started", "session_id": sess.id}


@app.patch("/exams/{exam_id}/toggle")
def toggle_exam(exam_id: int, body: ExamToggle, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    e = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    e.is_active = body.is_active
    db.commit()
    return {"message": "Updated", "is_active": e.is_active}


@app.delete("/exams/{exam_id}")
def delete_exam(exam_id: int, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    e = db.query(models.Exam).filter(models.Exam.id == exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    db.delete(e)
    db.commit()
    return {"message": "Exam deleted"}


@app.post("/submit")
def submit_exam(submission: ExamSubmit, db: Session = Depends(get_db)):
    e = db.query(models.Exam).filter(models.Exam.id == submission.exam_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Exam not found")
    questions = db.query(models.Question).filter(models.Question.exam_id == submission.exam_id).all()
    answer_map = {a.question_id: a.selected_option.upper().strip() for a in submission.answers}
    score = 0
    total = len(questions)
    rows = []
    for q in questions:
        selected = answer_map.get(q.id)
        is_correct = False
        original_selected = selected
        if selected:
            if e.shuffle_options:
                opts = [("A", q.option_a), ("B", q.option_b), ("C", q.option_c), ("D", q.option_d)]
                rng = random.Random(submission.user_id * 10007 + q.id)
                rng.shuffle(opts)
                display_to_original = {chr(65 + i): opts[i][0] for i in range(4)}
                original_selected = display_to_original.get(selected, selected)
            is_correct = original_selected == q.correct_option.upper()
            if is_correct:
                score += 1
        rows.append(models.ResultAnswer(
            question_id=q.id, question_text=q.question_text,
            option_a=q.option_a, option_b=q.option_b, option_c=q.option_c, option_d=q.option_d,
            correct_option=q.correct_option.upper(),
            selected_option=original_selected if selected else None,
            is_correct=is_correct,
        ))
    percentage = round((score / total) * 100) if total else 0
    result = models.Result(user_id=submission.user_id, exam_id=submission.exam_id, score=score, total_questions=total, percentage=percentage)
    db.add(result)
    db.flush()
    for r in rows:
        r.result_id = result.id
        db.add(r)
    for s in db.query(models.ExamSession).filter(models.ExamSession.user_id == submission.user_id, models.ExamSession.is_active == True):
        s.is_active = False
    db.commit()
    db.refresh(result)
    return {"message": "Submitted", "score": score, "total": total, "percentage": percentage, "result_id": result.id}
def _detail(result, db, include_user=False):
    exam = db.query(models.Exam).filter(models.Exam.id == result.exam_id).first()
    user = db.query(models.User).filter(models.User.id == result.user_id).first() if include_user else None
    answers = db.query(models.ResultAnswer).filter(models.ResultAnswer.result_id == result.id).order_by(models.ResultAnswer.id).all()
    review = [{
        "question_id": a.question_id, "question_text": a.question_text,
        "option_a": a.option_a, "option_b": a.option_b, "option_c": a.option_c, "option_d": a.option_d,
        "correct_option": a.correct_option, "selected_option": a.selected_option,
        "is_correct": a.is_correct,
        "status": "correct" if a.is_correct else ("unanswered" if not a.selected_option else "wrong"),
    } for a in answers]
    data = {
        "id": result.id, "exam_id": result.exam_id,
        "exam_title": exam.title if exam else f"Exam #{result.exam_id}",
        "score": result.score, "total_questions": result.total_questions,
        "percentage": result.percentage or 0,
        "submitted_at": result.submitted_at.isoformat() if result.submitted_at else None,
        "answers": review,
        "passed_count": sum(1 for a in answers if a.is_correct),
        "failed_count": sum(1 for a in answers if not a.is_correct and a.selected_option),
        "unanswered_count": sum(1 for a in answers if not a.selected_option),
    }
    if include_user:
        data["username"] = user.username if user else "Unknown"
        data["user_id"] = result.user_id
    return data


@app.get("/results/{user_id}")
def get_results(user_id: int, db: Session = Depends(get_db)):
    results = db.query(models.Result).filter(models.Result.user_id == user_id).order_by(models.Result.submitted_at.desc()).all()
    out = []
    for r in results:
        exam = db.query(models.Exam).filter(models.Exam.id == r.exam_id).first()
        out.append({
            "id": r.id, "exam_id": r.exam_id,
            "exam_title": exam.title if exam else f"Exam #{r.exam_id}",
            "score": r.score, "total_questions": r.total_questions,
            "percentage": r.percentage or 0,
            "submitted_at": r.submitted_at.isoformat() if r.submitted_at else None,
        })
    return out


@app.get("/results/detail/{result_id}")
def get_result_detail(result_id: int, user_id: int = Query(...), db: Session = Depends(get_db)):
    result = db.query(models.Result).filter(models.Result.id == result_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")
    requester = db.query(models.User).filter(models.User.id == user_id).first()
    if not requester:
        raise HTTPException(status_code=401, detail="Invalid user")
    if requester.role != "admin" and result.user_id != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return _detail(result, db, include_user=(requester.role == "admin"))


@app.get("/admin/results")
def admin_results(user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    results = db.query(models.Result).order_by(models.Result.submitted_at.desc()).limit(300).all()
    out = []
    for r in results:
        user = db.query(models.User).filter(models.User.id == r.user_id).first()
        exam = db.query(models.Exam).filter(models.Exam.id == r.exam_id).first()
        out.append({
            "id": r.id, "username": user.username if user else "Unknown", "user_id": r.user_id,
            "exam_title": exam.title if exam else f"Exam #{r.exam_id}",
            "score": r.score, "total_questions": r.total_questions,
            "percentage": r.percentage or 0,
            "submitted_at": r.submitted_at.isoformat() if r.submitted_at else None,
        })
    return out


@app.get("/admin/stats")
def admin_stats(user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    return {
        "total_exams": db.query(models.Exam).count(),
        "active_exams": db.query(models.Exam).filter(models.Exam.is_active == True).count(),
        "total_students": db.query(models.User).filter(models.User.role == "student").count(),
        "total_attempts": db.query(models.Result).count(),
        "live_writers": db.query(models.ExamSession).filter(models.ExamSession.is_active == True).count(),
        "site_enabled": get_setting(db, "site_enabled") == "true",
    }


@app.get("/admin/users")
def admin_users(user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    users = db.query(models.User).order_by(models.User.created_at.desc()).all()
    return [{
        "id": u.id, "username": u.username, "role": u.role,
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "last_login": u.last_login.isoformat() if u.last_login else None,
    } for u in users]


@app.delete("/admin/users/{target_id}")
def delete_user(target_id: int, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    if target_id == user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    u = db.query(models.User).filter(models.User.id == target_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    if u.role == "admin":
        raise HTTPException(status_code=400, detail="Cannot delete administrator accounts")
    db.query(models.ExamSession).filter(models.ExamSession.user_id == target_id).delete()
    results = db.query(models.Result).filter(models.Result.user_id == target_id).all()
    for r in results:
        db.delete(r)
    db.delete(u)
    db.commit()
    return {"message": "User deleted"}


@app.get("/admin/live-sessions")
def live_sessions(user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    sessions = db.query(models.ExamSession).filter(models.ExamSession.is_active == True).all()
    out = []
    for s in sessions:
        user = db.query(models.User).filter(models.User.id == s.user_id).first()
        exam = db.query(models.Exam).filter(models.Exam.id == s.exam_id).first()
        out.append({
            "id": s.id,
            "username": user.username if user else "Unknown",
            "user_id": s.user_id,
            "exam_title": exam.title if exam else f"Exam #{s.exam_id}",
            "exam_id": s.exam_id,
            "started_at": s.started_at.isoformat() if s.started_at else None,
        })
    return out


@app.patch("/admin/site")
def toggle_site(body: SiteToggle, user_id: int = Query(...), db: Session = Depends(get_db)):
    require_admin(user_id, db)
    set_setting(db, "site_enabled", "true" if body.enabled else "false")
    return {"message": "Site status updated", "enabled": body.enabled}