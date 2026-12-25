"""Safe bilingual AI reading assistant (works offline locally, or via OpenAI with consent)."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Dict, List, Literal, Optional

import httpx

from app.config import Settings
from app.services.text_utils import (
    SensitiveDomain,
    build_offset_map,
    detect_language,
    detect_sensitive_domain,
    normalize_arabic,
    strip_diacritics,
)

AI_SOURCE = Literal["local", "cloud"]

# Built-in bilingual mini-glossary for common academic/everyday words so offline mode
# gives genuine helpful definitions, plus a clean morphological/contextual fallback.
EN_WORD_GLOSSARY: Dict[str, tuple[str, str]] = {
    "photosynthesis": (
        "The way green plants use sunlight, water, and air to make their own food.",
        "Leaves use photosynthesis during the day to help the plant grow.",
    ),
    "comprehension": (
        "Understanding the meaning of what you read or hear.",
        "Listening while reading can make comprehension much easier.",
    ),
    "obligation": (
        "Something you are required or promised to do, often under a rule or agreement.",
        "Signing the form creates an obligation to pay on time.",
    ),
    "collateral": (
        "Property or an item promised to a lender in case a loan is not paid back.",
        "The bank asked for the car as collateral for the loan.",
    ),
    "symptom": (
        "A sign in your body or mind that shows you may be unwell, such as a fever.",
        "A sore throat is a common symptom of a cold.",
    ),
    "diagnosis": (
        "A doctor's decision about what illness or condition a person has.",
        "Only a qualified clinician can give a medical diagnosis.",
    ),
    "accessible": (
        "Easy for everyone to reach, read, or use.",
        "Large spacing and clear fonts make pages more accessible.",
    ),
    "summary": (
        "A short version that shares only the main points of a longer text.",
        "Read the summary first to get the big picture.",
    ),
}

AR_WORD_GLOSSARY: Dict[str, tuple[str, str]] = {
    "التزام": (
        "واجب أو تعهّد يجب القيام به وفق اتفاق أو قاعدة.",
        "يحتوي العقد على التزام بدفع الرسوم في موعدها.",
    ),
    "تشخيص": (
        "تحديد الحالة الصحية أو المرض من قِبل الطبيب المختص.",
        "هذا التطبيق للمساعدة في القراءة ولا يقدّم أي تشخيص طبي.",
    ),
    "ضوء": (
        "النور الذي يساعدنا على الرؤية وتستعمله النباتات لصنع غذائها.",
        "تحتاج النباتات إلى ضوء الشمس لتنمو.",
    ),
    "غذاء": (
        "الطعام أو المواد التي يحتاجها الكائن الحي ليبقى ويعمل.",
        "تصنع النباتات غذاءها بنفسها.",
    ),
    "ملخص": (
        "عرض قصير يجمع الأفكار الأساسية من نص طويل.",
        "يساعدك الملخص على فهم الفكرة الرئيسية بسرعة.",
    ),
    "عقد": (
        "اتفاق رسمي مكتوب يحدّد حقوق وواجبات كل طرف.",
        "اقرأ بنود العقد الأصلية جيدًا قبل التوقيع.",
    ),
    "جرعة": (
        "الكمية المحددة من الدواء التي تُؤخذ في المرة الواحدة.",
        "اسأل الطبيب أو الصيدلي عن الجرعة المناسبة.",
    ),
}

# Common Arabic words with canonical diacritization (base normalized/plain -> diacritized)
# Every entry MUST preserve exact base letters (strip_diacritics(val) == key).
AR_TASHKEEL_LEXICON: Dict[str, str] = {
    "تصنع": "تَصْنَعُ",
    "النباتات": "النَّبَاتَاتُ",
    "غذاءها": "غِذَاءَهَا",
    "بنفسها": "بِنَفْسِهَا",
    "من": "مِنْ",
    "خلال": "خِلَالَ",
    "عملية": "عَمَلِيَّةِ",
    "البناء": "الْبِنَاءِ",
    "الضوئي": "الضَّوْئِيِّ",
    "في": "فِي",
    "على": "عَلَى",
    "إلى": "إِلَى",
    "هذا": "هَذَا",
    "هذه": "هَذِهِ",
    "التي": "الَّتِي",
    "الذي": "الَّذِي",
    "النص": "النَّصُّ",
    "القراءة": "الْقِرَاءَةُ",
    "قراءة": "قِرَاءَةُ",
    "العربية": "الْعَرَبِيَّةُ",
    "الطلاب": "الطُّلَّابُ",
    "اليوم": "الْيَوْمَ",
    "الفصل": "الْفَصْلِ",
    "الشمس": "الشَّمْسِ",
    "الماء": "الْمَاءِ",
    "الهواء": "الْهَوَاءِ",
    "درسنا": "دَرَسْنَا",
    "العلم": "الْعِلْمُ",
    "المعلومات": "الْمَعْلُومَاتُ",
    "الكلمات": "الْكَلِمَاتُ",
    "الجملة": "الْجُمْلَةُ",
    "بسيطة": "بَسِيطَةٌ",
    "واضحة": "وَاضِحَةٌ",
    "مساعدة": "مُسَاعَدَةُ",
}

SENSITIVE_WARNINGS: Dict[SensitiveDomain, tuple[str, str]] = {
    "medical": (
        "This looks like medical text — always check the original and ask a doctor or pharmacist.",
        "يبدو هذا نصًا طبيًا — راجع النص الأصلي دائمًا واستشر الطبيب أو الصيدلي.",
    ),
    "legal": (
        "This looks like legal text — simplified wording may miss obligations. Check the original.",
        "يبدو هذا نصًا قانونيًا — قد لا يعكس التبسيط كل الالتزامات. راجع النص الأصلي.",
    ),
    "financial": (
        "This looks like financial text — verify exact amounts and terms against the original.",
        "يبدو هذا نصًا ماليًا — تأكّد من الأرقام والشروط الدقيقة في النص الأصلي.",
    ),
}

SIMPLE_EN_REPLACEMENTS: List[tuple[str, str]] = [
    (r"\butilize\b", "use"),
    (r"\bapproximately\b", "about"),
    (r"\bfurthermore\b", "also"),
    (r"\btherefore\b", "so"),
    (r"\bhowever\b", "but"),
    (r"\bcommence\b", "start"),
    (r"\bterminate\b", "end"),
    (r"\bsubsequently\b", "later"),
    (r"\bin order to\b", "to"),
    (r"\bdue to the fact that\b", "because"),
    (r"\bat this point in time\b", "now"),
    (r"\brequire\b", "need"),
    (r"\bassist\b", "help"),
    (r"\bobligated\b", "required"),
]

SIMPLE_AR_REPLACEMENTS: List[tuple[str, str]] = [
    ("علاوة على ذلك", "وكذلك"),
    ("بالإضافة إلى ذلك", "وأيضًا"),
    ("نتيجةً لذلك", "لذلك"),
    ("نتيجة لذلك", "لذلك"),
    ("في الوقت الراهن", "الآن"),
    ("بهدف", "لـ"),
    ("يتوجب على", "يجب على"),
    ("ينبغي", "يجب"),
    ("استخدام", "استعمال"),
]


@dataclass(frozen=True)
class SafetyBanner:
    domain: Optional[SensitiveDomain]
    warning_en: str
    warning_ar: str


def build_safety_banner(text: str) -> Optional[SafetyBanner]:
    domain = detect_sensitive_domain(text)
    if domain is None:
        return None
    w_en, w_ar = SENSITIVE_WARNINGS[domain]
    return SafetyBanner(domain=domain, warning_en=w_en, warning_ar=w_ar)


def _split_sentences(text: str) -> List[str]:
    parts = [s.strip() for s in re.split(r"(?<=[.!?؟])\s+|\n+", text.strip()) if s.strip()]
    return parts if parts else ([text.strip()] if text.strip() else [])


def _resolve_lang(text: str, lang_hint: Optional[str]) -> Literal["ar", "en"]:
    if lang_hint in ("ar", "en"):
        return lang_hint  # type: ignore[return-value]
    detected = detect_language(text)
    return "ar" if detected == "ar" else "en"


class AIAssistantService:
    """Bilingual reading assistant with safe local fallback and optional cloud LLM."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _can_use_cloud(self, consent: bool) -> bool:
        return bool(consent and self._settings.ai_cloud_configured)

    def _call_openai_json(self, system_prompt: str, user_prompt: str) -> Optional[dict]:
        if not self._settings.ai_cloud_configured:
            return None
        try:
            response = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {self._settings.openai_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self._settings.openai_model,
                    "response_format": {"type": "json_object"},
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
                timeout=15.0,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None

    def explain_word(
        self,
        word: str,
        context: str = "",
        lang: Optional[str] = None,
        consent: bool = False,
    ) -> dict:
        clean_word = word.strip()
        target_lang = _resolve_lang(clean_word or context, lang)

        if self._can_use_cloud(consent):
            prompt = (
                f"Explain the word '{clean_word}' simply for a reader with dyslexia in "
                f"{'Arabic' if target_lang == 'ar' else 'English'}. "
                f"Context: '{context[:280]}'. "
                'Return JSON with keys "definition" (1-2 short plain sentences) and "example" (1 short sentence).'
            )
            cloud = self._call_openai_json(
                "You explain words in short, concrete, plain language without jargon.",
                prompt,
            )
            if cloud and isinstance(cloud.get("definition"), str):
                return {
                    "word": clean_word,
                    "lang": target_lang,
                    "definition": cloud["definition"].strip(),
                    "example": str(cloud.get("example", "")).strip(),
                    "source": "cloud",
                    "label_en": "AI word help — check context",
                    "label_ar": "مساعدة ذكية للكلمة — تحقّق من السياق",
                }

        if target_lang == "ar":
            plain = strip_diacritics(clean_word)
            norm = normalize_arabic(clean_word)
            hit = AR_WORD_GLOSSARY.get(plain) or AR_WORD_GLOSSARY.get(norm)
            if hit:
                definition, example = hit
            else:
                definition = f"كلمة «{clean_word}» وردت في هذا السياق للمساعدة على فهم الفكرة الأساسية في الجملة."
                example = context.strip()[:140] or f"نقرأ كلمة {clean_word} بوضوح."
            return {
                "word": clean_word,
                "lang": "ar",
                "definition": definition,
                "example": example,
                "source": "local",
                "label_en": "Built-in word help",
                "label_ar": "شرح فوري للكلمة",
            }

        lower_word = re.sub(r"[^a-zA-Z'-]", "", clean_word).lower()
        hit_en = EN_WORD_GLOSSARY.get(lower_word)
        if hit_en:
            definition, example = hit_en
        else:
            definition = (
                f'"{clean_word}" is used here to carry a key detail in this sentence. '
                "Try listening to it in context to hear how it fits."
            )
            example = context.strip()[:140] or f"This sentence uses the word {clean_word}."
        return {
            "word": clean_word,
            "lang": "en",
            "definition": definition,
            "example": example,
            "source": "local",
            "label_en": "Built-in word help",
            "label_ar": "شرح فوري للكلمة",
        }

    def simplify_text(
        self,
        text: str,
        lang: Optional[str] = None,
        consent: bool = False,
    ) -> dict:
        target_lang = _resolve_lang(text, lang)
        banner = build_safety_banner(text)

        if self._can_use_cloud(consent):
            prompt = (
                f"Rewrite the following {'Arabic' if target_lang == 'ar' else 'English'} paragraph "
                "into shorter, simpler sentences without dropping numbers or obligations. "
                'Return JSON with key "simplified" (string).\n\n'
                f"{text}"
            )
            cloud = self._call_openai_json(
                "You simplify text for readers with dyslexia while keeping facts exact.",
                prompt,
            )
            if cloud and isinstance(cloud.get("simplified"), str) and cloud["simplified"].strip():
                return {
                    "original": text,
                    "simplified": cloud["simplified"].strip(),
                    "lang": target_lang,
                    "source": "cloud",
                    "label_en": "AI simplified version — compare with original",
                    "label_ar": "نسخة مبسّطة بالذكاء الاصطناعي — قارنها بالأصل",
                    "safety_warning": (
                        {
                            "domain": banner.domain,
                            "message_en": banner.warning_en,
                            "message_ar": banner.warning_ar,
                        }
                        if banner
                        else None
                    ),
                }

        simplified = text.strip()
        if target_lang == "en":
            for pattern, repl in SIMPLE_EN_REPLACEMENTS:
                simplified = re.sub(pattern, repl, simplified, flags=re.IGNORECASE)
            # Break long clauses on semicolons / ", and" into clearer short lines
            simplified = re.sub(r"\s*;\s*", ".\n", simplified)
            simplified = re.sub(r",\s+(which|and|but)\s+", ".\n", simplified)
        else:
            for src, dst in SIMPLE_AR_REPLACEMENTS:
                simplified = simplified.replace(src, dst)
            simplified = re.sub(r"\s*[؛،]\s*", ".\n", simplified)

        lines = [line.strip() for line in simplified.splitlines() if line.strip()]
        simplified_out = "\n".join(lines) if lines else text.strip()

        return {
            "original": text,
            "simplified": simplified_out,
            "lang": target_lang,
            "source": "local",
            "label_en": "Simplified reading view — original stays unchanged",
            "label_ar": "صياغة أبسط للقراءة — النص الأصلي محفوظ كما هو",
            "safety_warning": (
                {
                    "domain": banner.domain,
                    "message_en": banner.warning_en,
                    "message_ar": banner.warning_ar,
                }
                if banner
                else None
            ),
        }

    def summarize_text(
        self,
        text: str,
        lang: Optional[str] = None,
        consent: bool = False,
    ) -> dict:
        target_lang = _resolve_lang(text, lang)
        banner = build_safety_banner(text)

        if self._can_use_cloud(consent):
            prompt = (
                f"Summarize this {'Arabic' if target_lang == 'ar' else 'English'} text into "
                "3 to 5 very short plain-language bullet points. "
                'Return JSON with key "bullets" (list of strings).\n\n'
                f"{text}"
            )
            cloud = self._call_openai_json(
                "You create concise, accurate bullet summaries for readers with dyslexia.",
                prompt,
            )
            if cloud and isinstance(cloud.get("bullets"), list):
                bullets = [str(b).strip() for b in cloud["bullets"] if str(b).strip()][:5]
                if bullets:
                    return {
                        "bullets": bullets,
                        "lang": target_lang,
                        "source": "cloud",
                        "label_en": "AI summary — check against the original",
                        "label_ar": "ملخص بالذكاء الاصطناعي — راجع النص الأصلي",
                        "safety_warning": (
                            {
                                "domain": banner.domain,
                                "message_en": banner.warning_en,
                                "message_ar": banner.warning_ar,
                            }
                            if banner
                            else None
                        ),
                    }

        sentences = _split_sentences(text)
        if len(sentences) <= 4:
            bullets = sentences
        else:
            # Extractive selection: first sentence, middle informative sentences, and final takeaway
            picked_indices = [0]
            step = max(1, (len(sentences) - 2) // 2)
            for idx in range(step, len(sentences) - 1, step):
                if idx not in picked_indices and len(picked_indices) < 3:
                    picked_indices.append(idx)
            if (len(sentences) - 1) not in picked_indices:
                picked_indices.append(len(sentences) - 1)
            bullets = [sentences[i] for i in sorted(picked_indices)]

        return {
            "bullets": bullets,
            "lang": target_lang,
            "source": "local",
            "label_en": "AI summary — check against the original",
            "label_ar": "ملخص بالذكاء الاصطناعي — راجع النص الأصلي",
            "safety_warning": (
                {
                    "domain": banner.domain,
                    "message_en": banner.warning_en,
                    "message_ar": banner.warning_ar,
                }
                if banner
                else None
            ),
        }

    def add_tashkeel(self, text: str) -> dict:
        """Add Arabic short-vowel marks while strictly preserving base characters."""
        plain = strip_diacritics(text)
        tokens = re.split(r"(\s+|[.,!?;:،؛؟()\"'«»]+)", plain)
        out_tokens: List[str] = []

        for token in tokens:
            if not token:
                continue
            candidate = AR_TASHKEEL_LEXICON.get(token)
            if candidate and strip_diacritics(candidate) == token:
                out_tokens.append(candidate)
            else:
                out_tokens.append(token)

        diacritized = "".join(out_tokens)
        # Verify offset safety (Phase 5 §9.1); fall back to plain if anything ever drifted.
        try:
            offset_map = build_offset_map(diacritized, plain)
        except ValueError:
            diacritized = plain
            offset_map = list(range(len(plain)))

        return {
            "plain": plain,
            "diacritized": diacritized,
            "offset_map_length": len(offset_map),
            "label_en": "Tashkeel added where known (base letters preserved)",
            "label_ar": "تمت إضافة التشكيل المتاح مع الحفاظ التام على الحروف الأصلية",
        }
