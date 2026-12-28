# Lokal server: Node.js kerak emas. ochish.bat orqali ishga tushadi.
param([switch]$NoOpen)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$mime = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript'; '.css'='text/css'; '.wasm'='application/wasm' }
$l = $null
foreach ($port in 8080..8089) {
  try { $l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$port/"); $l.Start(); break } catch { $l = $null }
}
if (-not $l) { Write-Host 'XATO: server ishga tushmadi (8080-8089 portlar band).'; exit 1 }
$url = "http://localhost:$port/"
Write-Host "Dastur ishlayapti: $url"
Write-Host 'Bu oynani yopmang. Tugatish uchun oynani yoping.'
if (-not $NoOpen) {
  # Internet Explorer da ishlamaydi, shuning uchun Chrome yoki Edge qidiriladi
  $b = $null
  foreach ($n in 'chrome.exe', 'msedge.exe', 'browser.exe', 'firefox.exe') {
    foreach ($h in 'HKCU:', 'HKLM:') {
      if ($b) { continue }
      $k = Get-ItemProperty "$h\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$n" -ErrorAction SilentlyContinue
      if ($k) { $p = ([string]$k.'(default)').Trim('"'); if ($p -and (Test-Path $p)) { $b = $p } }
    }
  }
  if ($b) { Start-Process $b $url } else { Write-Host "Chrome yoki Edge topilmadi. Uni ochib, manzilga yozing: $url" }
}
while ($l.IsListening) {
  $c = $l.GetContext(); $r = $c.Response
  try {
    $u = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath); if ($u.EndsWith('/')) { $u += 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $root $u.TrimStart('/')))
    if (-not $f.StartsWith($root + [IO.Path]::DirectorySeparatorChar) -or -not [IO.File]::Exists($f)) { $r.StatusCode = 404 }
    else {
      $d = [IO.File]::ReadAllBytes($f); $t = $mime[[IO.Path]::GetExtension($f).ToLower()]; if (-not $t) { $t = 'application/octet-stream' }
      $r.ContentType = $t; $r.Headers.Add('Cache-Control', 'no-cache'); $r.ContentLength64 = $d.Length; $r.OutputStream.Write($d, 0, $d.Length)
    }
  } catch { } finally { try { $r.Close() } catch { } }
}
