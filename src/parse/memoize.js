import { identifiers } from 'apg-lite';

/**
 * Rules the grammar attempts more than once at the same input position.
 *
 * A function expression is tried as a comparable (comparison-expr), as a test
 * expression (test-expr) and as a function argument, a filter query as a test
 * expression and as a function argument. Without memoization every nesting
 * level repeats the parse of everything nested in it, so parsing time grows
 * exponentially with the nesting depth.
 */
const MEMOIZED_RULES = ['function-expr', 'filter-query'];

/**
 * Memoizes the result of MEMOIZED_RULES per input position (packrat parsing).
 * The grammar has no look-ahead operators and no UDTs, so the result of a rule
 * depends on its position only. The parser must be used for a single parse.
 *
 * The parser gets a wrapper of its AST (translator) collecting the AST records
 * in a log. A memoized match replaces its records in the log by a reference to
 * them, so reusing it costs one log entry, however large the match. The
 * translator is not modified during parsing.
 *
 * Returns a function pushing the logged records to the translator, in the order
 * the parser produced them without memoization. Call it after parsing, also when
 * parsing throws, to leave the translator as it would be without memoization.
 */
const memoize = (parser) => {
  const translator = parser.ast;
  // records ([isDown, callbackIndex, name, phraseIndex, phraseLength]) and memoized matches
  const log = [];
  // log length at the start of each memoized rule being parsed
  const starts = [];

  if (translator) {
    parser.ast = {
      init: (rules, udts, chars) => translator.init(rules, udts, chars),
      ruleDefined: (index) => translator.ruleDefined(index),
      udtDefined: (index) => translator.udtDefined(index),
      down: (callbackIndex, name) => {
        log.push([true, callbackIndex, name]);
      },
      up: (callbackIndex, name, phraseIndex, phraseLength) => {
        log.push([false, callbackIndex, name, phraseIndex, phraseLength]);
      },
      getLength: () => log.length,
      setLength: (length) => {
        log.length = length;
      },
    };
  }

  MEMOIZED_RULES.forEach((ruleName) => {
    const results = new Map();

    parser.callbacks[ruleName] = (sysData, chars, phraseIndex) => {
      if (sysData.state === identifiers.ACTIVE) {
        const result = results.get(phraseIndex);

        if (result === undefined) {
          // first attempt at this position: let the parser execute the rule
          starts.push(log.length);
          return;
        }

        if (result.entries) log.push(result);
        sysData.state = result.state;
        sysData.phraseLength = result.phraseLength;
        return;
      }

      const start = starts.pop();
      const result = { state: sysData.state, phraseLength: sysData.phraseLength };
      if (translator && result.state !== identifiers.NOMATCH) {
        result.entries = log.slice(start);
        log.length = start;
        log.push(result);
      }
      results.set(phraseIndex, result);
    };
  });

  const push = (entries) => {
    entries.forEach((entry) => {
      if (!Array.isArray(entry)) {
        push(entry.entries);
      } else if (entry[0]) {
        translator.down(entry[1], entry[2]);
      } else {
        translator.up(entry[1], entry[2], entry[3], entry[4]);
      }
    });
  };

  return () => {
    if (translator) push(log);
  };
};

export default memoize;
