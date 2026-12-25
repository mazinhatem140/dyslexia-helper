"""File upload and text extraction endpoints."""

import io
from fastapi import APIRouter, File, UploadFile, HTTPException, Form
from fastapi.responses import JSONResponse

try:
    import PyPDF2
except ImportError:
    PyPDF2 = None

try:
    from docx import Document
except ImportError:
    Document = None

try:
    import pytesseract
    from PIL import Image
except ImportError:
    pytesseract = None
    Image = None

router = APIRouter(prefix="/files", tags=["files"])


@router.post("/extract-text")
async def extract_text(
    file: UploadFile = File(...),
    language: str = Form(default="en"),
):
    """Extract text from uploaded file (PDF, Word, Image, or Text)."""

    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    try:
        content = await file.read()
        text = ""

        # PDF extraction
        if file.content_type == "application/pdf":
            if PyPDF2 is None:
                raise HTTPException(
                    status_code=400,
                    detail="PDF support not installed"
                )
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
            for page in pdf_reader.pages:
                text += page.extract_text() + "\n"

        # Word document extraction
        elif file.content_type in [
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/msword"
        ]:
            if Document is None:
                raise HTTPException(
                    status_code=400,
                    detail="Word document support not installed"
                )
            doc = Document(io.BytesIO(content))
            for paragraph in doc.paragraphs:
                if paragraph.text.strip():
                    text += paragraph.text + "\n"

        # Plain text
        elif file.content_type == "text/plain":
            text = content.decode("utf-8", errors="ignore")

        # Image OCR (if pytesseract is available)
        elif file.content_type in ["image/png", "image/jpeg"]:
            if pytesseract is None or Image is None:
                raise HTTPException(
                    status_code=400,
                    detail="Image OCR support not installed"
                )
            img = Image.open(io.BytesIO(content))
            # Use Tesseract with language support
            lang_map = {"ar": "ara", "en": "eng"}
            tesseract_lang = lang_map.get(language, "eng")
            text = pytesseract.image_to_string(img, lang=tesseract_lang)

        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {file.content_type}"
            )

        # Clean up text
        text = text.strip()
        if not text:
            raise HTTPException(
                status_code=400,
                detail="Could not extract text from file. File may be empty or corrupted."
            )

        return JSONResponse({
            "text": text,
            "filename": file.filename,
            "language": language,
            "character_count": len(text),
            "word_count": len(text.split()),
        })

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error processing file: {str(e)}"
        )
