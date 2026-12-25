# Contributing to Dyslexia Helper

Thank you for your interest in contributing! We welcome contributions from everyone.

## 🎯 Code of Conduct

Be respectful, inclusive, and kind to all contributors. We're building a tool to help people with dyslexia — let's make the community as welcoming as the app.

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- Python 3.11+
- Git
- A code editor (VS Code recommended)

### Setup Development Environment

1. **Fork and clone:**
   ```bash
   git clone https://github.com/yourusername/dyslexia-helper.git
   cd dyslexia-helper
   ```

2. **Backend setup:**
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements-dev.txt
   ```

3. **Frontend setup:**
   ```powershell
   cd frontend
   npm install
   ```

## 📝 Development Workflow

### 1. Create a Feature Branch
```bash
git checkout -b feature/your-feature-name
# or for fixes:
git checkout -b fix/bug-description
```

### 2. Make Your Changes

**For Backend Changes:**
- Keep changes in `backend/app/` for core functionality
- Add tests in `backend/tests/`
- Update type hints
- Follow PEP 8 style guide

**For Frontend Changes:**
- Keep components in `src/components/`
- Keep pages in `src/pages/`
- Use TypeScript
- Write clear component props
- Add tests for critical features

### 3. Test Your Changes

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
npm run build
```

### 4. Commit Your Changes

Write clear, descriptive commit messages:
```bash
git commit -m "Add feature: descriptive message"
# Good examples:
# "Add dyslexia-friendly font options"
# "Fix text-to-speech sync issue"
# "Improve Arabic RTL text handling"
```

### 5. Push and Create a Pull Request

```bash
git push origin feature/your-feature-name
```

Then open a PR on GitHub with:
- Clear title
- Description of changes
- Why this change is needed
- Any testing you did

## 🔧 Development Commands

### Backend Development
```powershell
cd backend

# Run with auto-reload
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload

# Run tests
pytest -v

# Run specific test file
pytest tests/test_tts.py -v
```

### Frontend Development
```powershell
cd frontend

# Dev server
npm run dev

# Tests
npm run test
npm run typecheck

# Build
npm run build
```

### Both Together
```powershell
.\start.ps1
```

## 🎨 Code Style

### Python (Backend)
- Use type hints
- Follow PEP 8
- Max line length: 100 characters
- Use meaningful variable names
- Add docstrings for public functions

Example:
```python
def analyze_text(text: str, language: str = "auto") -> dict:
    """Analyze text for reading comfort metrics.
    
    Args:
        text: The text to analyze
        language: Language code ('en', 'ar', or 'auto')
    
    Returns:
        Dictionary with readability metrics
    """
    pass
```

### TypeScript/React (Frontend)
- Use TypeScript strictly
- Use functional components
- Use meaningful component names
- Add JSDoc comments for complex logic
- Keep components focused and reusable

Example:
```typescript
interface ReaderProps {
  text: string;
  language: "en" | "ar" | "auto";
  onError?: (error: Error) => void;
}

export const Reader: React.FC<ReaderProps> = ({
  text,
  language,
  onError,
}) => {
  // Component logic
};
```

## 🧪 Testing Guidelines

### Backend Tests
- Write tests for new endpoints
- Test error cases
- Use fixtures for setup
- Aim for >80% coverage

```python
def test_analyze_text_english():
    result = analyze_text("Hello world", language="en")
    assert result["word_count"] == 2
    assert result["language"] == "en"
```

### Frontend Tests
- Test component rendering
- Test user interactions
- Test accessibility
- Use React Testing Library

```typescript
describe("Reader", () => {
  it("should render text", () => {
    const { getByText } = render(<Reader text="Hello" language="en" />);
    expect(getByText("Hello")).toBeInTheDocument();
  });
});
```

## 🔒 Security Guidelines

- Never commit `.env` files or secrets
- Always validate user input
- Sanitize HTML output
- Keep dependencies updated
- Report security issues privately

## 📚 Documentation

If you add a feature:
1. Update README.md if it's user-facing
2. Add docstrings to code
3. Update API docs if applicable
4. Add comments for complex logic

## 🤔 Need Help?

- Check existing issues and PRs
- Ask in a GitHub discussion
- Review the code structure
- Look at similar implementations

## ✅ PR Review Process

Your PR will be reviewed for:
- ✓ Code quality
- ✓ Tests passing
- ✓ Type safety
- ✓ Documentation
- ✓ Accessibility
- ✓ Security

## 📦 Release Process

Maintainers will:
1. Review and approve PRs
2. Merge to main
3. Update version number
4. Create release notes
5. Deploy to production

## 🎉 Thank You!

Every contribution helps make Dyslexia Helper better for people with dyslexia. We appreciate your effort!

---

**Happy coding! 💻**
