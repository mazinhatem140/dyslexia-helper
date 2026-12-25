import { useState } from "react";
import { LangSwitch } from "./components/LangSwitch";
import { AuthProvider } from "./hooks/useAuth";
import { ReadingSettingsProvider, useReadingSettings } from "./hooks/useReadingSettings";
import { getMessages } from "./i18n";
import {
  loadCurrentDocument,
  saveCurrentDocument,
  type CurrentDocument,
} from "./lib/currentText";
import { AccountPage } from "./pages/AccountPage";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { ReaderPage } from "./pages/ReaderPage";
import { ReviewPage } from "./pages/ReviewPage";
import { StatsPage } from "./pages/StatsPage";

type PageKey = "home" | "review" | "reader" | "library" | "stats" | "account";

function AppShell() {
  const { settings } = useReadingSettings();
  const m = getMessages(settings.uiLang);

  const [doc, setDoc] = useState<CurrentDocument | null>(() => loadCurrentDocument());
  const [page, setPage] = useState<PageKey>("home");

  const setActiveDoc = (next: CurrentDocument) => {
    setDoc(next);
    saveCurrentDocument(next);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <strong className="brand-name">{m.appName}</strong>
          <span className="brand-tag">{m.tagline}</span>
        </div>

        <nav className="main-nav" aria-label="Main navigation">
          {(["home", "review", "reader", "library", "stats", "account"] as PageKey[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`nav-btn${page === key ? " is-active" : ""}`}
              onClick={() => setPage(key)}
            >
              {m.nav[key]}
            </button>
          ))}
          <LangSwitch />
        </nav>
      </header>

      <main className="app-main">
        {page === "home" && (
          <HomePage
            initialDoc={doc}
            onStartReading={(nextDoc, target) => {
              setActiveDoc(nextDoc);
              setPage(target);
            }}
          />
        )}
        {page === "review" && (
          <ReviewPage
            doc={doc}
            onConfirm={(updated) => {
              setActiveDoc(updated);
              setPage("reader");
            }}
            onBack={() => setPage("home")}
          />
        )}
        {page === "reader" && (
          <ReaderPage
            doc={doc}
            onUpdatePosition={(sentenceIndex) => {
              if (!doc) return;
              setActiveDoc({ ...doc, sentenceIndex });
            }}
            onGoHome={() => setPage("home")}
          />
        )}
        {page === "library" && (
          <LibraryPage
            onOpenDocument={(opened) => {
              setActiveDoc(opened);
              setPage("reader");
            }}
          />
        )}
        {page === "stats" && <StatsPage />}
        {page === "account" && <AccountPage />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ReadingSettingsProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ReadingSettingsProvider>
  );
}
