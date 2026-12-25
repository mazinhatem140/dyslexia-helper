import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { getMessages } from "../i18n";
import { api } from "../lib/api";
import type { CurrentDocument } from "../lib/currentText";
import {
  clearAllUserData,
  deleteDocument,
  exportUserDataJson,
  loadLibrary,
  type SavedDocument,
} from "../lib/library";

interface LibraryPageProps {
  onOpenDocument: (doc: CurrentDocument) => void;
}

export function LibraryPage({ onOpenDocument }: LibraryPageProps) {
  const { settings } = useReadingSettings();
  const { user } = useAuth();
  const m = getMessages(settings.uiLang);
  const [docs, setDocs] = useState<SavedDocument[]>(() => loadLibrary());

  useEffect(() => {
    if (!user) {
      setDocs(loadLibrary());
      return;
    }
    let active = true;
    void api
      .listRemoteLibrary()
      .then((res) => {
        if (active) setDocs(res.documents);
      })
      .catch(() => {
        if (active) setDocs(loadLibrary());
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleDelete = async (id: string) => {
    if (user) {
      await api.deleteRemoteDocument(id).catch(() => {});
      setDocs((prev) => prev.filter((item) => item.id !== id));
    } else {
      setDocs(deleteDocument(id));
    }
  };

  const handleClearAll = () => {
    clearAllUserData();
    setDocs([]);
  };

  const handleExport = async () => {
    const json = user
      ? JSON.stringify(await api.exportAccount(), null, 2)
      : exportUserDataJson(settings);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "readassist-export.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="page-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h1>{m.library.title}</h1>
            <p className="subtitle">{m.library.subtitle}</p>
            <span className="badge">
              {user ? m.library.syncedBadge : m.library.guestBadge}
            </span>
          </div>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={handleExport}>
              {m.library.exportJson}
            </button>
            {!user && docs.length > 0 && (
              <button type="button" className="btn btn-secondary" onClick={handleClearAll}>
                {m.library.clearAll}
              </button>
            )}
          </div>
        </div>

        {docs.length === 0 ? (
          <p className="muted-note">{m.library.empty}</p>
        ) : (
          <div className="library-list">
            {docs.map((item) => (
              <article key={item.id} className="library-item">
                <div>
                  <h3>{item.title}</h3>
                  <p className="muted-note">
                    {item.language.toUpperCase()} · {m.library.sentencePos}{" "}
                    {item.lastSentenceIndex + 1}
                  </p>
                </div>
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      onOpenDocument({
                        id: item.id,
                        title: item.title,
                        text: item.text,
                        langOverride: "auto",
                        sentenceIndex: item.lastSentenceIndex,
                      })
                    }
                  >
                    {m.library.open}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleDelete(item.id)}
                  >
                    {m.library.delete}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
