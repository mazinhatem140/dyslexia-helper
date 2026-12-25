# Quick Start Guide

**Dyslexia Helper** - A bilingual, AI-assisted reading app for people with dyslexia.

## ⚡ 30-Second Start

```powershell
.\start.ps1
```

Then open **http://127.0.0.1:8001**

---

## 🎯 Key Features

✅ **Text-to-Speech** — Synchronized word-by-word reading  
✅ **OCR** — PDF & photo scanning (English + Arabic)  
✅ **Bilingual** — Arabic (RTL) & English (LTR)  
✅ **Guest Mode** — No account needed, nothing stored  
✅ **Customizable** — Font, colors, spacing, all adjustable  
✅ **Private** — Runs locally by default  

---

## 📱 Main Pages

| Page | Purpose |
|------|---------|
| **Home** | Input text, PDFs, or photos |
| **Reader** | Read with TTS and customization |
| **Review** | Check comprehension |
| **Library** | Save and organize readings |
| **Activity** | Track reading progress |
| **Account** | Login (optional) |

---

## 🛠 Development

### Backend
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload
```

### Frontend
```powershell
cd frontend
npm run dev
# Open http://localhost:5174
```

### Tests
```powershell
# Backend
cd backend && pytest -v

# Frontend
cd frontend && npm run test
```

---

## 🐳 Docker

```bash
docker-compose up -d
# App at http://localhost:8001
```

---

## 📚 Documentation

| File | Purpose |
|------|---------|
| [README.md](README.md) | Full feature overview |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Dev environment setup |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Production deployment |

---

## 🔧 Configuration

Create `backend/.env`:

```env
APP_ENV=development
LOG_LEVEL=debug
CORS_ORIGINS=["http://localhost:5174", "http://localhost:8001"]
```

---

## 🆘 Troubleshooting

**Port 8001 in use?**
```bash
lsof -i :8001  # Find process
kill -9 <PID>  # Kill it
```

**Database issues?**
```bash
rm backend/data/dyslexia_helper.db  # Reset (will recreate)
```

**Frontend not updating?**
```bash
cd frontend
rm -rf node_modules
npm install
```

---

## 🚀 Deployment

```bash
docker-compose up -d
```

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for full instructions.

---

## 📞 Need Help?

- Check [DEVELOPMENT.md](DEVELOPMENT.md) for detailed setup
- Review [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines
- Read [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for deployment
- Open an issue on GitHub

---

**Happy reading! 📖**
