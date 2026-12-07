export default [
  '',
  '$$',
  '$[?(@.price > 10)', // missing closing bracket
  "$['unclosed]", // unclosed string literal
  "$['key']extra", // trailing junk
  '$[1 2]', // missing comma
  '$[1,,2]', // double comma
  '$[?]', // empty filter
  '$[?(@.price >)]', // incomplete filter
  "$['\u0001']", // invalid control char
  '$[??(@.price)]', // invalid filter syntax
  '$[?(@.price => 10)]', // invalid comparison operator
  "$.store.book[1]['title]", // unclosed quote
  "$[?match(@.a, 'b')", // missing bracket
  "$[?(@.a == 'b')", // unclosed filter
  "$['key'][?]", // empty filter after key
  "$['unterminated]", // another broken string
  '$[', // just an open bracket
  '$.store[.book]', // invalid selector inside brackets
  '$[0,]', // trailing comma in selector

  // Semantic errors per RFC 9535 Section 2.4.9 (syntactically valid but semantically invalid)
  '$[?length(@.*) < 3]', // non-singular query @.* for ValueType parameter
  '$[?count(1) == 1]', // literal for NodesType parameter
  '$[?count(foo(@.*)) == 1]', // undefined function for NodesType parameter
  '$[?length(@.a == 1) == 1]', // logical expression for ValueType parameter
  "$[?match(@.a, 1 == 1)]", // logical expression for ValueType parameter
  '$[?count(@.a && @.b) == 1]', // logical expression for NodesType parameter
  "$[?match(@.timezone, 'Europe/.*') == true]", // comparing LogicalType result
  '$[?value(@..color)]', // ValueType function used as existence test
  '$[?@.a && value(@.b)]', // ValueType function used as existence test in logical AND
  '$[?@.a || value(@.*)]', // ValueType function used as existence test in logical OR
  '$[?@.a && !length(@.b)]', // ValueType function used as negated existence test
  '$[?!(@.a && length(@.b))]', // ValueType function used as existence test in negated parens
  "$[?length(match(@.a, 'a.')) == 1]", // LogicalType function for ValueType parameter
  "$[?count(match(@.a, 'a.')) == 1]", // LogicalType function for NodesType parameter
  '$[?foo(@.a)]', // undefined function
  "$[?a() == 'b']", // undefined function in comparison
  '$[?length(a()) == 1]', // undefined function as argument
  '$[?constructor(@.a)]', // undefined function named as Object.prototype member
];
