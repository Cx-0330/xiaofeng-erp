package com.xiaofeng.erp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 账号、角色、公司、会话与账套状态的 MySQL 读写。
 */
final class MetaRepository {
    private MetaRepository() {
    }

    static final class UserRow {
        final String id;
        final String account;
        final String passwordHash;
        final String name;
        final String roleId;
        final String dept;
        final String status;
        final String employeeId;
        final Timestamp createdAt;
        final Timestamp lastLoginAt;

        UserRow(String id, String account, String passwordHash, String name, String roleId,
                String dept, String status, String employeeId, Timestamp createdAt, Timestamp lastLoginAt) {
            this.id = id;
            this.account = account;
            this.passwordHash = passwordHash;
            this.name = name;
            this.roleId = roleId;
            this.dept = dept;
            this.status = status;
            this.employeeId = employeeId;
            this.createdAt = createdAt;
            this.lastLoginAt = lastLoginAt;
        }
    }

    static final class SessionInfo {
        final String tokenHash;
        final UserRow user;
        String currentCompanyId;

        SessionInfo(String tokenHash, UserRow user, String currentCompanyId) {
            this.tokenHash = tokenHash;
            this.user = user;
            this.currentCompanyId = currentCompanyId;
        }
    }

    static final class EmployeeMatch {
        final String companyId;
        final String employeeId;
        final String employeeName;
        final String employeeStatus;
        final UserRow user;

        EmployeeMatch(String companyId, String employeeId, String employeeName, String employeeStatus, UserRow user) {
            this.companyId = companyId;
            this.employeeId = employeeId;
            this.employeeName = employeeName;
            this.employeeStatus = employeeStatus;
            this.user = user;
        }
    }

    private static UserRow readUser(ResultSet rs) throws SQLException {
        return new UserRow(
                rs.getString("id"),
                rs.getString("account"),
                rs.getString("password_hash"),
                rs.getString("name"),
                rs.getString("role_id"),
                rs.getString("dept"),
                rs.getString("status"),
                rs.getString("employee_id"),
                rs.getTimestamp("created_at"),
                rs.getTimestamp("last_login_at")
        );
    }

    private static final String USER_COLUMNS = "id, account, password_hash, name, role_id, dept, status, employee_id, created_at, last_login_at";

    static UserRow findUserById(Connection connection, String id) throws SQLException {
        if (id == null || id.trim().isEmpty()) {
            return null;
        }
        try (PreparedStatement statement = connection.prepareStatement("SELECT " + USER_COLUMNS + " FROM users WHERE id = ? LIMIT 1")) {
            statement.setString(1, id);
            try (ResultSet rs = statement.executeQuery()) {
                return rs.next() ? readUser(rs) : null;
            }
        }
    }

    static UserRow findUserByAccount(Connection connection, String account) throws SQLException {
        if (account == null || account.trim().isEmpty()) {
            return null;
        }
        try (PreparedStatement statement = connection.prepareStatement("SELECT " + USER_COLUMNS + " FROM users WHERE account = ? LIMIT 1")) {
            statement.setString(1, account.trim());
            try (ResultSet rs = statement.executeQuery()) {
                return rs.next() ? readUser(rs) : null;
            }
        }
    }

    static UserRow findUserByEmployeeId(Connection connection, String employeeId) throws SQLException {
        if (employeeId == null || employeeId.trim().isEmpty()) {
            return null;
        }
        try (PreparedStatement statement = connection.prepareStatement("SELECT " + USER_COLUMNS + " FROM users WHERE employee_id = ? ORDER BY created_at ASC LIMIT 1")) {
            statement.setString(1, employeeId);
            try (ResultSet rs = statement.executeQuery()) {
                return rs.next() ? readUser(rs) : null;
            }
        }
    }

    static UserRow findUserByName(Connection connection, String name) throws SQLException {
        if (name == null || name.trim().isEmpty()) {
            return null;
        }
        try (PreparedStatement statement = connection.prepareStatement("SELECT " + USER_COLUMNS + " FROM users WHERE name = ? ORDER BY created_at ASC LIMIT 1")) {
            statement.setString(1, name.trim());
            try (ResultSet rs = statement.executeQuery()) {
                return rs.next() ? readUser(rs) : null;
            }
        }
    }

    static SessionInfo findSession(Connection connection, String token, boolean touch) throws SQLException {
        if (token == null || token.trim().isEmpty()) {
            return null;
        }
        String hash = PasswordUtil.sha256Hex(token);
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT token_hash, user_id, current_company_id FROM sessions WHERE token_hash = ? AND expires_at > NOW() LIMIT 1")) {
            statement.setString(1, hash);
            try (ResultSet rs = statement.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }
                UserRow user = findUserById(connection, rs.getString("user_id"));
                if (user == null || !"启用".equals(user.status)) {
                    deleteSession(connection, hash);
                    return null;
                }
                SessionInfo session = new SessionInfo(hash, user, rs.getString("current_company_id"));
                if (touch) {
                    try (PreparedStatement update = connection.prepareStatement("UPDATE sessions SET last_seen_at = NOW() WHERE token_hash = ?")) {
                        update.setString(1, hash);
                        update.executeUpdate();
                    }
                }
                return session;
            }
        }
    }

    static void deleteSession(Connection connection, String tokenHash) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("DELETE FROM sessions WHERE token_hash = ?")) {
            statement.setString(1, tokenHash);
            statement.executeUpdate();
        }
    }

    static String createSession(Connection connection, String userId, String currentCompanyId) throws SQLException {
        String token = PasswordUtil.newSessionToken();
        String hash = PasswordUtil.sha256Hex(token);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        Timestamp expires = Timestamp.valueOf(LocalDateTime.now().plusDays(7));
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO sessions (token_hash, user_id, current_company_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)")) {
            statement.setString(1, hash);
            statement.setString(2, userId);
            statement.setString(3, currentCompanyId);
            statement.setTimestamp(4, now);
            statement.setTimestamp(5, expires);
            statement.setTimestamp(6, now);
            statement.executeUpdate();
        }
        return token;
    }

    static void updateSessionCompany(Connection connection, String tokenHash, String companyId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("UPDATE sessions SET current_company_id = ? WHERE token_hash = ?")) {
            statement.setString(1, companyId);
            statement.setString(2, tokenHash);
            statement.executeUpdate();
        }
    }

    static boolean companyExists(Connection connection, String companyId) throws SQLException {
        if (companyId == null) {
            return false;
        }
        try (PreparedStatement statement = connection.prepareStatement("SELECT 1 FROM companies WHERE id = ? LIMIT 1")) {
            statement.setString(1, companyId);
            try (ResultSet rs = statement.executeQuery()) {
                return rs.next();
            }
        }
    }

    static String firstCompanyId(Connection connection) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("SELECT id FROM companies ORDER BY created_at ASC, id ASC LIMIT 1");
             ResultSet rs = statement.executeQuery()) {
            return rs.next() ? rs.getString("id") : null;
        }
    }

    static String resolveCompany(Connection connection, SessionInfo session) throws SQLException {
        String companyId = session.currentCompanyId;
        if (companyId == null || !companyExists(connection, companyId)) {
            companyId = null;
            if (session.user.employeeId != null && !session.user.employeeId.trim().isEmpty()) {
                companyId = findCompanyForEmployee(connection, session.user.employeeId);
            }
            if (companyId == null) {
                companyId = firstCompanyId(connection);
            }
            if (companyId != null) {
                updateSessionCompany(connection, session.tokenHash, companyId);
                session.currentCompanyId = companyId;
            }
        }
        return companyId;
    }

    static String findCompanyForEmployee(Connection connection, String employeeId) throws SQLException {
        if (employeeId == null || employeeId.trim().isEmpty()) {
            return null;
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT company_id FROM employees WHERE id = ? LIMIT 1")) {
            statement.setString(1, employeeId);
            try (ResultSet rs = statement.executeQuery()) {
                return rs.next() ? rs.getString("company_id") : null;
            }
        }
    }

    static String findEmployeeStatus(Connection connection, String employeeId) throws SQLException {
        if (employeeId == null || employeeId.trim().isEmpty()) {
            return null;
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT status FROM employees WHERE id = ? LIMIT 1")) {
            statement.setString(1, employeeId);
            try (ResultSet rs = statement.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }
                String status = rs.getString("status");
                return status == null ? "" : status;
            }
        }
    }

    static EmployeeMatch findEmployeeByCode(Connection connection, String code) throws SQLException {
        if (code == null || code.trim().isEmpty()) {
            return null;
        }
        String input = code.trim();
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT company_id, id, name, status, user_id FROM employees WHERE code = ? ORDER BY company_id, id")) {
            statement.setString(1, input);
            try (ResultSet rs = statement.executeQuery()) {
                while (rs.next()) {
                    String companyId = rs.getString("company_id");
                    String employeeId = rs.getString("id");
                    String employeeName = rs.getString("name");
                    String employeeStatus = rs.getString("status");
                    UserRow user = null;
                    String linkedUserId = rs.getString("user_id");
                    if (linkedUserId != null && !linkedUserId.trim().isEmpty()) {
                        user = findUserById(connection, linkedUserId);
                    }
                    if (user == null) {
                        user = findUserByEmployeeId(connection, employeeId);
                    }
                    if (user == null && employeeName != null) {
                        user = findUserByName(connection, employeeName);
                    }
                    if (user != null) {
                        return new EmployeeMatch(companyId, employeeId, employeeName, employeeStatus, user);
                    }
                }
            }
        }
        return null;
    }

    private static String text(JsonNode node, String field) {
        if (node == null) {
            return null;
        }
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        String text = value.asText("");
        return text.trim().isEmpty() ? null : text;
    }

    static ObjectNode buildBootstrap(Connection connection, SessionInfo session) throws SQLException {
        String companyId = resolveCompany(connection, session);
        ObjectNode root = JsonSupport.MAPPER.createObjectNode();
        root.put("authenticated", true);
        root.set("meta", buildMeta(connection, session, companyId));
        root.set("companyData", buildCompanyData(connection));
        return root;
    }

    static ObjectNode buildMeta(Connection connection, SessionInfo session, String currentCompanyId) throws SQLException {
        ObjectNode meta = JsonSupport.MAPPER.createObjectNode();
        meta.put("version", 1);
        ArrayNode companies = meta.putArray("companies");
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT id, name, created_at FROM companies ORDER BY created_at ASC, id ASC");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                ObjectNode company = companies.addObject();
                company.put("id", rs.getString("id"));
                company.put("name", rs.getString("name"));
                company.put("createdAt", JsonSupport.formatTime(rs.getTimestamp("created_at")));
            }
        }
        if (currentCompanyId != null) {
            meta.put("currentCompanyId", currentCompanyId);
        } else {
            meta.putNull("currentCompanyId");
        }
        ArrayNode roles = meta.putArray("roles");
        Map<String, ArrayNode> modulesByRole = new HashMap<>();
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT role_id, module_id FROM role_modules ORDER BY role_id ASC, sort_order ASC");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                modulesByRole.computeIfAbsent(rs.getString("role_id"), k -> JsonSupport.MAPPER.createArrayNode())
                        .add(rs.getString("module_id"));
            }
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT id, name, description, builtin FROM roles ORDER BY sort_order ASC, id ASC");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                String id = rs.getString("id");
                ObjectNode role = roles.addObject();
                role.put("id", id);
                role.put("name", rs.getString("name"));
                role.put("desc", rs.getString("description"));
                role.set("modules", modulesByRole.getOrDefault(id, JsonSupport.MAPPER.createArrayNode()));
                role.put("builtin", rs.getBoolean("builtin"));
            }
        }
        ArrayNode users = meta.putArray("users");
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT " + USER_COLUMNS + " FROM users ORDER BY created_at ASC, id ASC");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                UserRow user = readUser(rs);
                ObjectNode item = users.addObject();
                item.put("id", user.id);
                item.put("name", user.name);
                item.put("account", user.account);
                item.put("roleId", user.roleId);
                item.put("dept", user.dept == null ? "" : user.dept);
                item.put("status", user.status);
                if (user.employeeId == null) {
                    item.putNull("employeeId");
                } else {
                    item.put("employeeId", user.employeeId);
                }
                item.put("createdAt", JsonSupport.formatTime(user.createdAt));
                if (user.lastLoginAt != null) {
                    item.put("lastLoginAt", JsonSupport.formatTime(user.lastLoginAt));
                }
            }
        }
        meta.put("currentUserId", session.user.id);
        return meta;
    }

    static ObjectNode buildCompanyData(Connection connection) throws SQLException {
        return BusinessRepository.loadAllCompanyData(connection);
    }

    static void updateLastLogin(Connection connection, String userId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("UPDATE users SET last_login_at = NOW() WHERE id = ?")) {
            statement.setString(1, userId);
            statement.executeUpdate();
        }
    }

    static void updatePassword(Connection connection, String userId, String newPassword) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("UPDATE users SET password_hash = ? WHERE id = ?")) {
            statement.setString(1, PasswordUtil.hash(newPassword));
            statement.setString(2, userId);
            statement.executeUpdate();
        }
    }

    /**
     * 将前端提交的 meta（公司、角色、用户）同步到关系表。
     * 用户新增/改密码时前端会带 password 字段；服务端负责 PBKDF2 哈希后再写库。
     */
    static void syncMeta(Connection connection, JsonNode meta, SessionInfo session) throws SQLException, ApiException {
        if (meta == null || !meta.isObject()) {
            throw new ApiException(400, "meta 数据格式不正确");
        }
        JsonNode companies = meta.get("companies");
        JsonNode roles = meta.get("roles");
        JsonNode users = meta.get("users");
        if (companies == null || !companies.isArray() || roles == null || !roles.isArray() || users == null || !users.isArray()) {
            throw new ApiException(400, "meta 缺少 companies、roles 或 users");
        }
        if (companies.size() == 0 || roles.size() == 0 || users.size() == 0) {
            throw new ApiException(400, "公司、角色和用户不能为空");
        }

        Set<String> roleIds = new HashSet<>();
        Set<String> incomingUserIds = new HashSet<>();
        Set<String> companyIds = new HashSet<>();
        for (JsonNode company : companies) {
            String id = text(company, "id");
            if (id == null) {
                throw new ApiException(400, "公司 ID 不能为空");
            }
            companyIds.add(id);
        }
        for (JsonNode role : roles) {
            String id = text(role, "id");
            if (id == null) {
                throw new ApiException(400, "角色 ID 不能为空");
            }
            roleIds.add(id);
        }
        for (JsonNode user : users) {
            String id = text(user, "id");
            if (id == null) {
                throw new ApiException(400, "用户 ID 不能为空");
            }
            if (!incomingUserIds.add(id)) {
                throw new ApiException(400, "用户 ID 重复：" + id);
            }
        }
        if (!incomingUserIds.contains(session.user.id)) {
            throw new ApiException(400, "不能删除当前登录用户");
        }

        syncCompanies(connection, companies);
        syncRoles(connection, roles, roleIds);
        syncUsers(connection, users, roleIds, incomingUserIds);
        deleteRolesOutside(connection, roleIds);

        String currentCompany = text(meta, "currentCompanyId");
        if (currentCompany == null || !companyExists(connection, currentCompany)) {
            currentCompany = resolveCompany(connection, session);
        } else {
            updateSessionCompany(connection, session.tokenHash, currentCompany);
            session.currentCompanyId = currentCompany;
        }
        if (currentCompany == null) {
            throw new ApiException(400, "至少需要保留一个公司账套");
        }
    }

    private static void syncCompanies(Connection connection, JsonNode companies) throws SQLException, ApiException {
        String sql = "INSERT INTO companies (id, name, created_at) VALUES (?, ?, COALESCE(?, NOW())) " +
                "ON DUPLICATE KEY UPDATE name = VALUES(name)";
        Set<String> names = new HashSet<>();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode company : companies) {
                String id = text(company, "id");
                String name = text(company, "name");
                if (id == null || name == null) {
                    throw new ApiException(400, "公司名称不能为空");
                }
                String normalizedName = name.toLowerCase();
                if (!names.add(normalizedName)) {
                    throw new ApiException(400, "公司名称重复：" + name);
                }
                statement.setString(1, id);
                statement.setString(2, name);
                statement.setTimestamp(3, JsonSupport.parseTime(text(company, "createdAt")));
                statement.executeUpdate();
            }
        }
    }

    private static void syncRoles(Connection connection, JsonNode roles, Set<String> roleIds) throws SQLException, ApiException {
        String sql = "INSERT INTO roles (id, name, description, builtin, sort_order) VALUES (?, ?, ?, ?, ?) " +
                "ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), " +
                "builtin = VALUES(builtin), sort_order = VALUES(sort_order)";
        Set<String> names = new HashSet<>();
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode role : roles) {
                String id = text(role, "id");
                String name = text(role, "name");
                if (id == null || name == null) {
                    throw new ApiException(400, "角色名称不能为空");
                }
                if (!names.add(name.toLowerCase())) {
                    throw new ApiException(400, "角色名称重复：" + name);
                }
                statement.setString(1, id);
                statement.setString(2, name);
                statement.setString(3, text(role, "desc"));
                statement.setBoolean(4, role.path("builtin").asBoolean(false));
                statement.setInt(5, (++index) * 10);
                statement.executeUpdate();
            }
        }
        try (PreparedStatement statement = connection.prepareStatement("DELETE FROM role_modules")) {
            statement.executeUpdate();
        }
        String moduleSql = "INSERT INTO role_modules (role_id, module_id, sort_order) VALUES (?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(moduleSql)) {
            for (JsonNode role : roles) {
                String id = text(role, "id");
                JsonNode modules = role.get("modules");
                if (modules == null || !modules.isArray()) {
                    continue;
                }
                int moduleIndex = 0;
                for (JsonNode module : modules) {
                    String moduleId = module.asText("");
                    if (moduleId.isEmpty()) {
                        continue;
                    }
                    statement.setString(1, id);
                    statement.setString(2, moduleId);
                    statement.setInt(3, (++moduleIndex) * 10);
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void syncUsers(Connection connection, JsonNode users, Set<String> roleIds, Set<String> incomingUserIds)
            throws SQLException, ApiException {
        Map<String, UserRow> existing = new HashMap<>();
        try (PreparedStatement statement = connection.prepareStatement("SELECT " + USER_COLUMNS + " FROM users");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                UserRow user = readUser(rs);
                existing.put(user.id, user);
            }
        }
        String sql = "INSERT INTO users (id, account, password_hash, name, role_id, dept, status, employee_id, last_login_at, created_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
                "ON DUPLICATE KEY UPDATE account = VALUES(account), password_hash = VALUES(password_hash), " +
                "name = VALUES(name), role_id = VALUES(role_id), dept = VALUES(dept), status = VALUES(status), " +
                "employee_id = VALUES(employee_id), last_login_at = VALUES(last_login_at)";
        Set<String> accounts = new HashSet<>();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode node : users) {
                String id = text(node, "id");
                String account = text(node, "account");
                String name = text(node, "name");
                String roleId = text(node, "roleId");
                if (account == null || name == null || roleId == null) {
                    throw new ApiException(400, "用户账号、姓名和角色不能为空");
                }
                if (!roleIds.contains(roleId)) {
                    throw new ApiException(400, "用户所属角色不存在：" + roleId);
                }
                if (!accounts.add(account.toLowerCase())) {
                    throw new ApiException(400, "登录账号重复：" + account);
                }
                UserRow old = existing.get(id);
                JsonNode passwordNode = node.get("password");
                String password = passwordNode == null || passwordNode.isNull() ? null : passwordNode.asText("");
                if (password != null && password.isEmpty()) {
                    password = null;
                }
                String passwordHash;
                if (password != null) {
                    passwordHash = password.startsWith("pbkdf2$") ? password : PasswordUtil.hash(password);
                } else if (old != null) {
                    passwordHash = old.passwordHash;
                } else {
                    throw new ApiException(400, "新建用户必须设置初始密码：" + account);
                }
                Timestamp createdAt = old != null && old.createdAt != null ? old.createdAt : JsonSupport.parseTime(text(node, "createdAt"));
                if (createdAt == null) {
                    createdAt = Timestamp.valueOf(LocalDateTime.now());
                }
                Timestamp lastLoginAt = old != null ? old.lastLoginAt : null;
                String lastLoginText = text(node, "lastLoginAt");
                if (lastLoginText != null) {
                    Timestamp parsed = JsonSupport.parseTime(lastLoginText);
                    if (parsed != null) {
                        lastLoginAt = parsed;
                    }
                }
                String employeeId = text(node, "employeeId");
                statement.setString(1, id);
                statement.setString(2, account);
                statement.setString(3, passwordHash);
                statement.setString(4, name);
                statement.setString(5, roleId);
                statement.setString(6, text(node, "dept"));
                statement.setString(7, text(node, "status") == null ? "启用" : text(node, "status"));
                statement.setString(8, employeeId);
                statement.setTimestamp(9, lastLoginAt);
                statement.setTimestamp(10, createdAt);
                statement.executeUpdate();
            }
        }
        deleteUsersOutside(connection, incomingUserIds);
    }

    private static void deleteUsersOutside(Connection connection, Set<String> userIds) throws SQLException {
        String sql = "DELETE FROM users WHERE id NOT IN (" + placeholders(userIds.size()) + ")";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            int index = 1;
            for (String id : userIds) {
                statement.setString(index++, id);
            }
            statement.executeUpdate();
        }
    }

    private static void deleteRolesOutside(Connection connection, Set<String> roleIds) throws SQLException {
        String sql = "DELETE FROM roles WHERE id NOT IN (" + placeholders(roleIds.size()) + ")";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            int index = 1;
            for (String id : roleIds) {
                statement.setString(index++, id);
            }
            statement.executeUpdate();
        }
    }

    private static String placeholders(int count) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < count; i++) {
            if (i > 0) {
                sb.append(',');
            }
            sb.append('?');
        }
        return sb.toString();
    }

    static void saveCompanyData(Connection connection, JsonNode companyData, Set<String> companyIds, String userId)
            throws SQLException, ApiException {
        if (companyData == null || !companyData.isObject()) {
            throw new ApiException(400, "companyData 数据格式不正确");
        }
        Set<String> userIds = new HashSet<>();
        try (PreparedStatement statement = connection.prepareStatement("SELECT id FROM users");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                userIds.add(rs.getString("id"));
            }
        }
        java.util.Iterator<Map.Entry<String, JsonNode>> fields = companyData.fields();
        while (fields.hasNext()) {
            Map.Entry<String, JsonNode> entry = fields.next();
            String companyId = entry.getKey();
            if (!companyIds.contains(companyId) || !companyExists(connection, companyId)) {
                throw new ApiException(400, "账套不存在：" + companyId);
            }
            JsonNode data = entry.getValue();
            if (data == null || !data.isObject()) {
                throw new ApiException(400, "账套数据格式不正确：" + companyId);
            }
            BusinessRepository.replaceCompanyData(connection, companyId, data, userIds);
        }
    }

    static List<String> companyIds(Connection connection) throws SQLException {
        List<String> ids = new ArrayList<>();
        try (PreparedStatement statement = connection.prepareStatement("SELECT id FROM companies");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                ids.add(rs.getString("id"));
            }
        }
        return ids;
    }
}
