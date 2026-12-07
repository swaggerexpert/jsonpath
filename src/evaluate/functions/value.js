/**
 * RFC 9535 value() function.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9535#section-2.4.7
 *
 * Parameters:
 *   NodesType (nodelist)
 *
 * Returns:
 *   ValueType (the single value or Nothing)
 *
 * Result:
 *   - If nodelist has exactly one node: that node's value
 *   - Otherwise: Nothing (undefined)
 */

import { isNodelist } from '../utils/guards.js';

/**
 * Extract the single value from a nodelist.
 *
 * @param {object} realm - Evaluation realm (unused, for consistent signature)
 * @param {unknown} nodelist - A nodelist (array of values)
 * @returns {unknown} - The single value or Nothing (undefined)
 */
const value = (realm, nodelist) => {
  if (isNodelist(nodelist) && nodelist.length === 1) {
    return nodelist[0];
  }
  // Nothing for empty nodelist, multiple values, or non-nodelist
  return undefined;
};

// RFC 9535 signature of the built-in is immutable
Object.defineProperty(value, 'signature', {
  value: Object.freeze({ params: Object.freeze(['NodesType']), returns: 'ValueType' }),
  enumerable: true,
});

export default value;
