#!/bin/bash
# Keep the original browser origin so existing Bot saves are available.
set -eu
cd "$(dirname "$0")"
url='http://127.0.0.1:8878/'
if [[ ! -s _site/index.html || index.html -nt _site/index.html || deployment/build_pages.py -nt _site/index.html ]]; then
  python3 deployment/build_pages.py
fi
serves_cabin() {
  curl --noproxy '*' -fsS --max-time 2 "${url}index.html" 2>/dev/null | cmp -s - _site/index.html
}
if serves_cabin; then
  open "$url"
  exit 0
fi
python3 -m http.server 8878 --bind 127.0.0.1 --directory _site &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
for attempt in {1..40}; do
  if serves_cabin; then
    echo "小屋已打开，关闭此终端即可结束本次服务。"
    open "$url"
    wait "$server_pid"
    exit 0
  fi
  kill -0 "$server_pid" 2>/dev/null || break
  sleep 0.2
done
echo "无法在 8878 端口打开小屋。可直接打开同目录的《大冰的小屋·Bot民谣现场.html》。" >&2
exit 1
