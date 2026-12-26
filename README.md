# ⚒️ NotesForge

**Ghi chú thông minh** — folders, tags, pin/archive, search/sort, word count, markdown export.

## Tính năng

### 📊 Dashboard
- 4 stat cards: tổng ghi chú / hoạt động / ghim / tags
- Ghi chú gần đây (top 5) + phân rã theo thư mục

### 📝 Danh sách ghi chú
- Tìm kiếm theo tiêu đề / nội dung / tag / thư mục
- Lọc theo thư mục + tag + trạng thái (hoạt động / đã lưu trữ)
- Sắp xếp: mới nhất / tạo mới / A-Z / dài nhất / ghim trước
- Cards có màu, ghi chú ghim (📌), badge lưu trữ

### ✏️ Tạo / Sửa
- Form: tiêu đề, nội dung, thư mục, màu, tags, pin/archive
- Live word count
- Export Markdown (tải file .md)
- Xóa ghi chú

## Cấu trúc
```
notes-forge/
├── index.html        # SPA 3 views (Dashboard / Notes / Add-Edit)
├── style.css         # Design system (warm amber theme)
├── app.js            # State, render, CRUD, export
├── js/
│   ├── utils.js      # Pure helpers (normalize, filter, sort, stats)
│   └── data.js       # Seed notes
├── tests/            # 25 tests (node:test)
├── package.json
├── LICENSE
├── .gitignore
└── README.md
```

## Chạy test
```bash
npm test
```

**25 tests pass** ✓

## Dữ liệu localStorage
Key `notes-forge:state:v1` — JSON: `{ version, notes[] }`.

## License
MIT — xem file [LICENSE](./LICENSE).
