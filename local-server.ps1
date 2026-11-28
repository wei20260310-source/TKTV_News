param(
  [int]$StartPort = 8787,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$rootDir = [System.IO.Path]::GetFullPath($PSScriptRoot)
$kcgUrl = "https://kpdforum.kcg.gov.tw/Manager2/Gov_Manager_Info.aspx"

[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12 -bor [System.Net.SecurityProtocolType]::Tls11 -bor [System.Net.SecurityProtocolType]::Tls

$listener = $null
$boundPort = 0

for ($p = $StartPort; $p -le ($StartPort + 8); $p++) {
  $candidate = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)
  try {
    $candidate.Start()
    $listener = $candidate
    $boundPort = $p
    break
  } catch {
    try { $candidate.Stop() } catch {}
  }
}

if (-not $listener) {
  Write-Host "[ERROR] Failed to bind any port from $StartPort to $($StartPort + 8)."
  exit 1
}

$baseUrl = "http://127.0.0.1:$boundPort/index.html"
Write-Host "Gangdu News Script local server running at: $baseUrl"
Write-Host "KCG Personnel live proxy enabled at: http://127.0.0.1:$boundPort/api/kcg-kpd"
Write-Host "Keep this window open while using 1-click official sync. Press Ctrl+C to stop."

if (-not $NoBrowser) {
  try {
    Start-Process $baseUrl
  } catch {}
}

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".htm"  = "text/html; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".svg"  = "image/svg+xml"
  ".ico"  = "image/x-icon"
  ".txt"  = "text/plain; charset=utf-8"
}

function Send-HttpResponse {
  param(
    [System.Net.Sockets.NetworkStream]$Stream,
    [int]$StatusCode,
    [string]$StatusText,
    [string]$ContentType,
    [byte[]]$BodyBytes,
    [bool]$AllowCors = $false
  )
  $corsHeader = if ($AllowCors) { "Access-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: GET, OPTIONS`r`n" } else { "" }
  $headerStr = "HTTP/1.1 $StatusCode $StatusText`r`n${corsHeader}Content-Type: $ContentType`r`nContent-Length: $($BodyBytes.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerStr)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($BodyBytes.Length -gt 0) {
    $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
  }
  $Stream.Flush()
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      while ($true) {
        $hdrLine = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($hdrLine)) { break }
      }

      if ([string]::IsNullOrWhiteSpace($requestLine)) {
        continue
      }

      $parts = $requestLine.Split(" ")
      if ($parts.Length -lt 2) {
        Send-HttpResponse -Stream $stream -StatusCode 400 -StatusText "Bad Request" -ContentType "text/plain; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("Bad Request"))
        continue
      }

      $httpMethod = $parts[0].ToUpperInvariant()
      $rawTarget = $parts[1]
      $qIdx = $rawTarget.IndexOf("?")
      if ($qIdx -ge 0) {
        $rawTarget = $rawTarget.Substring(0, $qIdx)
      }
      $rawPath = [System.Uri]::UnescapeDataString($rawTarget)

      if ($rawPath -eq "/api/kcg-kpd") {
        if ($httpMethod -eq "OPTIONS") {
          Send-HttpResponse -Stream $stream -StatusCode 204 -StatusText "No Content" -ContentType "text/plain; charset=utf-8" -BodyBytes ([byte[]]@()) -AllowCors $true
          continue
        }
        try {
          $wc = New-Object System.Net.WebClient
          $wc.Encoding = [System.Text.Encoding]::UTF8
          $wc.Headers.Add("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
          $htmlText = $wc.DownloadString($kcgUrl)
          $bytes = [System.Text.Encoding]::UTF8.GetBytes($htmlText)
          Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "text/html; charset=utf-8" -BodyBytes $bytes -AllowCors $true
        } catch {
          $errBytes = [System.Text.Encoding]::UTF8.GetBytes("Fetch failed: " + $_.Exception.Message)
          Send-HttpResponse -Stream $stream -StatusCode 502 -StatusText "Bad Gateway" -ContentType "text/plain; charset=utf-8" -BodyBytes $errBytes -AllowCors $true
        }
        continue
      }

      if ($rawPath -eq "/" -or [string]::IsNullOrWhiteSpace($rawPath)) {
        $rawPath = "/index.html"
      }
      $relPath = $rawPath.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
      $fullPath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($rootDir, $relPath))

      if (-not $fullPath.StartsWith($rootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-HttpResponse -Stream $stream -StatusCode 403 -StatusText "Forbidden" -ContentType "text/plain; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("Forbidden"))
        continue
      }

      if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
        Send-HttpResponse -Stream $stream -StatusCode 404 -StatusText "Not Found" -ContentType "text/plain; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("Not Found"))
        continue
      }

      $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
      $ct = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
      $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
      Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType $ct -BodyBytes $fileBytes
    } catch {
      try {
        Send-HttpResponse -Stream $stream -StatusCode 500 -StatusText "Internal Server Error" -ContentType "text/plain; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("Internal Error"))
      } catch {}
    } finally {
      try { $client.Close() } catch {}
    }
  }
} finally {
  try { $listener.Stop() } catch {}
}
