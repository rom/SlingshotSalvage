#!/usr/bin/env bash
# Removes Slingshot Salvage installed by scripts/install.sh.
#
# Usage: sudo scripts/uninstall.sh [--purge] [-n]
#   --purge       also delete the configuration and TLS files
#                 (/etc/slingshot), the data with scores and profiles
#                 (/var/lib/slingshot), the Let's Encrypt deploy hook
#                 and the system user. Without it they are kept.
#   -n, --dry-run print what would be done
#   -h, --help    this help
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
usage() { awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"; }
purge=0 dry=0
while [ $# -gt 0 ]; do
  case "$1" in
    --purge) purge=1 ;;
    -n|--dry-run) dry=1 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done
run() {
  if [ "$dry" -eq 1 ]; then echo "+ $*"; else "$@"; fi
}
[ "$dry" -eq 1 ] || [ "$(id -u)" -eq 0 ] || { echo "uninstall: run as root (sudo)" >&2; exit 1; }

units=(slingshot.service slingshot-certs-reload.path slingshot-certs-reload.service)
if [ -d /run/systemd/system ]; then
  run systemctl disable --now slingshot-certs-reload.path slingshot.service 2>/dev/null || true
fi
for u in "${units[@]}"; do run rm -f "/etc/systemd/system/$u"; done
if [ -d /run/systemd/system ]; then run systemctl daemon-reload; fi

run rm -f /usr/local/bin/slingshot
run rm -rf /usr/local/share/doc/slingshot

if command -v semodule >/dev/null && semodule -l 2>/dev/null | grep -qw slingshot; then
  run "$root/deploy/selinux/build.sh" --remove
fi
if [ -f /etc/apparmor.d/usr.local.bin.slingshot ]; then
  if command -v apparmor_parser >/dev/null; then
    run apparmor_parser -R /etc/apparmor.d/usr.local.bin.slingshot 2>/dev/null || true
  fi
  run rm -f /etc/apparmor.d/usr.local.bin.slingshot
fi

if [ "$purge" -eq 1 ]; then
  run rm -rf /etc/slingshot /var/lib/slingshot
  run rm -f /etc/letsencrypt/renewal-hooks/deploy/slingshot.sh
  if getent passwd slingshot >/dev/null; then run userdel slingshot; fi
  if getent group slingshot >/dev/null; then run groupdel slingshot 2>/dev/null || true; fi
  echo "Slingshot Salvage removed, including configuration, data and the system user."
  echo "A Let's Encrypt certificate, if any, remains in /etc/letsencrypt (certbot delete --cert-name DOMAIN)."
else
  echo "Slingshot Salvage removed. Kept: /etc/slingshot (configuration, TLS) and"
  echo "/var/lib/slingshot (scores, profiles), and the user slingshot. Use --purge to delete them."
fi
