from sqlalchemy import String, DateTime, Text, JSON, Integer
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from datetime import datetime
from typing import Optional
import uuid

from db.database import Base


class Schematic(Base):
    __tablename__ = "schematics"
    
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Reference to project (not enforced at DB level)
    project_id: Mapped[str] = mapped_column(String, nullable=False, index=True)
    
    # S3 path to the .kicad_sch file
    s3_file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Cached schematic data for quick access
    cached_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    # Sheet information
    sheet_number: Mapped[int] = mapped_column(Integer, default=1)
    parent_sheet_id: Mapped[Optional[str]] = mapped_column(String, nullable=True, index=True)
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Version tracking
    version: Mapped[int] = mapped_column(default=1)
    
    # Schematic properties
    page_size: Mapped[str] = mapped_column(String(50), default='A4')
    orientation: Mapped[str] = mapped_column(String(20), default='landscape') 