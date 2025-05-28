from sqlalchemy import String, DateTime, Text, JSON
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from datetime import datetime
from typing import Optional
import uuid

from db.database import Base


class Project(Base):
    __tablename__ = "projects"
    
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Project metadata - stores various settings and configurations
    project_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=dict)
    
    # Project type: 'schematic', 'pcb', or 'project' (containing both)
    project_type: Mapped[str] = mapped_column(String(50), default='project')
    
    # S3 paths for project files
    s3_project_folder: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Version tracking
    version: Mapped[int] = mapped_column(default=1)
    
    # Status: 'active', 'archived', 'deleted'
    status: Mapped[str] = mapped_column(String(50), default='active') 