# Backend Assignment

REST API with JWT authentication, role-based access, task CRUD, Swagger docs, Postman collection, and a browser-ready frontend dashboard.

## Stack
- FastAPI
- SQLAlchemy
- PostgreSQL-ready database configuration via `DATABASE_URL`
- Vanilla JS frontend served by FastAPI

## Features
- User registration and login with hashed passwords
- JWT-protected task APIs
- Role-based access for `user` and `admin`
- API versioning under `/api/v1`
- Input validation with Pydantic
- Swagger docs at `/docs`
- Postman collection in `postman_collection.json`
- Simple frontend UI at `/`

## Setup
1. Install dependencies:
   `pip install -r requirements.txt`
2. Optional but recommended: set environment variables.
   `set DATABASE_URL=postgresql://postgres:password@localhost:5432/backend_assignment`
   `set SECRET_KEY=replace-this-in-production`
   `set ADMIN_EMAILS=admin@example.com`
3. Run the app:
   `uvicorn main:app --reload`
4. Open:
   `http://localhost:8000/`

## Default Notes
- If `DATABASE_URL` is not set, the project falls back to local SQLite for quick testing.
- Any email listed in `ADMIN_EMAILS` is registered with the `admin` role.
- The frontend calls the same FastAPI origin, so it works without separate frontend hosting.

## API Summary
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/tasks`
- `GET /api/v1/tasks`
- `PUT /api/v1/tasks/{id}`
- `DELETE /api/v1/tasks/{id}`

## Frontend Demo Flow
1. Register a user from the home page.
2. Log in to receive a JWT-backed session.
3. Create, edit, refresh, and delete tasks from the protected dashboard.

## Scalability Note
- Keep authentication, task management, and future modules separated by domain routers/services as the project grows.
- Move from single-instance app hosting to load-balanced API replicas with PostgreSQL as the shared data store.
- Add Redis for token blacklisting, hot-read caching, rate limiting, and background job coordination.
- Add centralized logging, metrics, and Docker-based deployment for production readiness.
