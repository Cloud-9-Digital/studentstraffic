#!/usr/bin/env bash
set -euo pipefail
scope=${1:?scope required}
port=${2:?port required}
service=${3:?service required}
case "$scope:$port" in
  production:3941) user=st_prod_web; slot=a;;
  production:3942) user=st_prod_web; slot=b;;
  rehearsal:3943) user=studentstraffic; slot=a;;
  rehearsal:3944) user=studentstraffic; slot=b;;
  *) exit 2;;
esac
[[ "$service" == "studentstraffic-ci-$scope@$slot.service" ]]

exec 9>/run/lock/studentstraffic-release.lock
flock -w 60 9
active="/etc/nginx/conf.d/studentstraffic-$scope-active.conf"
if grep -Fq "default 127.0.0.1:$port;" "$active" || grep -Fq "server 127.0.0.1:$port max_fails=" "$active"; then
  exit 0
fi
systemctl stop "$service"

# Keep the release available for rollback. Its request-generated cache can be
# rebuilt from the packaged prerenders and the catalogue if it serves again.
base="/srv/studentstraffic/releases/$scope"
release=$(readlink -f "$base/$slot")
[[ "$(dirname "$release")" == "$base/versions" && "$(basename "$release")" =~ ^[a-f0-9]{40}$ ]]
cache="$release/.next/server/route-cache"
if [[ -d "$cache" && "$(realpath "$cache")" == "$cache" ]]; then
  runuser -u "$user" -- rm -rf -- "$cache"
fi
