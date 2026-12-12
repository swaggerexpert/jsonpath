/**
 * Conversion of I-Regexp (RFC 9485) patterns to ECMAScript regular expressions,
 * used by JSONPath match() and search() functions.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9485 - I-Regexp specification
 * @see https://www.rfc-editor.org/rfc/rfc9535#section-2.4.6 - match() function
 * @see https://www.rfc-editor.org/rfc/rfc9535#section-2.4.7 - search() function
 */

import { Parser } from 'apg-lite';

import Grammar from './grammar.js';

const grammar = new Grammar();

/**
 * Compiled patterns are cached, least recently used evicted first. Both limits keep
 * the memory held by the cache bounded when patterns come from untrusted input.
 * Only the most recent pattern over the length limit is kept, so a long pattern
 * literal is not validated again for every node it is tested against.
 */
export const REGEXP_CACHE_MAX_ENTRIES = 1000;
export const REGEXP_CACHE_MAX_PATTERN_LENGTH = 1000;

const regexpCache = new Map();
let lastLongPattern = { cacheKey: undefined, regex: null };

/**
 * Cache a compiled pattern (or null for an invalid one) and return it.
 *
 * @param {string} pattern
 * @param {string} cacheKey
 * @param {RegExp | null} regex
 * @returns {RegExp | null}
 */
const cacheRegex = (pattern, cacheKey, regex) => {
  if (pattern.length > REGEXP_CACHE_MAX_PATTERN_LENGTH) {
    lastLongPattern = { cacheKey, regex };
    return regex;
  }
  if (regexpCache.size >= REGEXP_CACHE_MAX_ENTRIES) {
    regexpCache.delete(regexpCache.keys().next().value);
  }
  regexpCache.set(cacheKey, regex);
  return regex;
};

/**
 * Check that pattern conforms to the I-Regexp syntax (RFC 9485 Section 3).
 * Throws RangeError when parsing exceeds the call stack.
 *
 * @param {string} pattern
 * @returns {boolean}
 */
const isIRegexpSyntax = (pattern) => new Parser().parse(grammar, 'i-regexp', pattern).success;

/**
 * Map a valid I-Regexp to an ECMAScript regex pattern (RFC 9485 Section 5.3):
 * - `.` outside character classes becomes `[^\n\r]` (I-Regexp dot doesn't match newlines)
 * - `\-` outside character classes becomes `-` (ECMAScript Unicode mode allows
 *   the escape only in character classes)
 * - `^` and `$` outside character classes become `\^` and `\$`: I-Regexp has no
 *   assertions, they are ordinary characters (RFC 9485 Section 3)
 *
 * Scanning character by character is exact only for patterns conforming to the grammar,
 * which allows `[` and `]` nowhere unescaped except as character class delimiters.
 *
 * @param {string} pattern - Pattern conforming to the I-Regexp syntax
 * @returns {string}
 */
const mapIRegexp = (pattern) => {
  let result = '';
  let inCharClass = false;
  let i = 0;

  while (i < pattern.length) {
    const ch = pattern[i];

    if (ch === '\\') {
      const next = pattern[i + 1];
      result += !inCharClass && next === '-' ? '-' : ch + next;
      i += 2;
      continue;
    }

    if (ch === '[') inCharClass = true;
    else if (ch === ']') inCharClass = false;

    if (inCharClass) result += ch;
    else if (ch === '.') result += '[^\\n\\r]';
    else if (ch === '^' || ch === '$') result += `\\${ch}`;
    else result += ch;
    i += 1;
  }

  return result;
};

/**
 * Construct a RegExp from I-Regexp pattern.
 * Validates the pattern, maps it to ECMAScript, and caches the result
 * (see REGEXP_CACHE_MAX_ENTRIES and REGEXP_CACHE_MAX_PATTERN_LENGTH).
 *
 * @param {string} pattern - I-Regexp pattern
 * @param {boolean} [anchor=false] - If true, anchor pattern with ^(?:...)$
 * @returns {RegExp | null} - Compiled regex or null if invalid
 */
export const constructRegex = (pattern, anchor = false) => {
  const cacheKey = anchor ? `anchored:${pattern}` : `unanchored:${pattern}`;

  const cached = regexpCache.get(cacheKey);
  if (cached !== undefined) {
    // re-insert to mark the entry as most recently used
    regexpCache.delete(cacheKey);
    return cacheRegex(pattern, cacheKey, cached);
  }
  if (lastLongPattern.cacheKey === cacheKey) return lastLongPattern.regex;

  let regex = null;
  try {
    if (isIRegexpSyntax(pattern)) {
      const mapped = mapIRegexp(pattern);
      regex = new RegExp(anchor ? `^(?:${mapped})$` : mapped, 'u');
    }
  } catch (error) {
    // Not caching anything but SyntaxError (conforming syntax ECMAScript rejects, e.g. out of
    // order range `[z-a]` or quantifier `a{2,1}`): exceeding the call stack depends on the
    // caller's stack depth too, so the same pattern can succeed in a later call.
    if (!(error instanceof SyntaxError)) return null;
  }

  return cacheRegex(pattern, cacheKey, regex);
};

/**
 * Convert an I-Regexp pattern to an ECMAScript RegExp (RFC 9485 Section 5.3).
 * Returns a new RegExp on every call, so callers cannot affect the cached instances.
 *
 * @param {string} pattern - I-Regexp pattern
 * @param {object} [options]
 * @param {boolean} [options.anchor=false] - If true, the RegExp matches the entire string
 * @returns {RegExp | null} - RegExp or null if pattern is not a valid I-Regexp
 */
export const toRegExp = (pattern, { anchor = false } = {}) => {
  if (typeof pattern !== 'string') return null;

  const regex = constructRegex(pattern, anchor);
  return regex === null ? null : new RegExp(regex.source, regex.flags);
};
