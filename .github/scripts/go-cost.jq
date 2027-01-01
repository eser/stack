# Go timestamps have fractional seconds and a local offset. CI records in UTC.
# Count only work owned by the test package, never its shared dependencies.
def millis:
  capture("T(?<h>[0-9]+):(?<m>[0-9]+):(?<s>[0-9.]+)") |
  (((.h|tonumber)*3600 + (.m|tonumber)*60 + (.s|tonumber))*1000 | round);
(reduce ($graph[0][] | select(.Mode == "build" or .Mode == "link" or .Mode == "vet") |
  select(.TimeStart and .TimeDone and .Package)) as $a ({};
  ((($a.TimeDone|millis) - ($a.TimeStart|millis) + 86400000) % 86400000) as $elapsed |
  .[$a.Package | sub("\\.test$";"") | sub("_test$";"")] += $elapsed)) as $build |
reduce (inputs | select(.Test == null and (.Action == "pass" or .Action == "skip"))) as $e
  ({}; .[$e.Package] = {test: ([1, (($e.Elapsed // 0)*1000|round)] | max),
                         build: ($build[$e.Package] // 0)})
