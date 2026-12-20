import { Parser, Stats } from 'apg-lite';

import Trace from './trace/Trace.js';
import memoize from './memoize.js';

import Grammar from '../grammar.js';
import ASTTranslator from './translators/ASTTranslator/index.js';
import JSONPathParseError from '../errors/JSONPathParseError.js';
import { FunctionSignatureError } from '../evaluate/utils/function-signature.js';

const grammar = new Grammar();

/**
 * Parses, tracing with an instance of the given class when the trace option is set.
 * Internal: evaluate traces with ExpectationsTrace, which skips the textual trace.
 */
export const parseWith = (
  TraceClass,
  jsonPath,
  {
    normalized = false,
    stats = false,
    trace = false,
    functions,
    translator = new ASTTranslator({ functions }),
  } = {},
) => {
  if (typeof jsonPath !== 'string') {
    throw new TypeError('JSONPath must be a string');
  }

  try {
    const parser = new Parser();

    if (translator) parser.ast = translator;
    if (stats) parser.stats = new Stats();
    if (trace) parser.trace = new TraceClass();

    const startRule = normalized ? 'normalized-path' : 'jsonpath-query';
    const pushRecords = memoize(parser);
    let result;
    try {
      result = parser.parse(grammar, startRule, jsonPath);
    } finally {
      pushRecords();
    }

    return {
      result,
      tree: result.success && translator ? translator.getTree() : undefined,
      stats: parser.stats,
      trace: parser.trace,
    };
  } catch (error) {
    // Malformed function signature is a registry error, not a JSONPath error
    if (error instanceof FunctionSignatureError) throw error;

    // Provide specific error message for semantic validation errors
    const message =
      error instanceof RangeError
        ? `Invalid JSONPath expression: ${error.message}`
        : 'Unexpected error during JSONPath parsing';
    throw new JSONPathParseError(message, {
      cause: error,
      jsonPath,
    });
  }
};

const parse = (jsonPath, options) => parseWith(Trace, jsonPath, options);

export default parse;
