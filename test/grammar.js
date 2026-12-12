import * as fs from 'node:fs';
import * as path from 'node:path';
import { assert } from 'chai';

import { Grammar } from '../src/index.js';
import IRegexpGrammar from '../src/i-regexp/grammar.js';

describe('SABNF', function () {
  it('should export Grammar', function () {
    assert.isFunction(Grammar);
  });

  [
    ['JSONPath', Grammar, ['grammar.bnf']],
    ['I-Regexp', IRegexpGrammar, ['i-regexp', 'grammar.bnf']],
  ].forEach(([name, GrammarClass, abnfPath]) => {
    it(`should convert ${name} grammar to string`, function () {
      const abnfFilePath = path.join('..', 'src', ...abnfPath);
      const abnf = fs.readFileSync(new URL(abnfFilePath, import.meta.url)).toString();

      assert.strictEqual(abnf, new GrammarClass().toString());
    });
  });
});
