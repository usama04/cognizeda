from sqlalchemy import String, DateTime, Text, JSON, Boolean, Float, Integer
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from datetime import datetime
from typing import Optional
import uuid

from db.database import Base


class Footprint(Base):
    __tablename__ = "footprints"
    
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Footprint identification
    footprint_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    
    # Library reference
    library_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    
    # Footprint data (KiCad footprint format)
    footprint_data: Mapped[dict] = mapped_column(JSON, nullable=False)
    
    # 3D model reference
    model_3d_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Footprint properties
    properties: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=dict)
    
    # Physical dimensions (in mm)
    width: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    height: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    
    # Pad count
    pad_count: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Tags for searching
    tags: Mapped[Optional[list]] = mapped_column(JSON, nullable=True, default=list)
    
    # Footprint type: 'smd', 'through_hole', 'edge_connector', etc.
    footprint_type: Mapped[str] = mapped_column(String(50), default='smd')
    
    # Package type: 'QFP', 'SOIC', 'BGA', etc.
    package_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    # Status
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now()) 