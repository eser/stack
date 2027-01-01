# Input is the complete set from go list. History can affect order, never membership.
($seed[0] + $recent) as $weights |
[inputs | split(" ") | {dir: .[0], pkg: .[1]} |
  .ms = ($weights[.pkg] // 500 | if type == "number" then ([1, ., 420000] | sort | .[1]) else 500 end)]
# Fill the four slots on both runners with the longest root packages.
# Reserve time for the sequential bridge on runner 2 (opposite the longest
# package). Once all slots are busy, count that delay on every slot there.
# Only CI delegates a root package to the required conventions job.
# Local shards and tag recovery still include every package.
| map(select(.dir != "." or .pkg != env.ESER_GO_CONVENTIONS_PACKAGE))
| sort_by(-.ms, .pkg) as $packages
| ($packages | map(select(.dir != "."))) as $bridge
| ($bridge | map(.ms) | add // 0) as $delay
| reduce ($packages[] | select(.dir == ".")) as $p (
    [{slots:[0,0,0,0], ms:0, delay:0, packages:[]},
     {slots:[0,0,0,0], ms:0, delay:$delay, packages:[]}];
    (to_entries | min_by(
      (.value | if .slots[0] == 0 then 0 else .slots[0] + .delay end),
      .value.ms, .key) | .key) as $i |
    .[$i] |= (.slots[0] += $p.ms | .slots |= sort |
              .ms += $p.ms | .packages += [$p]))
| .[1].packages += $bridge
| map(.wall = (.slots[-1] + .delay) | .ms += .delay | del(.slots, .delay))
