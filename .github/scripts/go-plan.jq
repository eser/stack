# Normal CI has one runner prepared for pure Go subprocess builds.
# Local shards and resumed tags retain their previous split.
def fixture:
  .pkg == "github.com/eser/stack/cmd/noskills" or
  .pkg == "github.com/eser/stack/pkg/ajan/workflowfx";
def builds_cli:
  .pkg == "github.com/eser/stack/pkg/ajan/codebasefx" or
  .pkg == "github.com/eser/stack/cmd/legacy-forwarder";

# Checked-in seeds are numbers. History contains bounded sample windows.
def median:
  if type == "array" then
    sort | length as $n | ((.[(($n-1)/2|floor)] + .[($n/2|floor)])/2 | round)
  else . end;

# Input is the complete set from go list. History can affect order, never membership.
(env.GO_TEST_PROFILE // "warm") as $profile |
if $profile != "cold" and $profile != "warm" then error("Unknown Go test profile") else . end |
(($seed[0][$profile] // $seed[0]) + ($recent[$profile] // $recent)) as $weights |
[inputs | split(" ") | {dir: .[0], pkg: .[1]} |
  .ms = ($weights[.pkg] // 500 | median | if type == "number" then ([1, ., 420000] | sort | .[1]) else 500 end)]
# Fill the four slots on both runners with the longest root packages.
# Charge the bridge once across runner 2's four slots when balancing work.
# It still runs serially, so the wall estimate includes its full duration.
# Only omit exact package names tested in the other required jobs.
# Local shards and tag recovery still include every package.
| ([env.ESER_GO_MUX_PACKAGES, env.ESER_GO_CONVENTIONS_PACKAGES] |
   map(select(. != null) | split(" ")[])) as $assigned
| map(select(.dir != env.ESER_GO_CONVENTIONS_BRIDGE and
             (.dir != "." or (.pkg as $name | $assigned | index($name) == null))))
| (env.ESER_GO_RUNNER_LAYOUT == "shared") as $shared
| sort_by(((builds_cli or ($shared and fixture)) | not), -.ms, .pkg) as $packages
| ($packages | map(select(.dir != "."))) as $bridge
| ($bridge | map(.ms) | add // 0) as $delay
| reduce ($packages[] | select(.dir == ".")) as $p (
    [{slots:[0,0,0,0], ms:0, delay:0, packages:[]},
     {slots:[0,0,0,0], ms:0, delay:$delay, packages:[]}];
    (to_entries | map(select(
      if $shared then
        if ($p | builds_cli or fixture) then .key == 0 else true end
      else
        $p.pkg != "github.com/eser/stack/cmd/noskills" or
        all(.value.packages[]; .pkg != "github.com/eser/stack/pkg/ajan/codebasefx")
      end
    )) | min_by(
      # Cold builds compete for CPU across all four slots. Balance total
      # work first. Warm builds mostly wait for the next free test slot.
      # Reserve ten seconds per slot for the first runner's extra build
      # graph. Its pure Go objects cannot serve race-instrumented tests.
      (if $profile == "cold" then
         .value.ms + .value.delay + (if $shared and .key == 0 then 4 * 10000 else 0 end)
       else
         .value | if .slots[0] == 0 then 0 else .slots[0] + (.delay / 4) end
       end),
      .value.ms, .key) | .key) as $i |
    .[$i] |= (.slots[0] += $p.ms | .slots |= sort |
              .ms += $p.ms | .packages += [$p]))
| .[1].packages += $bridge
| map(.wall = (.slots[-1] + .delay) | .ms += .delay | del(.slots, .delay))
