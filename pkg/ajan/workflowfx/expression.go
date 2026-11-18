// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package workflowfx

import (
	"errors"
	"fmt"
	"math"
	"reflect"
	"strconv"
	"strings"
	"unicode/utf8"
)

// The expression language of a step's `if`, `loop.over` and `${{ }}` options.
//
// It is the part of the Expr language (expr-lang/expr) that workflows use,
// evaluated here so the bridge library does not link Expr: Expr's checker
// looks methods up by name through reflect, which keeps every exported method
// of the program in the link (about 2.5 MB of the darwin library, TASK-405).
// This evaluator reads struct fields by name and never calls a method.
//
// Supported:
//   - literals: integers, floats, "double" or 'single' quoted strings, true,
//     false, nil, arrays [a, b] and maps {key: value, "key": value}
//   - names from the environment; a name it lacks is nil
//   - member and index access: a.b, a?.b, a["b"], a[0], a[-1] on maps with
//     string keys, slices, arrays and exported struct fields; strings are not
//     indexed
//   - len(x) for strings (in runes), slices, arrays and maps
//   - arithmetic + - * / % (/ always gives a float), string concatenation +
//   - comparisons == != < > <= >=, in, not in, contains, startsWith, endsWith
//   - logic && || ! and their words and, or, not; ?? and the ternary a ? b : c

var (
	// ErrExpressionSyntax is a step expression that does not parse.
	ErrExpressionSyntax = errors.New("expression syntax error")
	// ErrExpressionEval is a step expression that fails while it runs.
	ErrExpressionEval = errors.New("expression evaluation error")
)

// --- lexer ------------------------------------------------------------------

type tokenKind int

const (
	tokEOF tokenKind = iota
	tokNumber
	tokString
	tokName
	tokOp
)

type token struct {
	kind  tokenKind
	text  string // the operator or name; a string's decoded value
	value any    // a number's value
	pos   int
}

// operators, longest first so "??" wins over "?".
var exprOperators = []string{ //nolint:gochecknoglobals
	"?.", "??", "==", "!=", "<=", ">=", "&&", "||",
	"+", "-", "*", "/", "%", "<", ">", "!", "?", ":", ".", ",", "(", ")", "[", "]", "{", "}",
}

func tokenize(src string) ([]token, error) {
	var tokens []token

	for i := 0; i < len(src); {
		c := src[i]

		switch {
		case c == ' ' || c == '\t' || c == '\n' || c == '\r':
			i++
		case isDigit(c):
			tok, next, err := lexNumber(src, i)
			if err != nil {
				return nil, err
			}

			tokens = append(tokens, tok)
			i = next
		case c == '"' || c == '\'':
			tok, next, err := lexString(src, i)
			if err != nil {
				return nil, err
			}

			tokens = append(tokens, tok)
			i = next
		case isNameStart(c):
			start := i
			for i < len(src) && (isNameStart(src[i]) || isDigit(src[i])) {
				i++
			}

			tokens = append(tokens, token{kind: tokName, text: src[start:i], pos: start})
		default:
			op := ""

			for _, candidate := range exprOperators {
				if strings.HasPrefix(src[i:], candidate) {
					op = candidate

					break
				}
			}

			// "?." before a digit is a ternary over a float, as in a ?.5 : 1.
			if op == "?." && i+2 < len(src) && isDigit(src[i+2]) {
				op = "?"
			}

			if op == "" {
				return nil, fmt.Errorf("%w: unexpected %q at %d", ErrExpressionSyntax, c, i)
			}

			tokens = append(tokens, token{kind: tokOp, text: op, pos: i})
			i += len(op)
		}
	}

	return append(tokens, token{kind: tokEOF, pos: len(src)}), nil
}

func isDigit(c byte) bool { return c >= '0' && c <= '9' }

func isNameStart(c byte) bool {
	return c == '_' || c == '$' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
}

func lexNumber(src string, start int) (token, int, error) {
	i := start
	isFloat := false

	for i < len(src) && (isDigit(src[i]) || src[i] == '_') {
		i++
	}

	if i+1 < len(src) && src[i] == '.' && isDigit(src[i+1]) {
		isFloat = true
		i++

		for i < len(src) && (isDigit(src[i]) || src[i] == '_') {
			i++
		}
	}

	if i < len(src) && (src[i] == 'e' || src[i] == 'E') {
		j := i + 1
		if j < len(src) && (src[j] == '+' || src[j] == '-') {
			j++
		}

		if j < len(src) && isDigit(src[j]) {
			isFloat = true
			i = j

			for i < len(src) && isDigit(src[i]) {
				i++
			}
		}
	}

	text := strings.ReplaceAll(src[start:i], "_", "")

	if isFloat {
		f, err := strconv.ParseFloat(text, 64)
		if err != nil {
			return token{}, 0, fmt.Errorf("%w: number %q at %d", ErrExpressionSyntax, src[start:i], start)
		}

		return token{kind: tokNumber, value: f, pos: start}, i, nil
	}

	n, err := strconv.Atoi(text)
	if err != nil {
		return token{}, 0, fmt.Errorf("%w: number %q at %d", ErrExpressionSyntax, src[start:i], start)
	}

	return token{kind: tokNumber, value: n, pos: start}, i, nil
}

func lexString(src string, start int) (token, int, error) {
	quote := src[start]

	var sb strings.Builder

	for i := start + 1; i < len(src); {
		c := src[i]

		switch {
		case c == quote:
			return token{kind: tokString, text: sb.String(), pos: start}, i + 1, nil
		case c != '\\':
			sb.WriteByte(c)
			i++
		case i+1 >= len(src):
			i++
		default:
			escaped, width, err := lexEscape(src, i+1)
			if err != nil {
				return token{}, 0, err
			}

			sb.WriteString(escaped)
			i += 1 + width
		}
	}

	return token{}, 0, fmt.Errorf("%w: unterminated string at %d", ErrExpressionSyntax, start)
}

// lexEscape decodes the escape after a backslash at i, returning the text and
// how many bytes it took.
func lexEscape(src string, i int) (string, int, error) {
	switch src[i] {
	case 'n':
		return "\n", 1, nil
	case 't':
		return "\t", 1, nil
	case 'r':
		return "\r", 1, nil
	case '\\', '"', '\'':
		return string(src[i]), 1, nil
	case 'u':
		if i+5 <= len(src) {
			if code, err := strconv.ParseUint(src[i+1:i+5], 16, 32); err == nil {
				return string(rune(code)), 5, nil
			}
		}
	}

	return "", 0, fmt.Errorf("%w: unknown escape \\%c at %d", ErrExpressionSyntax, src[i], i-1)
}

// --- parser -----------------------------------------------------------------

type exprNode any

type (
	literalNode struct{ value any }
	nameNode    struct{ name string }
	arrayNode   struct{ items []exprNode }
	mapNode     struct {
		keys   []string
		values []exprNode
	}
	memberNode struct {
		target   exprNode
		key      exprNode
		optional bool
	}
	callNode struct {
		name string
		args []exprNode
	}
	unaryNode struct {
		op      string
		operand exprNode
	}
	binaryNode struct {
		op          string
		left, right exprNode
	}
	ternaryNode struct{ cond, then, otherwise exprNode }
)

// Binding powers, lowest first.
const (
	precTernary = 1 + iota
	precCoalesce
	precOr
	precAnd
	precCompare
	precAdd
	precMul
	precUnary
)

type exprParser struct {
	tokens []token
	pos    int
}

// parseExpression parses a whole expression.
func parseExpression(src string) (exprNode, error) {
	tokens, err := tokenize(src)
	if err != nil {
		return nil, err
	}

	p := &exprParser{tokens: tokens}

	node, err := p.parse(0)
	if err != nil {
		return nil, err
	}

	if tok := p.peek(); tok.kind != tokEOF {
		return nil, p.unexpected(tok)
	}

	return node, nil
}

func (p *exprParser) peek() token { return p.tokens[p.pos] }

func (p *exprParser) next() token {
	tok := p.tokens[p.pos]
	if tok.kind != tokEOF {
		p.pos++
	}

	return tok
}

func (p *exprParser) isOp(text string) bool {
	tok := p.peek()

	return tok.kind == tokOp && tok.text == text
}

func (p *exprParser) expect(text string) error {
	if !p.isOp(text) {
		return fmt.Errorf("%w: expected %q, got %s", ErrExpressionSyntax, text, describeToken(p.peek()))
	}

	p.next()

	return nil
}

func (p *exprParser) unexpected(tok token) error {
	return fmt.Errorf("%w: unexpected %s", ErrExpressionSyntax, describeToken(tok))
}

func describeToken(tok token) string {
	switch tok.kind {
	case tokEOF:
		return "end of expression"
	case tokNumber:
		return fmt.Sprintf("number at %d", tok.pos)
	case tokString:
		return fmt.Sprintf("string at %d", tok.pos)
	case tokName, tokOp:
		return fmt.Sprintf("%q at %d", tok.text, tok.pos)
	}

	return "token"
}

// infixOp reads the binary operator at the cursor without moving it: its
// name, binding power and how many tokens it spans ("not in" spans two).
func (p *exprParser) infixOp() (string, int, int) {
	tok := p.peek()

	switch tok.kind {
	case tokOp:
		switch tok.text {
		case "?":
			return "?", precTernary, 1
		case "??":
			return "??", precCoalesce, 1
		case "||":
			return "||", precOr, 1
		case "&&":
			return "&&", precAnd, 1
		case "==", "!=", "<", ">", "<=", ">=":
			return tok.text, precCompare, 1
		case "+", "-":
			return tok.text, precAdd, 1
		case "*", "/", "%":
			return tok.text, precMul, 1
		}
	case tokName:
		switch tok.text {
		case "or":
			return "||", precOr, 1
		case "and":
			return "&&", precAnd, 1
		case "in", "contains", "startsWith", "endsWith":
			return tok.text, precCompare, 1
		case "not":
			if after := p.tokens[p.pos+1]; after.kind == tokName && after.text == "in" {
				return "not in", precCompare, 2
			}
		}
	case tokEOF, tokNumber, tokString:
	}

	return "", 0, 0
}

// parse reads an expression whose operators bind tighter than minPrec.
func (p *exprParser) parse(minPrec int) (exprNode, error) {
	left, err := p.parseUnary()
	if err != nil {
		return nil, err
	}

	for {
		op, prec, width := p.infixOp()
		if op == "" || prec <= minPrec {
			return left, nil
		}

		p.pos += width

		if op == "?" {
			then, err := p.parse(0)
			if err != nil {
				return nil, err
			}

			if err := p.expect(":"); err != nil {
				return nil, err
			}

			// Right-associative: a ? b : c ? d : e.
			otherwise, err := p.parse(precTernary - 1)
			if err != nil {
				return nil, err
			}

			left = ternaryNode{cond: left, then: then, otherwise: otherwise}

			continue
		}

		right, err := p.parse(prec)
		if err != nil {
			return nil, err
		}

		left = binaryNode{op: op, left: left, right: right}
	}
}

func (p *exprParser) parseUnary() (exprNode, error) {
	tok := p.peek()

	isUnary := (tok.kind == tokOp && (tok.text == "!" || tok.text == "-" || tok.text == "+")) ||
		(tok.kind == tokName && tok.text == "not")
	if !isUnary {
		return p.parsePostfix()
	}

	p.next()

	operand, err := p.parse(precUnary - 1)
	if err != nil {
		return nil, err
	}

	op := tok.text
	if op == "not" {
		op = "!"
	}

	return unaryNode{op: op, operand: operand}, nil
}

func (p *exprParser) parsePostfix() (exprNode, error) {
	node, err := p.parsePrimary()
	if err != nil {
		return nil, err
	}

	for {
		switch {
		case p.isOp(".") || p.isOp("?."):
			optional := p.next().text == "?."

			name := p.next()
			if name.kind != tokName {
				return nil, p.unexpected(name)
			}

			node = memberNode{target: node, key: literalNode{value: name.text}, optional: optional}
		case p.isOp("["):
			p.next()

			key, err := p.parse(0)
			if err != nil {
				return nil, err
			}

			if err := p.expect("]"); err != nil {
				return nil, err
			}

			node = memberNode{target: node, key: key}
		case p.isOp("("):
			name, ok := node.(nameNode)
			if !ok {
				return nil, fmt.Errorf("%w: only a function name can be called", ErrExpressionSyntax)
			}

			args, err := p.parseList(")")
			if err != nil {
				return nil, err
			}

			node = callNode{name: name.name, args: args}
		default:
			return node, nil
		}
	}
}

// parseList reads comma-separated expressions after an opening bracket, up to
// the closing one; a trailing comma is allowed.
func (p *exprParser) parseList(closing string) ([]exprNode, error) {
	p.next()

	items := []exprNode{}

	for !p.isOp(closing) {
		item, err := p.parse(0)
		if err != nil {
			return nil, err
		}

		items = append(items, item)

		if !p.isOp(",") {
			break
		}

		p.next()
	}

	if err := p.expect(closing); err != nil {
		return nil, err
	}

	return items, nil
}

func (p *exprParser) parsePrimary() (exprNode, error) {
	tok := p.peek()

	switch tok.kind {
	case tokNumber:
		p.next()

		return literalNode{value: tok.value}, nil
	case tokString:
		p.next()

		return literalNode{value: tok.text}, nil
	case tokName:
		p.next()

		switch tok.text {
		case "true":
			return literalNode{value: true}, nil
		case "false":
			return literalNode{value: false}, nil
		case "nil":
			return literalNode{value: nil}, nil
		}

		return nameNode{name: tok.text}, nil
	case tokOp:
		switch tok.text {
		case "(":
			p.next()

			node, err := p.parse(0)
			if err != nil {
				return nil, err
			}

			if err := p.expect(")"); err != nil {
				return nil, err
			}

			return node, nil
		case "[":
			items, err := p.parseList("]")
			if err != nil {
				return nil, err
			}

			return arrayNode{items: items}, nil
		case "{":
			return p.parseMap()
		}
	case tokEOF:
	}

	return nil, p.unexpected(tok)
}

func (p *exprParser) parseMap() (exprNode, error) {
	p.next()

	node := mapNode{}

	for !p.isOp("}") {
		key := p.next()
		if key.kind != tokName && key.kind != tokString {
			return nil, p.unexpected(key)
		}

		if err := p.expect(":"); err != nil {
			return nil, err
		}

		value, err := p.parse(0)
		if err != nil {
			return nil, err
		}

		node.keys = append(node.keys, key.text)
		node.values = append(node.values, value)

		if !p.isOp(",") {
			break
		}

		p.next()
	}

	if err := p.expect("}"); err != nil {
		return nil, err
	}

	return node, nil
}

// --- evaluator --------------------------------------------------------------

// evaluateExpression runs a parsed expression against env.
func evaluateExpression(node exprNode, env map[string]any) (any, error) {
	switch n := node.(type) {
	case literalNode:
		return n.value, nil
	case nameNode:
		return env[n.name], nil
	case arrayNode:
		items := make([]any, len(n.items))

		for i, item := range n.items {
			value, err := evaluateExpression(item, env)
			if err != nil {
				return nil, err
			}

			items[i] = value
		}

		return items, nil
	case mapNode:
		result := make(map[string]any, len(n.keys))

		for i, key := range n.keys {
			value, err := evaluateExpression(n.values[i], env)
			if err != nil {
				return nil, err
			}

			result[key] = value
		}

		return result, nil
	case memberNode:
		return evaluateMember(n, env)
	case callNode:
		return evaluateCall(n, env)
	case unaryNode:
		return evaluateUnary(n, env)
	case binaryNode:
		return evaluateBinary(n, env)
	case ternaryNode:
		cond, err := evaluateBool(n.cond, env, "?:")
		if err != nil {
			return nil, err
		}

		if cond {
			return evaluateExpression(n.then, env)
		}

		return evaluateExpression(n.otherwise, env)
	}

	return nil, fmt.Errorf("%w: unknown node %T", ErrExpressionEval, node)
}

func evaluateBool(node exprNode, env map[string]any, op string) (bool, error) {
	value, err := evaluateExpression(node, env)
	if err != nil {
		return false, err
	}

	b, ok := value.(bool)
	if !ok {
		return false, fmt.Errorf("%w: %s needs a bool, got %s", ErrExpressionEval, op, typeName(value))
	}

	return b, nil
}

func evaluateMember(n memberNode, env map[string]any) (any, error) {
	target, err := evaluateExpression(n.target, env)
	if err != nil {
		return nil, err
	}

	key, err := evaluateExpression(n.key, env)
	if err != nil {
		return nil, err
	}

	if isNil(target) {
		if n.optional {
			return nil, nil
		}

		return nil, fmt.Errorf("%w: cannot read %v from nil", ErrExpressionEval, key)
	}

	return readMember(reflect.ValueOf(target), key)
}

// readMember reads key from a map, slice, array or struct.
func readMember(target reflect.Value, key any) (any, error) {
	for target.Kind() == reflect.Pointer || target.Kind() == reflect.Interface {
		if target.IsNil() {
			return nil, fmt.Errorf("%w: cannot read %v from nil", ErrExpressionEval, key)
		}

		target = target.Elem()
	}

	switch target.Kind() {
	case reflect.Map:
		name, ok := key.(string)
		if !ok || target.Type().Key().Kind() != reflect.String {
			return nil, fmt.Errorf("%w: cannot read %s key from %s", ErrExpressionEval, typeName(key), target.Type())
		}

		value := target.MapIndex(reflect.ValueOf(name).Convert(target.Type().Key()))
		if !value.IsValid() {
			return nil, nil
		}

		return value.Interface(), nil
	case reflect.Slice, reflect.Array:
		index, ok := toInt(key)
		if !ok {
			return nil, fmt.Errorf("%w: cannot index %s with %s", ErrExpressionEval, target.Type(), typeName(key))
		}

		if index < 0 {
			index += target.Len()
		}

		if index < 0 || index >= target.Len() {
			return nil, fmt.Errorf("%w: index %v out of range [0, %d)", ErrExpressionEval, key, target.Len())
		}

		return target.Index(index).Interface(), nil
	case reflect.Struct:
		name, ok := key.(string)
		if !ok {
			return nil, fmt.Errorf("%w: cannot read %s key from %s", ErrExpressionEval, typeName(key), target.Type())
		}

		field, found := target.Type().FieldByName(name)
		if !found || !field.IsExported() {
			return nil, fmt.Errorf("%w: %s has no field %s", ErrExpressionEval, target.Type(), name)
		}

		return target.FieldByIndex(field.Index).Interface(), nil
	default:
		return nil, fmt.Errorf("%w: cannot read %v from %s", ErrExpressionEval, key, target.Type())
	}
}

func evaluateCall(n callNode, env map[string]any) (any, error) {
	if n.name != "len" {
		return nil, fmt.Errorf("%w: unknown function %s", ErrExpressionEval, n.name)
	}

	if len(n.args) != 1 {
		return nil, fmt.Errorf("%w: len takes one argument, got %d", ErrExpressionEval, len(n.args))
	}

	value, err := evaluateExpression(n.args[0], env)
	if err != nil {
		return nil, err
	}

	if s, ok := value.(string); ok {
		return utf8.RuneCountInString(s), nil
	}

	rv := reflect.ValueOf(value)
	switch rv.Kind() { //nolint:exhaustive // every other kind has no length
	case reflect.Slice, reflect.Array, reflect.Map:
		return rv.Len(), nil
	}

	return nil, fmt.Errorf("%w: len of %s", ErrExpressionEval, typeName(value))
}

func evaluateUnary(n unaryNode, env map[string]any) (any, error) {
	if n.op == "!" {
		b, err := evaluateBool(n.operand, env, "!")
		if err != nil {
			return nil, err
		}

		return !b, nil
	}

	value, err := evaluateExpression(n.operand, env)
	if err != nil {
		return nil, err
	}

	if i, ok := toInt(value); ok {
		if n.op == "-" {
			return -i, nil
		}

		return i, nil
	}

	if f, ok := toFloat(value); ok {
		if n.op == "-" {
			return -f, nil
		}

		return f, nil
	}

	return nil, fmt.Errorf("%w: %s needs a number, got %s", ErrExpressionEval, n.op, typeName(value))
}

func evaluateBinary(n binaryNode, env map[string]any) (any, error) {
	switch n.op {
	case "&&", "||":
		left, err := evaluateBool(n.left, env, n.op)
		if err != nil {
			return nil, err
		}

		if (n.op == "&&") != left {
			return left, nil
		}

		return evaluateBool(n.right, env, n.op)
	case "??":
		left, err := evaluateExpression(n.left, env)
		if err != nil {
			return nil, err
		}

		if !isNil(left) {
			return left, nil
		}

		return evaluateExpression(n.right, env)
	}

	left, err := evaluateExpression(n.left, env)
	if err != nil {
		return nil, err
	}

	right, err := evaluateExpression(n.right, env)
	if err != nil {
		return nil, err
	}

	switch n.op {
	case "==":
		return valuesEqual(left, right), nil
	case "!=":
		return !valuesEqual(left, right), nil
	case "<", ">", "<=", ">=":
		return compareValues(n.op, left, right)
	case "in", "not in":
		found, err := contains(right, left)
		if err != nil {
			return nil, err
		}

		return found == (n.op == "in"), nil
	case "contains", "startsWith", "endsWith":
		return stringOperator(n.op, left, right)
	}

	return arithmetic(n.op, left, right)
}

func stringOperator(op string, left, right any) (any, error) {
	l, lok := left.(string)
	r, rok := right.(string)

	if !lok || !rok {
		return nil, fmt.Errorf("%w: %s needs strings, got %s and %s", ErrExpressionEval, op, typeName(left), typeName(right))
	}

	switch op {
	case "contains":
		return strings.Contains(l, r), nil
	case "startsWith":
		return strings.HasPrefix(l, r), nil
	default:
		return strings.HasSuffix(l, r), nil
	}
}

// contains reports whether needle is an element of a slice or array, or a key
// of a map.
func contains(haystack, needle any) (bool, error) {
	if isNil(haystack) {
		return false, nil
	}

	rv := reflect.ValueOf(haystack)

	switch rv.Kind() { //nolint:exhaustive // in reads collections only
	case reflect.Slice, reflect.Array:
		for i := range rv.Len() {
			if valuesEqual(rv.Index(i).Interface(), needle) {
				return true, nil
			}
		}

		return false, nil
	case reflect.Map:
		name, ok := needle.(string)
		if !ok || rv.Type().Key().Kind() != reflect.String {
			return false, nil
		}

		return rv.MapIndex(reflect.ValueOf(name).Convert(rv.Type().Key())).IsValid(), nil
	}

	return false, fmt.Errorf("%w: in needs a slice, array or map, got %s", ErrExpressionEval, typeName(haystack))
}

func arithmetic(op string, left, right any) (any, error) {
	if l, ok := left.(string); ok && op == "+" {
		if r, ok := right.(string); ok {
			return l + r, nil
		}
	}

	li, lInt := toInt(left)
	ri, rInt := toInt(right)

	if lInt && rInt && op != "/" {
		switch op {
		case "+":
			return li + ri, nil
		case "-":
			return li - ri, nil
		case "*":
			return li * ri, nil
		case "%":
			if ri == 0 {
				return nil, fmt.Errorf("%w: integer divide by zero", ErrExpressionEval)
			}

			return li % ri, nil
		}
	}

	lf, lok := toFloat(left)
	rf, rok := toFloat(right)

	if !lok || !rok || op == "%" {
		return nil, fmt.Errorf("%w: invalid operation %s %s %s", ErrExpressionEval, typeName(left), op, typeName(right))
	}

	switch op {
	case "+":
		return lf + rf, nil
	case "-":
		return lf - rf, nil
	case "*":
		return lf * rf, nil
	default:
		return lf / rf, nil
	}
}

func compareValues(op string, left, right any) (bool, error) {
	var cmp int

	if l, ok := left.(string); ok {
		r, ok := right.(string)
		if !ok {
			return false, fmt.Errorf("%w: invalid operation %s %s %s", ErrExpressionEval, typeName(left), op, typeName(right))
		}

		cmp = strings.Compare(l, r)
	} else {
		lf, lok := toFloat(left)
		rf, rok := toFloat(right)

		if !lok || !rok {
			return false, fmt.Errorf("%w: invalid operation %s %s %s", ErrExpressionEval, typeName(left), op, typeName(right))
		}

		switch {
		case lf < rf:
			cmp = -1
		case lf > rf:
			cmp = 1
		}
	}

	switch op {
	case "<":
		return cmp < 0, nil
	case ">":
		return cmp > 0, nil
	case "<=":
		return cmp <= 0, nil
	default:
		return cmp >= 0, nil
	}
}

// valuesEqual compares numbers by value whatever their Go type, treats every
// nil (a typed nil pointer, map or slice too) as nil, and compares the rest
// deeply.
func valuesEqual(left, right any) bool {
	leftNil, rightNil := isNil(left), isNil(right)
	if leftNil || rightNil {
		return leftNil && rightNil
	}

	if li, ok := toInt(left); ok {
		if ri, ok := toInt(right); ok {
			return li == ri
		}
	}

	if lf, ok := toFloat(left); ok {
		if rf, ok := toFloat(right); ok {
			return lf == rf
		}

		return false
	}

	return reflect.DeepEqual(left, right)
}

func isNil(value any) bool {
	if value == nil {
		return true
	}

	rv := reflect.ValueOf(value)

	switch rv.Kind() { //nolint:exhaustive // only these kinds can be nil
	case reflect.Pointer, reflect.Map, reflect.Slice, reflect.Interface, reflect.Func, reflect.Chan:
		return rv.IsNil()
	}

	return false
}

// toInt reads an integer of any Go integer type.
func toInt(value any) (int, bool) {
	rv := reflect.ValueOf(value)

	switch rv.Kind() { //nolint:exhaustive // only integer kinds convert
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return int(rv.Int()), true
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		u := rv.Uint()
		if u > math.MaxInt {
			return 0, false
		}

		return int(u), true
	}

	return 0, false
}

// toFloat reads a number of any Go numeric type.
func toFloat(value any) (float64, bool) {
	rv := reflect.ValueOf(value)

	switch rv.Kind() { //nolint:exhaustive // only numeric kinds convert
	case reflect.Float32, reflect.Float64:
		return rv.Float(), true
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return float64(rv.Int()), true
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return float64(rv.Uint()), true
	}

	return 0, false
}

func typeName(value any) string {
	if value == nil {
		return "nil"
	}

	return reflect.TypeOf(value).String()
}
