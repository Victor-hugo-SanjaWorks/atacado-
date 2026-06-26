$ErrorActionPreference = 'Stop'
Set-Location -Path "C:\Users\Thales Tomaz\Desktop\IDE\atacado_app"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$zipPath = Join-Path $PWD 'ngrok.zip'
$exePath = Join-Path $PWD 'ngrok.exe'
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
if (Test-Path $exePath) { Remove-Item $exePath -Force }
Write-Host "Downloading ngrok..."
Invoke-WebRequest -Uri 'https://bin.equinox.io/c/4VmDzA7iaHb/ngrok-stable-windows-amd64.zip' -OutFile $zipPath
Write-Host "Extracting ngrok..."
Expand-Archive -Path $zipPath -DestinationPath $PWD -Force
Remove-Item $zipPath -Force
Write-Host "Starting ngrok on port 5173..."
Start-Process -NoNewWindow -FilePath $exePath -ArgumentList 'http 5173' -Wait
