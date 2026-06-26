$ErrorActionPreference = 'Stop'
Set-Location -Path "C:\Users\Thales Tomaz\Desktop\IDE\atacado_app"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
if (Get-Process -Name ngrok -ErrorAction SilentlyContinue) {
    Write-Host 'Stopping existing ngrok processes...'
    Get-Process -Name ngrok -ErrorAction SilentlyContinue | Stop-Process -Force
}
$exePath = Join-Path $PWD 'ngrok.exe'
if (-Not (Test-Path $exePath)) {
    throw 'ngrok.exe not found in project folder.'
}
Write-Host "Starting ngrok.exe from: $exePath"
$proc = Start-Process -FilePath $exePath -ArgumentList 'http','5173' -NoNewWindow -PassThru
Start-Sleep -Seconds 5
Write-Host "ngrok PID: $($proc.Id)"
try {
    $json = Invoke-RestMethod -Uri 'http://127.0.0.1:4040/api/tunnels' -ErrorAction Stop
    if ($json.tunnels.Count -gt 0) {
        $json.tunnels | Select-Object name,public_url | Format-Table -AutoSize
    } else {
        Write-Host 'NO_TUNNEL: ngrok API returned no active tunnels.'
    }
} catch {
    Write-Host 'NO_TUNNEL'
    Write-Host $_.Exception.Message
}
