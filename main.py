import os
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from jose import JWTError, jwt
from sqlalchemy.orm import Session

import auth
import models
import schemas
from database import SessionLocal, engine


models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Backend Assignment")
BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"
ADMIN_EMAILS = {
    email.strip().lower()
    for email in os.getenv("ADMIN_EMAILS", "admin@example.com").split(",")
    if email.strip()
}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if FRONTEND_DIR.exists():
    app.mount("/frontend", StaticFiles(directory=FRONTEND_DIR), name="frontend")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_user(authorization: str = Header(...), db: Session = Depends(get_db)):
    try:
        token = authorization.split(" ")[1]
        payload = jwt.decode(token, auth.SECRET_KEY, algorithms=["HS256"])
        user = db.query(models.User).filter(models.User.id == payload["id"]).first()
        if not user:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user
    except (IndexError, JWTError, KeyError):
        raise HTTPException(status_code=401, detail="Invalid token")


@app.get("/", include_in_schema=False)
def frontend():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.post("/api/v1/auth/register", status_code=status.HTTP_201_CREATED)
def register(u: schemas.UserCreate, db: Session = Depends(get_db)):
    clean_email = u.email.strip().lower()
    if db.query(models.User).filter(models.User.email == clean_email).first():
        raise HTTPException(400, "Email exists")

    user = models.User(
        name=u.name.strip(),
        email=clean_email,
        password=auth.hash_password(u.password),
        role="admin" if clean_email in ADMIN_EMAILS else "user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"msg": "created", "role": user.role}


@app.post("/api/v1/auth/login")
def login(u: schemas.UserLogin, db: Session = Depends(get_db)):
    clean_email = u.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == clean_email).first()
    if not user or not auth.verify_password(u.password, user.password):
        raise HTTPException(401, "Invalid creds")
    return {
        "token": auth.create_token({"id": user.id, "role": user.role}),
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
    }


@app.post("/api/v1/tasks", response_model=schemas.TaskOut, status_code=status.HTTP_201_CREATED)
def create(t: schemas.TaskCreate, user=Depends(get_user), db: Session = Depends(get_db)):
    task = models.Task(title=t.title.strip(), description=t.description.strip(), owner_id=user.id)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@app.get("/api/v1/tasks", response_model=list[schemas.TaskOut])
def get_tasks(user=Depends(get_user), db: Session = Depends(get_db)):
    if user.role == "admin":
        return db.query(models.Task).all()
    return db.query(models.Task).filter(models.Task.owner_id == user.id).all()


@app.put("/api/v1/tasks/{id}", response_model=schemas.TaskOut)
def update(id: int, t: schemas.TaskUpdate, user=Depends(get_user), db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == id).first()
    if not task:
        raise HTTPException(404, "not found")
    if user.role != "admin" and task.owner_id != user.id:
        raise HTTPException(403, "forbidden")

    task.title = t.title.strip()
    task.description = t.description.strip()
    task.status = t.status
    db.commit()
    db.refresh(task)
    return task


@app.delete("/api/v1/tasks/{id}")
def delete(id: int, user=Depends(get_user), db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == id).first()
    if not task:
        raise HTTPException(404, "not found")
    if user.role != "admin" and task.owner_id != user.id:
        raise HTTPException(403, "forbidden")

    db.delete(task)
    db.commit()
    return {"msg": "deleted"}
