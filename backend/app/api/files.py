import io
import re
import zipfile
from typing import Annotated
from urllib.parse import quote, unquote

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import StoredFile, User
from app.schemas.files import StoredFileSummary

router = APIRouter(prefix="/api/files", tags=["files"])
MAX_FILE_SIZE = 5 * 1024 * 1024
FILE_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def _matches_allowed_file_signature(filename: str, content: bytes) -> bool:
    extension = "." + filename.rsplit(".", 1)[-1].casefold() if "." in filename else ""
    if extension == ".pdf":
        return content.startswith(b"%PDF-")
    if extension in {".png"}:
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if extension in {".jpg", ".jpeg"}:
        return content.startswith(b"\xFF\xD8\xFF")
    if extension == ".docx":
        if not content.startswith(b"PK\x03\x04"):
            return False
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                names = set(archive.namelist())
                return "[Content_Types].xml" in names and "word/document.xml" in names
        except (zipfile.BadZipFile, OSError, ValueError):
            return False
    if extension == ".txt":
        if b"\x00" in content:
            return False
        try:
            content.decode("utf-8")
            return True
        except UnicodeDecodeError:
            return False
    return False


@router.get("", response_model=list[StoredFileSummary])
def list_files(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 100,
) -> list[StoredFile]:
    return db.scalars(
        select(StoredFile)
        .where(StoredFile.user_id == current_user.id)
        .order_by(StoredFile.created_at.desc())
        .limit(limit)
    ).all()


@router.post("", response_model=StoredFileSummary, status_code=status.HTTP_201_CREATED)
async def upload_file(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    x_file_name: Annotated[str | None, Header()] = None,
) -> StoredFile:
    filename = unquote(x_file_name or "").replace("\\", "/").split("/")[-1].strip()
    if not filename or len(filename) > 255 or any(ord(character) < 32 for character in filename):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Enter a valid file name")

    extension = "." + filename.rsplit(".", 1)[-1].casefold() if "." in filename else ""
    content_type = FILE_TYPES.get(extension)
    if content_type is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a PDF, DOCX, TXT, PNG, or JPEG file",
        )

    chunks = []
    size_bytes = 0
    async for chunk in request.stream():
        size_bytes += len(chunk)
        if size_bytes > MAX_FILE_SIZE:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Files must be 5 MB or smaller")
        chunks.append(chunk)
    if not size_bytes:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="The selected file is empty")

    file_bytes = b"".join(chunks)
    if not _matches_allowed_file_signature(filename, file_bytes):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="The uploaded file content does not match the selected file type.",
        )

    stored_file = StoredFile(
        user_id=current_user.id,
        filename=filename,
        content_type=content_type,
        size_bytes=size_bytes,
        content=file_bytes,
    )
    db.add(stored_file)
    try:
        db.commit()
        db.refresh(stored_file)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to store this file right now.",
        ) from None
    return stored_file


@router.get("/{file_id}/download")
def download_file(
    file_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    stored_file = db.scalar(
        select(StoredFile).where(StoredFile.id == file_id, StoredFile.user_id == current_user.id)
    )
    if stored_file is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    fallback_name = re.sub(r"[^A-Za-z0-9._-]", "_", stored_file.filename) or "download"
    disposition = f"attachment; filename=\"{fallback_name}\"; filename*=UTF-8''{quote(stored_file.filename)}"
    return Response(
        content=stored_file.content,
        media_type="application/octet-stream",
        headers={"Content-Disposition": disposition, "X-Content-Type-Options": "nosniff"},
    )


@router.delete("/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_file(
    file_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    stored_file = db.scalar(
        select(StoredFile).where(StoredFile.id == file_id, StoredFile.user_id == current_user.id)
    )
    if stored_file is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    db.delete(stored_file)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete this file right now.",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)