import { arMessages } from "./ar";
import { enMessages, type Messages } from "./en";
import type { UILanguage } from "../lib/settings";

export function getMessages(lang: UILanguage): Messages {
  return lang === "ar" ? arMessages : enMessages;
}
