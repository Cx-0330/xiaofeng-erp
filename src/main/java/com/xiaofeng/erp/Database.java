package com.xiaofeng.erp;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Properties;

/**
 * MySQL 连接池与初始数据初始化。
 */
final class Database {
    private static HikariDataSource dataSource;
    private static boolean initialized;

    private Database() {
    }

    static synchronized void initialize() throws Exception {
        if (initialized) {
            return;
        }
        Properties properties = new Properties();
        Path config = Paths.get("db.properties").toAbsolutePath().normalize();
        if (Files.isRegularFile(config)) {
            try (Reader reader = Files.newBufferedReader(config, StandardCharsets.UTF_8)) {
                properties.load(reader);
            }
        }
        String url = firstNonBlank(System.getProperty("erp.db.url"), System.getenv("ERP_DB_URL"), properties.getProperty("jdbc.url"));
        String user = firstNonBlank(System.getProperty("erp.db.user"), System.getenv("ERP_DB_USER"), properties.getProperty("jdbc.user"));
        String password = firstNonBlank(System.getProperty("erp.db.password"), System.getenv("ERP_DB_PASSWORD"), properties.getProperty("jdbc.password"));
        if (url == null || user == null || password == null) {
            throw new IllegalStateException("缺少数据库配置，请检查 db.properties 或 ERP_DB_URL / ERP_DB_USER / ERP_DB_PASSWORD");
        }

        HikariConfig hikari = new HikariConfig();
        hikari.setJdbcUrl(url);
        hikari.setUsername(user);
        hikari.setPassword(password);
        hikari.setDriverClassName("com.mysql.cj.jdbc.Driver");
        hikari.setPoolName("XiaofengERP");
        hikari.setMaximumPoolSize(8);
        hikari.setMinimumIdle(2);
        hikari.setConnectionTimeout(10_000L);
        hikari.setIdleTimeout(600_000L);
        hikari.setMaxLifetime(1_800_000L);
        hikari.setConnectionTestQuery("SELECT 1");
        dataSource = new HikariDataSource(hikari);

        seedDefaultMeta();
        initialized = true;
    }

    static Connection getConnection() throws SQLException {
        if (dataSource == null) {
            throw new SQLException("数据库尚未初始化");
        }
        return dataSource.getConnection();
    }

    static synchronized void close() {
        if (dataSource != null) {
            dataSource.close();
            dataSource = null;
        }
        initialized = false;
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.trim().isEmpty()) {
                return value.trim();
            }
        }
        return null;
    }

    private static void seedDefaultMeta() throws Exception {
        try (Connection connection = dataSource.getConnection()) {
            boolean autoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try {
                if (count(connection, "companies") == 0) {
                    try (PreparedStatement statement = connection.prepareStatement(
                            "INSERT INTO companies (id, name, created_at) VALUES (?, ?, ?)")) {
                        statement.setString(1, "demo");
                        statement.setString(2, "晓枫科技有限公司");
                        statement.setTimestamp(3, Timestamp.valueOf(LocalDateTime.now()));
                        statement.executeUpdate();
                    }
                }
                if (count(connection, "roles") == 0) {
                    seedRoles(connection);
                }
                if (count(connection, "users") == 0) {
                    seedUsers(connection);
                }
                connection.commit();
            } catch (Exception e) {
                connection.rollback();
                throw e;
            } finally {
                connection.setAutoCommit(autoCommit);
            }
        }
    }

    private static int count(Connection connection, String table) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("SELECT COUNT(*) FROM " + table);
             ResultSet rs = statement.executeQuery()) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }

    private static void seedRoles(Connection connection) throws SQLException {
        String[][] roles = {
                {"r_admin", "系统管理员", "拥有全部模块与系统设置权限", "*", "1", "10"},
                {"r_sales", "销售经理", "销售、库存查看、报表、基础资料与协同", "dashboard|sales|inventory|reports|master|oa", "1", "20"},
                {"r_warehouse", "仓储主管", "采购、库存、生产、报表、基础资料与协同", "dashboard|purchase|inventory|production|reports|master|oa", "1", "30"},
                {"r_finance", "财务主管", "财务、销售、采购、报表与基础资料", "dashboard|finance|sales|purchase|reports|master|oa", "1", "40"},
                {"r_hr", "人事行政", "人事工资、协同办公、报表与基础资料", "dashboard|hr|oa|master|reports", "1", "50"},
                {"r_employee", "普通员工", "工作台、协同办公基础权限", "dashboard|oa", "1", "60"}
        };
        String roleSql = "INSERT INTO roles (id, name, description, builtin, sort_order) VALUES (?, ?, ?, ?, ?)";
        String moduleSql = "INSERT INTO role_modules (role_id, module_id, sort_order) VALUES (?, ?, ?)";
        try (PreparedStatement roleStatement = connection.prepareStatement(roleSql);
             PreparedStatement moduleStatement = connection.prepareStatement(moduleSql)) {
            for (String[] role : roles) {
                roleStatement.setString(1, role[0]);
                roleStatement.setString(2, role[1]);
                roleStatement.setString(3, role[2]);
                roleStatement.setInt(4, Integer.parseInt(role[4]));
                roleStatement.setInt(5, Integer.parseInt(role[5]));
                roleStatement.addBatch();

                String[] modules = role[3].split("\\|");
                for (int i = 0; i < modules.length; i++) {
                    moduleStatement.setString(1, role[0]);
                    moduleStatement.setString(2, modules[i]);
                    moduleStatement.setInt(3, (i + 1) * 10);
                    moduleStatement.addBatch();
                }
            }
            roleStatement.executeBatch();
            moduleStatement.executeBatch();
        }
    }

    private static void seedUsers(Connection connection) throws SQLException {
        String[][] users = {
                {"u_admin", "admin", "陈晓枫", "r_admin", "经营层"},
                {"u_sales", "sales", "林可", "r_sales", "销售部"},
                {"u_warehouse", "warehouse", "孙浩", "r_warehouse", "仓储物流部"},
                {"u_finance", "finance", "赵敏", "r_finance", "财务部"},
                {"u_hr", "hr", "吴桐", "r_hr", "行政人事部"}
        };
        String sql = "INSERT INTO users (id, account, password_hash, name, role_id, dept, status, created_at) VALUES (?, ?, ?, ?, ?, ?, '启用', ?)";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (String[] user : users) {
                statement.setString(1, user[0]);
                statement.setString(2, user[1]);
                statement.setString(3, PasswordUtil.hash("123456"));
                statement.setString(4, user[2]);
                statement.setString(5, user[3]);
                statement.setString(6, user[4]);
                statement.setTimestamp(7, Timestamp.valueOf(LocalDateTime.now()));
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    static void audit(Connection connection, String userId, String action, String detail) {
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO audit_log (user_id, action, detail) VALUES (?, ?, ?)")) {
            statement.setString(1, userId);
            statement.setString(2, action);
            statement.setString(3, detail == null ? null : (detail.length() > 500 ? detail.substring(0, 500) : detail));
            statement.executeUpdate();
        } catch (Exception ignored) {
            // 审计失败不影响主流程
        }
    }
}
