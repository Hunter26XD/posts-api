# Posts API — Express 5

Framework: **Node.js + Express 5** (không dùng thư viện ngoài nào khác).

## Chạy
```bash
npm install
npm start          # http://localhost:3000
bash demo.sh       # (Git Bash) chạy toàn bộ kiểm thử
```
Hoặc mở `test.http` bằng extension REST Client trong VS Code.

## Token giả
| Token | User | Vai trò |
|---|---|---|
| `token-an` | An (id 1) | author |
| `token-binh` | Bình (id 2) | author |
| `token-admin` | Admin (id 3) | admin |

## Endpoint
| Method | Path | Quyền |
|---|---|---|
| GET | /health | Công khai |
| GET | /posts, /posts/:id | Đã đăng nhập |
| POST | /posts | author, admin |
| PUT | /posts/:id | Chỉ tác giả của bài (không phải của mình → 404) |
| DELETE | /posts/:id | Chỉ admin (khác → 403) |
| GET | /debug/error | Cố ý ném lỗi để kiểm thử 500 (tắt khi `NODE_ENV=production`) |

## Thứ tự middleware
`requestLogger → express.json → GET /health → authenticate → các route (+ requireRole) → 404 → error handler`

Logger đứng đầu và ghi log trong sự kiện `finish`, nên nó đo được toàn bộ thời gian xử lý và thấy status cuối cùng của mọi request, kể cả request bị chặn ở 401/403 hay rơi vào 500. `/health` là route duy nhất khai báo trước `authenticate`; mọi route đăng ký sau đó tự động yêu cầu đăng nhập (deny by default), nên quên gắn guard cho route mới cũng không mở lỗ hổng. `requireRole` chạy sau `authenticate` vì nó cần `req.user`, còn error handler 4 tham số phải đặt cuối cùng để bắt lỗi từ mọi lớp phía trên, ghi stack ở server và chỉ trả cho client thông báo chung.

## Kết quả kiểm thử
Xem `client-log.txt` (phản hồi phía client) và `server-log.txt` (log của middleware).
