from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "mysql+pymysql://root:password@localhost:3306/chamdieulenh"
    SECRET_KEY: str = "your-super-secret-key-change-in-production-at-least-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    DATA_DIR: str = "./data"
    RUNTIME_MODE: str = "dev"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
