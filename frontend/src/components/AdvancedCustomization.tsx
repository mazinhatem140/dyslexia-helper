import { useReadingSettings } from "../hooks/useReadingSettings";
import "../styles/advanced-customization.css";

export function AdvancedCustomization() {
  const { settings, updateSettings } = useReadingSettings();

  const handleChange = (key: string, value: string | number) => {
    updateSettings({ [key]: value });
  };

  return (
    <div className="advanced-customization">
      <div className="customization-section">
        <h3>Typography</h3>

        <div className="control-group">
          <label>Font Family</label>
          <select
            value={settings.fontFamily || "default"}
            onChange={(e) => handleChange("fontFamily", e.target.value)}
          >
            <option value="default">Default</option>
            <option value="OpenDyslexic">OpenDyslexic</option>
            <option value="LexieReadable">Lexie Readable</option>
            <option value="Atkinson Hyperlegible">Atkinson Hyperlegible</option>
            <option value="Arial">Arial</option>
            <option value="Verdana">Verdana</option>
            <option value="Georgia">Georgia</option>
            <option value="monospace">Monospace</option>
          </select>
        </div>

        <div className="control-group">
          <label>Font Size: {settings.fontSize || 16}px</label>
          <input
            type="range"
            min="12"
            max="32"
            value={settings.fontSize || 16}
            onChange={(e) => handleChange("fontSize", parseInt(e.target.value))}
          />
        </div>

        <div className="control-group">
          <label>Font Weight</label>
          <select
            value={settings.fontWeight || "normal"}
            onChange={(e) => handleChange("fontWeight", e.target.value)}
          >
            <option value="300">Light</option>
            <option value="400">Normal</option>
            <option value="500">Medium</option>
            <option value="600">Semi-Bold</option>
            <option value="700">Bold</option>
          </select>
        </div>
      </div>

      <div className="customization-section">
        <h3>Spacing</h3>

        <div className="control-group">
          <label>Letter Spacing: {settings.letterSpacing || 0}px</label>
          <input
            type="range"
            min="-2"
            max="10"
            value={settings.letterSpacing || 0}
            onChange={(e) => handleChange("letterSpacing", parseInt(e.target.value))}
          />
        </div>

        <div className="control-group">
          <label>Word Spacing: {settings.wordSpacing || 0}px</label>
          <input
            type="range"
            min="-5"
            max="20"
            value={settings.wordSpacing || 0}
            onChange={(e) => handleChange("wordSpacing", parseInt(e.target.value))}
          />
        </div>

        <div className="control-group">
          <label>Line Height: {settings.lineHeight || 1.5}</label>
          <input
            type="range"
            min="1"
            max="3"
            step="0.1"
            value={settings.lineHeight || 1.5}
            onChange={(e) => handleChange("lineHeight", parseFloat(e.target.value))}
          />
        </div>
      </div>

      <div className="customization-section">
        <h3>Colors & Contrast</h3>

        <div className="control-group">
          <label>Text Color</label>
          <input
            type="color"
            value={settings.textColor || "#000000"}
            onChange={(e) => handleChange("textColor", e.target.value)}
          />
        </div>

        <div className="control-group">
          <label>Background Color</label>
          <input
            type="color"
            value={settings.backgroundColor || "#ffffff"}
            onChange={(e) => handleChange("backgroundColor", e.target.value)}
          />
        </div>

        <div className="control-group">
          <label>Theme</label>
          <select
            value={settings.theme || "light"}
            onChange={(e) => handleChange("theme", e.target.value)}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="sepia">Sepia</option>
            <option value="blue-yellow">Blue & Yellow</option>
            <option value="black-cream">Black & Cream</option>
          </select>
        </div>
      </div>

      <div className="customization-section">
        <h3>Layout</h3>

        <div className="control-group">
          <label>Reading Layout</label>
          <select
            value={settings.readingLayout || "normal"}
            onChange={(e) => handleChange("readingLayout", e.target.value)}
          >
            <option value="normal">Normal</option>
            <option value="single-column">Single Column</option>
            <option value="narrow">Narrow (Dyslexia-Friendly)</option>
            <option value="wide">Wide</option>
            <option value="margins">With Margins</option>
          </select>
        </div>

        <div className="control-group">
          <label>Text Alignment</label>
          <select
            value={settings.textAlign || "left"}
            onChange={(e) => handleChange("textAlign", e.target.value)}
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
            <option value="justify">Justify</option>
          </select>
        </div>
      </div>

      <div className="customization-section">
        <h3>Highlighting & Focus</h3>

        <div className="control-group">
          <label>
            <input
              type="checkbox"
              checked={settings.enableHighlighting || false}
              onChange={(e) => handleChange("enableHighlighting", e.target.checked)}
            />
            Enable Text Highlighting
          </label>
        </div>

        <div className="control-group">
          <label>
            <input
              type="checkbox"
              checked={settings.enableFocusMode || false}
              onChange={(e) => handleChange("enableFocusMode", e.target.checked)}
            />
            Focus Mode (Highlight Current Line)
          </label>
        </div>

        <div className="control-group">
          <label>
            <input
              type="checkbox"
              checked={settings.enhancedArabic || false}
              onChange={(e) => handleChange("enhancedArabic", e.target.checked)}
            />
            Enhanced Arabic Character Differentiation
          </label>
        </div>
      </div>

      <div className="customization-actions">
        <button onClick={() => updateSettings({})} className="btn-reset">
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}
