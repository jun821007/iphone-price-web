# 每月 1 號檢查回饋規則檔是不是當月。不會自己改寫下個月的趴數。
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$rulesPath = Join-Path $root "rebate-rules.json"
$statusPath = Join-Path $root "rebate-month-status.json"
$taipei = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, "Taipei Standard Time")
$currentMonth = $taipei.ToString("yyyy-MM")
$rules = Get-Content -Raw -Encoding UTF8 $rulesPath | ConvertFrom-Json
$stale = $rules.month -ne $currentMonth
$status = [ordered]@{
  checkedAt = $taipei.ToString("yyyy-MM-dd HH:mm")
  rulesMonth = [string]$rules.month
  currentMonth = $currentMonth
  stale = [bool]$stale
  note = $(if ($stale) { "規則檔還不是當月。計算機會停用上個月的滿額，等規則檔換成當月。" } else { "規則檔已是當月。" })
}
$status | ConvertTo-Json | Set-Content -Encoding UTF8 $statusPath
if ($stale) { exit 2 }
exit 0
