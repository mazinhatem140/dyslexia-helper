# Development Guide

This guide covers everything you need to develop Dyslexia Helper locally.

## 🔧 System Requirements

- **Node.js:** 20.x or higher
- **Python:** 3.11 or higher
- **Git:** Latest version
- **RAM:** 2GB minimum
- **Disk Space:** 500MB

## 📦 Installation

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/dyslexia-helper.git
cd dyslexia-helper
```

### 2. Backend Setup

```powershell
# Navigate to backend
cd backend

# Create virtual environment
python -m venv .venv

# Activate virtual environment (Windows)
.\.venv\Scripts\Activate.ps1

# Or on Mac/Linux
source .venv/bin/activate

# Install dependencies
pip install -r requirements-dev.txt

# Copy environment template
cp .env.example .env
```

### 3. Frontend Setup

```powershell
# Navigate to frontend
cd frontend

# Install dependencies
npm install
```

## 🚀 Running the Application

### Quick Start (All-in-One)
```powershell
.\start.ps1
```
Then open http://127.0.0.1:8001

### Development Mode (Separate Processes)

**Terminal 1 - Backend:**
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

**Terminal 2 - Frontend:**
```powershell
cd frontend
npm run dev
```

Frontend will be at http://localhost:5174
Backend API at http://127.0.0.1:8001/api

## 📝 Development Workflow

### Creating a Feature

1. **Create a branch:**
   ```bash
   git checkout -b feature/my-awesome-feature
   ```

2. **Make changes** in backend/ and/or frontend/

3. **Test your changes:**
   ```bash
   # Backend
   cd backend
   pytest -v
   
   # Frontend
   cd frontend
   npm run test
   npm run typecheck
   ```

4. **Build to verify:**
   ```bash
   cd frontend
   npm run build
   ```

5. **Commit with clear message:**
   ```bash
   git commit -m "Add feature: description"
   ```

6. **Push and create PR:**
   ```bash
   git push origin feature/my-awesome-feature
   ```

### Project Structure

```
dyslexia-helper/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/           # API route handlers
│   │   │       ├── health.py
│   │   │       ├── text.py
│   │   │       ├── tts.py
│   │   │       ├── ai.py
│   │   │       ├── auth.py
│   │   │       ├── library.py
│   │   │       └── stats.py
│   │   ├── services/         # Business logic
│   │   │   ├── text_service.py
│   │   │   ├── tts_service.py
│   │   │   ├── ocr_service.py
│   │   │   └── ai_service.py
│   │   ├── config.py         # Configuration
│   │   ├── dependencies.py   # Dependency injection
│   │   ├── errors.py         # Error handling
│   │   └── main.py           # App factory
│   ├── tests/
│   │   ├── test_api/
│   │   ├── test_services/
│   │   └── conftest.py
│   ├── data/                 # SQLite database
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable components
│   │   │   ├── Reader/
│   │   │   ├── FileUpload/
│   │   │   ├── Settings/
│   │   │   └── ...
│   │   ├── pages/            # Page components
│   │   │   ├── Home.tsx
│   │   │   ├── Reader.tsx
│   │   │   ├── Library.tsx
│   │   │   └── ...
│   │   ├── hooks/            # Custom hooks
│   │   │   ├── useTTS.ts
│   │   │   ├── useSettings.ts
│   │   │   └── ...
│   │   ├── lib/              # Utilities
│   │   │   ├── api.ts
│   │   │   ├── storage.ts
│   │   │   └── ...
│   │   ├── i18n/             # Translations
│   │   │   ├── en.json
│   │   │   └── ar.json
│   │   ├── styles.css
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── public/               # Static assets
│   ├── package.json
│   └── vite.config.ts
│
├── .github/
│   └── workflows/            # GitHub Actions
├── Dockerfile
├── docker-compose.yml
├── .gitignore
├── README.md
├── CONTRIBUTING.md
└── DEVELOPMENT.md
```

## 🧪 Testing

### Backend Tests

```bash
cd backend

# Run all tests
pytest -v

# Run specific test file
pytest tests/test_tts.py -v

# Run with coverage
pytest --cov=app

# Run specific test
pytest tests/test_tts.py::test_tts_english -v

# Watch mode (requires pytest-watch)
ptw
```

### Frontend Tests

```bash
cd frontend

# Run all tests
npm run test

# Run with watch mode
npm run test -- --watch

# Run with coverage
npm run test -- --coverage

# Run specific test file
npm run test -- Reader.test.tsx
```

## 🔍 Code Quality

### Linting and Type Checking

**Backend:**
```bash
cd backend

# Type checking
mypy app --ignore-missing-imports

# Style checking
flake8 app --max-line-length=100

# Automatic formatting (if installed)
black app
autopep8 --in-place app
```

**Frontend:**
```bash
cd frontend

# Type checking
npm run typecheck

# ESLint (if configured)
npm run lint

# Format code
npm run format
```

### Pre-commit Hooks

Install pre-commit to run checks automatically:

```bash
pip install pre-commit
pre-commit install
```

Create `.pre-commit-config.yaml` in root:
```yaml
repos:
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v4.5.0
    hooks:
      - id: trailing-whitespace
      - id: end-of-file-fixer
      - id: check-yaml
      - id: check-json
  - repo: https://github.com/psf/black
    rev: 23.12.1
    hooks:
      - id: black
        language_version: python3.11
```

## 🐛 Debugging

### Backend Debugging

**Using VS Code:**
1. Install Python extension
2. Create `.vscode/launch.json`:
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "FastAPI",
      "type": "python",
      "request": "launch",
      "module": "uvicorn",
      "args": ["app.main:app", "--reload"],
      "jinja": true,
      "cwd": "${workspaceFolder}/backend"
    }
  ]
}
```

### Frontend Debugging

1. Chrome DevTools (F12)
2. VS Code Debugger:
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "chrome",
      "request": "launch",
      "name": "Launch Chrome",
      "url": "http://localhost:5174",
      "webRoot": "${workspaceFolder}/frontend/src"
    }
  ]
}
```

## 📚 Database

SQLite database is auto-created in `backend/data/dyslexia_helper.db`

To inspect:
```bash
# Using sqlite3
sqlite3 backend/data/dyslexia_helper.db

# Common commands
.tables          # List tables
.schema table    # Show table schema
SELECT * FROM table_name;
```

## 🌍 Environment Variables

Create `backend/.env`:
```env
APP_NAME=Dyslexia Helper
APP_VERSION=1.0.0
APP_ENV=development
LOG_LEVEL=debug
CORS_ORIGINS=["http://localhost:5174", "http://localhost:8001", "http://127.0.0.1:8001"]

# Optional API keys
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```

## 📱 Responsive Testing

Frontend dev server includes mobile emulation.

**VS Code Extension:** Use "Open in Default Browser" or test at different viewport sizes in DevTools.

## 🚢 Building for Production

```bash
# Build frontend
cd frontend
npm run build

# Build backend (no build step, just install)
cd backend
pip install -r requirements.txt

# Run with production server
python -m uvicorn app.main:app --host 0.0.0.0 --port 8001
```

## 📋 Common Tasks

### Reset Database
```bash
rm backend/data/dyslexia_helper.db
# It will be recreated on next run
```

### Clear Dependencies
```bash
# Backend
cd backend
rm -r .venv
rm -r __pycache__

# Frontend
cd frontend
rm -r node_modules
rm package-lock.json
```

### Restart Services
```powershell
# Kill processes
Get-Process python | Stop-Process
Get-Process node | Stop-Process

# Or just run start.ps1 again
.\start.ps1
```

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed contribution guidelines.

## 📞 Getting Help

- Check GitHub Issues
- Read the README
- Look at similar code
- Ask in Pull Request

## 🎓 Learning Resources

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [React Documentation](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Web Accessibility (WCAG)](https://www.w3.org/WAI/)

---

**Happy developing! 🚀**
