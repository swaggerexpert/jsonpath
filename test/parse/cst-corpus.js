import { assert } from 'chai';
import { jestExpect as expect } from 'mocha-expect-snapshot';

import { parse, CSTTranslator } from '../../src/index.js';
import validJSONPaths from '../fixtures/json-paths-valid.js';
import undefinedFunctionsJSONPaths from '../fixtures/json-paths-undefined-functions.js';

describe('parse', function () {
  context('cst-corpus', function () {
    [...validJSONPaths, ...undefinedFunctionsJSONPaths].forEach((jsonPath) => {
      specify(jsonPath, function () {
        const parseResult = parse(jsonPath, { translator: new CSTTranslator() });

        assert.isTrue(parseResult.result.success);
        expect(parseResult.tree).toMatchSnapshot();
      });
    });
  });
});
