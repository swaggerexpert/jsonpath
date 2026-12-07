import { Parser, Stats } from 'apg-lite';

import Trace from './trace/Trace.js';

import Grammar from '../grammar.js';
import ASTTranslator from './translators/ASTTranslator/index.js';
import JSONPathParseError from '../errors/JSONPathParseError.js';
import { FunctionSignatureError } from '../evaluate/utils/function-signature.js';

const grammar = new Grammar();

const parse = (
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
    if (trace) parser.trace = new Trace();

    const startRule = normalized ? 'normalized-path' : 'jsonpath-query';
    const result = parser.parse(grammar, startRule, jsonPath);

    return {
      result,
      tree: result.success && translator ? parser.ast.getTree() : undefined,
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

export default parse;
