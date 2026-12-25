from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    cors_origins: list[str] = ["http://localhost:3000"]
    jwt_secret_key: str = Field(min_length=32)
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    cookie_secure: bool = True
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = Field(default="gemma3:1b", min_length=1, max_length=120)
    ollama_timeout_seconds: int = Field(default=45, ge=1, le=120)


settings = Settings()
