/**
 * Escapes RegExp metacharacters in user-supplied search strings and caps length
 * to prevent ReDoS (catastrophic backtracking) attacks.
 */
export const escapeRegex = (input, maxLength = 50) =>
  String(input || "")
    .slice(0, maxLength)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
