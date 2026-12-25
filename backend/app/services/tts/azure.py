"""Azure Cognitive Services Speech provider with word-boundary timing support."""

from __future__ import annotations

from typing import List

from app.errors import AppError
from app.services.tts.base import SynthesizedAudio, WordTiming

TICKS_PER_MILLISECOND = 10_000


def ticks_to_ms(audio_offset_ticks: int) -> int:
    """Convert Azure 100-nanosecond ticks into integer milliseconds."""
    return max(0, int(audio_offset_ticks // TICKS_PER_MILLISECOND))


class AzureTTSProvider:
    """Wraps azure-cognitiveservices-speech SDK when configured and installed."""

    def __init__(self, speech_key: str, speech_region: str) -> None:
        self._key = speech_key.strip()
        self._region = speech_region.strip()

    @property
    def is_available(self) -> bool:
        return bool(self._key and self._region)

    def synthesize(self, text: str, voice: str) -> SynthesizedAudio:
        if not self.is_available:
            raise AppError(
                code="TTS_UNAVAILABLE",
                message_en="Online voice is not configured on this server.",
                message_ar="الصوت الإلكتروني غير مفعّل على هذا الخادم.",
                status_code=503,
            )

        try:
            import azure.cognitiveservices.speech as speechsdk  # type: ignore
        except ImportError as exc:
            raise AppError(
                code="TTS_UNAVAILABLE",
                message_en="Azure Speech SDK is not installed.",
                message_ar="مكتبة الصوت الإلكتروني غير مثبتة على الخادم.",
                status_code=503,
            ) from exc

        speech_config = speechsdk.SpeechConfig(subscription=self._key, region=self._region)
        speech_config.speech_synthesis_voice_name = voice
        speech_config.set_speech_synthesis_output_format(
            speechsdk.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3
        )

        synthesizer = speechsdk.SpeechSynthesizer(speech_config=speech_config, audio_config=None)
        timings: List[WordTiming] = []

        def on_word_boundary(evt: object) -> None:
            offset_ticks = getattr(evt, "audio_offset", 0)
            text_offset = getattr(evt, "text_offset", 0)
            word_len = getattr(evt, "word_length", 0)
            timings.append(
                WordTiming(
                    text_offset=int(text_offset),
                    word_length=int(word_len),
                    audio_offset_ms=ticks_to_ms(int(offset_ticks)),
                )
            )

        synthesizer.synthesis_word_boundary.connect(on_word_boundary)
        result = synthesizer.speak_text_async(text).get()

        if result.reason != speechsdk.ResultReason.SynthesizingAudioCompleted:
            raise AppError(
                code="TTS_FAILED",
                message_en="Online voice failed for this sentence; switching to device voice.",
                message_ar="تعذّر تشغيل الصوت الإلكتروني؛ سيتم التحويل لصوت الجهاز.",
                status_code=502,
            )

        return SynthesizedAudio(
            audio_bytes=bytes(result.audio_data),
            content_type="audio/mpeg",
            timings=timings,
        )
