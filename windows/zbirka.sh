#!/bin/sh
# Збірка встановлювача: ./zbirka.sh [файл.exe]. Потрібні dotnet 8 і makensis (пакет nsis).
set -e
cd "$(dirname "$0")"
OUT="${1:-$PWD/out/Zagrozy-Windows-1.0.exe}"
mkdir -p out "$(dirname "$OUT")"
dotnet build -c Release --nologo -v q
B="$PWD/bin/Release/net472"
cp "$(ls -d ~/.nuget/packages/microsoft.web.webview2/*/LICENSE.txt | tail -1)" "$B/WebView2-LICENSE.txt"
SOURCE_DATE_EPOCH=1798416000 makensis -V2 -DBIN="$B" -DOUT="$OUT" installer/zagrozy.nsi
sha256sum "$B/Zagrozy.exe" "$OUT"; ls -l "$OUT"
