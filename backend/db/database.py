from fastapi import Depends
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from contextlib import asynccontextmanager
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from sqlalchemy.ext.declarative import declarative_base
from settings import settings
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Use create_async_engine to create an asynchronous engine
engine = create_async_engine(
    settings.pg_db_url, 
    echo=settings.debug,
    pool_size=settings.postgres_db_max_pool_size,
    max_overflow=settings.postgres_db_max_overflow,
    pool_timeout=settings.timeout,
    pool_pre_ping=True,
    pool_recycle=3600
)

async def db_log_pool_status():
    pool = engine.pool
    print(f"Pool Status - Checked out: {pool.checkedout()}, Available: {pool.checkedin()}, Overflow: {pool.overflow()}, Checked in: {pool.checkedin()}")
    logger.info(f"Pool Status - Checked out: {pool.checkedout()}, Available: {pool.checkedin()}, Overflow: {pool.overflow()}, Checked in: {pool.checkedin()}")

class Base(DeclarativeBase):
    pass

AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False, autoflush=True)

# Function to drop all tables asynchronously
async def drop_tables():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

async def create_tables():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

class DBSessionManager:
    def __init__(self, auto_commit=False, auto_rollback=False):
        self.auto_commit = auto_commit
        self.auto_rollback = auto_rollback

    @asynccontextmanager
    async def get_db(self):
        async with AsyncSessionLocal() as session:
            try:
                yield session
                if self.auto_commit:
                    await session.commit()
            except Exception:
                if self.auto_rollback:
                    await session.rollback()
                raise
            finally:
                await session.close()
                
# Create instances for different environments
dev_db_manager = DBSessionManager(auto_commit=True, auto_rollback=True)
prod_db_manager = DBSessionManager(auto_commit=False, auto_rollback=False)

# Use in FastAPI dependencies
async def get_db(db_manager: DBSessionManager = Depends(lambda: dev_db_manager if settings.debug else prod_db_manager)):
    async with db_manager.get_db() as session:
        yield session
