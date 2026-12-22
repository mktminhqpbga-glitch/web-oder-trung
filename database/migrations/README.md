# Migration cho cập nhật MooZ

Thêm file `YYYYMMDD_NNN_ten.sql`, không sửa/xóa migration đã phát hành. Đồng bộ `database/schema.sql` cho cài mới; không chạy seed khi cập nhật production.

Runner `backend/src/services/systemUpdateMigrations.js` dùng transaction, advisory lock và SHA-256 trong `system_update_migrations`. Chỉ hỗ trợ các DDL bổ sung tương thích code cũ: tạo bảng/index IF NOT EXISTS, thêm cột nullable IF NOT EXISTS theo subset validator. Không có SQL thay đổi/xóa dữ liệu hoặc transaction thủ công. Xem `docs/mooz-system-updates.md` ở thư mục gốc.
