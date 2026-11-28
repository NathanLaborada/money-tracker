#!/usr/bin/env bash
# Renders every app icon (iPhone web app + Android) from scripts/icon.html with headless Edge.
# Run from Git Bash on Windows: bash scripts/render-icons.sh
# Edge hangs on tiny windows (48px), so only the big sizes are rendered and the small ones are
# scaled down from them with System.Drawing (PowerShell).
set -e
cd "$(dirname "$0")/.."
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
render() { # size shape out.png
  timeout 60 "$EDGE" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 \
    --virtual-time-budget=2000 --window-size=$1,$1 --screenshot="$(cygpath -aw "$3")" \
    "file:///$(cygpath -m "$PWD")/scripts/icon.html?size=$1&shape=$2" 2>/dev/null
}
shrink() { # src.png size out.png
  powershell -NoProfile -Command "Add-Type -AssemblyName System.Drawing; \$s=[Drawing.Image]::FromFile('$(cygpath -aw "$1")'); \$b=New-Object Drawing.Bitmap $2,$2; \$g=[Drawing.Graphics]::FromImage(\$b); \$g.InterpolationMode='HighQualityBicubic'; \$g.PixelOffsetMode='HighQuality'; \$g.DrawImage(\$s,0,0,$2,$2); \$b.Save('$(cygpath -aw "$3")',[Drawing.Imaging.ImageFormat]::Png); \$g.Dispose(); \$b.Dispose(); \$s.Dispose()"
}
for s in 180 192 512; do render $s square "mobile/public/icon-$s.png"; done
R=android/app/src/main/res
render 192 rounded "$R/mipmap-xxxhdpi/ic_launcher.png"
render 192 circle "$R/mipmap-xxxhdpi/ic_launcher_round.png"
render 432 adaptive "$R/mipmap-xxxhdpi/ic_launcher_foreground.png"
for pair in mdpi:48:108 hdpi:72:162 xhdpi:96:216 xxhdpi:144:324; do
  IFS=: read d l a <<<"$pair"
  shrink "$R/mipmap-xxxhdpi/ic_launcher.png" $l "$R/mipmap-$d/ic_launcher.png"
  shrink "$R/mipmap-xxxhdpi/ic_launcher_round.png" $l "$R/mipmap-$d/ic_launcher_round.png"
  shrink "$R/mipmap-xxxhdpi/ic_launcher_foreground.png" $a "$R/mipmap-$d/ic_launcher_foreground.png"
done
