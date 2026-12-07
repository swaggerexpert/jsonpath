/**
 * Function expression evaluator.
 *
 * Evaluates function calls like length(@.items), match(@.name, "pattern"), etc.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9535#section-2.4
 */

import evaluateComparable from './comparable.js';
import evaluateFilterQuery from './filter-query.js';
import { hasFunction, getDeclaredSignature } from '../utils/function-signature.js';
import { coerceToValueType, isNodelist, markAsNodelist } from '../utils/guards.js';

/**
 * Evaluate a function argument.
 * Arguments can be:
 * - Literals
 * - Singular queries (@.path, $.path)
 * - Filter queries (for NodesType parameters)
 * - Function expressions (nested calls)
 * - Logical expressions (for LogicalType parameters)
 *
 * Special case: When a TestExpr contains only a FilterQuery,
 * we evaluate it as a nodelist (for functions like count() that expect NodesType).
 *
 * @param {object} ctx - Evaluation context
 * @param {unknown} root - Root value ($)
 * @param {unknown} current - Current value (@)
 * @param {object} arg - Argument AST node
 * @returns {unknown} - Evaluated argument value
 */
const evaluateArgument = (ctx, root, current, arg) => {
  switch (arg.type) {
    case 'Literal':
    case 'RelSingularQuery':
    case 'AbsSingularQuery':
    case 'FunctionExpr':
      return evaluateComparable(ctx, root, current, arg);

    case 'FilterQuery':
      // FilterQuery produces a nodelist (array of values)
      return evaluateFilterQuery(ctx, root, current, arg);

    case 'TestExpr':
      // TestExpr can contain FilterQuery (for NodesType/ValueType) or FunctionExpr
      if (arg.expression.type === 'FilterQuery') {
        // Always return the nodelist - functions handle type coercion internally
        // Per RFC 9535 Section 2.4.1: if a function expects ValueType and gets NodesType,
        // it auto-converts (single node -> value, otherwise -> Nothing)
        return evaluateFilterQuery(ctx, root, current, arg.expression);
      }
      if (arg.expression.type === 'FunctionExpr') {
        // FunctionExpr as argument - evaluate the nested function
        return evaluateComparable(ctx, root, current, arg.expression);
      }
      // Otherwise evaluate as logical expression
      // eslint-disable-next-line no-use-before-define
      return evaluateLogicalExpr(ctx, root, current, arg);

    case 'LogicalOrExpr':
    case 'LogicalAndExpr':
    case 'LogicalNotExpr':
    case 'ComparisonExpr':
      // Import dynamically to avoid circular dependency
      // eslint-disable-next-line no-use-before-define
      return evaluateLogicalExpr(ctx, root, current, arg);

    default:
      return undefined;
  }
};

/**
 * Convert evaluated argument to declared type of the parameter.
 * Per RFC 9535 Section 2.4.2: nodelist is converted to a value for ValueType
 * parameters (single node -> its value, otherwise -> Nothing) and to a boolean
 * for LogicalType parameters (non-empty -> true).
 *
 * @param {unknown} value - Evaluated argument
 * @param {string} [type] - Declared parameter type
 * @returns {unknown}
 */
const convertArgument = (value, type) => {
  if (type === 'ValueType') return coerceToValueType(value);
  if (type === 'LogicalType' && isNodelist(value)) return value.length > 0;
  return value;
};

// Lazy import to avoid circular dependency
let evaluateLogicalExpr;
export const setLogicalExprEvaluator = (fn) => {
  evaluateLogicalExpr = fn;
};

/**
 * Evaluate a function expression.
 *
 * @param {object} ctx - Evaluation context
 * @param {unknown} root - Root value ($)
 * @param {unknown} current - Current value (@)
 * @param {object} node - AST node
 * @param {string} node.name - Function name
 * @param {object[]} node.arguments - Array of argument AST nodes
 * @returns {unknown} - Function result
 */
const evaluateFunctionExpr = (ctx, root, current, node) => {
  const { name, arguments: args } = node;

  if (!hasFunction(ctx.functions, name)) {
    // Unknown function returns Nothing
    return undefined;
  }

  const fn = ctx.functions[name];
  // Only functions declaring their own signature opt in to type conversions
  const signature = getDeclaredSignature(ctx.functions, name);

  // Evaluate all arguments and convert them to declared parameter types
  const evaluatedArgs = args.map((arg, i) =>
    convertArgument(evaluateArgument(ctx, root, current, arg), signature?.params[i]),
  );

  // Call the function with realm and evaluated arguments
  const result = fn(ctx.realm, ...evaluatedArgs);

  // Array returned by NodesType function is a nodelist
  if (signature?.returns === 'NodesType' && Array.isArray(result) && !isNodelist(result)) {
    return markAsNodelist([...result]);
  }

  // Nodelist returned by ValueType function is an array value
  if (signature?.returns === 'ValueType' && isNodelist(result)) {
    return [...result];
  }

  return result;
};

export default evaluateFunctionExpr;
