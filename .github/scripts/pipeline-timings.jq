# Input is the attempt metadata followed by one or more pages of jobs.
def seconds: sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601;
def duration: ((.completed_at | seconds) - (.started_at | seconds));
def measured: .started_at and .completed_at and .conclusion != "skipped" and .name != "Pipeline timings";
def display_name: .name | gsub("[|\\r\\n]"; " ") | @html;

# Only compare first-attempt pushes. A recovered release can reuse an archive.
def budget:
  if .run_attempt != 1 or .event != "push" then null
  elif env.GITHUB_REF == "refs/heads/main" then
    {kind:"main", target:120, runnerTarget:840, elapsed:724, runner:1348, run:52890052661}
  elif (env.GITHUB_REF // "" | startswith("refs/tags/v")) then
    {kind:"release", target:600, elapsed:1291, runner:1326, run:52890233841}
  else null end;

(.[0] | budget) as $budget |
(.[0] | if .run_attempt == 1 then .created_at else .run_started_at end | seconds) as $start |
[.[1:][] | .jobs[] | select(measured)] as $jobs |
($jobs | map(.started_at | seconds) | min) as $first |
($jobs | map(.completed_at | seconds) | max) as $last |
($last - $start) as $elapsed |
($jobs | map(duration) | add) as $runner |
"## Pipeline timings · attempt \(.[0].run_attempt)",
"Elapsed **\($elapsed)s** · First runner **\($first - $start)s** · Total runner time **\($runner)s**",
"",
"Excludes skipped jobs and the report itself. Parallel jobs overlap. Runner time is unweighted.",
"",
(if $budget == null then "No budget comparison for this event or retry."
 elif any($jobs[]; .conclusion != "success") then "Incomplete run. No performance comparison."
 else
   (if $budget.kind == "main" then
      "Main targets are under \($budget.target)s elapsed and \($budget.runnerTarget)s total runner time, including reporting. This summary is a lower bound."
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
