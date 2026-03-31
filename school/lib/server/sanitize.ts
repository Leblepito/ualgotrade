/**
 * Input sanitization for LLM prompt injection protection.
 * Strips known injection patterns from user-supplied strings
 * before they are interpolated into LLM prompts.
 */

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /ignore\s+(all\s+)?above/gi,
  /disregard\s+(all\s+)?previous/gi,
  /you\s+are\s+now/gi,
  /new\s+instructions?:/gi,
  /system\s*prompt/gi,
  /\bDAN\b/g,
  /do\s+anything\s+now/gi,
  /jailbreak/gi,
  /pretend\s+you/gi,
  /act\s+as\s+if/gi,
  /roleplay\s+as/gi,
  /override\s+(your\s+)?instructions/gi,
];

/**
 * Remove known prompt injection patterns from user input.
 * Also normalizes whitespace and strips control characters.
 */
export function sanitizeForPrompt(input: string): string {
  let clean = input
    // Strip control characters except newline and tab
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    // Normalize excessive whitespace
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  for (const pattern of INJECTION_PATTERNS) {
    clean = clean.replace(pattern, "[filtered]");
  }

  return clean;
}

/**
 * Escape quotes and backslashes in a string before interpolating into a prompt template.
 */
export function escapeForTemplate(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, " ");
}
