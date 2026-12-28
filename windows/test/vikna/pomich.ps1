# Дії на справжньому робочому столі Windows: знімок екрана, натискання кнопок програми, центр сповіщень.
param([string]$do, [string]$a, [string]$b, [string]$c)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type @'
using System;using System.Runtime.InteropServices;using System.Text;using System.Collections.Generic;
public static class W{
[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);
[DllImport("user32.dll")]public static extern void mouse_event(uint f,int x,int y,int d,IntPtr e);
[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int c);
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
delegate bool P(IntPtr h,IntPtr l);
[DllImport("user32.dll")]static extern bool EnumWindows(P p,IntPtr l);
[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[StructLayout(LayoutKind.Sequential)]public struct R{public int L,T,Rr,B;}
[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);
public static List<string> All(){var o=new List<string>();EnumWindows((h,l)=>{if(IsWindowVisible(h)){var s=new StringBuilder(300);GetWindowText(h,s,300);uint p;GetWindowThreadProcessId(h,out p);R r;GetWindowRect(h,out r);if(s.Length>0)o.Add(h.ToInt64()+"|"+p+"|"+r.L+","+r.T+","+(r.Rr-r.L)+","+(r.B-r.T)+"|"+s);}return true;},IntPtr.Zero);return o;}
}
'@
[void][W]::SetProcessDPIAware()
function Win([string]$t) { [W]::All() | Where-Object { ($_ -split '\|', 4)[3] -eq $t } | Select-Object -First 1 }
switch ($do) {
  'shot' { $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $m = New-Object Drawing.Bitmap $r.Width, $r.Height; $g = [Drawing.Graphics]::FromImage($m); $g.CopyFromScreen($r.Location, [Drawing.Point]::Empty, $r.Size); $m.Save($a, [Drawing.Imaging.ImageFormat]::Png); "$($r.Width)x$($r.Height)" }
  'windows' { [W]::All() }
  'press' {      # вікно a, кнопка b
    $w = Win $a; if (!$w) { "немає вікна $a"; break }
    $e = [Windows.Automation.AutomationElement]::FromHandle([IntPtr][long]($w -split '\|')[0])
    $x = $e.FindFirst('Descendants', (New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::NameProperty), $b))
    if (!$x) { "немає кнопки $b"; break }
    $q = $x.Current.BoundingRectangle; [void][W]::SetCursorPos([int]($q.X + $q.Width / 2), [int]($q.Y + $q.Height / 2)); Start-Sleep -Milliseconds 250
    [W]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 60; [W]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); "натиснуто $b" }
  'close' { $w = Win $a; if ($w) { [void][W]::PostMessage([IntPtr][long]($w -split '\|')[0], 0x10, [IntPtr]::Zero, [IntPtr]::Zero); 'закрито' } else { "немає вікна $a" } }
  'min' { $w = Win $a; [void][W]::ShowWindow([IntPtr][long]($w -split '\|')[0], 6); 'згорнуто' }
  'click' { [void][W]::SetCursorPos([int]$a, [int]$b); Start-Sleep -Milliseconds 300; $d = if ($c -eq 'right') { 8, 16 } else { 2, 4 }; [W]::mouse_event($d[0], 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 60; [W]::mouse_event($d[1], 0, 0, 0, [IntPtr]::Zero); 'клац' }
  'keys' { [Windows.Forms.SendKeys]::SendWait($a); 'набрано' }
  'front' { $h = [W]::GetForegroundWindow().ToInt64(); [W]::All() | Where-Object { $_.StartsWith("$h|") } }
  'size' { try { Set-DisplayResolution -Width ([int]$a) -Height ([int]$b) -Force; 'гаразд' } catch { "розмір не змінився: $_" } }
}
