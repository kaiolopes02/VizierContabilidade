# Serve o site para o PC e para o celular na mesma rede.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
param(
  [int]$Port = 8788
)

$config = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1
$ip = if ($config) { @($config.IPv4Address)[0].IPAddress } else { "127.0.0.1" }

Write-Host ""
Write-Host "  PC:      http://127.0.0.1:$Port"
Write-Host "  Celular: http://${ip}:$Port"
Write-Host ""
Write-Host "  O celular precisa estar na mesma rede Wi-Fi."
Write-Host "  Se nao abrir, libere a porta no firewall do Windows (PowerShell como administrador):"
Write-Host "  New-NetFirewallRule -DisplayName 'Vizier local' -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow"
Write-Host ""

npx --yes wrangler@4 pages dev --port $Port --ip 0.0.0.0
