/**
 * Detects "I want a human" intent in Egyptian Arabic / Arabic / English so the
 * bubble can offer an inline transfer-to-support button under the AI's answer.
 * Kept moderately tight: generic words like "دعم" or "support" alone do NOT match.
 */
const HUMAN_INTENT =
  /(خدم[ةه]\s*ال?عملا[ءئ]|موظف|بشري|بشر\b|إنسان|انسان|حد\s*يكلمني|ا?كلم\s*حد|ا?تكلم\s*مع\s*(حد|واحد)|عايز\s*(ا?كلم|أ?تكلم\s*مع)\s*(حد|واحد|موظف)|رد\s*حقيقي|شخص\s*حقيقي|human|customer\s*(service|support|care)|support\s*agent|real\s*(person|human|agent)|live\s*agent|representative|talk\s*to\s*(an?\s*)?(human|person|someone|agent)|speak\s*to\s*(an?\s*)?(human|person|someone|agent))/i;

// Covered by tests/support-chat-persist.test.ts (arabic/egyptian/english cases).
export function wantsHuman(text: string): boolean {
  return HUMAN_INTENT.test(text);
}
