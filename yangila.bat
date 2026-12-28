@echo off
title VL tekshiruvchi: yangilash
set "D=%~dp0"
echo Oxirgi versiya yuklanmoqda...
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; try { [Net.ServicePointManager]::SecurityProtocol='Tls12'; $t=Join-Path ([IO.Path]::GetTempPath()) ('vl-'+[guid]::NewGuid()); $null=New-Item -ItemType Directory $t; Invoke-WebRequest -UseBasicParsing 'https://codeload.github.com/JasurEF/JasurbekEF0200/zip/refs/heads/claude/loving-mendel-gztaed' -OutFile (Join-Path $t 'v.zip'); Expand-Archive (Join-Path $t 'v.zip') (Join-Path $t 'x'); $s=(Get-ChildItem (Join-Path $t 'x') -Directory)[0].FullName; if (-not (Test-Path (Join-Path $s 'index.html'))) { throw 'arxiv toliq emas' }; Get-ChildItem $s -Force | Copy-Item -Destination $env:D -Recurse -Force; Remove-Item $t -Recurse -Force; Write-Host 'Tayyor: papka yangilandi.' } catch { Write-Host ('XATO, papka yangilanmadi: ' + $_.Exception.Message); exit 1 }" & pause & exit /b
