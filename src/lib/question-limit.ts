/** Longest question the AI Analyst accepts; shared by the counter, the text box and the Send check. */
export const QUESTION_MAX_LENGTH = 1000;
/** Length from which the counter warns that the limit is close. */
export const QUESTION_WARNING_LENGTH = 900;

export type QuestionLimitLevel = "normal" | "warning" | "limit";

const count = new Intl.NumberFormat("en-CA");

export function questionLimitLevel(length: number): QuestionLimitLevel {
  if (length >= QUESTION_MAX_LENGTH) return "limit";
  if (length >= QUESTION_WARNING_LENGTH) return "warning";
  return "normal";
}

export function questionCounterText(length: number): string {
  const text = `${count.format(length)} / ${count.format(QUESTION_MAX_LENGTH)} characters`;
  return questionLimitLevel(length) === "limit" ? `${text} · limit reached` : text;
}

/** Screen-reader message; changes only when a threshold is crossed, so keystrokes are not announced. */
export function questionLimitAnnouncement(level: QuestionLimitLevel): string {
  if (level === "limit") return `Character limit reached: ${count.format(QUESTION_MAX_LENGTH)} characters.`;
  if (level === "warning") return `${count.format(QUESTION_WARNING_LENGTH)} characters used. The limit is ${count.format(QUESTION_MAX_LENGTH)}.`;
  return "";
}
