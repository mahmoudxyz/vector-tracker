#!/usr/bin/env bash
# Build Vector and install it for the current user — no root, no FUSE.
# Creates a launcher in your applications menu and a `vector` command.
set -euo pipefail

cd "$(dirname "$0")/.."
OPT="$HOME/.local/opt/Vector"
APPS="$HOME/.local/share/applications"
ICONS="$HOME/.local/share/icons/hicolor/512x512/apps"
BIN="$HOME/.local/bin"

echo "› Installing dependencies…"
npm install

echo "› Building the app…"
npm run build
npx electron-builder --linux dir

echo "› Installing to $OPT …"
rm -rf "$OPT"; mkdir -p "$OPT" "$APPS" "$ICONS" "$BIN"
cp -a release/linux-unpacked/. "$OPT/"
cp -f build/icon.png "$ICONS/vector.png"
ln -sf "$OPT/vector" "$BIN/vector"

cat > "$APPS/vector.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Vector
GenericName=Application Tracker
Comment=Track PhD and job applications from one YAML file
Exec=$OPT/vector --no-sandbox %U
Icon=vector
Terminal=false
Categories=Office;Utility;
MimeType=application/x-yaml;text/yaml;
StartupWMClass=vector
StartupNotify=true
DESKTOP

update-desktop-database "$APPS" 2>/dev/null || true
gtk-update-icon-cache -f -t "$HOME/.local/share/icons/hicolor" 2>/dev/null || true

echo
echo "✓ Installed. Launch 'Vector' from your app menu, or run: vector [file.yaml]"
echo "  (ensure ~/.local/bin is on your PATH)"
