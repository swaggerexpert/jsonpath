/**
 * Function registry utilities.
 *
 * A function registry maps function names to implementations. An implementation
 * may declare its RFC 9535 type signature via a `signature` property:
 *
 *   fn.signature = { params: ['ValueType'], returns: 'LogicalType' };
 *
 * @see https://www.rfc-editor.org/rfc/rfc9535#section-2.4.1
 */

import * as builtinFunctions from '../functions/index.js';

const FUNCTION_TYPES = ['ValueType', 'LogicalType', 'NodesType'];

/**
 * Thrown when a function declares a malformed type signature.
 */
export class FunctionSignatureError extends TypeError {}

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

const assertSignature = (name, signature) => {
  const isValid =
    signature !== null &&
    typeof signature === 'object' &&
    Array.isArray(signature.params) &&
    // spread to validate holes of sparse arrays as well
    [...signature.params].every((type) => FUNCTION_TYPES.includes(type)) &&
    FUNCTION_TYPES.includes(signature.returns);

  if (!isValid) {
    throw new FunctionSignatureError(
      `Function ${name}() has invalid signature; expected { params: [...], returns } with types ${FUNCTION_TYPES.join(', ')}`,
    );
  }
};

/**
 * Get type signature declared by a function defined in the registry.
 *
 * @param {object} functions - Function registry
 * @param {string} name - Function name
 * @returns {{ params: string[], returns: string } | undefined}
 */
export const getDeclaredSignature = (functions, name) => {
  if (!hasFunction(functions, name)) return undefined;

  const { signature } = functions[name];
  if (signature === undefined) return undefined;

  assertSignature(name, signature);
  return signature;
};

/**
 * Get type signature used for well-typedness validation.
 * Functions overriding RFC 9535 built-ins without declaring a signature
 * are validated against the signature of the built-in.
 *
 * @param {object} functions - Function registry
 * @param {string} name - Function name
 * @returns {{ params: string[], returns: string } | undefined}
 */
export const getFunctionSignature = (functions, name) => {
  if (!hasFunction(functions, name)) return undefined;

  return getDeclaredSignature(functions, name) ?? builtinFunctions[name]?.signature;
};
