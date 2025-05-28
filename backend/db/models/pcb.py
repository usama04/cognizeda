from sqlalchemy import String, DateTime, Text, JSON, Float, Integer
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from datetime import datetime
from typing import Optional
import uuid

from db.database import Base


class PCB(Base):
    __tablename__ = "pcbs"
    
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Reference to project (not enforced at DB level)
    project_id: Mapped[str] = mapped_column(String, nullable=False, index=True)
    
    # S3 path to the .kicad_pcb file
    s3_file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # S3 path to rendered preview image
    s3_preview_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Cached PCB data for quick access
    cached_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    # Board dimensions (in mm)
    width: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    height: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    
    # Layer count
    layer_count: Mapped[int] = mapped_column(Integer, default=2)
    
    # Design rules
    design_rules: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=dict)
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Version tracking
    version: Mapped[int] = mapped_column(default=1)
    
    # PCB properties
    thickness: Mapped[float] = mapped_column(Float, default=1.6)  # in mm
    finish: Mapped[str] = mapped_column(String(50), default='HASL')
    copper_weight: Mapped[float] = mapped_column(Float, default=1.0)  # in oz 