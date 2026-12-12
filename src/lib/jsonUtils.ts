/**
 * Robust JSON extraction and parsing utilities for AI and API responses.
 * Handles markdown code fences, unclosed brackets, raw newlines, truncated payloads, and unexpected wrappers.
 */

export function extractCleanJson(text: string | null | undefined): string {
  if (!text || typeof text !== 'string') return "";
  
  let cleaned = text.trim();

  // Handle case where text has outer wrapper with markdown fence like {```json\n{...}\n```}
  if (cleaned.startsWith('{') && (cleaned.includes('```json') || cleaned.includes('```'))) {
    cleaned = cleaned
      .replace(/^\{\s*```(?:json)?\s*/i, '')
      .replace(/\s*```\s*\}?$/i, '')
      .trim();
  }

  // 1. Try to find complete ```json ... ``` blocks
  const jsonBlocks = Array.from(cleaned.matchAll(/```json\s*([\s\S]*?)\s*```/gi));
  if (jsonBlocks.length > 0) {
    const candidate = jsonBlocks[jsonBlocks.length - 1][1].trim();
    if (candidate.startsWith('{') || candidate.startsWith('[')) {
      return candidate;
    }
  }

  // 2. Try generic ``` ... ``` blocks
  const genericBlocks = Array.from(cleaned.matchAll(/```\s*([\s\S]*?)\s*```/gi));
  if (genericBlocks.length > 0) {
    const candidate = genericBlocks[genericBlocks.length - 1][1].trim();
    if (candidate.startsWith('{') || candidate.startsWith('[')) {
      return candidate;
    }
  }

  // 3. Remove any leading ```json or ``` and trailing ``` if unclosed
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // 4. Remove any rogue markdown backtick fragments that may have been placed inside
  cleaned = cleaned.replace(/```(?:json)?/gi, '').replace(/```/g, '');

  // 5. Match outer brackets
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');

  let targetType: 'object' | 'array' | null = null;
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    targetType = 'object';
  } else if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    targetType = 'array';
  }

  if (targetType === 'object') {
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1).trim();
    } else if (firstBrace !== -1) {
      cleaned = cleaned.substring(firstBrace).trim();
    }
  } else if (targetType === 'array') {
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      cleaned = cleaned.substring(firstBracket, lastBracket + 1).trim();
    } else if (firstBracket !== -1) {
      cleaned = cleaned.substring(firstBracket).trim();
    }
  }

  return cleaned.trim();
}

/**
 * Attempts to repair truncated JSON (unclosed strings, braces, brackets).
 */
function repairTruncatedJson(str: string): string {
  let s = str.trim();
  if (!s) return "{}";

  // Check if string ends inside an open double quote
  let inString = false;
  let escapeNext = false;
  const openStack: string[] = [];

  for (let i = 0; i < s.length; i++) {
    const char = s[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (char === '\\') {
      escapeNext = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === '{' || char === '[') {
        openStack.push(char);
      } else if (char === '}') {
        if (openStack[openStack.length - 1] === '{') openStack.pop();
      } else if (char === ']') {
        if (openStack[openStack.length - 1] === '[') openStack.pop();
      }
    }
  }

  // If we ended inside a string, close the quote
  if (inString) {
    s += '"';
  }

  // Remove trailing dangling commas or colons before closing
  s = s.replace(/,\s*$/, '');
  s = s.replace(/:\s*$/, ': null');

  // Close remaining open brackets and braces in reverse order
  while (openStack.length > 0) {
    const expected = openStack.pop();
    if (expected === '{') s += '}';
    else if (expected === '[') s += ']';
  }

  return s;
}

/**
 * Safely parse JSON from a raw string or object.
 * Automatically cleans markdown formatting, repairs truncated tokens, and provides fallback.
 */
export function safeJsonParse<T = any>(input: any, fallback?: T): T {
  if (input === null || input === undefined) {
    if (fallback !== undefined) return fallback;
    return null as unknown as T;
  }

  if (typeof input === 'object') {
    return input as T;
  }

  if (typeof input !== 'string') {
    if (fallback !== undefined) return fallback;
    return null as unknown as T;
  }

  const cleaned = extractCleanJson(input);
  if (!cleaned) {
    if (fallback !== undefined) return fallback;
    return null as unknown as T;
  }

  // Try direct parse
  try {
    return JSON.parse(cleaned) as T;
  } catch (err1) {
    // Attempt cleaning trailing commas and unescaped control chars
    try {
      const sanitized = cleaned
        .replace(/,\s*([\}\]])/g, '$1')
        .replace(/[\u0000-\u001F\u007F-\u009F]/g, (c) => {
          if (c === '\n') return '\\n';
          if (c === '\r') return '\\r';
          if (c === '\t') return '\\t';
          return '';
        });
      return JSON.parse(sanitized) as T;
    } catch (err2) {
      // Attempt truncated JSON repair
      try {
        const repaired = repairTruncatedJson(cleaned);
        return JSON.parse(repaired) as T;
      } catch (err3) {
        console.warn("safeJsonParse recovery failed. Input snippet:", input.substring(0, 150));
        if (fallback !== undefined) {
          return fallback;
        }
        return null as unknown as T;
      }
    }
  }
}
