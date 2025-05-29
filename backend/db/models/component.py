from sqlalchemy import String, DateTime, Text, JSON, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from datetime import datetime
from typing import Optional
import uuid

from db.database import Base


class Component(Base):
    __tablename__ = "components"
    
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Component identification
    symbol_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    reference_prefix: Mapped[str] = mapped_column(String(10), nullable=False)  # R, C, U, etc.
    
    # Library reference
    library_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    
    # Component data (KiCad symbol format as text)
    symbol_data: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Component properties
    properties: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=dict)
    
    # Datasheet and documentation
    datasheet_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    manufacturer: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    manufacturer_part_number: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Tags for searching
    tags: Mapped[Optional[list]] = mapped_column(JSON, nullable=True, default=list)
    
    # Component type: 'basic', 'ic', 'connector', 'power', etc.
    component_type: Mapped[str] = mapped_column(String(50), default='basic')
    
    # Status
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now()) 