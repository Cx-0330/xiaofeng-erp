package com.xiaofeng.erp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.SQLIntegrityConstraintViolationException;
import java.util.HashSet;
import java.util.Set;

/**
 * 晓枫 ERP 的 REST API。
 *
 * 第一阶段：MySQL 存储 + 服务端登录会话 + 密码哈希 + 整包账套状态同步。
 * 浏览器只通过 /api 访问数据库，不能直接连接 MySQL。
 */
final class ApiHandler implements HttpHandler {
    private static final String COOKIE_NAME = "erp_session";
    private static final int COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        exchange.getResponseHeaders().set("Cache-Control", "no-store, no-cache, must-revalidate");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.getResponseHeaders().set("X-Frame-Options", "DENY");
        try {
            String path = exchange.getRequestURI().getPath();
            String method = exchange.getRequestMethod();
            if ("GET".equalsIgnoreCase(method)) {
                if ("/api/health".equals(path)) {
                    handleHealth(exchange);
                    return;
                }
                if ("/api/bootstrap".equals(path)) {
                    handleBootstrap(exchange);
                    return;
                }
                sendError(exchange, 404, "接口不存在");
                return;
            }
            if ("POST".equalsIgnoreCase(method)) {
                if ("/api/login".equals(path)) {
                    handleLogin(exchange);
                    return;
                }
                if ("/api/logout".equals(path)) {
                    handleLogout(exchange);
                    return;
                }
                if ("/api/state".equals(path)) {
                    handleState(exchange);
                    return;
                }
                if ("/api/change-password".equals(path)) {
                    handleChangePassword(exchange);
                    return;
                }
                sendError(exchange, 404, "接口不存在");
                return;
            }
            sendError(exchange, 405, "不支持的请求方法");
        } catch (ApiException e) {
            sendError(exchange, e.status, e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            sendError(exchange, 500, "服务器内部错误");
        } finally {
            exchange.close();
        }
    }

    private void handleHealth(HttpExchange exchange) throws IOException {
        ObjectNode result = JsonSupport.MAPPER.createObjectNode();
        result.put("ok", true);
        result.put("service", "xiaofeng-erp");
        try (Connection ignored = Database.getConnection()) {
            result.put("database", true);
        } catch (Exception e) {
            result.put("database", false);
            result.put("error", "数据库连接失败");
        }
        sendJson(exchange, 200, result);
    }

    private void handleLogin(HttpExchange exchange) throws IOException, ApiException {
        JsonNode body = readBody(exchange);
        String account = bodyText(body, "account");
        String password = bodyPassword(body, "password");
        if (account == null || password == null) {
            throw new ApiException(400, "请输入账号和密码");
        }
        try (Connection connection = Database.getConnection()) {
            MetaRepository.UserRow user = MetaRepository.findUserByAccount(connection, account);
            MetaRepository.EmployeeMatch employeeMatch = null;
            if (user == null) {
                employeeMatch = MetaRepository.findEmployeeByCode(connection, account);
                if (employeeMatch != null) {
                    user = employeeMatch.user;
                }
            }
            if (user == null) {
                throw new ApiException(401, "账号或工号不存在");
            }
            if (!"启用".equals(user.status)) {
                throw new ApiException(401, "该账号已被停用");
            }
            String employeeStatus = employeeMatch != null
                    ? employeeMatch.employeeStatus
                    : MetaRepository.findEmployeeStatus(connection, user.employeeId);
            if ("离职".equals(employeeStatus)) {
                throw new ApiException(401, "该员工已离职，账号已停用");
            }
            if (!PasswordUtil.matches(password, user.passwordHash)) {
                throw new ApiException(401, "密码不正确");
            }
            String companyId = employeeMatch != null ? employeeMatch.companyId : null;
            if (companyId == null && user.employeeId != null) {
                companyId = MetaRepository.findCompanyForEmployee(connection, user.employeeId);
            }
            if (companyId == null) {
                companyId = MetaRepository.firstCompanyId(connection);
            }

            String oldToken = cookie(exchange, COOKIE_NAME);
            if (oldToken != null) {
                MetaRepository.deleteSession(connection, PasswordUtil.sha256Hex(oldToken));
            }
            MetaRepository.updateLastLogin(connection, user.id);
            String token = MetaRepository.createSession(connection, user.id, companyId);
            Database.audit(connection, user.id, "登录", "账号：" + user.account);
            MetaRepository.UserRow updated = MetaRepository.findUserById(connection, user.id);
            MetaRepository.SessionInfo session = new MetaRepository.SessionInfo(
                    PasswordUtil.sha256Hex(token), updated == null ? user : updated, companyId);
            MetaRepository.resolveCompany(connection, session);
            setCookie(exchange, token);
            sendJson(exchange, 200, MetaRepository.buildBootstrap(connection, session));
        } catch (SQLException e) {
            throw new ApiException(500, "登录失败，数据库访问异常");
        }
    }

    private void handleLogout(HttpExchange exchange) throws IOException {
        String token = cookie(exchange, COOKIE_NAME);
        if (token != null) {
            try (Connection connection = Database.getConnection()) {
                MetaRepository.SessionInfo session = MetaRepository.findSession(connection, token, false);
                MetaRepository.deleteSession(connection, PasswordUtil.sha256Hex(token));
                if (session != null) {
                    Database.audit(connection, session.user.id, "退出", "账号：" + session.user.account);
                }
            } catch (Exception ignored) {
                // 退出时以清理 Cookie 为准
            }
        }
        clearCookie(exchange);
        ObjectNode result = JsonSupport.MAPPER.createObjectNode();
        result.put("ok", true);
        sendJson(exchange, 200, result);
    }

    private void handleBootstrap(HttpExchange exchange) throws IOException, ApiException {
        try (Connection connection = Database.getConnection()) {
            MetaRepository.SessionInfo session = requireSession(connection, exchange);
            sendJson(exchange, 200, MetaRepository.buildBootstrap(connection, session));
        } catch (SQLException e) {
            throw new ApiException(500, "数据库访问失败");
        }
    }

    private void handleChangePassword(HttpExchange exchange) throws IOException, ApiException {
        JsonNode body = readBody(exchange);
        String oldPassword = bodyPassword(body, "oldPassword");
        String newPassword = bodyPassword(body, "newPassword");
        if (oldPassword == null || newPassword == null) {
            throw new ApiException(400, "请填写当前密码和新密码");
        }
        if (newPassword.length() < 6) {
            throw new ApiException(400, "新密码至少 6 位");
        }
        if (newPassword.equals(oldPassword)) {
            throw new ApiException(400, "新密码不能与当前密码相同");
        }
        try (Connection connection = Database.getConnection()) {
            MetaRepository.SessionInfo session = requireSession(connection, exchange);
            if (!PasswordUtil.matches(oldPassword, session.user.passwordHash)) {
                throw new ApiException(400, "当前密码不正确");
            }
            MetaRepository.updatePassword(connection, session.user.id, newPassword);
            Database.audit(connection, session.user.id, "修改密码", "账号：" + session.user.account);
            ObjectNode result = JsonSupport.MAPPER.createObjectNode();
            result.put("ok", true);
            sendJson(exchange, 200, result);
        } catch (SQLException e) {
            throw new ApiException(500, "修改密码失败");
        }
    }

    private void handleState(HttpExchange exchange) throws IOException, ApiException {
        JsonNode body = readBody(exchange);
        JsonNode meta = body.get("meta");
        JsonNode companyData = body.get("companyData");
        if (meta == null || !meta.isObject()) {
            throw new ApiException(400, "缺少 meta 数据");
        }
        if (companyData == null || !companyData.isObject()) {
            throw new ApiException(400, "缺少 companyData 数据");
        }
        try (Connection connection = Database.getConnection()) {
            boolean autoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try {
                MetaRepository.SessionInfo session = requireSession(connection, exchange);
                MetaRepository.syncMeta(connection, meta, session);
                Set<String> companyIds = new HashSet<>(MetaRepository.companyIds(connection));
                MetaRepository.saveCompanyData(connection, companyData, companyIds, session.user.id);
                Database.audit(connection, session.user.id, "保存账套数据", "账套数：" + companyIds.size());
                connection.commit();
                ObjectNode response = JsonSupport.MAPPER.createObjectNode();
                response.put("ok", true);
                response.set("meta", MetaRepository.buildMeta(connection, session, session.currentCompanyId));
                sendJson(exchange, 200, response);
            } catch (SQLIntegrityConstraintViolationException e) {
                connection.rollback();
                throw new ApiException(400, integrityMessage(e));
            } catch (Exception e) {
                connection.rollback();
                throw e;
            } finally {
                connection.setAutoCommit(autoCommit);
            }
        } catch (SQLException e) {
            throw new ApiException(500, "保存数据失败，数据库访问异常");
        }
    }

    private static MetaRepository.SessionInfo requireSession(Connection connection, HttpExchange exchange)
            throws SQLException, ApiException {
        String token = cookie(exchange, COOKIE_NAME);
        MetaRepository.SessionInfo session = MetaRepository.findSession(connection, token, true);
        if (session == null) {
            throw new ApiException(401, "请先登录");
        }
        if ("离职".equals(MetaRepository.findEmployeeStatus(connection, session.user.employeeId))) {
            MetaRepository.deleteSession(connection, session.tokenHash);
            throw new ApiException(401, "该员工已离职，账号已停用");
        }
        return session;
    }

    private static JsonNode readBody(HttpExchange exchange) throws IOException, ApiException {
        try (InputStream input = exchange.getRequestBody()) {
            String body = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            if (body.trim().isEmpty()) {
                throw new ApiException(400, "请求体不能为空");
            }
            try {
                JsonNode node = JsonSupport.MAPPER.readTree(body);
                if (node == null || !node.isObject()) {
                    throw new ApiException(400, "请求体必须是 JSON 对象");
                }
                return node;
            } catch (ApiException e) {
                throw e;
            } catch (Exception e) {
                throw new ApiException(400, "JSON 格式不正确");
            }
        }
    }

    private static String bodyText(JsonNode body, String field) {
        if (body == null) {
            return null;
        }
        JsonNode node = body.get(field);
        if (node == null || node.isNull()) {
            return null;
        }
        String value = node.asText("");
        value = value.trim();
        return value.isEmpty() ? null : value;
    }

    private static String bodyPassword(JsonNode body, String field) {
        if (body == null) {
            return null;
        }
        JsonNode node = body.get(field);
        if (node == null || node.isNull()) {
            return null;
        }
        String value = node.asText("");
        return value.isEmpty() ? null : value;
    }

    private static String cookie(HttpExchange exchange, String name) {
        String header = exchange.getRequestHeaders().getFirst("Cookie");
        if (header == null || header.isEmpty()) {
            return null;
        }
        for (String part : header.split(";")) {
            String trimmed = part.trim();
            int eq = trimmed.indexOf('=');
            if (eq > 0 && name.equals(trimmed.substring(0, eq))) {
                return trimmed.substring(eq + 1);
            }
        }
        return null;
    }

    private static void setCookie(HttpExchange exchange, String token) {
        String cookie = COOKIE_NAME + "=" + token
                + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + COOKIE_MAX_AGE;
        exchange.getResponseHeaders().add("Set-Cookie", cookie);
    }

    private static void clearCookie(HttpExchange exchange) {
        exchange.getResponseHeaders().add("Set-Cookie",
                COOKIE_NAME + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    }

    private static void sendJson(HttpExchange exchange, int status, Object value) throws IOException {
        byte[] body = JsonSupport.MAPPER.writeValueAsBytes(value);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.sendResponseHeaders(status, body.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(body);
        }
    }

    private static void sendError(HttpExchange exchange, int status, String message) throws IOException {
        ObjectNode error = JsonSupport.MAPPER.createObjectNode();
        error.put("error", message == null ? "请求失败" : message);
        sendJson(exchange, status, error);
    }

    private static String integrityMessage(SQLIntegrityConstraintViolationException e) {
        String message = String.valueOf(e.getMessage());
        if (message.contains("uk_users_account") || message.contains("account")) {
            return "登录账号已存在";
        }
        if (message.contains("uk_companies_name")) {
            return "公司名称已存在";
        }
        if (message.contains("uk_roles_name")) {
            return "角色名称已存在";
        }
        if (message.contains("foreign key") || message.contains("Cannot delete")) {
            return "数据仍被其他记录引用，不能删除";
        }
        return "数据约束冲突，请刷新后重试";
    }
}
