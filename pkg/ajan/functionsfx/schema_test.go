// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package functionsfx_test

import (
	"context"
	"encoding/json"
	"errors"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/functionsfx"
)

type address struct {
	Street string `json:"street"`
	Zip    *int   `json:"zip,omitempty"`
}

type person struct {
	Born     time.Time         `json:"born,omitzero"`
	Extra    json.RawMessage   `json:"extra,omitempty"`
	Meta     map[string]string `json:"meta,omitempty"`
	Home     *address          `json:"home"`
	Name     string            `json:"name" description:"The full name"`
	Nick     string            `json:"nick,omitempty"`
	Skip     string            `json:"-"`
	hidden   string            //nolint:unused // an unexported field, which the schema must skip
	Tags     []string          `json:"tags"`
	Age      int               `json:"age"`
	Score    float64           `json:"score,omitempty"`
	Verified bool              `json:"verified"`
}

type loop struct {
	Next *loop `json:"next,omitempty"`
}

type withChannel struct {
	Events chan int `json:"events"`
}

type embedded struct {
	address
	Label string `json:"label"`
}

func schemaOf[T any](t *testing.T) map[string]any {
	t.Helper()

	raw, err := functionsfx.SchemaOf[T]()
	if err != nil {
		t.Fatalf("SchemaOf: %v", err)
	}

	var decoded map[string]any
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("decode %s: %v", raw, err)
	}

	return decoded
}

func TestSchemaOfAStruct(t *testing.T) {
	t.Parallel()

	schema := schemaOf[person](t)
	properties, _ := schema["properties"].(map[string]any)

	if schema["type"] != "object" {
		t.Errorf("type = %v, want object", schema["type"])
	}

	if _, forbidden := schema["additionalProperties"]; forbidden {
		t.Error("the schema forbids additional properties, which the decoder accepts")
	}

	for _, skipped := range []string{"Skip", "hidden", "-"} {
		if _, present := properties[skipped]; present {
			t.Errorf("property %q is in the schema, want it left out", skipped)
		}
	}

	required, _ := schema["required"].([]any)
	gotRequired := map[string]bool{}

	for _, name := range required {
		gotRequired[name.(string)] = true //nolint:forcetypeassert
	}

	for _, name := range []string{"home", "name", "tags", "age", "verified"} {
		if !gotRequired[name] {
			t.Errorf("%q is not required, want it required", name)
		}
	}

	for _, name := range []string{"born", "extra", "meta", "nick", "score"} {
		if gotRequired[name] {
			t.Errorf("%q is required, want it optional (omitempty or omitzero)", name)
		}
	}

	checks := map[string]string{
		"name": "string", "age": "integer", "score": "number", "verified": "boolean", "meta": "object",
	}

	for name, want := range checks {
		property, _ := properties[name].(map[string]any)
		if property["type"] != want {
			t.Errorf("property %q type = %v, want %s", name, property["type"], want)
		}
	}

	if name, _ := properties["name"].(map[string]any); name["description"] != "The full name" {
		t.Errorf("description = %v, want the description tag", name["description"])
	}

	if born, _ := properties["born"].(map[string]any); born["format"] != "date-time" {
		t.Errorf("born = %v, want a date-time string", born)
	}

	if extra, _ := properties["extra"].(map[string]any); len(extra) != 0 {
		t.Errorf("extra = %v, want a schema that accepts anything", extra)
	}
}

func TestAPointerWithoutOmitemptyIsNullable(t *testing.T) {
	t.Parallel()

	properties, _ := schemaOf[person](t)["properties"].(map[string]any)
	home, _ := properties["home"].(map[string]any)

	anyOf, _ := home["anyOf"].([]any)
	if len(anyOf) != 2 {
		t.Fatalf("home = %v, want an anyOf of the struct and null", home)
	}

	if null, _ := anyOf[1].(map[string]any); null["type"] != "null" {
		t.Errorf("home anyOf[1] = %v, want null", anyOf[1])
	}

	// With omitempty the field is optional and not nullable.
	inner, _ := home["anyOf"].([]any)[0].(map[string]any)
	innerProperties, _ := inner["properties"].(map[string]any)

	zip, _ := innerProperties["zip"].(map[string]any)
	if zip["type"] != "integer" {
		t.Errorf("zip = %v, want a plain integer for an optional pointer", zip)
	}
}

func TestAnEmbeddedStructContributesItsFields(t *testing.T) {
	t.Parallel()

	properties, _ := schemaOf[embedded](t)["properties"].(map[string]any)

	for _, name := range []string{"street", "zip", "label"} {
		if _, present := properties[name]; !present {
			t.Errorf("property %q is missing from %v", name, properties)
		}
	}
}

func TestSchemaOfScalarsAndCollections(t *testing.T) {
	t.Parallel()

	if got := schemaOf[string](t)["type"]; got != "string" {
		t.Errorf("string = %v", got)
	}

	if got := nonNull(t, schemaOf[[]byte](t))["contentEncoding"]; got != "base64" {
		t.Errorf("[]byte = %v, want a base64 string", got)
	}

	list := nonNull(t, schemaOf[[]int](t))
	if items, _ := list["items"].(map[string]any); list["type"] != "array" || items["type"] != "integer" {
		t.Errorf("[]int = %v", list)
	}

	if got := schemaOf[any](t); len(got) != 0 {
		t.Errorf("any = %v, want a schema that accepts anything", got)
	}
}

func TestSchemaOfRefusesWhatJSONCannotCarry(t *testing.T) {
	t.Parallel()

	if _, err := functionsfx.SchemaOf[withChannel](); !errors.Is(err, functionsfx.ErrUnsupportedType) {
		t.Errorf("channel field: error = %v, want ErrUnsupportedType", err)
	}

	if _, err := functionsfx.SchemaOf[map[int]string](); !errors.Is(err, functionsfx.ErrUnsupportedType) {
		t.Errorf("int-keyed map: error = %v, want ErrUnsupportedType", err)
	}

	if _, err := functionsfx.SchemaOf[loop](); !errors.Is(err, functionsfx.ErrRecursiveType) {
		t.Errorf("recursive struct: error = %v, want ErrRecursiveType", err)
	}
}

func TestWithSchemasOfSetsBothSchemas(t *testing.T) {
	t.Parallel()

	function, err := functionsfx.NewFunction("people",
		functionsfx.Handler[address, person](func(context.Context, address) (person, error) { return person{}, nil }),
		functionsfx.WithSchemasOf[address, person](),
	)
	if err != nil {
		t.Fatalf("NewFunction: %v", err)
	}

	descriptor := function.Descriptor()
	if len(descriptor.InputSchema) == 0 || len(descriptor.OutputSchema) == 0 {
		t.Fatalf("descriptor = %+v, want both schemas", descriptor)
	}

	// The input schema is enforced: a street is required.
	if _, err := function.Call(t.Context(), json.RawMessage(`{"zip":1}`)); !functionsfx.IsKind(err, functionsfx.KindValidation) {
		t.Errorf("a call without the required field: error = %v, want a ValidationError", err)
	}
}

func TestWithSchemasOfFailsForATypeWithoutASchema(t *testing.T) {
	t.Parallel()

	_, err := functionsfx.NewFunction("bad",
		functionsfx.Handler[withChannel, string](func(context.Context, withChannel) (string, error) { return "", nil }),
		functionsfx.WithSchemasOf[withChannel, string](),
	)
	if !errors.Is(err, functionsfx.ErrUnsupportedType) {
		t.Errorf("error = %v, want ErrUnsupportedType", err)
	}
}

func TestWithOwner(t *testing.T) {
	t.Parallel()

	handler := functionsfx.Handler[string, string](func(_ context.Context, input string) (string, error) { return input, nil })

	function, err := functionsfx.NewFunction("owned", handler, functionsfx.WithOwner("@eserstack/codebase"))
	if err != nil {
		t.Fatalf("NewFunction: %v", err)
	}

	if got := function.Descriptor().Owner; got != "@eserstack/codebase" {
		t.Errorf("owner = %q", got)
	}

	for _, bad := range []string{"", "codebase", "@eserstack", "@eserstack/", "@Eserstack/codebase", "eserstack/codebase"} {
		if _, err := functionsfx.NewFunction("owned", handler, functionsfx.WithOwner(bad)); !errors.Is(err, functionsfx.ErrInvalidOwner) {
			t.Errorf("owner %q: error = %v, want ErrInvalidOwner", bad, err)
		}
	}
}

// nonNull answers the branch of a nullable schema that is not null, and fails
// the test when the schema does not take null.
func nonNull(t *testing.T, schema map[string]any) map[string]any {
	t.Helper()

	anyOf, _ := schema["anyOf"].([]any)
	if len(anyOf) != 2 {
		t.Fatalf("schema = %v, want an anyOf of a value and null", schema)
	}

	if null, _ := anyOf[1].(map[string]any); null["type"] != "null" {
		t.Fatalf("schema = %v, want null as its second branch", schema)
	}

	value, _ := anyOf[0].(map[string]any)

	return value
}

// propertyOf answers one property of the schema of T.
func propertyOf[T any](t *testing.T, name string) map[string]any {
	t.Helper()

	properties, _ := schemaOf[T](t)["properties"].(map[string]any)

	property, present := properties[name].(map[string]any)
	if !present {
		t.Fatalf("property %q is missing from %v", name, properties)
	}

	return property
}

// requiredOf answers the required properties of the schema of T.
func requiredOf[T any](t *testing.T) map[string]bool {
	t.Helper()

	list, _ := schemaOf[T](t)["required"].([]any)
	required := map[string]bool{}

	for _, name := range list {
		text, _ := name.(string)
		required[text] = true
	}

	return required
}

// roundTrip calls a function whose input schema is the schema of T with what
// encoding/json writes for value, so the schema must take it.
func roundTrip[T any](t *testing.T, value T) {
	t.Helper()

	payload, err := json.Marshal(value)
	if err != nil {
		t.Fatalf("encode %#v: %v", value, err)
	}

	if _, err := callerOf[T](t).Call(t.Context(), payload); err != nil {
		t.Errorf("the schema refuses what encoding/json writes, %s: %v", payload, err)
	}
}

func callerOf[T any](t *testing.T) functionsfx.Function { //nolint:ireturn
	t.Helper()

	function, err := functionsfx.NewFunction("round-trip",
		functionsfx.Handler[T, T](func(_ context.Context, input T) (T, error) { return input, nil }),
		functionsfx.WithSchemasOf[T, T](),
	)
	if err != nil {
		t.Fatalf("NewFunction: %v", err)
	}

	return function
}

// keysOf answers the keys of the JSON object encoding/json writes for value.
func keysOf(t *testing.T, value any) map[string]bool {
	t.Helper()

	payload, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}

	var object map[string]json.RawMessage
	if err := json.Unmarshal(payload, &object); err != nil {
		t.Fatal(err)
	}

	keys := map[string]bool{}
	for name := range object {
		keys[name] = true
	}

	return keys
}

type nilCollections struct {
	Tags     []string          `json:"tags"`
	Meta     map[string]int    `json:"meta"`
	Nested   [][]int           `json:"nested"`
	Pointers []*int            `json:"pointers"`
	Optional []string          `json:"optional,omitempty"`
	Zero     map[string]string `json:"zero,omitzero"`
}

func TestANilSliceOrMapIsNullable(t *testing.T) {
	t.Parallel()

	tags := nonNull(t, propertyOf[nilCollections](t, "tags"))
	if tags["type"] != "array" {
		t.Errorf("tags = %v, want an array or null", tags)
	}

	meta := nonNull(t, propertyOf[nilCollections](t, "meta"))
	if values, _ := meta["additionalProperties"].(map[string]any); meta["type"] != "object" || values["type"] != "integer" {
		t.Errorf("meta = %v, want an object of integers or null", meta)
	}

	// An element that can be nil is nullable inside the array too.
	nested := nonNull(t, propertyOf[nilCollections](t, "nested"))
	nonNull(t, nested["items"].(map[string]any)) //nolint:forcetypeassert

	pointers := nonNull(t, propertyOf[nilCollections](t, "pointers"))
	nonNull(t, pointers["items"].(map[string]any)) //nolint:forcetypeassert

	// omitempty and omitzero leave nil out, so what is written is not null.
	for _, name := range []string{"optional", "zero"} {
		if property := propertyOf[nilCollections](t, name); property["anyOf"] != nil {
			t.Errorf("%s = %v, want it optional and not nullable", name, property)
		}
	}

	if required := requiredOf[nilCollections](t); !required["tags"] || !required["meta"] || required["optional"] {
		t.Errorf("required = %v, want tags and meta only", required)
	}

	// A nil slice at the top level encodes as null as well.
	if top := nonNull(t, schemaOf[[]string](t)); top["type"] != "array" {
		t.Errorf("[]string = %v, want an array or null", top)
	}

	roundTrip(t, nilCollections{})
	roundTrip(t, nilCollections{Tags: []string{"a"}, Meta: map[string]int{"a": 1}, Nested: [][]int{nil}, Pointers: []*int{nil}})
	roundTrip[[]string](t, nil)
	roundTrip[map[string]int](t, nil)
}

// Base is exported, as encoding/json cannot set an embedded pointer to an
// unexported struct.
type Base struct {
	ID   string `json:"id"`
	Note string `json:"note,omitempty"`
}

type withEmbeddedPointer struct {
	*Base

	Label string `json:"label"`
}

type left struct {
	Title  string
	Shared string
	Only   string `json:"only"`
}

type right struct {
	Title  string
	Shared string `json:"Shared"`
}

// conflicting holds two fields named Title at one depth, neither tagged, which
// encoding/json drops, and two named Shared, of which the tagged one wins.
type conflicting struct {
	left
	right

	Own string `json:"own"`
}

// shadowed has an outer field that hides the embedded one of the same name.
type shadowed struct {
	left

	Title int
}

// named embeds a struct under a json name, which keeps it a property.
type named struct {
	Base `json:"base"`

	Label string `json:"label"`
}

func TestAnEmbeddedPointerStructIsFlattened(t *testing.T) {
	t.Parallel()

	properties, _ := schemaOf[withEmbeddedPointer](t)["properties"].(map[string]any)

	if len(properties) != 3 || properties["id"] == nil || properties["note"] == nil || properties["label"] == nil {
		t.Errorf("properties = %v, want id, note and label", properties)
	}

	// encoding/json leaves the promoted fields out while the pointer is nil.
	if required := requiredOf[withEmbeddedPointer](t); len(required) != 1 || !required["label"] {
		t.Errorf("required = %v, want label only", required)
	}

	if want := keysOf(t, withEmbeddedPointer{Base: &Base{ID: "1", Note: "n"}, Label: "l"}); len(want) != len(properties) {
		t.Errorf("encoding/json writes %v, the schema has %v", want, properties)
	}

	roundTrip(t, withEmbeddedPointer{Base: nil, Label: "l"})
	roundTrip(t, withEmbeddedPointer{Base: &Base{ID: "1", Note: ""}, Label: "l"})
}

func TestEmbeddedFieldsFollowTheNameRulesOfEncodingJSON(t *testing.T) {
	t.Parallel()

	cases := []struct {
		schema map[string]any
		value  any
		name   string
	}{
		{name: "conflicting", schema: schemaOf[conflicting](t), value: conflicting{
			left:  left{Title: "l", Shared: "l", Only: "l"},
			right: right{Title: "r", Shared: "r"},
			Own:   "o",
		}},
		{name: "shadowed", schema: schemaOf[shadowed](t), value: shadowed{left: left{Title: "l", Shared: "s", Only: "o"}, Title: 1}},
		{name: "named", schema: schemaOf[named](t), value: named{Base: Base{ID: "1", Note: "n"}, Label: "l"}},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			properties, _ := tc.schema["properties"].(map[string]any)
			written := keysOf(t, tc.value)

			if len(properties) != len(written) {
				t.Errorf("schema properties %v, encoding/json writes %v", properties, written)
			}

			for name := range written {
				if properties[name] == nil {
					t.Errorf("encoding/json writes %q, which the schema lacks", name)
				}
			}
		})
	}

	if title := propertyOf[shadowed](t, "Title"); title["type"] != "integer" {
		t.Errorf("shadowed Title = %v, want the outer integer", title)
	}

	if properties, _ := schemaOf[conflicting](t)["properties"].(map[string]any); properties["Title"] != nil {
		t.Errorf("conflicting = %v, want Title dropped as encoding/json drops it", properties)
	}

	if base := propertyOf[named](t, "base"); base["type"] != "object" {
		t.Errorf("named base = %v, want an object", base)
	}
}

type byteArrays struct {
	Hash  [4]byte `json:"hash"`
	Bytes []byte  `json:"bytes"`
}

func TestAByteArrayIsAnArrayOfIntegers(t *testing.T) {
	t.Parallel()

	hash := propertyOf[byteArrays](t, "hash")
	if items, _ := hash["items"].(map[string]any); hash["type"] != "array" || items["type"] != "integer" {
		t.Errorf("[4]byte = %v, want an array of integers", hash)
	}

	if bytes := nonNull(t, propertyOf[byteArrays](t, "bytes")); bytes["contentEncoding"] != "base64" {
		t.Errorf("[]byte = %v, want a base64 string", bytes)
	}

	roundTrip(t, byteArrays{Hash: [4]byte{1, 2, 3, 4}, Bytes: []byte("hi")})
	roundTrip(t, byteArrays{})
}

type quotedFields struct {
	Pointer *int64  `json:"pointer,string"`
	Name    string  `json:"name,string"`
	Count   int     `json:"count,string"`
	Ratio   float64 `json:"ratio,string"`
	Flag    bool    `json:"flag,string"`
	List    []int   `json:"list,string,omitempty"` //nolint:staticcheck // SA5008: encoding/json ignores the option here, which the test shows
}

func TestTheStringOptionMakesTheValueAString(t *testing.T) {
	t.Parallel()

	for _, name := range []string{"count", "ratio", "name"} {
		if property := propertyOf[quotedFields](t, name); property["type"] != "string" {
			t.Errorf("%s = %v, want a string", name, property)
		}
	}

	flag := propertyOf[quotedFields](t, "flag")
	if enum, _ := flag["enum"].([]any); flag["type"] != "string" || len(enum) != 2 {
		t.Errorf("flag = %v, want the string true or false", flag)
	}

	if pointer := nonNull(t, propertyOf[quotedFields](t, "pointer")); pointer["type"] != "string" {
		t.Errorf("pointer = %v, want a string or null", pointer)
	}

	// encoding/json quotes scalars only; a slice keeps its form.
	if list := propertyOf[quotedFields](t, "list"); list["type"] != "array" {
		t.Errorf("list = %v, want an array", list)
	}

	count := int64(7)
	roundTrip(t, quotedFields{Pointer: &count, Name: "n", Count: 1, Ratio: 0.5, Flag: true, List: []int{1}})
	roundTrip(t, quotedFields{})

	// The decoder refuses an unquoted number for a `,string` field, and so
	// does the schema.
	_, err := callerOf[quotedFields](t).Call(t.Context(),
		json.RawMessage(`{"pointer":null,"name":"\"n\"","count":1,"ratio":"0.5","flag":"true"}`))
	if !functionsfx.IsKind(err, functionsfx.KindValidation) {
		t.Errorf("an unquoted count: error = %v, want a ValidationError", err)
	}
}

// textual writes and reads itself as text.
type textual struct{ parts []string }

func (v textual) MarshalText() ([]byte, error) { return []byte(strings.Join(v.parts, ".")), nil }

func (v *textual) UnmarshalText(text []byte) error {
	v.parts = strings.Split(string(text), ".")

	return nil
}

// custom writes and reads whatever its methods say.
type custom struct{ Value int }

func (v custom) MarshalJSON() ([]byte, error) { return json.Marshal([]int{v.Value}) }

func (v *custom) UnmarshalJSON(data []byte) error {
	var values []int
	if err := json.Unmarshal(data, &values); err != nil {
		return err
	}

	if len(values) > 0 {
		v.Value = values[0]
	}

	return nil
}

// customReader reads whatever its method says.
type customReader struct {
	Value int `json:"value"`
}

func (v *customReader) UnmarshalJSON(data []byte) error {
	type plain customReader

	return json.Unmarshal(data, (*plain)(v))
}

// level reads text through a pointer method; its Go form is a string as well.
type level string

func (v *level) UnmarshalText(text []byte) error {
	*v = level(strings.ToLower(string(text)))

	return nil
}

// pointerText writes text only when encoding/json can take its address.
type pointerText struct {
	Value int `json:"value"`
}

func (v *pointerText) MarshalText() ([]byte, error) { return []byte(strconv.Itoa(v.Value)), nil }

// textList is a slice that writes itself as text, so nil is "" and not null.
type textList []string

func (v textList) MarshalText() ([]byte, error) { return []byte(strings.Join(v, ",")), nil }

func (v *textList) UnmarshalText(text []byte) error {
	*v = strings.Split(string(text), ",")

	return nil
}

type withMethods struct {
	Born    time.Time    `json:"born"`
	Custom  custom       `json:"custom"`
	Reader  customReader `json:"reader"`
	Text    textual      `json:"text"`
	Level   level        `json:"level"`
	Pointer pointerText  `json:"pointer"`
	List    textList     `json:"list"`
	Maybe   *textual     `json:"maybe"`
}

func TestATypeWithMarshalMethodsHasTheSchemaOfItsJSONForm(t *testing.T) {
	t.Parallel()

	cases := map[string]map[string]any{
		"born":    {"type": "string", "format": "date-time"},
		"custom":  {},
		"reader":  {},
		"text":    {"type": "string"},
		"level":   {"type": "string"},
		"pointer": {},
		"list":    {"type": "string"},
	}

	for name, want := range cases {
		got := propertyOf[withMethods](t, name)

		gotText, _ := json.Marshal(got)
		wantText, _ := json.Marshal(want)

		if string(gotText) != string(wantText) {
			t.Errorf("%s = %s, want %s", name, gotText, wantText)
		}
	}

	if maybe := nonNull(t, propertyOf[withMethods](t, "maybe")); maybe["type"] != "string" {
		t.Errorf("maybe = %v, want a string or null", maybe)
	}

	roundTrip(t, withMethods{})
	roundTrip(t, withMethods{
		Born: time.Unix(0, 0).UTC(), Custom: custom{Value: 1}, Reader: customReader{Value: 2},
		Text: textual{parts: []string{"a", "b"}}, Level: "info", Pointer: pointerText{Value: 3},
		List: textList{"x"}, Maybe: &textual{parts: []string{"c"}},
	})
}
