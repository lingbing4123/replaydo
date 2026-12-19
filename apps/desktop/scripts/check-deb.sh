#!/bin/sh
set -eu

deb=$(realpath "$1")
image=${2:-debian:12}
addon=$(realpath "${3:-/dev/null}")

docker run --rm -v "$deb:/tmp/replaydo.deb:ro" -v "$addon:/tmp/addon/capture-native.node:ro" "$image" sh -euc '
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq --no-install-recommends /tmp/replaydo.deb >/dev/null
  for tool in xprop xwininfo; do command -v "$tool" >/dev/null || { echo "$tool is not installed"; exit 1; }; done
  find /opt/replaydo -name "capture-native*.node" | grep -q . || { echo "the deb ships no capture addon, so every element lookup returns null"; exit 1; }
  grep -q apparmor_restrict_unprivileged_userns /var/lib/dpkg/info/replaydo.postinst || { echo "the deb does not make chrome-sandbox setuid where user namespaces are restricted, so Replaydo closes at launch on Ubuntu 24.04"; exit 1; }
  missing=$(find /opt/replaydo /tmp/addon -type f \( -name "*.so*" -o -name "*.node" -o -name replaydo \) -exec ldd {} + 2>/dev/null | grep "not found" | sort -u || true)
  if [ -n "$missing" ]; then
    echo "The deb does not declare these libraries:"
    echo "$missing"
    exit 1
  fi
  echo "every library resolves"
'
