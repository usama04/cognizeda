from typing import Optional
from services.storage.s3_file_handler import S3FileHandler

class BaseKiCadService:
    """
    Base service for KiCad operations with S3 handling.
    """
    def __init__(self, project_id: Optional[str] = None):
        self.project_id = project_id
        self.s3_handler = S3FileHandler(project_id) 