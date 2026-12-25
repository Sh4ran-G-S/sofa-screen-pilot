$ErrorActionPreference = 'Stop'
$Port = 47821
$SessionToken = $null
$FailedPairAttempts = 0
$PairLockedUntil = [DateTime]::MinValue

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class SofaRemoteKeys {
    [DllImport("user32.dll", SetLastError = true)]
    private static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extraInfo);
    public static void Tap(byte key) {
        keybd_event(key, 0, 0, UIntPtr.Zero);
        keybd_event(key, 0, 2, UIntPtr.Zero);
    }
}
'@

function New-RandomHex([int]$Bytes) {
    $data = New-Object byte[] $Bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($data) } finally { $rng.Dispose() }
    return ([BitConverter]::ToString($data).Replace('-', '').ToLowerInvariant())
}

$randomBytes = New-Object byte[] 4
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($randomBytes) } finally { $rng.Dispose() }
$number = [BitConverter]::ToUInt32($randomBytes, 0) % 100000000
$PairCode = $number.ToString('D8')
$LocalAddresses = @(
    [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
        Where-Object { $_.OperationalStatus -eq [System.Net.NetworkInformation.OperationalStatus]::Up } |
        ForEach-Object { $_.GetIPProperties().UnicastAddresses } |
        Where-Object {
            $_.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and
            -not $_.Address.Equals([System.Net.IPAddress]::Loopback) -and
            -not $_.Address.ToString().StartsWith('169.254.')
        } |
        ForEach-Object { $_.Address.ToString() } |
        Sort-Object -Unique
)

function Send-HttpResponse($Client, [int]$Status, [string]$ContentType, [string]$Body) {
    $stream = $Client.GetStream()
    $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
    $reason = switch ($Status) {
        200 { 'OK' }
        204 { 'No Content' }
        400 { 'Bad Request' }
        401 { 'Unauthorized' }
        429 { 'Too Many Requests' }
        404 { 'Not Found' }
        405 { 'Method Not Allowed' }
        default { 'Internal Server Error' }
    }
    $header = "HTTP/1.1 $Status $reason`r`nContent-Type: $ContentType`r`nContent-Length: $($bodyBytes.Length)`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: GET, POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type, Authorization`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
    $stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($bodyBytes.Length -gt 0) { $stream.Write($bodyBytes, 0, $bodyBytes.Length) }
    $stream.Flush()
}

function Read-HttpRequest($Client) {
    $stream = $Client.GetStream()
    $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrWhiteSpace($requestLine)) { throw 'Empty request' }
    $parts = $requestLine.Split(' ')
    if ($parts.Length -lt 2) { throw 'Invalid request line' }
    $headers = @{}
    while ($true) {
        $line = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
        $separator = $line.IndexOf(':')
        if ($separator -gt 0) { $headers[$line.Substring(0, $separator).Trim()] = $line.Substring($separator + 1).Trim() }
    }
    $body = ''
    $length = 0
    if ($headers.ContainsKey('Content-Length')) { $length = [int]$headers['Content-Length'] }
    if ($length -lt 0 -or $length -gt 8192) { throw 'Request too large' }
    if ($length -gt 0) {
        $characters = New-Object char[] $length
        $read = 0
        while ($read -lt $length) {
            $count = $reader.Read($characters, $read, $length - $read)
            if ($count -le 0) { break }
            $read += $count
        }
        $body = -join $characters
    }
    return @{ Method = $parts[0].ToUpperInvariant(); Path = $parts[1].Split('?')[0]; Headers = $headers; Body = $body }
}

function Get-StatusPage {
    $items = if ($LocalAddresses.Count -gt 0) {
        ($LocalAddresses | ForEach-Object { "<li><code>http://$_`:$Port</code></li>" }) -join "`n"
    } else {
        '<li>No Wi-Fi address found. Connect this laptop to Wi-Fi, then restart the helper.</li>'
    }
    $pairingBlock = if ($PairCode) {
        "<div class=`"code`">$PairCode</div><small>The code changes each time you restart the helper. Only share it with someone you trust on your Wi-Fi.</small>"
    } elseif ($SessionToken) {
        '<div class="code">PHONE PAIRED</div><small>Keep this helper running. Restart it to pair a different phone.</small>'
    } else {
        '<div class="code">RESTART HELPER</div><small>The previous phone disconnected. Restart this window to create a fresh pairing code.</small>'
    }
    return @"
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sofa Remote · Pair laptop</title>
<style>
:root{color-scheme:dark;font-family:Segoe UI,Arial,sans-serif;background:#080d12;color:#f4f7fa}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box}.panel{width:min(100%,520px);border:1px solid #263340;border-radius:28px;background:#111922;padding:30px;box-sizing:border-box}p{color:#9bacbc;line-height:1.55}.eyebrow{font-size:12px;letter-spacing:.18em;font-weight:700;color:#48b7ff}h1{font-size:32px;margin:12px 0 8px;letter-spacing:-.04em}.code{font:700 34px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.12em;color:#48b7ff;background:#080d12;border-radius:16px;padding:18px;margin:24px 0;text-align:center}li{margin:10px 0;overflow-wrap:anywhere}code{color:#dce7f1}small{color:#9bacbc}
</style></head><body><main class="panel"><p class="eyebrow">SOFA REMOTE · WINDOWS</p><h1>Pair this laptop</h1><p>Keep this helper open. On the phone, enter one of these laptop addresses and the temporary code.</p><ul>$items</ul>$pairingBlock</main></body></html>
"@
}

function Invoke-RemoteAction([string]$Action) {
    switch -CaseSensitive ($Action) {
        'up' { [SofaRemoteKeys]::Tap(0x26) }
        'down' { [SofaRemoteKeys]::Tap(0x28) }
        'left' { [SofaRemoteKeys]::Tap(0x25) }
        'right' { [SofaRemoteKeys]::Tap(0x27) }
        'select' { [SofaRemoteKeys]::Tap(0x0D) }
        'back' { [SofaRemoteKeys]::Tap(0x1B) }
        'start' { [SofaRemoteKeys]::Tap(0x5B) }
        'play_pause' { [SofaRemoteKeys]::Tap(0xB3) }
        'previous' { [SofaRemoteKeys]::Tap(0xB1) }
        'next' { [SofaRemoteKeys]::Tap(0xB0) }
        'volume_down' { [SofaRemoteKeys]::Tap(0xAE) }
        'mute' { [SofaRemoteKeys]::Tap(0xAD) }
        'volume_up' { [SofaRemoteKeys]::Tap(0xAF) }
        default { throw 'Unsupported control' }
    }
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
try {
    $listener.Start()
    Write-Host ''
    Write-Host 'Sofa Remote helper is running.' -ForegroundColor Cyan
    Write-Host "Pairing code: $PairCode" -ForegroundColor Green
    if ($LocalAddresses.Count -gt 0) { Write-Host "Laptop address: $($LocalAddresses[0]):$Port" }
    Write-Host 'Keep this window open. Press Ctrl+C to stop the helper.' -ForegroundColor Yellow
    try { Start-Process "http://127.0.0.1:$Port/" } catch { }

    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $request = Read-HttpRequest $client
            if ($request.Method -eq 'OPTIONS') {
                Send-HttpResponse $client 204 'text/plain; charset=utf-8' ''
                continue
            }
            if ($request.Method -eq 'GET' -and $request.Path -eq '/') {
                if (-not [System.Net.IPAddress]::IsLoopback($client.Client.RemoteEndPoint.Address)) {
                    Send-HttpResponse $client 401 'text/plain; charset=utf-8' 'Open the pairing page on the laptop itself.'
                    continue
                }
                Send-HttpResponse $client 200 'text/html; charset=utf-8' (Get-StatusPage)
                continue
            }
            if ($request.Method -eq 'POST' -and $request.Path -eq '/pair') {
                if ((Get-Date) -lt $PairLockedUntil) {
                    Send-HttpResponse $client 429 'application/json; charset=utf-8' '{"error":"Try pairing again in a minute."}'
                    continue
                }
                $payload = $request.Body | ConvertFrom-Json
                if ([string]::IsNullOrEmpty($PairCode) -or -not [string]::Equals([string]$payload.code, $PairCode, [System.StringComparison]::Ordinal)) {
                    $FailedPairAttempts++
                    if ($FailedPairAttempts -ge 5) {
                        $PairLockedUntil = (Get-Date).AddSeconds(60)
                        $FailedPairAttempts = 0
                    }
                    Send-HttpResponse $client 401 'application/json; charset=utf-8' '{"error":"Pairing code did not match."}'
                    continue
                }
                $SessionToken = New-RandomHex 32
                $PairCode = $null
                $FailedPairAttempts = 0
                Send-HttpResponse $client 200 'application/json; charset=utf-8' (@{ token = $SessionToken } | ConvertTo-Json -Compress)
                continue
            }
            $authorization = [string]$request.Headers['Authorization']
            $providedToken = if ($authorization.StartsWith('Bearer ')) { $authorization.Substring(7) } else { '' }
            if ([string]::IsNullOrEmpty($SessionToken) -or -not [string]::Equals($providedToken, $SessionToken, [System.StringComparison]::Ordinal)) {
                Send-HttpResponse $client 401 'application/json; charset=utf-8' '{"error":"Pair with the current code first."}'
                continue
            }
            if ($request.Method -eq 'GET' -and $request.Path -eq '/status') {
                Send-HttpResponse $client 200 'application/json; charset=utf-8' '{"online":true}'
                continue
            }
            if ($request.Method -eq 'POST' -and $request.Path -eq '/disconnect') {
                $SessionToken = $null
                Send-HttpResponse $client 200 'application/json; charset=utf-8' '{"disconnected":true}'
                continue
            }
            if ($request.Method -eq 'POST' -and $request.Path -eq '/control') {
                $payload = $request.Body | ConvertFrom-Json
                Invoke-RemoteAction ([string]$payload.action)
                Send-HttpResponse $client 200 'application/json; charset=utf-8' '{"sent":true}'
                continue
            }
            Send-HttpResponse $client 404 'application/json; charset=utf-8' '{"error":"Not found."}'
        } catch {
            try { Send-HttpResponse $client 400 'application/json; charset=utf-8' '{"error":"Invalid request."}' } catch { }
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
