import boto3
from botocore.exceptions import ClientError
import aiofiles
import asyncio
from typing import Optional, List, BinaryIO
from settings import settings
import logging
import os
from pathlib import Path

logger = logging.getLogger(__name__)


class S3FileHandler:
    """
    S3 File Handler for EasyEDA Clone
    Handles storage of KiCad files, rendered images, and other project assets
    """
    
    def __init__(self, project_id: Optional[str] = None):
        """
        Initialize S3 client
        Args:
            project_id: Optional project ID for organizing files by project
        """
        self.client = boto3.client(
            's3',
            aws_access_key_id=settings.aws_s3_access_key,
            aws_secret_access_key=settings.aws_s3_secret_key,
            region_name=settings.aws_s3_region
        )
        self.project_id = project_id
        self.bucket_name = settings.aws_s3_bucket_name

    def _get_s3_key(self, file_path: str, file_type: str = "files") -> str:
        """
        Generate S3 key with proper folder structure
        Structure: projects/{project_id}/{file_type}/{file_path}
        """
        if self.project_id:
            return f"projects/{self.project_id}/{file_type}/{file_path}"
        return f"global/{file_type}/{file_path}"

    async def upload_file(self, file_name: str, file_content: bytes, file_type: str = "files") -> str:
        """
        Upload file to S3
        Args:
            file_name: Name of the file
            file_content: File content as bytes
            file_type: Type of file (schematics, pcbs, renders, etc.)
        Returns:
            S3 key of uploaded file
        """
        async with aiofiles.tempfile.NamedTemporaryFile(delete=False) as temp_file:
            await temp_file.write(file_content)
            temp_file_path = temp_file.name
        
        try:
            s3_key = self._get_s3_key(file_name, file_type)
            await asyncio.to_thread(
                self.client.upload_file, 
                temp_file_path, 
                self.bucket_name, 
                s3_key
            )
            logger.info(f"Uploaded file {file_name} to S3: {s3_key}")
            return s3_key
        except ClientError as e:
            logger.error(f"Error uploading file {file_name}: {e}")
            raise
        finally:
            # Clean up temp file
            os.unlink(temp_file_path)

    async def upload_file_object(self, file_name: str, file_obj: BinaryIO, file_type: str = "files") -> str:
        """
        Upload file from file object to S3
        """
        try:
            s3_key = self._get_s3_key(file_name, file_type)
            await asyncio.to_thread(
                self.client.upload_fileobj,
                file_obj,
                self.bucket_name,
                s3_key
            )
            logger.info(f"Uploaded file object {file_name} to S3: {s3_key}")
            return s3_key
        except ClientError as e:
            logger.error(f"Error uploading file object {file_name}: {e}")
            raise

    async def download_file(self, s3_key: str, local_path: Optional[str] = None) -> str:
        """
        Download file from S3
        Args:
            s3_key: S3 key of the file
            local_path: Optional local path to save file
        Returns:
            Path to downloaded file
        """
        if not local_path:
            local_path = f"/tmp/{Path(s3_key).name}"
        
        try:
            await asyncio.to_thread(
                self.client.download_file,
                self.bucket_name,
                s3_key,
                local_path
            )
            logger.info(f"Downloaded file from S3: {s3_key} to {local_path}")
            return local_path
        except ClientError as e:
            logger.error(f"Error downloading file {s3_key}: {e}")
            raise

    async def get_file_content(self, s3_key: str) -> bytes:
        """
        Get file content directly from S3
        """
        try:
            response = await asyncio.to_thread(
                self.client.get_object,
                Bucket=self.bucket_name,
                Key=s3_key
            )
            content = await asyncio.to_thread(response['Body'].read)
            logger.info(f"Retrieved content for file: {s3_key}")
            return content
        except ClientError as e:
            logger.error(f"Error getting file content {s3_key}: {e}")
            raise

    async def delete_file(self, s3_key: str) -> None:
        """
        Delete file from S3
        """
        try:
            await asyncio.to_thread(
                self.client.delete_object,
                Bucket=self.bucket_name,
                Key=s3_key
            )
            logger.info(f"Deleted file from S3: {s3_key}")
        except ClientError as e:
            logger.error(f"Error deleting file {s3_key}: {e}")
            raise

    async def list_files(self, prefix: Optional[str] = None, file_type: Optional[str] = None) -> List[dict]:
        """
        List files in S3
        Args:
            prefix: Optional prefix to filter files
            file_type: Optional file type to filter
        Returns:
            List of file metadata
        """
        try:
            if not prefix and self.project_id:
                prefix = f"projects/{self.project_id}/"
                if file_type:
                    prefix += f"{file_type}/"
            
            paginator = self.client.get_paginator('list_objects_v2')
            pages = paginator.paginate(
                Bucket=self.bucket_name,
                Prefix=prefix or ""
            )
            
            files = []
            async for page in asyncio.to_thread(lambda: pages):
                for obj in page.get('Contents', []):
                    files.append({
                        'key': obj['Key'],
                        'size': obj['Size'],
                        'last_modified': obj['LastModified'],
                        'etag': obj['ETag']
                    })
            
            logger.info(f"Listed {len(files)} files with prefix: {prefix}")
            return files
        except ClientError as e:
            logger.error(f"Error listing files: {e}")
            raise

    async def get_presigned_url(self, s3_key: str, expiration: int = 3600) -> str:
        """
        Generate presigned URL for file access
        Args:
            s3_key: S3 key of the file
            expiration: URL expiration time in seconds
        Returns:
            Presigned URL
        """
        try:
            url = await asyncio.to_thread(
                self.client.generate_presigned_url,
                'get_object',
                Params={'Bucket': self.bucket_name, 'Key': s3_key},
                ExpiresIn=expiration
            )
            logger.info(f"Generated presigned URL for: {s3_key}")
            return url
        except ClientError as e:
            logger.error(f"Error generating presigned URL for {s3_key}: {e}")
            raise

    async def copy_file(self, source_key: str, dest_key: str) -> None:
        """
        Copy file within S3
        """
        try:
            copy_source = {'Bucket': self.bucket_name, 'Key': source_key}
            await asyncio.to_thread(
                self.client.copy_object,
                CopySource=copy_source,
                Bucket=self.bucket_name,
                Key=dest_key
            )
            logger.info(f"Copied file from {source_key} to {dest_key}")
        except ClientError as e:
            logger.error(f"Error copying file from {source_key} to {dest_key}: {e}")
            raise

    async def file_exists(self, s3_key: str) -> bool:
        """
        Check if file exists in S3
        """
        try:
            await asyncio.to_thread(
                self.client.head_object,
                Bucket=self.bucket_name,
                Key=s3_key
            )
            return True
        except ClientError as e:
            if e.response['Error']['Code'] == '404':
                return False
            logger.error(f"Error checking file existence {s3_key}: {e}")
            raise