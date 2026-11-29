#!/bin/bash
# Open the bundled offline page relative to this file, even after moving the folder.
set -eu
cd "$(dirname "$0")"
page='大冰的小屋·Bot民谣现场.html'
if [ ! -f "$page" ]; then
  echo "找不到 $page，请检查是否保留了完整项目文件夹。"
  read -r -p '按回车键关闭。' _
  exit 1
fi
open "$PWD/$page"
