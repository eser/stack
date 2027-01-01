# Both suites build the release binaries in subprocesses. Schedule them
# first so each runner takes one before filling its remaining slots.
def builds_cli:
  .pkg == "github.com/eser/stack/pkg/ajan/codebasefx" or
  .pkg == "github.com/eser/stack/cmd/legacy-forwarder";

# Input is the complete set from go list. History can affect order, never membership.
(env.GO_TEST_PROFILE // "warm") as $profile |
if $profile != "cold" and $profile != "warm" then error("Unknown Go test profile") else . end |
(($seed[0][$profile] // $seed[0]) + ($recent[$profile] // $recent)) as $weights |
[inputs | split(" ") | {dir: .[0], pkg: .[1]} |
  .ms = ($weights[.pkg] // 500 | if type == "number" then ([1, ., 420000] | sort | .[1]) else 500 end)]
# Fill the four slots on both runners with the longest root packages.
# Charge the bridge once across runner 2's four slots when balancing work.
# It still runs serially, so the wall estimate includes its full duration.
# CI runs golden scenarios in Mux Sessions and the bridge in conventions.
# Local shards and tag recovery still include every package.
| map(select(.dir != env.ESER_GO_CONVENTIONS_BRIDGE and
             (.dir != "." or .pkg != env.ESER_GO_GOLDEN_PACKAGE)))
| sort_by((builds_cli | not), -.ms, .pkg) as $packages
| ($packages | map(select(.dir != "."))) as $bridge
| ($bridge | map(.ms) | add // 0) as $delay
| reduce ($packages[] | select(.dir == ".")) as $p (
    [{slots:[0,0,0,0], ms:0, delay:0, packages:[]},
     {slots:[0,0,0,0], ms:0, delay:$delay, packages:[]}];
    # On a cold cache, avoid compiling noskills concurrently with the full
    # release suite. Leave the measured four-slot assignment alone when warm.
    (to_entries | map(select(
      $profile != "cold" or $p.pkg != "github.com/eser/stack/cmd/noskills" or
      all(.value.packages[]; .pkg != "github.com/eser/stack/pkg/ajan/codebasefx")
    )) | min_by(
      (.value | if .slots[0] == 0 then 0 else .slots[0] + (.delay / 4) end),
      .value.ms, .key) | .key) as $i |
    .[$i] |= (.slots[0] += $p.ms | .slots |= sort |
              .ms += $p.ms | .packages += [$p]))
| .[1].packages += $bridge
| map(.wall = (.slots[-1] + .delay) | .ms += .delay | del(.slots, .delay))
