#!/usr/bin/env bash
# Chạy kiểm thử các mã 200/401/403/404/500. Server phải đang chạy.
BASE=${BASE:-http://localhost:3000}
t() { echo "### $1"; shift; echo "\$ curl $*"; curl -s -w "\n[HTTP %{http_code}]\n\n" "$@"; }
J='Content-Type: application/json'

t "200 - health công khai"            $BASE/health
t "401 - không có token"              $BASE/posts
t "401 - token sai"                   $BASE/posts -H "Authorization: Bearer token-gia-mao"
t "200 - An xem danh sách"            $BASE/posts -H "Authorization: Bearer token-an"
t "200 - An sửa bài của mình"         -X PUT $BASE/posts/1 -H "Authorization: Bearer token-an" -H "$J" -d '{"title":"Bai cua An (da sua)"}'
t "404 - An sửa bài của Bình"         -X PUT $BASE/posts/2 -H "Authorization: Bearer token-an" -H "$J" -d '{"title":"Sua trom"}'
t "403 - author gọi DELETE"           -X DELETE $BASE/posts/2 -H "Authorization: Bearer token-an"
t "204 - admin gọi DELETE"            -X DELETE $BASE/posts/2 -H "Authorization: Bearer token-admin"
t "500 - lỗi bất ngờ"                 $BASE/debug/error -H "Authorization: Bearer token-an"
