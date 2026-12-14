set -eu
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export XDG_CONFIG_HOME="$tmp"
mkdir -p "$tmp/niri" "$tmp/input-remapper-2"
printf 'input { mouse { accel-speed 0.0; }; }\n' > "$tmp/niri/config.kdl"
printf '{"autoload":{"Razer":"old"}}' > "$tmp/input-remapper-2/config.json"
cat > "$tmp/input-remapper-control" <<'STUB'
#!/bin/sh
echo "$@" >> "$XDG_CONFIG_HOME/calls"
STUB
chmod +x "$tmp/input-remapper-control"
export PATH="$tmp:$PATH"
gjs -m test.js
grep -F -- '--command start --preset Elecom HUGE - Работа' "$tmp/calls"
grep -F -- '--command stop' "$tmp/calls"
make install PREFIX="$tmp/install"
"$tmp/install/bin/elecom-huge" --check
