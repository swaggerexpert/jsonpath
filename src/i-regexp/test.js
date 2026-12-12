import { constructRegex } from './to-regexp.js';

/**
 * Tests if a string is a valid I-Regexp: it conforms to the I-Regexp syntax
 * and converts to an ECMAScript RegExp, i.e. match() and search() can use it.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9485#section-3
 *
 * @param {unknown} pattern
 * @returns {boolean}
 */
const test = (pattern) => typeof pattern === 'string' && constructRegex(pattern) !== null;

export default test;
