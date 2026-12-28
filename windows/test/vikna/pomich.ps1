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
[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr d,uint f);
delegate bool P(IntPtr h,IntPtr l);
[DllImport("user32.dll")]static extern bool EnumWindows(P p,IntPtr l);
[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[StructLayout(LayoutKind.Sequential)]public struct R{public int L,T,Rr,B;}
[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);
[StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]public struct D{[MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string n;public ushort a,b,size,extra;public uint fields;public int x,y;public uint o,f;public short c1,c2,c3,c4,c5;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string form;public ushort lp;public uint bpp,w,h,fl,fr,i1,i2,i3,i4,i5,i6,i7,i8;}
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern bool EnumDisplaySettings(string d,int m,ref D v);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int ChangeDisplaySettings(ref D v,uint f);
public static string Size(int w,int h){D v=new D();v.size=(ushort)Marshal.SizeOf(typeof(D));int bw=0,bh=0;D best=v;for(int i=0;EnumDisplaySettings(null,i,ref v);i++)if(v.w<=w&&v.h<=h&&v.w*v.h>bw*bh){bw=(int)v.w;bh=(int)v.h;best=v;}if(bw==0)return "режимів немає";return bw+"x"+bh+" код "+ChangeDisplaySettings(ref best,0);}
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
  'invoke' {     # вікно a, кнопка b — без миші, навіть коли вікно чимось закрите
    $w = Win $a; if (!$w) { "немає вікна $a"; break }
    $x = [Windows.Automation.AutomationElement]::FromHandle([IntPtr][long]($w -split '\|')[0]).FindFirst('Descendants', (New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::NameProperty), $b))
    if (!$x) { "немає кнопки $b"; break }
    [void][W]::PostMessage([IntPtr]$x.Current.NativeWindowHandle, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero); "натиснуто $b"
  }
  'wshot' { $w = Win $b; if (!$w) { "немає вікна $b"; break }; $f = $w -split '\|'; $q = $f[2] -split ','; $m = New-Object Drawing.Bitmap ([int]$q[2]), ([int]$q[3]); $g = [Drawing.Graphics]::FromImage($m); $d = $g.GetHdc(); $o = [W]::PrintWindow([IntPtr][long]$f[0], $d, 2); $g.ReleaseHdc($d); $m.Save($a, [Drawing.Imaging.ImageFormat]::Png); "$($q[2])x$($q[3]) $o" }
  'size' { [W]::Size([int]$a, [int]$b) }
}
