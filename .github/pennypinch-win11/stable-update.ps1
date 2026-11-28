function Open-UpdateSocket([int]$seconds = 70) {
    $target = Wait-For $seconds {
        try {
            @(Invoke-RestMethod 'http://127.0.0.1:49257/json/list' -TimeoutSec 2) |
                Where-Object { $_.type -ceq 'page' -and $_.url -cmatch '^https?://tauri\.localhost/' } |
                Select-Object -First 1
        } catch [System.Net.WebException] {}
    }
    if (!$target -or $target.webSocketDebuggerUrl -cnotmatch '^ws://127\.0\.0\.1:49257/devtools/page/[A-Za-z0-9_-]+$') {
        throw 'update_debug_target_missing'
    }
    $connection = [Net.WebSockets.ClientWebSocket]::new()
    $stop = [Threading.CancellationTokenSource]::new(8000)
    try {
        [void]$connection.ConnectAsync([uri]$target.webSocketDebuggerUrl, $stop.Token).GetAwaiter().GetResult()
    } catch {
        $connection.Dispose()
        throw
    } finally { $stop.Dispose() }
    $script:cdpSequence = 0
    return $connection
}

function Get-UpdateDigest([string]$path) {
    $share = [IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete
    $file = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, $share)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($file)).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose(); $file.Dispose() }
}

function Get-InstalledUpdateState($candidate) {
    $exe = Join-Path $destination 'headroom-desktop.exe'
    $registration = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Headroom'
    $version = (Get-ItemProperty -LiteralPath $registration -Name DisplayVersion -ErrorAction SilentlyContinue).DisplayVersion
    $owned = @(Get-Process -Name 'headroom-desktop' -ErrorAction SilentlyContinue | Where-Object { $_.Path -ieq $exe })
    $recovery = @(Get-Process -Name 'Headroom Recovery' -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -like ((Join-Path $profile 'update-recovery') + '\*\Headroom Recovery.exe') })
    # Avoid holding a read handle while the recovery worker replaces the executable.
    $digest = if ($recovery.Count -eq 0 -and $owned.Count -eq 1 -and $owned[0].MainWindowHandle -ne [IntPtr]::Zero) {
        try { Get-UpdateDigest $exe } catch [IO.IOException] { $null }
    }
    $state = @{
        registration = if ($version -in '0.1.0','0.1.1') { $version } else { 'other' }
        exe = if ($digest -ieq $candidate.executable_sha256) { 'successor' }
            elseif ($digest -ieq $candidate.predecessor_sha256) { 'predecessor' } else { 'other' }
        app_processes = $owned.Count
        app_windows = @($owned | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }).Count
        recovery_processes = $recovery.Count
        recovery_windows = @($recovery | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }).Count
        product_recovery_title = @($recovery | Where-Object MainWindowTitle -CEQ 'PennyPinch').Count -gt 0
    }
    return $state
}

function Read-UpdatePublication {
    $path = Join-Path $profile 'update-publication.json'
    if (!(Test-Path -LiteralPath $path -PathType Leaf) -or (Get-Item -LiteralPath $path).Length -gt 512) { return }
    $record = [IO.File]::ReadAllText($path) | ConvertFrom-Json
    if ($record.operation -cnotin 'apply','restore' -or $record.attempts -notin (0..5) -or $record.published -isnot [bool]) { return }
    return @{ operation = $record.operation; attempts = [int]$record.attempts; published = $record.published;
        win32_error = if ($null -ne $record.win32_error) { [int]$record.win32_error } }
}

function Read-UpdateLockOwners([string]$path) {
    try {
        if (-not ('PennyPinchQaRestartManager' -as [type])) {
            Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class PennyPinchQaRestartManager {
    [StructLayout(LayoutKind.Sequential)]
    private struct UniqueProcess {
        public int Id;
        public System.Runtime.InteropServices.ComTypes.FILETIME Started;
    }
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    private struct ProcessInfo {
        public UniqueProcess Process;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string App;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=64)] public string Service;
        public int Kind;
        public uint Status, Session;
        [MarshalAs(UnmanagedType.Bool)] public bool Restartable;
    }
    [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    private static extern uint RmStartSession(out uint session, int flags, StringBuilder key);
    [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    private static extern uint RmRegisterResources(uint session, uint count,
        [MarshalAs(UnmanagedType.LPArray, ArraySubType=UnmanagedType.LPWStr)] string[] files,
        uint apps, IntPtr app, uint services, IntPtr service);
    [DllImport("rstrtmgr.dll")]
    private static extern uint RmGetList(uint session, out uint required, ref uint count, [Out] ProcessInfo[] info, out uint reasons);
    [DllImport("rstrtmgr.dll")]
    private static extern uint RmEndSession(uint session);

    public static uint Read(string path, out int[] owners) {
        owners = new int[0];
        uint session, required, reasons;
        uint status = RmStartSession(out session, 0, new StringBuilder(33));
        if (status != 0) return status;
        try {
            status = RmRegisterResources(session, 1, new[] { path }, 0, IntPtr.Zero, 0, IntPtr.Zero);
            if (status != 0) return status;
            var processes = new ProcessInfo[16];
            uint count = (uint) processes.Length;
            status = RmGetList(session, out required, ref count, processes, out reasons);
            if (status != 0) return status;
            owners = new int[Math.Min(count, (uint) processes.Length)];
            for (int i = 0; i < owners.Length; i++) owners[i] = processes[i].Process.Id;
            return 0;
        } finally { RmEndSession(session); }
    }
}
'@
        }
        $ids = $null
        $status = [PennyPinchQaRestartManager]::Read($path, [ref]$ids)
        $owners = foreach ($ownerId in $ids) {
            $process = Get-Process -Id $ownerId -ErrorAction SilentlyContinue
            $name = if ($process.ProcessName -cmatch '^[A-Za-z0-9 _.-]{1,48}$') { $process.ProcessName }
            @{ pid = $ownerId; process = $name }
        }
        return @{ status = $status; owners = @($owners) }
    } catch { return @{ status = 'unavailable'; owners = @() } }
}

function Read-RecoveryDialog {
    $recovery = Get-Process -Name 'Headroom Recovery' -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -like ((Join-Path $profile 'update-recovery') + '\*\Headroom Recovery.exe') -and
            $_.MainWindowTitle -ceq 'PennyPinch' -and $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
    if (!$recovery) { return }
    try {
        Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
        $window = [Windows.Automation.AutomationElement]::FromHandle($recovery.MainWindowHandle)
        $rows = $window.FindAll([Windows.Automation.TreeScope]::Descendants, [Windows.Automation.Condition]::TrueCondition)
        $recognized = for ($i = 0; $i -lt [Math]::Min($rows.Count, 32); $i++) {
            if ($rows[$i].Current.Name -clike 'PennyPinch could not complete the update or recovery.*') {
                'PennyPinch could not complete the update or recovery.'
            } elseif ($rows[$i].Current.Name -clike 'Restore the previous version?*') {
                'Restore the previous version?'
            }
        }
        return @{ title = 'PennyPinch'; messages = @($recognized | Select-Object -Unique) }
    } catch {
        return @{ title = 'PennyPinch'; messages = @(); observation = 'window_text_unavailable' }
    }
}

function Read-UpdateDiagnostic {
    $path = Join-Path $env:LOCALAPPDATA 'pp-update-qa-status.log'
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { return }
    if ((Get-Item -LiteralPath $path).Length -gt 2048) { throw 'diagnostic_report_too_large' }
    [IO.File]::ReadAllLines($path) | Select-Object -Last 10 |
        Where-Object { $_ -cmatch '^(apply_[a-z_]{1,30}|probe_[a-z_]{1,30}|worker_[a-z_]{1,30}) -?[0-9]{1,10}$' }
}

function Update-Snapshot {
    return Invoke-Page "window.__TAURI_INTERNALS__.invoke('manage_updates',{request:{request_id:crypto.randomUUID(),action:{kind:'snapshot'}}})"
}

function Click-UpdateButton([string]$label, [string]$scopeCss = 'body') {
    $encoded = ConvertTo-Json -InputObject $label -Compress
    $container = ConvertTo-Json -InputObject $scopeCss -Compress
    return Invoke-Page "(()=>{const root=document.querySelector($container); if(!root)return false; const button=[...root.querySelectorAll('button')].find(b=>!b.disabled&&(b.textContent.trim()===$encoded||b.getAttribute('aria-label')===$encoded));if(!button)return false;setTimeout(()=>button.click(),150);return true})()"
}

function Press-UpdateDownload([string]$scopeCss) {
    $scopeJson = ConvertTo-Json -InputObject $scopeCss -Compress
    $focused = Invoke-Page @"
(() => {
  const root = document.querySelector($scopeJson);
  const button = root && [...root.querySelectorAll('button')].find(b => !b.disabled && b.textContent.trim() === 'Download and verify');
  if (!button) return false;
  button.scrollIntoView({block:'center',inline:'center'});
  button.focus();
  if (document.activeElement !== button) return false;
  window.__ppDownloadClick = 'awaiting';
  button.addEventListener('click', event => {
    window.__ppDownloadClick = event.isTrusted ? 'trusted' : 'untrusted';
  }, {once:true});
  return true;
})()
"@
    if (!$focused) { return $false }
    [void](Invoke-DebugCommand 'Input.dispatchKeyEvent' @{type='rawKeyDown'; key='Enter'; code='Enter'; windowsVirtualKeyCode=13; nativeVirtualKeyCode=13})
    [void](Invoke-DebugCommand 'Input.dispatchKeyEvent' @{type='keyUp'; key='Enter'; code='Enter'; windowsVirtualKeyCode=13; nativeVirtualKeyCode=13})
    if (Wait-For 5 { (Invoke-Page 'window.__ppDownloadClick') -ceq 'trusted' }) { return 'trusted' }
    return Invoke-Page @"
(() => {
  const root = document.querySelector($scopeJson);
  const button = root && [...root.querySelectorAll('button')].find(b => !b.disabled && b.textContent.trim() === 'Download and verify');
  if (!button) return null;
  let observed = false;
  button.addEventListener('click', () => { observed = true; }, {once:true});
  button.click();
  return observed ? 'dom_click' : null;
})()
"@
}

function Require-RegisteredVersion([string]$version, [string]$digest) {
    $registration = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Headroom'
    $item = Get-ItemProperty -LiteralPath $registration
    if ($item.DisplayVersion -cne $version -or $item.InstallLocation.Trim('"') -ine $destination -or
        (Get-UpdateDigest (Join-Path $destination 'headroom-desktop.exe')) -ine $digest) {
        throw 'update_registration_or_digest_mismatch'
    }
}

function Test-StableUpdate {
    $candidate = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'candidate.json') -Raw | ConvertFrom-Json
    $predecessor = Join-Path $PSScriptRoot 'predecessor.exe'
    $exe = Join-Path $destination 'headroom-desktop.exe'
    $preferences = Join-Path $profile 'preferences/preferences.json'
    $section = 'section[aria-labelledby=updates-title]'
    $result.update = [ordered]@{ passed = $false; versions = @(); checks = [ordered]@{} }
    $result.phase = 'update_preflight'
    if ((Get-FileHash -LiteralPath $predecessor).Hash -ine $candidate.predecessor_sha256 -or
        $candidate.predecessor_version -cne '0.1.0' -or $candidate.version -cne '0.1.1') {
        throw 'unexpected_predecessor'
    }
    Require-RegisteredVersion '0.1.1' $candidate.executable_sha256
    Copy-Item -LiteralPath $predecessor -Destination $exe -Force
    $copied = Get-Item -LiteralPath $exe
    $result.update.fixture = @{
        media_read_only = (Get-Item -LiteralPath $predecessor).IsReadOnly
        installed_copy_read_only_before = $copied.IsReadOnly
    }
    # Windows can copy the optical media file's read-only attribute with its bytes.
    $copied.IsReadOnly = $false
    $result.update.fixture.installed_copy_read_only_after = (Get-Item -LiteralPath $exe).IsReadOnly
    if ($result.update.fixture.installed_copy_read_only_after) { throw 'installed_fixture_remained_read_only' }
    $registration = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Headroom'
    Set-ItemProperty -LiteralPath $registration -Name DisplayVersion -Value '0.1.0'
    Require-RegisteredVersion '0.1.0' $candidate.predecessor_sha256
    $result.update.versions += '0.1.0'
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=49257 --remote-debugging-address=127.0.0.1'
    $socket = $null
    try {
        $app = Start-Process -FilePath $exe -WorkingDirectory $destination -WindowStyle Normal -PassThru
        $socket = Open-UpdateSocket
        if (!(Wait-For 25 { (Update-Snapshot).installed_version -ceq '0.1.0' })) { throw 'predecessor_window_missing' }
        if (!(Wait-For 25 { Has-Engine stopped })) { throw 'predecessor_engine_not_stopped' }
        if (!(Wait-For 25 { (Click-UpdateButton 'Settings') -or (Click-UpdateButton 'Ayarlar') })) { throw 'settings_button_missing' }
        if (!(Wait-For 25 { Invoke-Page @'
(()=>{const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='tr')&&[...x.options].some(o=>o.value==='en'));if(!s||s.disabled)return false;if(s.value!=='en'){s.value='en';s.dispatchEvent(new Event('change',{bubbles:true}))}return true})()
'@
        }) -or !(Wait-For 25 {
            (Invoke-Page "window.__TAURI_INTERNALS__.invoke('get_preferences',{requestId:crypto.randomUUID()}).then(v=>v.preferences.language)") -ceq 'en'
        })) { throw 'update_language_not_saved' }
        $prefsControl = Wait-For 25 { Invoke-Page @'
(()=>{const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='dark')&&[...x.options].some(o=>o.value==='light'));if(!s)return false;s.value='dark';s.dispatchEvent(new Event('change',{bubbles:true}));return true})()
'@
        }
        if (!$prefsControl -or !(Wait-For 25 {
            (Invoke-Page "window.__TAURI_INTERNALS__.invoke('get_preferences',{requestId:crypto.randomUUID()}).then(v=>v.preferences.theme)") -ceq 'dark'
        })) { throw 'update_preferences_not_saved' }
        $preferenceHash = (Get-FileHash -LiteralPath $preferences).Hash
        $result.phase = 'signed_update_check'
        if (!(Wait-For 25 { Click-UpdateButton 'Check for updates' $section })) { throw 'stable_check_button_missing' }
        if (!(Wait-For 50 {
            try { $info = Update-Snapshot; $info.status -ceq 'available' -and $info.channel -ceq 'stable' -and $info.candidate.version -ceq '0.1.1' }
            catch { $false }
        })) { throw 'signed_stable_release_unavailable' }
        $result.update.checks.signed_production_manifest = $true
        $result.phase = 'download_update'
        $result.update.download_click = Wait-For 20 { Press-UpdateDownload $section }
        if (!$result.update.download_click) { throw 'update_download_click_not_observed' }
        $downloadTimer = [Diagnostics.Stopwatch]::StartNew()
        # The updater allows 300 seconds for download and 90 seconds for extraction.
        $download = Wait-For 420 { Invoke-Page @'
(() => {
  const root = document.querySelector('section[aria-labelledby=updates-title]');
  if (!root) return null;
  const alert = root.querySelector('[role=alert]')?.textContent?.trim();
  const errors = {
    'The trusted update source could not be reached.': 'source_failed',
    'The package could not be written to the app directory.': 'storage_failed',
    'The download was interrupted. You can retry.': 'download_failed',
    'The package did not match the signed release.': 'integrity_failed',
    'The update package could not be prepared. Check available disk space and retry.': 'preparation_failed',
    'The update response could not be validated.': 'invalid_response',
    'The update status could not be read.': 'request_failed',
    'The selected update changed. Check again.': 'candidate_changed',
    'Another update operation is running. Refresh the status.': 'busy',
  };
  if (alert) return Object.hasOwn(errors, alert) ? errors[alert] : 'other_alert';
  const status = root.querySelector('[role=status]')?.textContent?.trim();
  if (status === 'Package verified and ready for this session.') return 'ready';
  if (status === 'Package verified. Waiting for the engine to stop.') return 'waiting_for_engine';
  return null;
})()
'@
        }
        $result.update.download_seconds = [math]::Round($downloadTimer.Elapsed.TotalSeconds, 3)
        $result.update.download_result = if ($download) { $download } else { 'timeout' }
        $native = Update-Snapshot
        $result.update.download_snapshot = @{status=$native.status; can_apply=$native.can_apply; error=$native.error}
        if ($download -cne 'ready' -or !$native.can_apply) { throw 'package_not_verified' }
        $result.update.checks.signed_package_verified = $true
        $result.phase = 'install_update'
        if (!(Wait-For 25 { Click-UpdateButton 'Update and restart' $section }) -or
            !(Wait-For 25 { Click-UpdateButton 'Continue' '[role=group][aria-label="Update and restart"]' })) { throw 'update_confirmation_missing' }
        if (!$app.WaitForExit(35000)) { throw 'app_restart_timeout' }
        if ($app.ExitCode -ne 0) { throw 'predecessor_exit_failed' }
        $socket.Dispose()
        $installed = Wait-For 125 {
            $state = Get-InstalledUpdateState $candidate
            $result.update.install_state = $state
            if ($state.registration -ceq '0.1.1' -and $state.exe -ceq 'successor' -and $state.app_windows -eq 1) { $state }
            elseif ($state.recovery_windows) {
                $result.update.recovery_dialog = Read-RecoveryDialog
                $result.update.diagnostic = @(Read-UpdateDiagnostic)
                $result.update.publication = Read-UpdatePublication
                $result.update.file_users = Read-UpdateLockOwners $exe
                throw 'update_recovery_dialog'
            }
        }
        if (!$installed) {
            $result.update.diagnostic = @(Read-UpdateDiagnostic)
            $result.update.publication = Read-UpdatePublication
            $result.update.file_users = Read-UpdateLockOwners $exe
            throw 'update_replacement_not_observed'
        }
        $result.update.apply_publication = Read-UpdatePublication
        $socket = Open-UpdateSocket 120
        if (!(Wait-For 35 { try { (Update-Snapshot).installed_version -ceq '0.1.1' } catch { $false } })) { throw 'new_app_window_missing' }
        Require-RegisteredVersion '0.1.1' $candidate.executable_sha256
        if ((Get-FileHash -LiteralPath $preferences).Hash -cne $preferenceHash) { throw 'update_preferences_changed' }
        $result.update.versions += '0.1.1'
        $result.update.checks.updated_app_reopened = $true
        $result.phase = 'restore_update'
        $updatedApp = Get-Process -Name 'headroom-desktop' | Where-Object { $_.Path -ieq $exe } | Select-Object -First 1
        if (!$updatedApp) { throw 'updated_app_missing' }
        [void]$updatedApp.Handle
        if (!(Wait-For 25 { Click-UpdateButton 'Settings' }) -or
            !(Wait-For 35 { Click-UpdateButton 'Restore previous version' $section }) -or
            !(Wait-For 25 { Click-UpdateButton 'Continue' '[role=group][aria-label="Restore previous version"]' })) {
            throw 'rollback_confirmation_missing'
        }
        if (!$updatedApp.WaitForExit(35000)) { throw 'rollback_restart_timeout' }
        if ($updatedApp.ExitCode -ne 0) { throw 'updated_app_exit_failed' }
        $socket.Dispose()
        $restoredInstallation = Wait-For 125 {
            $state = Get-InstalledUpdateState $candidate
            $result.update.restore_state = $state
            if ($state.registration -ceq '0.1.0' -and $state.exe -ceq 'predecessor' -and $state.app_windows -eq 1) { $state }
            elseif ($state.recovery_windows) {
                $result.update.recovery_dialog = Read-RecoveryDialog
                $result.update.publication = Read-UpdatePublication
                $result.update.file_users = Read-UpdateLockOwners $exe
                throw 'rollback_recovery_dialog'
            }
        }
        if (!$restoredInstallation) { throw 'rollback_replacement_not_observed' }
        $result.update.restore_publication = Read-UpdatePublication
        $socket = Open-UpdateSocket 120
        if (!(Wait-For 35 { try { (Update-Snapshot).installed_version -ceq '0.1.0' } catch { $false } })) { throw 'restored_app_missing' }
        Require-RegisteredVersion '0.1.0' $candidate.predecessor_sha256
        if ((Get-FileHash -LiteralPath $preferences).Hash -cne $preferenceHash) { throw 'rollback_preferences_changed' }
        $result.update.versions += '0.1.0'
        $result.update.checks.original_exe_and_preferences_restored = $true
        $restored = Get-Process -Name 'headroom-desktop' | Where-Object { $_.Path -ieq $exe } | Select-Object -First 1
        $confirmed = Invoke-Page "window.__TAURI_INTERNALS__.invoke('request_desktop_exit',{requestId:crypto.randomUUID()}).then(v=>{if(!v.exit_token)return false;setTimeout(()=>window.__TAURI_INTERNALS__.invoke('confirm_desktop_exit',{requestId:crypto.randomUUID(),exitToken:v.exit_token}),300);return true})"
        if (!$confirmed -or !$restored -or !$restored.WaitForExit(30000)) { throw 'restored_app_exit_failed' }
        $result.update.checks.restored_app_closed = $true
        $result.update.passed = $true
    } finally {
        if ($socket) { $socket.Dispose() }
        Remove-Item Env:\WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
    }
}
