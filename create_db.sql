-- Chạy script này trong MySQL để tạo database và user
CREATE DATABASE IF NOT EXISTS chamdieulenh CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Tùy chọn: tạo user riêng thay vì dùng root
-- CREATE USER IF NOT EXISTS 'cdl_user'@'localhost' IDENTIFIED BY 'cdl_password';
-- GRANT ALL PRIVILEGES ON chamdieulenh.* TO 'cdl_user'@'localhost';
-- FLUSH PRIVILEGES;
