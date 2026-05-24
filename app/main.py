from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import auth, barem, candidates, evidence, sessions

app = FastAPI(
    title="Chấm Điều Lệnh API",
    description="Hệ thống chấm điểm tự động các động tác điều lệnh quân sự",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:80", "http://localhost:4200", "http://localhost"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(candidates.router)
app.include_router(barem.router)
app.include_router(sessions.router)
app.include_router(evidence.router)


@app.get("/health", tags=["health"])
def health_check():
    return {"status": "ok", "service": "chamdieulenh-api"}
