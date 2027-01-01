# Input is the complete set from go list. History can affect order, never membership.
($seed[0] + $recent) as $weights |
[inputs | split(" ") | {dir: .[0], pkg: .[1]} |
  .ms = ($weights[.pkg] // 500 | if type == "number" then ([1, ., 420000] | sort | .[1]) else 500 end)]
# The bridge module runs after the root tests. Place it opposite the longest
# root package before distributing the remaining work.
| sort_by(-.ms, .pkg)
| (map(select(.dir == "."))) as $root
| ($root[:1] + map(select(.dir != ".")) + $root[1:])
| reduce .[] as $p ([{ms:0, packages:[]}, {ms:0, packages:[]}];
    (if .[0].ms <= .[1].ms then 0 else 1 end) as $i |
    .[$i].ms += $p.ms | .[$i].packages += [$p])
