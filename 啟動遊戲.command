#!/bin/bash
cd "$(dirname "$0")"
echo "☀️ 正在啟動《陽光派對大亂鬥》..."
(sleep 1.2 && open "http://localhost:8080/") &
python3 server.py
