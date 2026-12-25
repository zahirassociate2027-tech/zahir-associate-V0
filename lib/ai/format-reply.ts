/**
 * Strips raw Markdown syntax (**, ###, __, backticks, etc.) from chatbot replies
 * so messages render as clean, readable plain text on desktop and mobile screens.
 * Safe for both server and client use (no Node APIs, no HTML injection).
 */
export function formatPlainChatReply(raw: string): string {
  if (!raw) return ""

  let text = raw.replace(/\r\n/g, "\n")

  // Strip fenced code block markers while preserving inner text.
  text = text.replace(/```[^\n]*\n?/g, "")

  // Convert Markdown links [label](url) to "label (url)" (preserving exact URL).
  text = text.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1 ($2)")

  // Process line by line to clean headings, bullets, and horizontal rules.
  const lines = text.split("\n").map((line) => {
    const trimmed = line.trim()

    // Drop standalone horizontal rules (---, ***, ___).
    if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) return ""

    // Remove Markdown heading prefixes (#, ##, ###, ####...).
    let cleaned = line.replace(/^\s*#{1,6}\s+/, "")

    // Convert Markdown list prefixes (*, +, -) to clean bullet character.
    cleaned = cleaned.replace(/^(\s*)[*+-]\s+/, "$1• ")

    // Remove blockquote prefix (> ).
    cleaned = cleaned.replace(/^\s*>\s+/, "")

    return cleaned.trimEnd()
  })

  text = lines.join("\n")

  // Remove inline code backticks while keeping content.
  text = text.replace(/`([^`\n]+)`/g, "$1")

  // Unwrap bold/italic Markdown emphasis without damaging snake_case or URLs.
  text = text.replace(/\*\*\*([^*\n]+)\*\*\*/g, "$1")
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "$1")
  text = text.replace(/__([^_\n]+)__/g, "$1")
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1$2")
  text = text.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, "$1$2")

  // Remove any remaining stray bold/heading token sequences (**, ###).
  text = text.replace(/\*{2,}/g, "")
  text = text.replace(/#{2,}/g, "")

  // Clean up accidental double spaces (excluding leading indentation for bullets).
  text = text
    .split("\n")
    .map((line) => line.replace(/([^\s])\s{2,}/g, "$1 "))
    .join("\n")

  // Collapse 3+ consecutive newlines into at most one blank line.
  text = text.replace(/\n{3,}/g, "\n\n").trim()

  return text
}
