#!/bin/zsh
# zoom.sh <photo png (1x, de-rotated)> x0 y0 w h <out> [step=5] [scale=8]: a photo-px region enlarged, a grid every <step> photo px (labels in photo px)
src=$1; x0=$2; y0=$3; w=$4; h=$5; out=$6; st=${7:-5}; S=${8:-8}; F=/System/Library/Fonts/Supplemental/Arial.ttf
d=""; t=""
for ((i=x0; i<=x0+w; i+=st)); do X=$(( (i-x0)*S )); d+="line $X,0 $X,$((h*S)) "; ((i % (st*2) == 0)) && t+="text $((X+2)),10 '$i' "; done
for ((j=y0; j<=y0+h; j+=st)); do Y=$(( (j-y0)*S )); d+="line 0,$Y $((w*S)),$Y "; ((j % (st*2) == 0)) && t+="text 2,$((Y+11)) '$j' "; done
magick $src -crop ${w}x${h}+${x0}+${y0} +repage -filter Lanczos -resize $((S*100))% -level 20%,95% \( -size $((w*S))x$((h*S)) xc:none -stroke 'rgba(0,255,255,0.35)' -strokewidth 1 -draw "$d" \) -composite -font $F -fill cyan -pointsize 11 -draw "$t" $out
