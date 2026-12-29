#!/usr/bin/env bash
# Produce only experimental packages, never install them. Linux build host required.
set -euo pipefail
cd "$(dirname "$0")/.."
ARCH="${1:?Supply armv7l or arm64}"
case "$ARCH" in armv7l|arm64) ;; *) echo "Unsupported architecture" >&2; exit 2;; esac
NODE_VERSION="${NODE_VERSION:-$(node -p process.version)}"
[[ "$NODE_VERSION" =~ ^v22\.[0-9]+\.[0-9]+$ ]] || { echo "Use a supported Node 22.x release (>=22.13)." >&2; exit 2; }
# The source build/test are executed on the host. Runtime dependencies are JS only.
npm ci --ignore-scripts
npm test
version="$(node -p "require('./package.json').version")"
staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT
mkdir -p "$staging/pkg/openccu-matter/bin" "$staging/pkg/openccu-matter/runtime" artifacts
runtime="$staging/pkg/openccu-matter/runtime"
addon="$staging/pkg/openccu-matter"
cp package.json package-lock.json "$runtime/"
cp LICENSE README.md "$runtime/"
cp -a dist web "$runtime/"
rm -rf "$runtime/dist/tests"
(cd "$runtime"; npm ci --omit=dev --ignore-scripts)
# Guard against accidentally packaging architecture-specific native dependencies built for the host.
if find "$runtime/node_modules" -name '*.node' -print | grep -q .; then
  echo "Native dependencies found: build separately for target architecture." >&2; exit 1
fi
filename="node-${NODE_VERSION}-linux-${ARCH}.tar.xz"
base="https://nodejs.org/dist/${NODE_VERSION}"
curl --fail --silent --show-error --location "$base/SHASUMS256.txt" -o "$staging/SHASUMS256.txt"
curl --fail --silent --show-error --location "$base/$filename" -o "$staging/$filename"
(cd "$staging"; grep -F "  $filename" SHASUMS256.txt | sha256sum --strict -c -)
tar -xJf "$staging/$filename" -C "$staging" "node-${NODE_VERSION}-linux-${ARCH}/bin/node" "node-${NODE_VERSION}-linux-${ARCH}/LICENSE"
cp -a "$staging/node-${NODE_VERSION}-linux-${ARCH}/bin/node" "$addon/bin/"
cp "$staging/node-${NODE_VERSION}-linux-${ARCH}/LICENSE" "$addon/NODE-LICENSE"
cp addon/service.sh addon/settings.env.default "$addon/"
cp addon/update_script "$staging/pkg/"
printf '%s\n' "$ARCH" > "$addon/architecture"
printf '%s\n' "$version" > "$addon/version"
chmod 755 "$staging/pkg/update_script" "$addon/service.sh" "$addon/bin/node"
(cd "$staging/pkg"; find openccu-matter -type f -print0 | sort -z | xargs -0 sha256sum > package.sha256; sha256sum update_script >> package.sha256)
tar --owner=0 --group=0 -czf "artifacts/openccu-matter-${version}-linux-${ARCH}-EXPERIMENTAL.tar.gz" -C "$staging/pkg" .
(cd artifacts; sha256sum "openccu-matter-${version}-linux-${ARCH}-EXPERIMENTAL.tar.gz" > "openccu-matter-${version}-linux-${ARCH}-EXPERIMENTAL.tar.gz.sha256")
echo "Experimental artifact created in artifacts/"
