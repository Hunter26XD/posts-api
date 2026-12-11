// API quản lý bài viết — Express 5
// Thứ tự: logger → body parser → route công khai → authenticate (deny by default)
//         → route cần đăng nhập (+ requireRole) → 404 → error handler
const express = require("express");

const app = express();

// ---------- "Database" giả trong bộ nhớ ----------
const USERS_BY_TOKEN = {
  "token-an": { id: 1, name: "An", role: "author" },
  "token-binh": { id: 2, name: "Bình", role: "author" },
  "token-admin": { id: 3, name: "Admin", role: "admin" },
};

let nextPostId = 3;
const posts = [
  { id: 1, title: "Bài của An", content: "Xin chào", authorId: 1 },
  { id: 2, title: "Bài của Bình", content: "Hello", authorId: 2 },
];

// Mô phỏng câu SQL: UPDATE posts SET ... WHERE id = ? AND author_id = ?
// Điều kiện ownership nằm ngay trong "query", không tách thành bước kiểm tra riêng.
const postRepo = {
  findAll: () => posts,
  findById: (id) => posts.find((p) => p.id === id) || null,
  create: (data) => {
    const post = { id: nextPostId++, ...data };
    posts.push(post);
    return post;
  },
  updateWhere: ({ id, authorId }, changes) => {
    const post = posts.find((p) => p.id === id && p.authorId === authorId);
    if (!post) return null; // không tồn tại HOẶC không phải của mình -> như nhau
    Object.assign(post, changes);
    return post;
  },
  deleteById: (id) => {
    const i = posts.findIndex((p) => p.id === id);
    if (i === -1) return false;
    posts.splice(i, 1);
    return true;
  },
};

// ---------- 1. Middleware log: METHOD URL STATUS thời_gian_ms ----------
// Dùng sự kiện 'finish' để ghi đúng status cuối cùng, kể cả khi lỗi đi tới error handler.
function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
  });
  next();
}

// ---------- 2. Xác thực Bearer token ----------
function authenticate(req, res, next) {
  const [scheme, token] = (req.get("Authorization") || "").split(" ");
  const user = scheme === "Bearer" ? USERS_BY_TOKEN[token] : undefined;
  if (!user) {
    return res.status(401).json({ error: "Chưa đăng nhập hoặc token không hợp lệ" });
  }
  req.user = user;
  next();
}

// ---------- 3. Guard vai trò ----------
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: "Không có quyền thực hiện thao tác này" });
  }
  next();
};

const parseId = (req) => Number.parseInt(req.params.id, 10);

// ---------- Thứ tự đăng ký ----------
app.use(requestLogger);
app.use(express.json());

// 6. Route công khai DUY NHẤT — đặt trước authenticate
app.get("/health", (req, res) => res.json({ status: "ok" }));

// 6. Deny by default: mọi route khai báo sau dòng này đều bắt buộc đăng nhập
app.use(authenticate);

app.get("/posts", (req, res) => res.json(postRepo.findAll()));

app.get("/posts/:id", (req, res) => {
  const post = postRepo.findById(parseId(req));
  if (!post) return res.status(404).json({ error: "Không tìm thấy bài viết" });
  res.json(post);
});

app.post("/posts", requireRole("author", "admin"), (req, res) => {
  const { title, content } = req.body || {};
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "Thiếu tiêu đề" });
  }
  const post = postRepo.create({ title, content: String(content || ""), authorId: req.user.id });
  res.status(201).json(post);
});

// 4. Chỉ tác giả được sửa bài của mình; không phải của mình -> 404 (không lộ bài có tồn tại)
app.put("/posts/:id", (req, res) => {
  const { title, content } = req.body || {};
  const changes = {};
  if (typeof title === "string") changes.title = title;
  if (typeof content === "string") changes.content = content;

  const post = postRepo.updateWhere({ id: parseId(req), authorId: req.user.id }, changes);
  if (!post) return res.status(404).json({ error: "Không tìm thấy bài viết" });
  res.json(post);
});

// 3. Chỉ admin được xóa
app.delete("/posts/:id", requireRole("admin"), (req, res) => {
  if (!postRepo.deleteById(parseId(req))) {
    return res.status(404).json({ error: "Không tìm thấy bài viết" });
  }
  res.status(204).end();
});

// Route cố ý gây lỗi để kiểm thử 500 — chỉ bật ngoài môi trường production
if (process.env.NODE_ENV !== "production") {
  app.get("/debug/error", () => {
    throw new Error("Lỗi giả lập: kết nối database thất bại tại db.js:42");
  });
}

// Route không tồn tại
app.use((req, res) => res.status(404).json({ error: "Không tìm thấy" }));

// ---------- 5. Error handler — đặt CUỐI CÙNG ----------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Lỗi do client gửi JSON hỏng -> 400
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "JSON không hợp lệ" });
  }
  // Ghi chi tiết ở phía server, client chỉ nhận thông báo chung
  console.error("[ERROR]", err.stack);
  res.status(500).json({ error: "Đã có lỗi xảy ra, vui lòng thử lại sau" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Posts API chạy tại http://localhost:${PORT}`));
