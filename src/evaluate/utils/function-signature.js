/**
 * Function registry utilities.
 *
 * A function registry maps function names to implementations.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9535#section-2.4.1
 */

import * as builtinFunctions from '../functions/index.js';

/**
 * Assert that value can be used as a function registry.
 * Functions and arrays are rejected; their own methods (call, concat, ...)
 * would otherwise be resolved as registry functions.
 *
 * @param {unknown} functions
 */
export const assertFunctionRegistry = (functions) => {
  if (functions === null || typeof functions !== 'object' || Array.isArray(functions)) {
    throw new TypeError('Function registry must be an object');
  }
};

/**
 * Check if function is defined in the registry.
 * Functions may be inherited, but `constructor` (the only member of
 * Object.prototype that is a valid function name) must be an own property.
 *
 * @param {object} functions - Function registry
 * @param {string} name - Function name
 * @returns {boolean}
 */
export const hasFunction = (functions, name) => {
  if (typeof functions[name] !== 'function') return false;

  return name !== 'constructor' || Object.prototype.hasOwnProperty.call(functions, name);
};

/**
 * Get type signature used for well-typedness validation.
 * Only RFC 9535 built-in functions have a signature; functions overriding
 * them are validated against the signature of the built-in.
 *
 * @param {object} functions - Function registry
 * @param {string} name - Function name
 * @returns {{ params: string[], returns: string } | undefined}
 */
export const getFunctionSignature = (functions, name) => {
  if (!hasFunction(functions, name)) return undefined;

  return builtinFunctions[name]?.signature;
};
