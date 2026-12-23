-- 晓枫 ERP · 本地应用账号（使用 MySQL root 执行一次）
-- 请先把 your_password 改成自己的密码，并与 db.properties 中的 jdbc.password 保持一致。
-- 该账号只授予业务库的 DML 权限，不授予建库、删库、建表权限。

CREATE USER IF NOT EXISTS 'xf_erp'@'localhost' IDENTIFIED BY 'your_password';
CREATE USER IF NOT EXISTS 'xf_erp'@'127.0.0.1' IDENTIFIED BY 'your_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON xiaofeng_erp.* TO 'xf_erp'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON xiaofeng_erp.* TO 'xf_erp'@'127.0.0.1';
FLUSH PRIVILEGES;
