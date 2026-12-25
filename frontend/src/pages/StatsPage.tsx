import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { getMessages } from "../i18n";
import { api } from "../lib/api";
import { loadStats, type ActivityStats } from "../lib/library";

export function StatsPage() {
  const { settings } = useReadingSettings();
  const { user } = useAuth();
  const m = getMessages(settings.uiLang);
  const [stats, setStats] = useState<ActivityStats>(() => loadStats());

  useEffect(() => {
    if (!user) {
      setStats(loadStats());
      return;
    }
    let active = true;
    void api
      .getRemoteStats()
      .then((res) => {
        if (active) setStats(res.stats);
      })
      .catch(() => {
        if (active) setStats(loadStats());
      });
    return () => {
      active = false;
    };
  }, [user]);

  const minutes = Math.round((stats.totalSecondsRead / 60) * 10) / 10;

  return (
    <section className="panel page-stack">
      <div>
        <h1>{m.stats.title}</h1>
        <p className="subtitle">{m.stats.subtitle}</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-value" dir="ltr">
            {minutes}
          </span>
          <span className="stat-label">{m.stats.minutesRead}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value" dir="ltr">
            {stats.documentsFinished}
          </span>
          <span className="stat-label">{m.stats.docsFinished}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value" dir="ltr">
            {stats.sessionsCount}
          </span>
          <span className="stat-label">{m.stats.sessions}</span>
        </div>
      </div>
    </section>
  );
}
