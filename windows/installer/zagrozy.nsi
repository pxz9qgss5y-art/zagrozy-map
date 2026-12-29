; Встановлення «Карти загроз» для Windows: лише для цього користувача, без прав адміністратора.
; makensis -DBIN=тека_зі_збіркою -DOUT=файл.exe zagrozy.nsi
Unicode true
!include "MUI2.nsh"
!include "WinVer.nsh"
!include "LogicLib.nsh"
!ifndef VER
  !define VER "1.1"
!endif
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Zagrozy"

Name "Карта загроз"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Zagrozy"
SetCompressor /SOLID lzma
SetDateSave off
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText "Карта загроз Нікопольщини ${VER}"
VIProductVersion "${VER}.0.0"
VIAddVersionKey /LANG=1058 "ProductName" "Карта загроз"
VIAddVersionKey /LANG=1058 "FileDescription" "Встановлення «Карти загроз»"
VIAddVersionKey /LANG=1058 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1058 "ProductVersion" "${VER}"
VIAddVersionKey /LANG=1058 "CompanyName" "zagrozy-map"
VIAddVersionKey /LANG=1058 "LegalCopyright" "zagrozy-map"

!define MUI_ICON "..\res\zagrozy.ico"
!define MUI_UNICON "..\res\zagrozy.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Карта загроз Нікопольщини"
!define MUI_WELCOMEPAGE_TEXT "Програма покаже карту загроз в окремому вікні й сповіщатиме про загрози, навіть коли це вікно закрите.$\r$\n$\r$\nВстановлюється лише для вас, права адміністратора не потрібні.$\r$\n$\r$\nНатисніть «Встановити»."
!define MUI_FINISHPAGE_TITLE "Готово"
!define MUI_FINISHPAGE_TEXT "Програму «Карта загроз» встановлено. Вона є в меню «Пуск»."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Zagrozy.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Відкрити карту загроз"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Додати значок на робочий стіл"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION Desktop
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Ukrainian"

Function .onInit
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Потрібна Windows 10 або 11." /SD IDOK
    Abort
  ${EndIf}
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
  ${If} $0 < 461808
    MessageBox MB_ICONSTOP "Ця Windows давно не оновлювалась: бракує .NET Framework 4.7.2. Оновіть Windows і запустіть встановлення ще раз." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Function Desktop
  CreateShortCut "$DESKTOP\Карта загроз.lnk" "$INSTDIR\Zagrozy.exe"
FunctionEnd

Section
  SetOutPath "$INSTDIR"
  ${If} ${FileExists} "$INSTDIR\Zagrozy.exe"          ; новіша версія поверх старої: стару спершу закриваємо
    ExecWait '"$INSTDIR\Zagrozy.exe" --quit'
    Sleep 700
  ${EndIf}
  File "${BIN}\Zagrozy.exe"
  File "${BIN}\Zagrozy.exe.config"
  File "${BIN}\Microsoft.Web.WebView2.Core.dll"
  File "${BIN}\Microsoft.Web.WebView2.WinForms.dll"
  File "..\res\icon.png"
  File /oname=WebView2-LICENSE.txt "${BIN}\WebView2-LICENSE.txt"
  SetOutPath "$INSTDIR\runtimes\win-x64\native"
  File "${BIN}\runtimes\win-x64\native\WebView2Loader.dll"
  SetOutPath "$INSTDIR\runtimes\win-x86\native"
  File "${BIN}\runtimes\win-x86\native\WebView2Loader.dll"
  SetOutPath "$INSTDIR\runtimes\win-arm64\native"
  File "${BIN}\runtimes\win-arm64\native\WebView2Loader.dll"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Vydalyty.exe"
  CreateShortCut "$SMPROGRAMS\Карта загроз.lnk" "$INSTDIR\Zagrozy.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Карта загроз"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Zagrozy.exe"
  WriteRegStr HKCU "${KEY}" "Publisher" "zagrozy-map"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Vydalyty.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Vydalyty.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" 2400
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  ExecWait '"$INSTDIR\Zagrozy.exe" --quit'
  Sleep 1200
  Delete "$SMPROGRAMS\Карта загроз.lnk"
  Delete "$DESKTOP\Карта загроз.lnk"
  Delete "$INSTDIR\Zagrozy.exe"
  Delete "$INSTDIR\Zagrozy.exe.config"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\icon.png"
  Delete "$INSTDIR\WebView2-LICENSE.txt"
  RMDir /r "$INSTDIR\runtimes"
  Delete "$INSTDIR\Vydalyty.exe"
  RMDir "$INSTDIR"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Zagrozy"
  DeleteRegKey HKCU "Software\Classes\zagrozy-map"
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\ua.zagrozy.map"
  DeleteRegKey HKCU "${KEY}"
  MessageBox MB_YESNO|MB_ICONQUESTION "Видалити й ваші місця та налаштування?" /SD IDYES IDNO keep
  RMDir /r "$LOCALAPPDATA\Zagrozy"                     ; пам'ять сторінки карти («Мої місця», вигляд) і журнал
  RMDir /r "$APPDATA\Zagrozy"
keep:
SectionEnd
