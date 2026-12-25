import { useState, type FormEvent } from "react";
import { useAuth } from "../hooks/useAuth";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { getMessages } from "../i18n";
import { api, ApiClientError } from "../lib/api";
import { sanitizeSettings } from "../lib/settings";

export function AccountPage() {
  const { settings, updateSettings } = useReadingSettings();
  const { user, setSession, signOut } = useAuth();
  const m = getMessages(settings.uiLang);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res =
        mode === "register"
          ? await api.register({
              email,
              password,
              name,
              age_confirmed: ageConfirmed,
            })
          : await api.login({ email, password });

      setSession(res.token, res.user);
      if (res.user.settings && Object.keys(res.user.settings).length > 0) {
        updateSettings(sanitizeSettings(res.user.settings));
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(settings.uiLang === "ar" ? err.messageAr : err.messageEn);
      } else {
        setError("Could not reach the server.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSyncSettings = async () => {
    setError(null);
    try {
      const res = await api.updateAccountSettings({
        settings: settings as unknown as Record<string, unknown>,
      });
      setNotice(
        settings.uiLang === "ar"
          ? "تم حفظ إعداداتك في حسابك."
          : `Settings saved for ${res.user.email}.`
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(settings.uiLang === "ar" ? err.messageAr : err.messageEn);
      }
    }
  };

  const handleExportAccount = async () => {
    const data = await api.exportAccount();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "readassist-account-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm(m.account.deleteConfirm)) return;
    await api.deleteAccount();
    signOut();
  };

  return (
    <section className="panel page-stack">
      <div>
        <h1>{m.account.title}</h1>
        <p className="subtitle">{m.account.subtitle}</p>
      </div>

      {error && (
        <div className="warning-banner" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="notice-banner" role="status">
          {notice}
        </div>
      )}

      {user ? (
        <div className="page-stack">
          <div className="compare-box">
            <p>
              <strong>{m.account.signedInAs}:</strong> {user.name || user.email} ({user.email})
            </p>
            <p className="muted-note">{m.account.storageConsentNote}</p>
          </div>

          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={handleSyncSettings}>
              {m.account.syncNow}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleExportAccount}>
              {m.account.exportBtn}
            </button>
            <button type="button" className="btn btn-secondary" onClick={signOut}>
              {m.account.signOutBtn}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleDeleteAccount}>
              {m.account.deleteAccountBtn}
            </button>
          </div>
        </div>
      ) : (
        <div className="page-stack">
          <div className="chip-row">
            <button
              type="button"
              className={`chip${mode === "login" ? " is-selected" : ""}`}
              onClick={() => setMode("login")}
            >
              {m.account.signInTab}
            </button>
            <button
              type="button"
              className={`chip${mode === "register" ? " is-selected" : ""}`}
              onClick={() => setMode("register")}
            >
              {m.account.signUpTab}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="page-stack">
            {mode === "register" && (
              <label className="field">
                <span>{m.account.nameLabel}</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}

            <label className="field">
              <span>{m.account.emailLabel}</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="field">
              <span>{m.account.passwordLabel}</span>
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            {mode === "register" && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                />
                <span>{m.account.ageConfirmLabel}</span>
              </label>
            )}

            <div className="button-row">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {mode === "register" ? m.account.signUpBtn : m.account.signInBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
