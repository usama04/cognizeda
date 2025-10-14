import os
from pydantic import Field
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

load_dotenv()

class Settings():
    env = os.getenv("ENV", "dev")
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "5050"))
    timeout = int(os.getenv("TIMEOUT", "30"))
    debug = os.getenv("DEBUG", "false").lower() in ("true", "1")
    log_level = "debug" if debug else "info"
    pg_db_url = os.getenv("PG_DEV_URL")
    pg_migrations_url = os.getenv("PG_MIGRATIONS_URL")
    postgres_db_max_pool_size = int(os.getenv("POSTGRES_DB_MAX_POOL_SIZE"))
    postgres_db_max_overflow = int(os.getenv("POSTGRES_DB_MAX_OVERFLOW"))
    db_ssl_context = {"ssl": True, "sslmode": "require"}
    aws_s3_access_key = os.getenv("AWS_S3_ACCESS_KEY")
    aws_s3_secret_key = os.getenv("AWS_S3_SECRET_KEY")
    aws_s3_bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
    aws_s3_region = os.getenv("AWS_S3_REGION")
    # Public base URL for serving widgets/resources (e.g., your ngrok URL)
    public_base_url = os.getenv("PUBLIC_BASE_URL", "")
    
settings = Settings()