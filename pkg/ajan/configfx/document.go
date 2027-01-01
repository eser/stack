// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package configfx

import (
	"encoding/json"
	"regexp"
	"strings"

	"github.com/BurntSushi/toml"
	"gopkg.in/yaml.v3"
)

// DecodeSimpleDocument accepts only portable flat scalar maps. Dates, tags,
// aliases, escapes, multi-document streams and large integers need the host parser.
func DecodeSimpleDocument(format FileFormat, text string) json.RawMessage {
	separator := ":"
	if format == FileFormatTOML {
		separator = "="
	} else if format != FileFormatYAML {
		return nil
	}
	linePattern := regexp.MustCompile(`^[a-zA-Z_][a-zA-Z_0-9-]* *` + separator + ` +(true|false|0|-?[1-9][0-9]{0,14}|"[^"\\\x00-\x1f]*") *$`)
	for line := range strings.SplitSeq(strings.TrimSpace(text), "\n") {
		if !linePattern.MatchString(line) {
			return nil
		}
	}
	var data map[string]any
	var err error
	if format == FileFormatTOML {
		err = toml.Unmarshal([]byte(text), &data)
	} else {
		err = yaml.Unmarshal([]byte(text), &data)
	}
	if err != nil {
		return nil
	}
	result, err := json.Marshal(data)
	if err != nil {
		return nil
	}
	return result
}
