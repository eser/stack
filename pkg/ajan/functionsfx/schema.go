// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package functionsfx

import (
	"cmp"
	"encoding"
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"time"
	"unicode"
)

// Errors of SchemaOf.
var (
	// ErrUnsupportedType is returned for a Go type JSON cannot carry: a
	// channel, a function, a complex number, or a map whose key is not a string.
	ErrUnsupportedType = errors.New("type has no JSON Schema")
	// ErrRecursiveType is returned for a struct that holds itself. The schema
	// has no references yet, so a recursive type is not described.
	ErrRecursiveType = errors.New("recursive type has no JSON Schema")
)

// SchemaOf derives the JSON Schema (draft 2020-12) of the Go type T, the way
// encoding/json reads and writes it, so the Go struct of a function is the
// source of its schema and of the TypeScript types generated from it (ADR 0011).
//
//   - A struct is an object. A field is named by its json tag, is skipped by
//     `json:"-"` or when it is not exported, and is required unless the tag has
//     omitempty or omitzero. A `description:"text"` tag becomes its description.
//     The schema does not forbid additional properties, as the decoder ignores
//     unknown fields.
//   - An embedded struct, or pointer to one, without a json name gives its
//     fields to the outer struct, with the rules encoding/json uses when two
//     fields share a name. A field reached through an embedded pointer is
//     optional, as encoding/json leaves it out when the pointer is nil.
//   - A pointer, slice or map encodes nil as null, so it is nullable unless the
//     field is optional (omitempty or omitzero leave nil out).
//   - A slice or array is an array, and a map with a string key is an object
//     whose values have the schema of the element. []byte is a base64 string;
//     a [N]byte array is an array of integers.
//   - Integers are "integer" and floats "number". The `,string` tag option
//     makes a boolean, integer or float field a string, as encoding/json
//     quotes it.
//   - any, json.RawMessage and other interfaces have no type, so they accept
//     anything. time.Time is a date-time string.
//   - A type with a MarshalJSON or UnmarshalJSON method writes and reads what
//     the method says, which no reflection can see, so it has no type either.
//     A type with a MarshalText method is a string.
//
// A struct that holds itself, and a type JSON cannot carry, are errors.
func SchemaOf[T any]() (json.RawMessage, error) {
	typ := reflect.TypeFor[T]()

	node, err := schemaOfType(typ, map[reflect.Type]bool{})
	if err != nil {
		return nil, fmt.Errorf("schema of %s: %w", typ, err)
	}

	encoded, err := json.Marshal(nullable(typ, node))
	if err != nil {
		return nil, fmt.Errorf("encode the schema of %s: %w", typ, err)
	}

	return encoded, nil
}

// WithSchemasOf sets the input and output schemas of a function from its Go
// types. A type that has no schema makes NewFunction fail with SchemaOf's error.
func WithSchemasOf[I, O any]() Option {
	return func(descriptor *Descriptor) error {
		input, err := SchemaOf[I]()
		if err != nil {
			return err
		}

		output, err := SchemaOf[O]()
		if err != nil {
			return err
		}

		descriptor.InputSchema = input
		descriptor.OutputSchema = output

		return nil
	}
}

type schemaNode = map[string]any

var (
	timeType            = reflect.TypeFor[time.Time]()
	rawMessageType      = reflect.TypeFor[json.RawMessage]()
	marshalerType       = reflect.TypeFor[json.Marshaler]()
	unmarshalerType     = reflect.TypeFor[json.Unmarshaler]()
	textMarshalerType   = reflect.TypeFor[encoding.TextMarshaler]()
	textUnmarshalerType = reflect.TypeFor[encoding.TextUnmarshaler]()
)

// schemaOfType answers the schema of a value of typ that is not nil. The place
// that holds the value decides whether nil is possible; see nullable.
func schemaOfType(typ reflect.Type, inProgress map[reflect.Type]bool) (schemaNode, error) {
	switch typ {
	case timeType:
		return schemaNode{"type": "string", "format": "date-time"}, nil
	case rawMessageType:
		return schemaNode{}, nil
	}

	if typ.Kind() != reflect.Pointer && typ.Kind() != reflect.Interface {
		if node, decided, err := schemaOfMethods(typ, inProgress); decided || err != nil {
			return node, err
		}
	}

	return schemaOfKind(typ, inProgress)
}

// schemaOfMethods answers the schema of a type whose JSON form its methods
// decide. A MarshalJSON or UnmarshalJSON method, on the type or its pointer,
// can write and read anything, so the schema accepts anything. A MarshalText
// method on the type writes a string. A text method on the pointer only is used
// when encoding/json can take the value's address and not otherwise, so the
// value is a string only when its Go structure is one as well.
func schemaOfMethods(typ reflect.Type, inProgress map[reflect.Type]bool) (schemaNode, bool, error) {
	pointer := reflect.PointerTo(typ)

	switch {
	case typ.Implements(marshalerType), pointer.Implements(marshalerType), pointer.Implements(unmarshalerType):
		return schemaNode{}, true, nil
	case typ.Implements(textMarshalerType):
		return schemaNode{"type": "string"}, true, nil
	case pointer.Implements(textMarshalerType), pointer.Implements(textUnmarshalerType):
		structural, err := schemaOfKind(typ, inProgress)
		if err != nil {
			return nil, true, err
		}

		if structural["type"] == "string" && len(structural) == 1 {
			return structural, true, nil
		}

		return schemaNode{}, true, nil
	default:
		return nil, false, nil
	}
}

func schemaOfKind(typ reflect.Type, inProgress map[reflect.Type]bool) (schemaNode, error) {
	switch typ.Kind() { //nolint:exhaustive // the other kinds have no JSON form
	case reflect.Bool:
		return schemaNode{"type": "boolean"}, nil
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr:
		return schemaNode{"type": "integer"}, nil
	case reflect.Float32, reflect.Float64:
		return schemaNode{"type": "number"}, nil
	case reflect.String:
		return schemaNode{"type": "string"}, nil
	case reflect.Interface:
		return schemaNode{}, nil
	case reflect.Pointer:
		return schemaOfType(typ.Elem(), inProgress)
	case reflect.Slice, reflect.Array:
		if isByteSlice(typ) {
			return schemaNode{"type": "string", "contentEncoding": "base64"}, nil
		}

		items, err := schemaOfType(typ.Elem(), inProgress)
		if err != nil {
			return nil, err
		}

		return schemaNode{"type": "array", "items": nullable(typ.Elem(), items)}, nil
	case reflect.Map:
		if typ.Key().Kind() != reflect.String {
			return nil, fmt.Errorf("%w: map key %s is not a string", ErrUnsupportedType, typ.Key())
		}

		values, err := schemaOfType(typ.Elem(), inProgress)
		if err != nil {
			return nil, err
		}

		return schemaNode{"type": "object", "additionalProperties": nullable(typ.Elem(), values)}, nil
	case reflect.Struct:
		return schemaOfStruct(typ, inProgress)
	default:
		return nil, fmt.Errorf("%w: %s", ErrUnsupportedType, typ)
	}
}

// isByteSlice reports whether encoding/json writes typ as a base64 string: a
// slice, not an array, of bytes whose element has no marshal method.
func isByteSlice(typ reflect.Type) bool {
	if typ.Kind() != reflect.Slice || typ.Elem().Kind() != reflect.Uint8 {
		return false
	}

	element := reflect.PointerTo(typ.Elem())

	return !element.Implements(marshalerType) && !element.Implements(textMarshalerType)
}

// nullable lets node take null when encoding/json writes a nil value of typ as
// null: a nil pointer, and a nil slice or map whose type has no marshal method
// (a MarshalText method writes a nil slice as a string).
func nullable(typ reflect.Type, node schemaNode) schemaNode {
	if len(node) == 0 {
		return node // it accepts null already
	}

	switch typ.Kind() { //nolint:exhaustive // the other kinds are never null
	case reflect.Pointer:
	case reflect.Slice, reflect.Map:
		if typ.Implements(marshalerType) || typ.Implements(textMarshalerType) {
			return node
		}
	default:
		return node
	}

	return schemaNode{"anyOf": []schemaNode{node, {"type": "null"}}}
}

// fieldOf is one JSON field of a struct.
type fieldOf struct {
	schema   schemaNode
	name     string
	index    []int
	tagged   bool
	required bool
}

func schemaOfStruct(typ reflect.Type, inProgress map[reflect.Type]bool) (schemaNode, error) {
	if inProgress[typ] {
		return nil, fmt.Errorf("%w: %s", ErrRecursiveType, typ)
	}

	inProgress[typ] = true

	defer delete(inProgress, typ)

	fields, err := fieldsOf(typ, inProgress)
	if err != nil {
		return nil, err
	}

	properties := schemaNode{}
	required := make([]string, 0, len(fields))

	for _, field := range fields {
		properties[field.name] = field.schema

		if field.required {
			required = append(required, field.name)
		}
	}

	node := schemaNode{"type": "object", "properties": properties}
	if len(required) > 0 {
		node["required"] = required
	}

	return node, nil
}

// embeddedOf is an embedded struct whose fields a level of fieldsOf collects.
type embeddedOf struct {
	typ   reflect.Type
	index []int
	// throughPointer is set when an embedded pointer leads to it, so that its
	// fields are left out when the pointer is nil.
	throughPointer bool
}

// fieldsOf answers the JSON fields of a struct in the order of its Go fields.
// It follows typeFields of encoding/json: it walks embedded structs level by
// level, and of the fields that share a name keeps the shallowest one, or the
// one with a json name among the shallowest; when that does not decide, it
// keeps none.
func fieldsOf(typ reflect.Type, inProgress map[reflect.Type]bool) ([]fieldOf, error) {
	var fields []fieldOf

	next := []embeddedOf{{typ: typ, index: nil, throughPointer: false}}
	visited := map[reflect.Type]bool{}
	nextCount := map[reflect.Type]int{}

	for len(next) > 0 {
		current, count := next, nextCount
		next, nextCount = nil, map[reflect.Type]int{}

		for _, embedded := range current {
			if visited[embedded.typ] {
				continue
			}

			visited[embedded.typ] = true

			for i := range embedded.typ.NumField() {
				field := embedded.typ.Field(i)

				found, deeper, err := fieldOfStruct(&field, &embedded, i, inProgress)
				if err != nil {
					return nil, err
				}

				if deeper != nil {
					nextCount[deeper.typ]++
					if nextCount[deeper.typ] == 1 {
						next = append(next, *deeper)
					}

					continue
				}

				if found == nil {
					continue
				}

				fields = append(fields, *found)

				// Two embeddings of one type at one level give each of its
				// fields twice, so that neither survives.
				if count[embedded.typ] > 1 {
					fields = append(fields, *found)
				}
			}
		}
	}

	return dominantFields(fields), nil
}

// fieldOfStruct answers the JSON field of one Go field, or the embedded struct
// to walk at the next level, or neither for a field JSON leaves out.
func fieldOfStruct(
	field *reflect.StructField,
	embedded *embeddedOf,
	position int,
	inProgress map[reflect.Type]bool,
) (*fieldOf, *embeddedOf, error) {
	if field.Anonymous {
		inner := field.Type
		if inner.Kind() == reflect.Pointer {
			inner = inner.Elem()
		}

		// An embedded struct of an unexported type may still have exported
		// fields; an embedded unexported type of another kind has none.
		if !field.IsExported() && inner.Kind() != reflect.Struct {
			return nil, nil, nil
		}
	} else if !field.IsExported() {
		return nil, nil, nil
	}

	tag := field.Tag.Get("json")
	if tag == "-" {
		return nil, nil, nil
	}

	name, options, _ := strings.Cut(tag, ",")
	if !isValidTag(name) {
		name = ""
	}

	index := append(slices.Clone(embedded.index), position)

	// The type encoding/json reads the field as: an unnamed pointer is followed.
	target := field.Type
	if target.Name() == "" && target.Kind() == reflect.Pointer {
		target = target.Elem()
	}

	if name == "" && field.Anonymous && target.Kind() == reflect.Struct {
		return nil, &embeddedOf{
			typ:            target,
			index:          index,
			throughPointer: embedded.throughPointer || field.Type.Kind() == reflect.Pointer,
		}, nil
	}

	tagged := name != ""
	if !tagged {
		name = field.Name
	}

	node, err := schemaOfType(field.Type, inProgress)
	if err != nil {
		return nil, nil, fmt.Errorf("field %s: %w", field.Name, err)
	}

	if hasOption(options, "string") && isQuotable(target) {
		node = quoted(node)
	}

	optional := hasOption(options, "omitempty") || hasOption(options, "omitzero")
	if !optional {
		node = nullable(field.Type, node)
	}

	if description := field.Tag.Get("description"); description != "" {
		node["description"] = description
	}

	return &fieldOf{
		schema:   node,
		name:     name,
		index:    index,
		tagged:   tagged,
		required: !optional && !embedded.throughPointer,
	}, nil, nil
}

// dominantFields drops the fields that encoding/json hides behind another of
// the same name, and answers the rest in the order of their Go fields.
func dominantFields(fields []fieldOf) []fieldOf {
	slices.SortFunc(fields, func(a, b fieldOf) int {
		if c := strings.Compare(a.name, b.name); c != 0 {
			return c
		}

		if c := cmp.Compare(len(a.index), len(b.index)); c != 0 {
			return c
		}

		if a.tagged != b.tagged {
			if a.tagged {
				return -1
			}

			return 1
		}

		return slices.Compare(a.index, b.index)
	})

	kept := make([]fieldOf, 0, len(fields))

	for i := 0; i < len(fields); {
		end := i + 1
		for end < len(fields) && fields[end].name == fields[i].name {
			end++
		}

		// The first is the shallowest, tagged before untagged; a second one
		// just as deep and just as tagged makes the name ambiguous.
		ambiguous := end-i > 1 &&
			len(fields[i].index) == len(fields[i+1].index) && fields[i].tagged == fields[i+1].tagged
		if !ambiguous {
			kept = append(kept, fields[i])
		}

		i = end
	}

	slices.SortFunc(kept, func(a, b fieldOf) int { return slices.Compare(a.index, b.index) })

	return kept
}

// isQuotable reports whether the `,string` option applies to a field of typ:
// encoding/json quotes booleans, numbers and strings only.
func isQuotable(typ reflect.Type) bool {
	switch typ.Kind() { //nolint:exhaustive // only these kinds are quoted
	case reflect.Bool,
		reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr,
		reflect.Float32, reflect.Float64,
		reflect.String:
		return true
	default:
		return false
	}
}

// quoted answers the schema of a `,string` field: a boolean or a number
// written inside a JSON string. A string stays a string, and a type whose
// methods write it ignores the option, as encoding/json does.
func quoted(node schemaNode) schemaNode {
	switch node["type"] {
	case "boolean":
		return schemaNode{"type": "string", "enum": []string{"true", "false"}}
	case "integer", "number":
		return schemaNode{"type": "string"}
	default:
		return node
	}
}

// isValidTag reports whether encoding/json takes name from a json tag as the
// name of a field; it falls back to the Go name otherwise.
func isValidTag(name string) bool {
	if name == "" {
		return false
	}

	for _, char := range name {
		switch {
		case strings.ContainsRune("!#$%&()*+-./:;<=>?@[]^_{|}~ ", char):
		case !unicode.IsLetter(char) && !unicode.IsDigit(char):
			return false
		}
	}

	return true
}

func hasOption(options, want string) bool {
	for option := range strings.SplitSeq(options, ",") {
		if option == want {
			return true
		}
	}

	return false
}
