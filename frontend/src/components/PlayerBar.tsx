import type { Messages } from "../i18n/en";
import { SETTINGS_LIMITS } from "../lib/settings";
import type { PlaybackStatus } from "../lib/speech/types";
import { Stepper } from "./Stepper";

interface PlayerBarProps {
  messages: Messages;
  status: PlaybackStatus;
  speechRate: number;
  hasSentences: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onRateChange: (rate: number) => void;
}

export function PlayerBar({
  messages,
  status,
  speechRate,
  hasSentences,
  onTogglePlay,
  onStop,
  onPrevious,
  onNext,
  onRateChange,
}: PlayerBarProps) {
  const playLabel =
    status === "playing"
      ? messages.reader.pause
      : status === "paused"
      ? messages.reader.resume
      : messages.reader.play;

  return (
    <div className="player-bar" role="region" aria-label="Audio playback controls">
      <div className="player-buttons">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onPrevious}
          disabled={!hasSentences}
        >
          <span aria-hidden="true">⏮</span> {messages.reader.previous}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onTogglePlay}
          disabled={!hasSentences}
        >
          <span aria-hidden="true">{status === "playing" ? "⏸" : "▶"}</span> {playLabel}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onStop}
          disabled={status === "idle"}
        >
          <span aria-hidden="true">⏹</span> {messages.reader.stop}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onNext}
          disabled={!hasSentences}
        >
          <span aria-hidden="true">⏭</span> {messages.reader.next}
        </button>
      </div>

      <Stepper
        label={messages.reader.speed}
        value={speechRate}
        min={SETTINGS_LIMITS.speechRate.min}
        max={SETTINGS_LIMITS.speechRate.max}
        step={SETTINGS_LIMITS.speechRate.step}
        displayValue={`${speechRate.toFixed(1)}×`}
        onChange={onRateChange}
      />
    </div>
  );
}
