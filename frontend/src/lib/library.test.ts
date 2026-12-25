import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllUserData,
  deleteDocument,
  exportUserDataJson,
  loadLibrary,
  loadStats,
  recordReadingActivity,
  upsertDocument,
} from "./library";

describe("library and stats", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves, updates position, exports, and deletes documents", () => {
    upsertDocument({
      id: "doc-1",
      title: "Sample",
      text: "Hello world. Second sentence.",
      lastSentenceIndex: 1,
    });

    expect(loadLibrary()).toHaveLength(1);
    expect(loadLibrary()[0].lastSentenceIndex).toBe(1);

    const exported = JSON.parse(exportUserDataJson({ theme: "cream" }));
    expect(exported.library).toHaveLength(1);

    deleteDocument("doc-1");
    expect(loadLibrary()).toHaveLength(0);
  });

  it("records activity stats and clears user data", () => {
    recordReadingActivity(120, true);
    const stats = loadStats();
    expect(stats.totalSecondsRead).toBe(120);
    expect(stats.documentsFinished).toBe(1);
    expect(stats.sessionsCount).toBe(1);

    clearAllUserData();
    expect(loadStats().totalSecondsRead).toBe(0);
  });
});
