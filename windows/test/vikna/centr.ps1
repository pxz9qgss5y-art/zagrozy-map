# Сповіщення програми в центрі сповіщень Windows (Windows PowerShell 5.1)
$enc = New-Object Text.UTF8Encoding $false; [Console]::OutputEncoding = $enc; $OutputEncoding = $enc
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$n = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('ua.zagrozy.map')
"стан: $($n.Setting)"
[Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('ua.zagrozy.map') | ForEach-Object { ($_.Content.GetElementsByTagName('text') | ForEach-Object { $_.InnerText }) -join ' / ' }
