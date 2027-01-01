# Input is the attempt metadata followed by one or more pages of jobs.
def seconds: sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601;
def duration: ((.completed_at | seconds) - (.started_at | seconds));
def measured: .started_at and .completed_at and .conclusion != "skipped" and .name != "Pipeline timings";
def display_name: .name | gsub("[|\\r\\n]"; " ") | @html;

# Only compare first-attempt pushes. A recovered release can reuse an archive.
def budget:
  if .run_attempt != 1 or .event != "push" then null
  elif .head_branch == "main" then
    {kind:"main", target:120, runnerTarget:840, elapsed:724, runner:1348, run:52890052661}
  elif (.head_branch // "" | test("^v[0-9]")) then
    {kind:"release", target:600, elapsed:1291, runner:1326, run:52890233841}
  else null end;

(.[0] | budget) as $budget |
(.[0] | if .run_attempt == 1 then .created_at else .run_started_at end | seconds) as $start |
[.[1:][] | .jobs[] | select(measured)] as $jobs |
($jobs | map(.started_at | seconds) | min) as $first |
($jobs | map(.completed_at | seconds) | max) as $last |
(.[0].report) as $report |
(if $report then ($report.completed_at == null) else false end) as $live |
(if $report then (($report.completed_at | if . then seconds else (now | floor) end) - ($report.started_at | seconds)) else 0 end) as $cost |
((if .[0].updated_at then .[0].updated_at | seconds else $last end) - $start) as $elapsed |
($jobs | map(duration) | add // 0) as $work |
($work + $cost) as $runner |
if $first == null then "No completed workload jobs." else
"## Pipeline timings · attempt \(.[0].run_attempt)",
"Elapsed **\($elapsed)s** · First runner **\($first - $start)s** · Total runner time **\($runner)s**",
"",
"Workload **\($work)s** · Reporting **\($cost)s**\(if $live then " so far. Total is a lower bound until reporting finishes." else "" end)",
"Skipped jobs are excluded. Parallel jobs overlap. Runner time is unweighted.",
(if $report then
  "[Pipeline attempt](https://github.com/\(env.GITHUB_REPOSITORY // "eser/stack")/actions/runs/\(.[0].id)/attempts/\(.[0].run_attempt)) · [Reporting job](\($report.html_url))"
 else empty end),
"",
(if $budget == null then "No budget comparison for this event or retry."
 elif (.[0].conclusion // "success") != "success" or any($jobs[]; .conclusion != "success") then "Incomplete run. No performance comparison."
 else
   (if $budget.kind == "main" then
      "Main targets are under \($budget.target)s elapsed and \($budget.runnerTarget)s total runner time, including reporting."
    else "Target for release under \($budget.target)s." end),
   "Compared with [v6.0.1](https://github.com/eser/stack/actions/runs/\($budget.run)), elapsed change \($elapsed - $budget.elapsed)s and runner change \($runner - $budget.runner)s.",
   (if (if $budget.kind == "main" then $elapsed >= $budget.target or $runner >= $budget.runnerTarget
        else $elapsed >= $budget.target or $runner > $budget.runner end) then
      "> [!WARNING]\n> Elapsed time or total runner time exceeded the budget. Review the jobs below."
    else empty end)
 end),
"",
"| Job | Result | Start offset | Duration |",
"| --- | --- | ---: | ---: |",
($jobs | sort_by(.started_at)[] | "| \(display_name) | \(.conclusion) | \((.started_at | seconds) - $start)s | \(duration)s |"),
"",
"<details><summary>Step durations</summary>",
"",
"| Job | Step | Result | Duration |",
"| --- | --- | --- | ---: |",
($jobs[] | display_name as $job | .steps[]? | select(measured) | "| \($job) | \(display_name) | \(.conclusion) | \(duration)s |"),
"",
"</details>"
end
