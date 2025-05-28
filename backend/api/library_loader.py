from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from pydantic import BaseModel
import zipfile
import tempfile
import os

from db.database import get_db
from services.kicad import LibraryLoader

router = APIRouter(prefix="/library-loader", tags=["library-loader"])


# Pydantic models
class LoadResponse(BaseModel):
    status: str
    message: str
    loaded_count: Optional[int] = None
    errors: Optional[List[str]] = None


@router.post("/upload-symbol-library", response_model=LoadResponse)
async def upload_symbol_library(
    file: UploadFile = File(...),
    library_name: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """Upload a KiCad symbol library file"""
    if not file.filename.endswith('.kicad_sym'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a .kicad_sym file"
        )
    
    try:
        # Read file content
        content = await file.read()
        
        # Use filename as library name if not provided
        if not library_name:
            library_name = file.filename.replace('.kicad_sym', '')
        
        # Initialize library loader
        loader = LibraryLoader(db)
        
        # Load the library
        count = await loader.load_symbol_library_from_content(content, library_name)
        
        await db.commit()
        
        return LoadResponse(
            status="success",
            message=f"Successfully loaded {count} symbols from {library_name}",
            loaded_count=count
        )
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error loading symbol library: {str(e)}"
        )


@router.post("/upload-footprint", response_model=LoadResponse)
async def upload_footprint(
    library_name: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    """Upload a KiCad footprint file"""
    if not file.filename.endswith('.kicad_mod'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a .kicad_mod file"
        )
    
    try:
        # Read file content
        content = await file.read()
        
        # Get footprint name from filename
        footprint_name = file.filename.replace('.kicad_mod', '')
        
        # Initialize library loader
        loader = LibraryLoader(db)
        
        # Load the footprint
        success = await loader.load_footprint_from_content(content, footprint_name, library_name)
        
        await db.commit()
        
        if success:
            return LoadResponse(
                status="success",
                message=f"Successfully loaded footprint {footprint_name}",
                loaded_count=1
            )
        else:
            return LoadResponse(
                status="error",
                message=f"Failed to load footprint {footprint_name}",
                loaded_count=0
            )
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error loading footprint: {str(e)}"
        )


@router.post("/upload-bulk", response_model=LoadResponse)
async def upload_bulk_libraries(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    """Upload a ZIP file containing multiple KiCad libraries"""
    if not file.filename.endswith('.zip'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a .zip file"
        )
    
    try:
        # Read file content
        content = await file.read()
        
        # Initialize library loader
        loader = LibraryLoader(db)
        
        symbols_loaded = 0
        footprints_loaded = 0
        errors = []
        
        # Extract and process ZIP file
        with tempfile.TemporaryDirectory() as temp_dir:
            zip_path = os.path.join(temp_dir, "upload.zip")
            
            # Write ZIP content to temp file
            with open(zip_path, 'wb') as f:
                f.write(content)
            
            # Extract ZIP
            with zipfile.ZipFile(zip_path, 'r') as zip_ref:
                zip_ref.extractall(temp_dir)
            
            # Process all files in the extracted directory
            for root, dirs, files in os.walk(temp_dir):
                # Process symbol libraries
                for file in files:
                    if file.endswith('.kicad_sym'):
                        try:
                            file_path = os.path.join(root, file)
                            with open(file_path, 'rb') as f:
                                file_content = f.read()
                            library_name = file.replace('.kicad_sym', '')
                            count = await loader.load_symbol_library_from_content(file_content, library_name)
                            symbols_loaded += count
                        except Exception as e:
                            errors.append(f"Error loading {file}: {str(e)}")
                    
                    elif file.endswith('.kicad_mod'):
                        try:
                            file_path = os.path.join(root, file)
                            with open(file_path, 'rb') as f:
                                file_content = f.read()
                            footprint_name = file.replace('.kicad_mod', '')
                            # Use parent directory name as library name
                            library_name = os.path.basename(root)
                            if library_name.endswith('.pretty'):
                                library_name = library_name[:-7]  # Remove .pretty suffix
                            success = await loader.load_footprint_from_content(file_content, footprint_name, library_name)
                            if success:
                                footprints_loaded += 1
                        except Exception as e:
                            errors.append(f"Error loading {file}: {str(e)}")
        
        await db.commit()
        
        total_loaded = symbols_loaded + footprints_loaded
        message = f"Loaded {symbols_loaded} symbols and {footprints_loaded} footprints"
        
        return LoadResponse(
            status="success" if total_loaded > 0 else "warning",
            message=message,
            loaded_count=total_loaded,
            errors=errors if errors else None
        )
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error processing ZIP file: {str(e)}"
        )


@router.get("/status", response_model=dict)
async def get_library_status(
    db: AsyncSession = Depends(get_db)
):
    """Get current library statistics"""
    from db.ops import ComponentOps, FootprintOps
    
    component_count = await ComponentOps.count(db)
    footprint_count = await FootprintOps.count(db)
    component_libs = await ComponentOps.get_libraries(db)
    footprint_libs = await FootprintOps.get_libraries(db)
    
    return {
        "components": {
            "total": component_count,
            "libraries": len(component_libs),
            "library_names": component_libs
        },
        "footprints": {
            "total": footprint_count,
            "libraries": len(footprint_libs),
            "library_names": footprint_libs
        }
    } 