import { useState } from "react";
import { useReadingSettings } from "../hooks/useReadingSettings";
import "../styles/file-upload.css";

interface FileUploadHandlerProps {
  onTextExtracted: (text: string, filename: string) => void;
  onError?: (error: string) => void;
}

export function FileUploadHandler({ onTextExtracted, onError }: FileUploadHandlerProps) {
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const { settings } = useReadingSettings();

  const handleFile = async (file: File) => {
    if (!file) return;

    const supportedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "text/plain",
      "image/png",
      "image/jpeg",
    ];

    if (!supportedTypes.includes(file.type)) {
      onError?.(`Unsupported file type: ${file.type}`);
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("language", settings.language || "en");

      const response = await fetch("/api/v1/files/extract-text", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Failed to process file: ${response.statusText}`);
      }

      const data = await response.json();
      onTextExtracted(data.text, file.name);
    } catch (error) {
      onError?.(error instanceof Error ? error.message : "Unknown error processing file");
    } finally {
      setLoading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      handleFile(files[0]);
    }
  };

  return (
    <div className="file-upload-handler">
      <div
        className={`drop-zone ${dragActive ? "active" : ""} ${loading ? "loading" : ""}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Processing file...</p>
          </div>
        ) : (
          <>
            <div className="upload-icon">📄</div>
            <h3>Upload Document</h3>
            <p>Drag and drop your file here, or click to browse</p>
            <div className="supported-formats">
              <small>Supported: PDF, Word (.docx, .doc), Text (.txt), Images (PNG, JPG)</small>
            </div>
            <input
              type="file"
              onChange={(e) => e.target.files && handleFile(e.target.files[0])}
              accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg"
              disabled={loading}
              className="file-input"
            />
          </>
        )}
      </div>

      <div className="upload-tips">
        <h4>Tips for Best Results:</h4>
        <ul>
          <li>Upload clear, legible documents</li>
          <li>Use the customization panel to adjust display settings</li>
          <li>Try different font families to find what works best</li>
          <li>Adjust spacing for optimal readability</li>
          <li>Use the highlighting feature to focus on specific text</li>
        </ul>
      </div>
    </div>
  );
}
