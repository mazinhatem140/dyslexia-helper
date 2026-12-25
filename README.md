# Dyslexia Helper

**An accessible, AI-assisted reading web app for people with dyslexia.**

A bilingual (Arabic 🇸🇦 & English 🇬🇧), web-based reading assistant with synchronized word-by-word text-to-speech, customizable comfort settings, PDF & photo OCR scanning, optional user accounts, library management, and AI helpers. Built for accessibility, privacy, and ease of use.

> **Disclaimer:** Dyslexia Helper is **not** a medical or diagnostic tool. It's designed to help with reading comfort and comprehension, not to diagnose or treat dyslexia.

---

## 🌟 Features

### Core Reading Tools
- 📄 **Text Input** — Paste text directly, upload `.txt` files
- 📕 **PDF Reading** — Upload and read PDF files with OCR
- 📸 **Photo Scanning** — Capture text from images (photos, screenshots)
- 🔄 **Bilingual Support** — Full Arabic (RTL) and English (LTR) support with auto-detection
- 🎵 **Text-to-Speech** — Device-based speech synthesis with word-by-word highlighting
- 🎨 **Customizable Display** — Font size, font family, colors, line spacing, letter spacing

### User Experience
- 👥 **Guest Mode** — No account needed. Everything stays in your browser
- 🔐 **Private Accounts** — Optional login with SQLite persistence
- 📚 **Personal Library** — Save and organize reading materials
- 📊 **Activity Tracking** — Track reading time and progress
- 🌙 **Light/Dark Mode** — Comfortable reading at any time

### AI Features
- 🤖 **Smart Helpers** — Optional AI-powered reading assistance
- 💬 **Bilingual AI** — Arabic and English conversation
- 🔒 **Privacy-First** — Works without API keys; optional advanced features with your own keys

---

## 🚀 Quick Start

### Option 1: One-Click Launch (Windows)
```powershell
.\start.ps1
```
Then open **http://127.0.0.1:8001**

### Option 2: Docker (Recommended for Deployment)
```bash
docker-compose up --build
```
Open **http://localhost:8001**

### Option 3: Manual Setup

**Backend:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

**Frontend (separate terminal):**
```powershell
cd frontend
npm run dev
```
Open **http://localhost:5174**

---

## 📁 Project Structure

```
dyslexia-helper/
├── backend/              # FastAPI REST API
│   ├── app/
│   │   ├── api/         # API routes (health, text analysis, TTS, AI, auth, library, stats)
│   │   ├── services/    # Business logic (OCR, TTS, AI integration)
│   │   ├── config.py    # Configuration management
│   │   ├── errors.py    # Error handling
│   │   └── main.py      # FastAPI app factory
│   ├── tests/           # Pytest test suite
│   ├── data/            # SQLite database (auto-created)
│   ├── requirements.txt  # Python dependencies
│   └── .env.example     # Environment template
│
├── frontend/            # React + TypeScript + Vite
│   ├── src/
│   │   ├── components/  # Reusable UI components
│   │   ├── hooks/       # Custom React hooks
│   │   ├── pages/       # Page components (Home, Reader, Review, etc.)
│   │   ├── lib/         # Utilities (API, storage, etc.)
│   │   ├── i18n/        # Internationalization (Arabic/English)
│   │   ├── App.tsx      # Root component
│   │   └── main.tsx     # Entry point
│   ├── package.json
│   └── vite.config.ts
│
├── Dockerfile           # Multi-stage Docker build
├── docker-compose.yml   # Docker Compose configuration
├── start.ps1            # Windows startup script
├── start.bat            # Windows batch startup
└── README.md           # This file
```

---

## 🛠 Development

### Prerequisites
- **Node.js 20+** (frontend)
- **Python 3.11+** (backend)
- **Git**

### Setup Development Environment

**Backend:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

**Frontend:**
```powershell
cd frontend
npm install
```

### Running Tests

**Backend:**
```powershell
cd backend
pytest -v
```

**Frontend:**
```powershell
cd frontend
npm run test
npm run typecheck
```

### Code Quality

**Type Checking:**
```powershell
cd frontend
npm run typecheck
```

**Production Build:**
```powershell
cd frontend
npm run build
```

---

## 🔧 Configuration

### Environment Variables

Create `backend/.env` based on `backend/.env.example`:

```env
# App configuration
APP_NAME=Dyslexia Helper
APP_VERSION=1.0.0
APP_ENV=development
LOG_LEVEL=info

# CORS (for development)
CORS_ORIGINS=["http://localhost:5174", "http://localhost:8001"]

# Optional API keys (for advanced features)
OPENAI_API_KEY=your_key_here
ANTHROPIC_API_KEY=your_key_here
```

---

## 📦 Deployment

### Docker Deployment
```bash
docker-compose up -d
```

The app will be available at **http://localhost:8001**

**Production environment:**
```bash
docker-compose -f docker-compose.yml up -d
```

### Traditional Deployment

1. **Build Frontend:**
   ```bash
   cd frontend
   npm install
   npm run build
   ```

2. **Install Backend:**
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

3. **Run Server:**
   ```bash
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8001
   ```

### Environment Setup
- Set `APP_ENV=production`
- Configure `CORS_ORIGINS` for your domain
- Use a production ASGI server like Gunicorn:
  ```bash
  gunicorn -w 4 -k uvicorn.workers.UvicornWorker app.main:app
  ```

---

## 📡 API Reference

### Health Check
```
GET /api/v1/health
```

### Text Analysis
```
POST /api/v1/text/analyze
Body: { text: string, language: 'en' | 'ar' | 'auto' }
```

### Text-to-Speech
```
POST /api/v1/tts
Body: { text: string, language: 'en' | 'ar' }
```

### AI Features
```
POST /api/v1/ai/chat
POST /api/v1/ai/assist
```

### Authentication
```
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/logout
```

### Library Management
```
GET /api/v1/library
POST /api/v1/library
GET /api/v1/library/{id}
DELETE /api/v1/library/{id}
```

---

## 🔐 Security

- ✅ CORS protection (configured by environment)
- ✅ No sensitive data in browser storage by default
- ✅ Optional user authentication with password hashing
- ✅ Guest mode isolation
- ✅ Input validation and sanitization

For production deployments:
- Use HTTPS
- Set appropriate CORS origins
- Configure environment variables securely
- Use a reverse proxy (nginx, Cloudflare)
- Enable security headers (Content-Security-Policy, X-Frame-Options)
- Regularly update dependencies

---

## 🤝 Contributing

We welcome contributions! Please:

1. **Fork the repository**
2. **Create a feature branch:** `git checkout -b feature/amazing-feature`
3. **Make your changes** and test them
4. **Commit with clear messages:** `git commit -m "Add amazing feature"`
5. **Push to your branch:** `git push origin feature/amazing-feature`
6. **Open a Pull Request**

### Development Workflow
1. Keep commits focused and descriptive
2. Test before pushing
3. Update documentation if needed
4. Follow the existing code style

---

## 📋 Roadmap

- [ ] Progressive Web App (PWA) support
- [ ] Offline mode enhancement
- [ ] Mobile app (React Native)
- [ ] Advanced dyslexia-specific fonts
- [ ] Integration with educational platforms
- [ ] Accessibility audit and WCAG AA compliance
- [ ] Multi-language support (French, Spanish, etc.)
- [ ] Voice command input

---

## 📄 License

This project is provided as-is for educational and accessibility purposes.

---

## 🙏 Acknowledgments

Built with:
- **React 19** — UI framework
- **FastAPI** — Backend framework
- **Tesseract.js** — OCR engine
- **PDF.js** — PDF rendering
- **TTS Engine** — Text-to-speech

---

## 📞 Support

For issues, feature requests, or questions:
- 📧 Open an issue on GitHub
- 💬 Check existing discussions
- 📖 Read the documentation

---

## 🛡 Code of Conduct

We're committed to providing a welcoming and inclusive environment. Please be respectful and kind to all contributors.

---

**Made with ❤️ for accessibility and reading comfort.**
