package com.xiaofeng.erp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Time;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 账套业务数据的规范化读写。
 *
 * 所有数组、单据、明细、主数据均落在独立业务表中；company_state JSON 不再是业务主存储。
 * 前端仍然以“整账套 JSON”读取和提交，但后端会将其分解到各业务表；读取时再从各业务表重建。
 */
final class BusinessRepository {
    private BusinessRepository() {
    }

    @FunctionalInterface
    private interface RowMapper {
        JsonNode map(ResultSet rs) throws SQLException;
    }

    private static ArrayNode loadRows(Connection connection, String sql, RowMapper mapper, Object... params) throws SQLException {
        ArrayNode array = JsonSupport.MAPPER.createArrayNode();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (int i = 0; i < params.length; i++) {
                if (params[i] instanceof Integer) {
                    statement.setInt(i + 1, (Integer) params[i]);
                } else {
                    statement.setString(i + 1, params[i] == null ? null : String.valueOf(params[i]));
                }
            }
            try (ResultSet rs = statement.executeQuery()) {
                while (rs.next()) {
                    JsonNode node = mapper.map(rs);
                    if (node != null) {
                        array.add(node);
                    }
                }
            }
        }
        return array;
    }

    private static void text(ObjectNode node, String key, String value) {
        if (value == null) {
            node.putNull(key);
        } else {
            node.put(key, value);
        }
    }

    private static void number(ObjectNode node, String key, BigDecimal value) {
        if (value == null) {
            node.putNull(key);
        } else {
            node.put(key, value);
        }
    }

    private static void integer(ObjectNode node, String key, Integer value) {
        if (value == null) {
            node.putNull(key);
        } else {
            node.put(key, value);
        }
    }

    private static void bool(ObjectNode node, String key, boolean value) {
        node.put(key, value);
    }

    private static void date(ObjectNode node, String key, Date value) {
        String formatted = JsonSupport.formatDate(value);
        if (formatted == null) {
            node.putNull(key);
        } else {
            node.put(key, formatted);
        }
    }

    private static void dateTime(ObjectNode node, String key, Timestamp value) {
        String formatted = JsonSupport.formatTime(value);
        if (formatted == null) {
            node.putNull(key);
        } else {
            node.put(key, formatted);
        }
    }

    private static void time(ObjectNode node, String key, Time value) {
        String formatted = JsonSupport.formatTimeOnly(value);
        if (formatted == null) {
            node.putNull(key);
        } else {
            node.put(key, formatted);
        }
    }

    private static List<String> companyIds(Connection connection) throws SQLException {
        java.util.ArrayList<String> ids = new java.util.ArrayList<>();
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT id FROM companies ORDER BY created_at ASC, id ASC");
             ResultSet rs = statement.executeQuery()) {
            while (rs.next()) {
                ids.add(rs.getString("id"));
            }
        }
        return ids;
    }

    static ObjectNode loadAllCompanyData(Connection connection) throws SQLException {
        ObjectNode result = JsonSupport.MAPPER.createObjectNode();
        List<String> companyIds = companyIds(connection);
        for (String companyId : companyIds) {
            result.set(companyId, loadCompanyData(connection, companyId));
        }
        return result;
    }

    static ObjectNode loadCompanyData(Connection connection, String companyId) throws SQLException {
        ObjectNode data = JsonSupport.MAPPER.createObjectNode();
        data.set("company", loadCompany(connection, companyId));
        data.set("settings", loadSettings(connection, companyId));
        data.set("counters", loadCounters(connection, companyId));
        data.set("accounts", loadAccounts(connection, companyId));
        data.set("journals", loadJournals(connection, companyId));
        data.set("customers", loadCustomers(connection, companyId));
        data.set("suppliers", loadSuppliers(connection, companyId));
        data.set("products", loadProducts(connection, companyId));
        data.set("warehouses", loadWarehouses(connection, companyId));
        data.set("stockMovements", loadStockMovements(connection, companyId));
        data.set("transfers", loadTransfers(connection, companyId));
        data.set("stockCounts", loadStockCounts(connection, companyId));
        data.set("salesOrders", loadSalesOrders(connection, companyId));
        data.set("quotes", loadQuotes(connection, companyId));
        data.set("purchaseOrders", loadPurchaseOrders(connection, companyId));
        data.set("payments", loadPayments(connection, companyId));
        data.set("boms", loadBoms(connection, companyId));
        data.set("productionOrders", loadProductionOrders(connection, companyId));
        data.set("expenses", loadExpenses(connection, companyId));
        data.set("employees", loadEmployees(connection, companyId));
        data.set("attendance", loadAttendance(connection, companyId));
        data.set("payrolls", loadPayrolls(connection, companyId));
        data.set("departments", loadDepartments(connection, companyId));
        data.set("positions", loadPositions(connection, companyId));
        data.set("approvals", loadApprovals(connection, companyId));
        data.set("announcements", loadAnnouncements(connection, companyId));
        data.set("tasks", loadTasks(connection, companyId));
        data.set("events", loadEvents(connection, companyId));
        data.set("afterSales", loadAfterSales(connection, companyId));
        data.set("logs", loadLogs(connection, companyId));
        return data;
    }

    private static ObjectNode loadCompany(Connection connection, String companyId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT id, name, tax_rate, currency, address, phone, email, created_at FROM companies WHERE id = ?")) {
            statement.setString(1, companyId);
            try (ResultSet rs = statement.executeQuery()) {
                ObjectNode c = JsonSupport.MAPPER.createObjectNode();
                if (rs.next()) {
                    c.put("id", rs.getString("id"));
                    c.put("name", rs.getString("name"));
                    number(c, "taxRate", rs.getBigDecimal("tax_rate"));
                    c.put("currency", rs.getString("currency"));
                    text(c, "address", rs.getString("address"));
                    text(c, "phone", rs.getString("phone"));
                    text(c, "email", rs.getString("email"));
                    dateTime(c, "createdAt", rs.getTimestamp("created_at"));
                } else {
                    c.put("id", companyId);
                    c.put("name", "");
                    c.put("taxRate", 13);
                    c.put("currency", "CNY");
                    c.putNull("address");
                    c.putNull("phone");
                    c.putNull("email");
                    c.putNull("createdAt");
                }
                return c;
            }
        }
    }

    private static ObjectNode loadSettings(Connection connection, String companyId) throws SQLException {
        ObjectNode s = JsonSupport.MAPPER.createObjectNode();
        int salesDueDays = 30;
        int purchaseDueDays = 30;
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT sales_due_days, purchase_due_days FROM company_settings WHERE company_id = ?")) {
            statement.setString(1, companyId);
            try (ResultSet rs = statement.executeQuery()) {
                if (rs.next()) {
                    salesDueDays = rs.getInt("sales_due_days");
                    purchaseDueDays = rs.getInt("purchase_due_days");
                }
            }
        }
        s.put("salesDueDays", salesDueDays);
        s.put("purchaseDueDays", purchaseDueDays);
        return s;
    }

    private static ObjectNode loadCounters(Connection connection, String companyId) throws SQLException {
        ObjectNode counters = JsonSupport.MAPPER.createObjectNode();
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT counter_key, counter_value FROM document_counters WHERE company_id = ? ORDER BY counter_key ASC")) {
            statement.setString(1, companyId);
            try (ResultSet rs = statement.executeQuery()) {
                while (rs.next()) {
                    counters.put(rs.getString("counter_key"), rs.getInt("counter_value"));
                }
            }
        }
        return counters;
    }

    private static ArrayNode loadAccounts(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT code, name, type FROM accounts WHERE company_id = ? ORDER BY sort_order ASC, code ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("code", rs.getString("code"));
                    o.put("name", rs.getString("name"));
                    o.put("type", rs.getString("type"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadJournals(Connection connection, String companyId) throws SQLException {
        ArrayNode rows = loadRows(connection,
                "SELECT id, no, journal_date, memo, source, ref_type, ref_id, created_by_name, created_at " +
                        "FROM journals WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("journal_date"));
                    text(o, "memo", rs.getString("memo"));
                    text(o, "source", rs.getString("source"));
                    text(o, "refType", rs.getString("ref_type"));
                    text(o, "refId", rs.getString("ref_id"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    ArrayNode lines = loadRows(connection,
                            "SELECT account_code, debit, credit, memo FROM journal_lines " +
                                    "WHERE company_id = ? AND journal_id = ? ORDER BY line_no ASC",
                            lrs -> {
                                ObjectNode line = JsonSupport.MAPPER.createObjectNode();
                                line.put("account", lrs.getString("account_code"));
                                number(line, "debit", lrs.getBigDecimal("debit"));
                                number(line, "credit", lrs.getBigDecimal("credit"));
                                text(line, "memo", lrs.getString("memo"));
                                return line;
                            }, companyId, id);
                    o.set("lines", lines);
                    return o;
                }, companyId);
        return rows;
    }

    private static ArrayNode loadCustomers(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, code, name, contact, phone, email, address, credit_limit, due_days, status, note, created_at " +
                        "FROM customers WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("code", rs.getString("code"));
                    o.put("name", rs.getString("name"));
                    text(o, "contact", rs.getString("contact"));
                    text(o, "phone", rs.getString("phone"));
                    text(o, "email", rs.getString("email"));
                    text(o, "address", rs.getString("address"));
                    number(o, "creditLimit", rs.getBigDecimal("credit_limit"));
                    integer(o, "dueDays", (Integer) rs.getObject("due_days"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadSuppliers(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, code, name, contact, phone, email, address, due_days, status, note, created_at " +
                        "FROM suppliers WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("code", rs.getString("code"));
                    o.put("name", rs.getString("name"));
                    text(o, "contact", rs.getString("contact"));
                    text(o, "phone", rs.getString("phone"));
                    text(o, "email", rs.getString("email"));
                    text(o, "address", rs.getString("address"));
                    integer(o, "dueDays", (Integer) rs.getObject("due_days"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadProducts(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, code, name, spec, type, category, unit, barcode, purchase_price, sale_price, cost, " +
                        "safety_stock, status, note, created_at FROM products WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("code", rs.getString("code"));
                    o.put("name", rs.getString("name"));
                    text(o, "spec", rs.getString("spec"));
                    o.put("type", rs.getString("type"));
                    text(o, "category", rs.getString("category"));
                    text(o, "unit", rs.getString("unit"));
                    text(o, "barcode", rs.getString("barcode"));
                    number(o, "purchasePrice", rs.getBigDecimal("purchase_price"));
                    number(o, "salePrice", rs.getBigDecimal("sale_price"));
                    number(o, "cost", rs.getBigDecimal("cost"));
                    number(o, "safetyStock", rs.getBigDecimal("safety_stock"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadWarehouses(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, code, name, location, manager, phone, status, note, created_at " +
                        "FROM warehouses WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("code", rs.getString("code"));
                    o.put("name", rs.getString("name"));
                    text(o, "location", rs.getString("location"));
                    text(o, "manager", rs.getString("manager"));
                    text(o, "phone", rs.getString("phone"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadStockMovements(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, movement_date, movement_type, product_id, warehouse_id, qty, unit_cost, ref_type, ref_id, " +
                        "ref_no, note, created_by_name, created_at FROM stock_movements WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    date(o, "date", rs.getDate("movement_date"));
                    o.put("type", rs.getString("movement_type"));
                    o.put("productId", rs.getString("product_id"));
                    o.put("warehouseId", rs.getString("warehouse_id"));
                    number(o, "qty", rs.getBigDecimal("qty"));
                    number(o, "unitCost", rs.getBigDecimal("unit_cost"));
                    text(o, "refType", rs.getString("ref_type"));
                    text(o, "refId", rs.getString("ref_id"));
                    text(o, "refNo", rs.getString("ref_no"));
                    text(o, "note", rs.getString("note"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadTransfers(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, transfer_date, from_warehouse_id, to_warehouse_id, note, created_at, created_by_name " +
                        "FROM transfers WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("transfer_date"));
                    o.put("fromWarehouseId", rs.getString("from_warehouse_id"));
                    o.put("toWarehouseId", rs.getString("to_warehouse_id"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode items = loadRows(connection,
                            "SELECT product_id, qty FROM transfer_items WHERE company_id = ? AND transfer_id = ? " +
                                    "ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "qty", irs.getBigDecimal("qty"));
                                return item;
                            }, companyId, id);
                    o.set("items", items);
                    return o;
                }, companyId);
    }

    private static ArrayNode loadStockCounts(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, count_date, warehouse_id, note, created_at, created_by_name " +
                        "FROM stock_counts WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("count_date"));
                    o.put("warehouseId", rs.getString("warehouse_id"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode items = loadRows(connection,
                            "SELECT product_id, system_qty, actual_qty, diff_qty, cost, amount " +
                                    "FROM stock_count_items WHERE company_id = ? AND stock_count_id = ? " +
                                    "ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "systemQty", irs.getBigDecimal("system_qty"));
                                number(item, "actualQty", irs.getBigDecimal("actual_qty"));
                                number(item, "diff", irs.getBigDecimal("diff_qty"));
                                number(item, "cost", irs.getBigDecimal("cost"));
                                number(item, "amount", irs.getBigDecimal("amount"));
                                return item;
                            }, companyId, id);
                    o.set("items", items);
                    return o;
                }, companyId);
    }

    private static ArrayNode loadSalesOrders(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, order_date, customer_id, warehouse_id, quote_id, status, note, tax_rate, subtotal, " +
                        "tax, total, cost_total, confirmed_at, shipped_at, completed_at, created_at, created_by_name " +
                        "FROM sales_orders WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("order_date"));
                    o.put("customerId", rs.getString("customer_id"));
                    o.put("warehouseId", rs.getString("warehouse_id"));
                    text(o, "quoteId", rs.getString("quote_id"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    number(o, "taxRate", rs.getBigDecimal("tax_rate"));
                    number(o, "subtotal", rs.getBigDecimal("subtotal"));
                    number(o, "tax", rs.getBigDecimal("tax"));
                    number(o, "total", rs.getBigDecimal("total"));
                    number(o, "costTotal", rs.getBigDecimal("cost_total"));
                    date(o, "confirmedAt", rs.getDate("confirmed_at"));
                    date(o, "shippedAt", rs.getDate("shipped_at"));
                    date(o, "completedAt", rs.getDate("completed_at"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode items = loadRows(connection,
                            "SELECT product_id, qty, price, amount, cost, cost_amount FROM sales_order_items " +
                                    "WHERE company_id = ? AND sales_order_id = ? ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "qty", irs.getBigDecimal("qty"));
                                number(item, "price", irs.getBigDecimal("price"));
                                number(item, "amount", irs.getBigDecimal("amount"));
                                number(item, "cost", irs.getBigDecimal("cost"));
                                number(item, "costAmount", irs.getBigDecimal("cost_amount"));
                                return item;
                            }, companyId, id);
                    o.set("items", items);
                    return o;
                }, companyId);
    }

    private static ArrayNode loadQuotes(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, quote_date, customer_id, warehouse_id, order_id, status, note, tax_rate, subtotal, " +
                        "tax, total, created_at, created_by_name FROM quotes WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("quote_date"));
                    o.put("customerId", rs.getString("customer_id"));
                    o.put("warehouseId", rs.getString("warehouse_id"));
                    text(o, "orderId", rs.getString("order_id"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    number(o, "taxRate", rs.getBigDecimal("tax_rate"));
                    number(o, "subtotal", rs.getBigDecimal("subtotal"));
                    number(o, "tax", rs.getBigDecimal("tax"));
                    number(o, "total", rs.getBigDecimal("total"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode items = loadRows(connection,
                            "SELECT product_id, qty, price, amount FROM quote_items " +
                                    "WHERE company_id = ? AND quote_id = ? ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "qty", irs.getBigDecimal("qty"));
                                number(item, "price", irs.getBigDecimal("price"));
                                number(item, "amount", irs.getBigDecimal("amount"));
                                return item;
                            }, companyId, id);
                    o.set("items", items);
                    return o;
                }, companyId);
    }

    private static ArrayNode loadPurchaseOrders(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, order_date, supplier_id, warehouse_id, status, note, tax_rate, subtotal, tax, total, " +
                        "confirmed_at, received_at, completed_at, created_at, created_by_name FROM purchase_orders " +
                        "WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("order_date"));
                    o.put("supplierId", rs.getString("supplier_id"));
                    o.put("warehouseId", rs.getString("warehouse_id"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    number(o, "taxRate", rs.getBigDecimal("tax_rate"));
                    number(o, "subtotal", rs.getBigDecimal("subtotal"));
                    number(o, "tax", rs.getBigDecimal("tax"));
                    number(o, "total", rs.getBigDecimal("total"));
                    date(o, "confirmedAt", rs.getDate("confirmed_at"));
                    date(o, "receivedAt", rs.getDate("received_at"));
                    date(o, "completedAt", rs.getDate("completed_at"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode items = loadRows(connection,
                            "SELECT product_id, qty, price, amount, cost FROM purchase_order_items " +
                                    "WHERE company_id = ? AND purchase_order_id = ? ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "qty", irs.getBigDecimal("qty"));
                                number(item, "price", irs.getBigDecimal("price"));
                                number(item, "amount", irs.getBigDecimal("amount"));
                                number(item, "cost", irs.getBigDecimal("cost"));
                                return item;
                            }, companyId, id);
                    o.set("items", items);
                    return o;
                }, companyId);
    }

    private static ArrayNode loadPayments(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, payment_date, order_type, order_id, party_type, party_id, amount, method, note, " +
                        "created_at, created_by_name FROM payments WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("payment_date"));
                    o.put("orderType", rs.getString("order_type"));
                    o.put("orderId", rs.getString("order_id"));
                    o.put("partyType", rs.getString("party_type"));
                    o.put("partyId", rs.getString("party_id"));
                    number(o, "amount", rs.getBigDecimal("amount"));
                    text(o, "method", rs.getString("method"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadBoms(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, bom_no, product_id, base_qty, note, created_at, created_by_name FROM boms " +
                        "WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("bom_no"));
                    o.put("productId", rs.getString("product_id"));
                    number(o, "baseQty", rs.getBigDecimal("base_qty"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode items = loadRows(connection,
                            "SELECT product_id, qty FROM bom_items WHERE company_id = ? AND bom_id = ? " +
                                    "ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "qty", irs.getBigDecimal("qty"));
                                return item;
                            }, companyId, id);
                    o.set("items", items);
                    return o;
                }, companyId);
    }

    private static ArrayNode loadProductionOrders(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, order_date, product_id, qty, bom_id, warehouse_id, material_warehouse_id, plan_date, " +
                        "due_date, status, note, material_cost, unit_cost, released_at, started_at, finished_at, " +
                        "created_at, created_by_name FROM production_orders WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    String id = rs.getString("id");
                    o.put("id", id);
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("order_date"));
                    o.put("productId", rs.getString("product_id"));
                    number(o, "qty", rs.getBigDecimal("qty"));
                    o.put("bomId", rs.getString("bom_id"));
                    o.put("warehouseId", rs.getString("warehouse_id"));
                    o.put("materialWarehouseId", rs.getString("material_warehouse_id"));
                    date(o, "planDate", rs.getDate("plan_date"));
                    date(o, "dueDate", rs.getDate("due_date"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    number(o, "materialCost", rs.getBigDecimal("material_cost"));
                    number(o, "unitCost", rs.getBigDecimal("unit_cost"));
                    date(o, "releasedAt", rs.getDate("released_at"));
                    date(o, "startedAt", rs.getDate("started_at"));
                    date(o, "finishedAt", rs.getDate("finished_at"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    ArrayNode materials = loadRows(connection,
                            "SELECT product_id, qty, unit_cost, amount FROM production_order_materials " +
                                    "WHERE company_id = ? AND production_order_id = ? ORDER BY line_no ASC",
                            irs -> {
                                ObjectNode item = JsonSupport.MAPPER.createObjectNode();
                                item.put("productId", irs.getString("product_id"));
                                number(item, "qty", irs.getBigDecimal("qty"));
                                number(item, "unitCost", irs.getBigDecimal("unit_cost"));
                                number(item, "amount", irs.getBigDecimal("amount"));
                                return item;
                            }, companyId, id);
                    if (materials.size() == 0) {
                        o.putNull("materials");
                    } else {
                        o.set("materials", materials);
                    }
                    return o;
                }, companyId);
    }

    private static ArrayNode loadExpenses(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, expense_date, category, account_code, amount, method, payee, note, created_at, " +
                        "created_by_name FROM expenses WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("expense_date"));
                    text(o, "category", rs.getString("category"));
                    o.put("account", rs.getString("account_code"));
                    number(o, "amount", rs.getBigDecimal("amount"));
                    text(o, "method", rs.getString("method"));
                    text(o, "payee", rs.getString("payee"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadEmployees(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT e.id, e.code, e.name, e.phone, e.email, e.hire_date, e.base_salary, e.allowance, " +
                        "e.status, e.note, e.department_id, e.position_id, e.user_id, e.created_at, " +
                        "d.name AS dept_name, p.name AS position_name, p.level AS position_level " +
                        "FROM employees e LEFT JOIN departments d ON d.company_id = e.company_id AND d.id = e.department_id " +
                        "LEFT JOIN positions p ON p.company_id = e.company_id AND p.id = e.position_id " +
                        "WHERE e.company_id = ? ORDER BY e.sort_order ASC, e.id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("code", rs.getString("code"));
                    o.put("name", rs.getString("name"));
                    text(o, "phone", rs.getString("phone"));
                    text(o, "email", rs.getString("email"));
                    date(o, "hireDate", rs.getDate("hire_date"));
                    number(o, "baseSalary", rs.getBigDecimal("base_salary"));
                    number(o, "allowance", rs.getBigDecimal("allowance"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    o.put("departmentId", rs.getString("department_id"));
                    o.put("positionId", rs.getString("position_id"));
                    text(o, "dept", rs.getString("dept_name"));
                    text(o, "position", rs.getString("position_name"));
                    text(o, "level", rs.getString("position_level"));
                    text(o, "userId", rs.getString("user_id"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadAttendance(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, attendance_date, employee_id, status, overtime_hours, note, created_at, created_by_name, " +
                        "updated_at, updated_by_name FROM attendance WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    date(o, "date", rs.getDate("attendance_date"));
                    o.put("employeeId", rs.getString("employee_id"));
                    o.put("status", rs.getString("status"));
                    number(o, "overtimeHours", rs.getBigDecimal("overtime_hours"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    dateTime(o, "updatedAt", rs.getTimestamp("updated_at"));
                    text(o, "updatedBy", rs.getString("updated_by_name"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadPayrolls(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, payroll_month, employee_id, employee_name, dept, base, allowance, overtime_pay, " +
                        "absence_deduction, gross, social, tax, net, status, paid_at, created_at, created_by_name " +
                        "FROM payrolls WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("no", rs.getString("no"));
                    o.put("month", rs.getString("payroll_month"));
                    o.put("employeeId", rs.getString("employee_id"));
                    text(o, "employeeName", rs.getString("employee_name"));
                    text(o, "dept", rs.getString("dept"));
                    number(o, "base", rs.getBigDecimal("base"));
                    number(o, "allowance", rs.getBigDecimal("allowance"));
                    number(o, "overtimePay", rs.getBigDecimal("overtime_pay"));
                    number(o, "absenceDeduction", rs.getBigDecimal("absence_deduction"));
                    number(o, "gross", rs.getBigDecimal("gross"));
                    number(o, "social", rs.getBigDecimal("social"));
                    number(o, "tax", rs.getBigDecimal("tax"));
                    number(o, "net", rs.getBigDecimal("net"));
                    o.put("status", rs.getString("status"));
                    date(o, "paidAt", rs.getDate("paid_at"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadDepartments(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, name, level, note, sort_no FROM departments WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("name", rs.getString("name"));
                    text(o, "level", rs.getString("level"));
                    text(o, "note", rs.getString("note"));
                    integer(o, "order", (Integer) rs.getObject("sort_no"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadPositions(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, department_id, name, level, is_manager, attendance_required, attendance_manager, " +
                        "dashboard_template, dashboard_scope, sort_no, note FROM positions WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("name", rs.getString("name"));
                    o.put("departmentId", rs.getString("department_id"));
                    o.put("level", rs.getString("level"));
                    bool(o, "isManager", rs.getBoolean("is_manager"));
                    bool(o, "attendanceRequired", rs.getBoolean("attendance_required"));
                    bool(o, "attendanceManager", rs.getBoolean("attendance_manager"));
                    text(o, "dashboardTemplate", rs.getString("dashboard_template"));
                    text(o, "dashboardScope", rs.getString("dashboard_scope"));
                    integer(o, "order", (Integer) rs.getObject("sort_no"));
                    text(o, "note", rs.getString("note"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadApprovals(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, approval_date, title, approval_type, amount, content, applicant_id, approver_id, " +
                        "status, created_at, decided_at, comment FROM approvals WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("approval_date"));
                    o.put("title", rs.getString("title"));
                    text(o, "type", rs.getString("approval_type"));
                    number(o, "amount", rs.getBigDecimal("amount"));
                    text(o, "content", rs.getString("content"));
                    text(o, "applicantId", rs.getString("applicant_id"));
                    text(o, "approverId", rs.getString("approver_id"));
                    o.put("status", rs.getString("status"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    dateTime(o, "decidedAt", rs.getTimestamp("decided_at"));
                    text(o, "comment", rs.getString("comment"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadAnnouncements(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, title, content, author_id, created_at, pinned FROM announcements " +
                        "WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("title", rs.getString("title"));
                    text(o, "content", rs.getString("content"));
                    text(o, "authorId", rs.getString("author_id"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    bool(o, "pinned", rs.getBoolean("pinned"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadTasks(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, title, assignee_id, due_date, priority, status, note, created_at FROM tasks " +
                        "WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("title", rs.getString("title"));
                    text(o, "assigneeId", rs.getString("assignee_id"));
                    date(o, "dueDate", rs.getDate("due_date"));
                    text(o, "priority", rs.getString("priority"));
                    o.put("status", rs.getString("status"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadEvents(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, title, event_date, event_time, event_type, owner_id, note, created_at FROM events " +
                        "WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("title", rs.getString("title"));
                    date(o, "date", rs.getDate("event_date"));
                    time(o, "time", rs.getTime("event_time"));
                    text(o, "type", rs.getString("event_type"));
                    text(o, "ownerId", rs.getString("owner_id"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadAfterSales(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, no, after_sales_date, customer_id, product_id, issue, status, assignee_id, note, " +
                        "created_at, created_by_name FROM after_sales WHERE company_id = ? " +
                        "ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    o.put("no", rs.getString("no"));
                    date(o, "date", rs.getDate("after_sales_date"));
                    o.put("customerId", rs.getString("customer_id"));
                    text(o, "productId", rs.getString("product_id"));
                    text(o, "issue", rs.getString("issue"));
                    o.put("status", rs.getString("status"));
                    text(o, "assigneeId", rs.getString("assignee_id"));
                    text(o, "note", rs.getString("note"));
                    dateTime(o, "createdAt", rs.getTimestamp("created_at"));
                    text(o, "createdBy", rs.getString("created_by_name"));
                    return o;
                }, companyId);
    }

    private static ArrayNode loadLogs(Connection connection, String companyId) throws SQLException {
        return loadRows(connection,
                "SELECT id, log_time, user_name, action, detail FROM operation_logs " +
                        "WHERE company_id = ? ORDER BY sort_order ASC, id ASC",
                rs -> {
                    ObjectNode o = JsonSupport.MAPPER.createObjectNode();
                    o.put("id", rs.getString("id"));
                    dateTime(o, "time", rs.getTimestamp("log_time"));
                    text(o, "user", rs.getString("user_name"));
                    text(o, "action", rs.getString("action"));
                    text(o, "detail", rs.getString("detail"));
                    return o;
                }, companyId);
    }

    // -----------------------------------------------------------------------
    // 写入：整账套按业务表事务重写
    // -----------------------------------------------------------------------
    static void replaceCompanyData(Connection connection, String companyId, JsonNode data, Set<String> userIds)
            throws SQLException, ApiException {
        if (data == null || !data.isObject()) {
            throw new ApiException(400, "账套数据格式不正确：" + companyId);
        }
        saveCompanyProfile(connection, companyId, data.get("company"));
        deleteAll(connection, companyId);
        saveSettings(connection, companyId, data.get("settings"));
        saveCounters(connection, companyId, data.get("counters"));
        saveAccounts(connection, companyId, array(data, "accounts"));
        saveDepartments(connection, companyId, array(data, "departments"));
        savePositions(connection, companyId, array(data, "positions"));
        saveEmployees(connection, companyId, array(data, "employees"), userIds);
        saveCustomers(connection, companyId, array(data, "customers"));
        saveSuppliers(connection, companyId, array(data, "suppliers"));
        saveProducts(connection, companyId, array(data, "products"));
        saveWarehouses(connection, companyId, array(data, "warehouses"));
        saveJournals(connection, companyId, array(data, "journals"));
        saveExpenses(connection, companyId, array(data, "expenses"));
        saveAttendance(connection, companyId, array(data, "attendance"));
        savePayrolls(connection, companyId, array(data, "payrolls"));
        saveStockMovements(connection, companyId, array(data, "stockMovements"));
        saveTransfers(connection, companyId, array(data, "transfers"));
        saveStockCounts(connection, companyId, array(data, "stockCounts"));
        saveQuotesAndSalesOrders(connection, companyId, array(data, "quotes"), array(data, "salesOrders"));
        savePurchaseOrders(connection, companyId, array(data, "purchaseOrders"));
        savePayments(connection, companyId, array(data, "payments"));
        saveBoms(connection, companyId, array(data, "boms"));
        saveProductionOrders(connection, companyId, array(data, "productionOrders"));
        saveApprovals(connection, companyId, array(data, "approvals"), userIds);
        saveAnnouncements(connection, companyId, array(data, "announcements"), userIds);
        saveTasks(connection, companyId, array(data, "tasks"), userIds);
        saveEvents(connection, companyId, array(data, "events"), userIds);
        saveAfterSales(connection, companyId, array(data, "afterSales"), userIds);
        saveLogs(connection, companyId, array(data, "logs"));
    }

    private static ArrayNode array(JsonNode data, String key) {
        JsonNode node = data == null ? null : data.get(key);
        return node != null && node.isArray() ? (ArrayNode) node : JsonSupport.MAPPER.createArrayNode();
    }

    private static String str(JsonNode node, String key) {
        if (node == null) {
            return null;
        }
        JsonNode value = node.get(key);
        if (value == null || value.isNull()) {
            return null;
        }
        return value.asText();
    }

    private static String cleanId(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String cleanUserId(String value, Set<String> userIds) {
        String id = cleanId(value);
        return id != null && userIds.contains(id) ? id : null;
    }

    private static BigDecimal dec(JsonNode node, String key) {
        if (node == null) {
            return null;
        }
        JsonNode value = node.get(key);
        if (value == null || value.isNull()) {
            return null;
        }
        try {
            if (value.isNumber()) {
                return value.decimalValue();
            }
            String text = value.asText("").trim();
            if (text.isEmpty()) {
                return null;
            }
            return new BigDecimal(text);
        } catch (Exception e) {
            return null;
        }
    }

    private static Integer intObj(JsonNode node, String key) {
        if (node == null) {
            return null;
        }
        JsonNode value = node.get(key);
        if (value == null || value.isNull()) {
            return null;
        }
        try {
            if (value.isNumber()) {
                return value.intValue();
            }
            String text = value.asText("").trim();
            return text.isEmpty() ? null : Integer.parseInt(text);
        } catch (Exception e) {
            return null;
        }
    }

    private static int intVal(JsonNode node, String key, int fallback) {
        Integer value = intObj(node, key);
        return value == null ? fallback : value;
    }

    private static boolean boolVal(JsonNode node, String key) {
        if (node == null) {
            return false;
        }
        JsonNode value = node.get(key);
        return value != null && value.asBoolean(false);
    }

    private static Date dateVal(JsonNode node, String key) {
        return JsonSupport.parseDate(str(node, key));
    }

    private static Timestamp dateTimeVal(JsonNode node, String key) {
        return JsonSupport.parseTime(str(node, key));
    }

    private static Time timeVal(JsonNode node, String key) {
        return JsonSupport.parseTimeOnly(str(node, key));
    }

    private static void setNullableInt(PreparedStatement statement, int index, Integer value) throws SQLException {
        if (value == null) {
            statement.setNull(index, Types.INTEGER);
        } else {
            statement.setInt(index, value);
        }
    }

    private static void saveCompanyProfile(Connection connection, String companyId, JsonNode company) throws SQLException, ApiException {
        if (company == null || !company.isObject()) {
            return;
        }
        String name = str(company, "name");
        if (name != null && name.trim().isEmpty()) {
            name = null;
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "UPDATE companies SET name = COALESCE(?, name), tax_rate = COALESCE(?, tax_rate), " +
                        "currency = COALESCE(?, currency), address = ?, phone = ?, email = ? WHERE id = ?")) {
            statement.setString(1, name == null ? null : name.trim());
            statement.setBigDecimal(2, dec(company, "taxRate"));
            statement.setString(3, cleanId(str(company, "currency")));
            statement.setString(4, str(company, "address"));
            statement.setString(5, str(company, "phone"));
            statement.setString(6, str(company, "email"));
            statement.setString(7, companyId);
            if (statement.executeUpdate() == 0) {
                throw new ApiException(400, "公司账套不存在：" + companyId);
            }
        }
    }

    private static void deleteAll(Connection connection, String companyId) throws SQLException {
        String[] sqls = {
                "UPDATE quotes SET order_id = NULL WHERE company_id = ?",
                "UPDATE sales_orders SET quote_id = NULL WHERE company_id = ?",
                "DELETE FROM journal_lines WHERE company_id = ?",
                "DELETE FROM stock_count_items WHERE company_id = ?",
                "DELETE FROM transfer_items WHERE company_id = ?",
                "DELETE FROM production_order_materials WHERE company_id = ?",
                "DELETE FROM bom_items WHERE company_id = ?",
                "DELETE FROM purchase_order_items WHERE company_id = ?",
                "DELETE FROM sales_order_items WHERE company_id = ?",
                "DELETE FROM quote_items WHERE company_id = ?",
                "DELETE FROM after_sales WHERE company_id = ?",
                "DELETE FROM payments WHERE company_id = ?",
                "DELETE FROM sales_orders WHERE company_id = ?",
                "DELETE FROM quotes WHERE company_id = ?",
                "DELETE FROM purchase_orders WHERE company_id = ?",
                "DELETE FROM production_orders WHERE company_id = ?",
                "DELETE FROM boms WHERE company_id = ?",
                "DELETE FROM stock_counts WHERE company_id = ?",
                "DELETE FROM transfers WHERE company_id = ?",
                "DELETE FROM stock_movements WHERE company_id = ?",
                "DELETE FROM expenses WHERE company_id = ?",
                "DELETE FROM journals WHERE company_id = ?",
                "DELETE FROM attendance WHERE company_id = ?",
                "DELETE FROM payrolls WHERE company_id = ?",
                "DELETE FROM employees WHERE company_id = ?",
                "DELETE FROM positions WHERE company_id = ?",
                "DELETE FROM departments WHERE company_id = ?",
                "DELETE FROM products WHERE company_id = ?",
                "DELETE FROM warehouses WHERE company_id = ?",
                "DELETE FROM customers WHERE company_id = ?",
                "DELETE FROM suppliers WHERE company_id = ?",
                "DELETE FROM approvals WHERE company_id = ?",
                "DELETE FROM announcements WHERE company_id = ?",
                "DELETE FROM tasks WHERE company_id = ?",
                "DELETE FROM events WHERE company_id = ?",
                "DELETE FROM operation_logs WHERE company_id = ?",
                "DELETE FROM accounts WHERE company_id = ?",
                "DELETE FROM document_counters WHERE company_id = ?",
                "DELETE FROM company_settings WHERE company_id = ?"
        };
        for (String sql : sqls) {
            try (PreparedStatement statement = connection.prepareStatement(sql)) {
                statement.setString(1, companyId);
                statement.executeUpdate();
            }
        }
    }

    private static void saveSettings(Connection connection, String companyId, JsonNode settings) throws SQLException {
        if (settings == null || !settings.isObject()) {
            return;
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO company_settings (company_id, sales_due_days, purchase_due_days) VALUES (?, ?, ?)")) {
            statement.setString(1, companyId);
            statement.setInt(2, intVal(settings, "salesDueDays", 30));
            statement.setInt(3, intVal(settings, "purchaseDueDays", 30));
            statement.executeUpdate();
        }
    }

    private static void saveCounters(Connection connection, String companyId, JsonNode counters) throws SQLException {
        if (counters == null || !counters.isObject()) {
            return;
        }
        String sql = "INSERT INTO document_counters (company_id, counter_key, counter_value) VALUES (?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            java.util.Iterator<Map.Entry<String, JsonNode>> fields = counters.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> entry = fields.next();
                statement.setString(1, companyId);
                statement.setString(2, entry.getKey());
                statement.setInt(3, entry.getValue().asInt(0));
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveAccounts(Connection connection, String companyId, ArrayNode accounts) throws SQLException {
        String sql = "INSERT INTO accounts (company_id, code, name, type, sort_order) VALUES (?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode account : accounts) {
                statement.setString(1, companyId);
                statement.setString(2, str(account, "code"));
                statement.setString(3, str(account, "name"));
                statement.setString(4, str(account, "type"));
                statement.setInt(5, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveDepartments(Connection connection, String companyId, ArrayNode departments) throws SQLException {
        String sql = "INSERT INTO departments (company_id, id, name, level, note, sort_no, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode department : departments) {
                statement.setString(1, companyId);
                statement.setString(2, str(department, "id"));
                statement.setString(3, str(department, "name"));
                statement.setString(4, str(department, "level"));
                statement.setString(5, str(department, "note"));
                setNullableInt(statement, 6, intObj(department, "order"));
                statement.setInt(7, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void savePositions(Connection connection, String companyId, ArrayNode positions) throws SQLException {
        String sql = "INSERT INTO positions (company_id, id, department_id, name, level, is_manager, attendance_required, " +
                "attendance_manager, dashboard_template, dashboard_scope, sort_no, note, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode position : positions) {
                statement.setString(1, companyId);
                statement.setString(2, str(position, "id"));
                statement.setString(3, str(position, "departmentId"));
                statement.setString(4, str(position, "name"));
                statement.setString(5, str(position, "level"));
                statement.setBoolean(6, boolVal(position, "isManager"));
                statement.setBoolean(7, boolVal(position, "attendanceRequired"));
                statement.setBoolean(8, boolVal(position, "attendanceManager"));
                statement.setString(9, str(position, "dashboardTemplate"));
                statement.setString(10, str(position, "dashboardScope"));
                setNullableInt(statement, 11, intObj(position, "order"));
                statement.setString(12, str(position, "note"));
                statement.setInt(13, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveEmployees(Connection connection, String companyId, ArrayNode employees, Set<String> userIds)
            throws SQLException {
        String sql = "INSERT INTO employees (company_id, id, code, name, phone, email, hire_date, base_salary, allowance, " +
                "status, note, department_id, position_id, user_id, created_at, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode employee : employees) {
                statement.setString(1, companyId);
                statement.setString(2, str(employee, "id"));
                statement.setString(3, str(employee, "code"));
                statement.setString(4, str(employee, "name"));
                statement.setString(5, str(employee, "phone"));
                statement.setString(6, str(employee, "email"));
                statement.setDate(7, dateVal(employee, "hireDate"));
                statement.setBigDecimal(8, dec(employee, "baseSalary"));
                statement.setBigDecimal(9, dec(employee, "allowance"));
                statement.setString(10, str(employee, "status"));
                statement.setString(11, str(employee, "note"));
                statement.setString(12, str(employee, "departmentId"));
                statement.setString(13, str(employee, "positionId"));
                statement.setString(14, cleanUserId(str(employee, "userId"), userIds));
                statement.setTimestamp(15, dateTimeVal(employee, "createdAt"));
                statement.setInt(16, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveCustomers(Connection connection, String companyId, ArrayNode customers) throws SQLException {
        String sql = "INSERT INTO customers (company_id, id, code, name, contact, phone, email, address, credit_limit, " +
                "due_days, status, note, created_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode customer : customers) {
                statement.setString(1, companyId);
                statement.setString(2, str(customer, "id"));
                statement.setString(3, str(customer, "code"));
                statement.setString(4, str(customer, "name"));
                statement.setString(5, str(customer, "contact"));
                statement.setString(6, str(customer, "phone"));
                statement.setString(7, str(customer, "email"));
                statement.setString(8, str(customer, "address"));
                statement.setBigDecimal(9, dec(customer, "creditLimit"));
                setNullableInt(statement, 10, intObj(customer, "dueDays"));
                statement.setString(11, str(customer, "status"));
                statement.setString(12, str(customer, "note"));
                statement.setTimestamp(13, dateTimeVal(customer, "createdAt"));
                statement.setInt(14, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveSuppliers(Connection connection, String companyId, ArrayNode suppliers) throws SQLException {
        String sql = "INSERT INTO suppliers (company_id, id, code, name, contact, phone, email, address, due_days, " +
                "status, note, created_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode supplier : suppliers) {
                statement.setString(1, companyId);
                statement.setString(2, str(supplier, "id"));
                statement.setString(3, str(supplier, "code"));
                statement.setString(4, str(supplier, "name"));
                statement.setString(5, str(supplier, "contact"));
                statement.setString(6, str(supplier, "phone"));
                statement.setString(7, str(supplier, "email"));
                statement.setString(8, str(supplier, "address"));
                setNullableInt(statement, 9, intObj(supplier, "dueDays"));
                statement.setString(10, str(supplier, "status"));
                statement.setString(11, str(supplier, "note"));
                statement.setTimestamp(12, dateTimeVal(supplier, "createdAt"));
                statement.setInt(13, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveProducts(Connection connection, String companyId, ArrayNode products) throws SQLException {
        String sql = "INSERT INTO products (company_id, id, code, name, spec, type, category, unit, barcode, " +
                "purchase_price, sale_price, cost, safety_stock, status, note, created_at, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode product : products) {
                statement.setString(1, companyId);
                statement.setString(2, str(product, "id"));
                statement.setString(3, str(product, "code"));
                statement.setString(4, str(product, "name"));
                statement.setString(5, str(product, "spec"));
                statement.setString(6, str(product, "type"));
                statement.setString(7, str(product, "category"));
                statement.setString(8, str(product, "unit"));
                statement.setString(9, str(product, "barcode"));
                statement.setBigDecimal(10, dec(product, "purchasePrice"));
                statement.setBigDecimal(11, dec(product, "salePrice"));
                statement.setBigDecimal(12, dec(product, "cost"));
                statement.setBigDecimal(13, dec(product, "safetyStock"));
                statement.setString(14, str(product, "status"));
                statement.setString(15, str(product, "note"));
                statement.setTimestamp(16, dateTimeVal(product, "createdAt"));
                statement.setInt(17, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveWarehouses(Connection connection, String companyId, ArrayNode warehouses) throws SQLException {
        String sql = "INSERT INTO warehouses (company_id, id, code, name, location, manager, phone, status, note, " +
                "created_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode warehouse : warehouses) {
                statement.setString(1, companyId);
                statement.setString(2, str(warehouse, "id"));
                statement.setString(3, str(warehouse, "code"));
                statement.setString(4, str(warehouse, "name"));
                statement.setString(5, str(warehouse, "location"));
                statement.setString(6, str(warehouse, "manager"));
                statement.setString(7, str(warehouse, "phone"));
                statement.setString(8, str(warehouse, "status"));
                statement.setString(9, str(warehouse, "note"));
                statement.setTimestamp(10, dateTimeVal(warehouse, "createdAt"));
                statement.setInt(11, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveJournals(Connection connection, String companyId, ArrayNode journals) throws SQLException, ApiException {
        String parentSql = "INSERT INTO journals (company_id, id, no, journal_date, memo, source, ref_type, ref_id, " +
                "created_by_name, created_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int journalIndex = 0;
        try (PreparedStatement statement = connection.prepareStatement(parentSql)) {
            for (JsonNode journal : journals) {
                statement.setString(1, companyId);
                statement.setString(2, str(journal, "id"));
                statement.setString(3, str(journal, "no"));
                statement.setDate(4, dateVal(journal, "date"));
                statement.setString(5, str(journal, "memo"));
                statement.setString(6, str(journal, "source"));
                statement.setString(7, str(journal, "refType"));
                statement.setString(8, str(journal, "refId"));
                statement.setString(9, str(journal, "createdBy"));
                statement.setTimestamp(10, dateTimeVal(journal, "createdAt"));
                statement.setInt(11, (++journalIndex) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String lineSql = "INSERT INTO journal_lines (company_id, journal_id, line_no, account_code, debit, credit, memo) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(lineSql)) {
            for (JsonNode journal : journals) {
                JsonNode lines = journal.get("lines");
                if (lines == null || !lines.isArray()) {
                    continue;
                }
                int lineNo = 0;
                for (JsonNode line : lines) {
                    statement.setString(1, companyId);
                    statement.setString(2, str(journal, "id"));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(line, "account"));
                    statement.setBigDecimal(5, dec(line, "debit"));
                    statement.setBigDecimal(6, dec(line, "credit"));
                    statement.setString(7, str(line, "memo"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void saveExpenses(Connection connection, String companyId, ArrayNode expenses) throws SQLException {
        String sql = "INSERT INTO expenses (company_id, id, no, expense_date, category, account_code, amount, method, " +
                "payee, note, created_at, created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode expense : expenses) {
                statement.setString(1, companyId);
                statement.setString(2, str(expense, "id"));
                statement.setString(3, str(expense, "no"));
                statement.setDate(4, dateVal(expense, "date"));
                statement.setString(5, str(expense, "category"));
                statement.setString(6, str(expense, "account"));
                statement.setBigDecimal(7, dec(expense, "amount"));
                statement.setString(8, str(expense, "method"));
                statement.setString(9, str(expense, "payee"));
                statement.setString(10, str(expense, "note"));
                statement.setTimestamp(11, dateTimeVal(expense, "createdAt"));
                statement.setString(12, str(expense, "createdBy"));
                statement.setInt(13, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveAttendance(Connection connection, String companyId, ArrayNode attendance) throws SQLException {
        String sql = "INSERT INTO attendance (company_id, id, attendance_date, employee_id, status, overtime_hours, note, " +
                "created_at, created_by_name, updated_at, updated_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : attendance) {
                statement.setString(1, companyId);
                statement.setString(2, str(row, "id"));
                statement.setDate(3, dateVal(row, "date"));
                statement.setString(4, str(row, "employeeId"));
                statement.setString(5, str(row, "status"));
                statement.setBigDecimal(6, dec(row, "overtimeHours"));
                statement.setString(7, str(row, "note"));
                statement.setTimestamp(8, dateTimeVal(row, "createdAt"));
                statement.setString(9, str(row, "createdBy"));
                statement.setTimestamp(10, dateTimeVal(row, "updatedAt"));
                statement.setString(11, str(row, "updatedBy"));
                statement.setInt(12, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void savePayrolls(Connection connection, String companyId, ArrayNode payrolls) throws SQLException {
        String sql = "INSERT INTO payrolls (company_id, id, no, payroll_month, employee_id, employee_name, dept, base, " +
                "allowance, overtime_pay, absence_deduction, gross, social, tax, net, status, paid_at, created_at, " +
                "created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : payrolls) {
                statement.setString(1, companyId);
                statement.setString(2, str(row, "id"));
                statement.setString(3, str(row, "no"));
                statement.setString(4, str(row, "month"));
                statement.setString(5, str(row, "employeeId"));
                statement.setString(6, str(row, "employeeName"));
                statement.setString(7, str(row, "dept"));
                statement.setBigDecimal(8, dec(row, "base"));
                statement.setBigDecimal(9, dec(row, "allowance"));
                statement.setBigDecimal(10, dec(row, "overtimePay"));
                statement.setBigDecimal(11, dec(row, "absenceDeduction"));
                statement.setBigDecimal(12, dec(row, "gross"));
                statement.setBigDecimal(13, dec(row, "social"));
                statement.setBigDecimal(14, dec(row, "tax"));
                statement.setBigDecimal(15, dec(row, "net"));
                statement.setString(16, str(row, "status"));
                statement.setDate(17, dateVal(row, "paidAt"));
                statement.setTimestamp(18, dateTimeVal(row, "createdAt"));
                statement.setString(19, str(row, "createdBy"));
                statement.setInt(20, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveStockMovements(Connection connection, String companyId, ArrayNode movements) throws SQLException {
        String sql = "INSERT INTO stock_movements (company_id, id, movement_date, movement_type, product_id, warehouse_id, " +
                "qty, unit_cost, ref_type, ref_id, ref_no, note, created_by_name, created_at, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : movements) {
                statement.setString(1, companyId);
                statement.setString(2, str(row, "id"));
                statement.setDate(3, dateVal(row, "date"));
                statement.setString(4, str(row, "type"));
                statement.setString(5, str(row, "productId"));
                statement.setString(6, str(row, "warehouseId"));
                statement.setBigDecimal(7, dec(row, "qty"));
                statement.setBigDecimal(8, dec(row, "unitCost"));
                statement.setString(9, str(row, "refType"));
                statement.setString(10, str(row, "refId"));
                statement.setString(11, str(row, "refNo"));
                statement.setString(12, str(row, "note"));
                statement.setString(13, str(row, "createdBy"));
                statement.setTimestamp(14, dateTimeVal(row, "createdAt"));
                statement.setInt(15, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveTransfers(Connection connection, String companyId, ArrayNode transfers) throws SQLException {
        String parentSql = "INSERT INTO transfers (company_id, id, no, transfer_date, from_warehouse_id, to_warehouse_id, " +
                "note, created_at, created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(parentSql)) {
            for (JsonNode row : transfers) {
                statement.setString(1, companyId);
                statement.setString(2, str(row, "id"));
                statement.setString(3, str(row, "no"));
                statement.setDate(4, dateVal(row, "date"));
                statement.setString(5, str(row, "fromWarehouseId"));
                statement.setString(6, str(row, "toWarehouseId"));
                statement.setString(7, str(row, "note"));
                statement.setTimestamp(8, dateTimeVal(row, "createdAt"));
                statement.setString(9, str(row, "createdBy"));
                statement.setInt(10, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String itemSql = "INSERT INTO transfer_items (company_id, transfer_id, line_no, product_id, qty) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(itemSql)) {
            for (JsonNode row : transfers) {
                JsonNode items = row.get("items");
                if (items == null || !items.isArray()) {
                    continue;
                }
                int lineNo = 0;
                for (JsonNode item : items) {
                    statement.setString(1, companyId);
                    statement.setString(2, str(row, "id"));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "qty"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void saveStockCounts(Connection connection, String companyId, ArrayNode counts) throws SQLException {
        String parentSql = "INSERT INTO stock_counts (company_id, id, no, count_date, warehouse_id, note, created_at, " +
                "created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(parentSql)) {
            for (JsonNode row : counts) {
                statement.setString(1, companyId);
                statement.setString(2, str(row, "id"));
                statement.setString(3, str(row, "no"));
                statement.setDate(4, dateVal(row, "date"));
                statement.setString(5, str(row, "warehouseId"));
                statement.setString(6, str(row, "note"));
                statement.setTimestamp(7, dateTimeVal(row, "createdAt"));
                statement.setString(8, str(row, "createdBy"));
                statement.setInt(9, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String itemSql = "INSERT INTO stock_count_items (company_id, stock_count_id, line_no, product_id, system_qty, " +
                "actual_qty, diff_qty, cost, amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(itemSql)) {
            for (JsonNode row : counts) {
                JsonNode items = row.get("items");
                if (items == null || !items.isArray()) {
                    continue;
                }
                int lineNo = 0;
                for (JsonNode item : items) {
                    statement.setString(1, companyId);
                    statement.setString(2, str(row, "id"));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "systemQty"));
                    statement.setBigDecimal(6, dec(item, "actualQty"));
                    statement.setBigDecimal(7, dec(item, "diff"));
                    statement.setBigDecimal(8, dec(item, "cost"));
                    statement.setBigDecimal(9, dec(item, "amount"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void saveQuotesAndSalesOrders(Connection connection, String companyId, ArrayNode quotes, ArrayNode salesOrders)
            throws SQLException {
        Set<String> quoteIds = new HashSet<>();
        for (JsonNode quote : quotes) {
            String id = cleanId(str(quote, "id"));
            if (id != null) quoteIds.add(id);
        }
        Set<String> orderIds = new HashSet<>();
        for (JsonNode order : salesOrders) {
            String id = cleanId(str(order, "id"));
            if (id != null) orderIds.add(id);
        }

        String quoteSql = "INSERT INTO quotes (company_id, id, no, quote_date, customer_id, warehouse_id, order_id, status, " +
                "note, tax_rate, subtotal, tax, total, created_at, created_by_name, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int quoteIndex = 0;
        try (PreparedStatement statement = connection.prepareStatement(quoteSql)) {
            for (JsonNode quote : quotes) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(quote, "id")));
                statement.setString(3, str(quote, "no"));
                statement.setDate(4, dateVal(quote, "date"));
                statement.setString(5, str(quote, "customerId"));
                statement.setString(6, str(quote, "warehouseId"));
                statement.setString(7, str(quote, "status"));
                statement.setString(8, str(quote, "note"));
                statement.setBigDecimal(9, dec(quote, "taxRate"));
                statement.setBigDecimal(10, dec(quote, "subtotal"));
                statement.setBigDecimal(11, dec(quote, "tax"));
                statement.setBigDecimal(12, dec(quote, "total"));
                statement.setTimestamp(13, dateTimeVal(quote, "createdAt"));
                statement.setString(14, str(quote, "createdBy"));
                statement.setInt(15, (++quoteIndex) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String quoteItemSql = "INSERT INTO quote_items (company_id, quote_id, line_no, product_id, qty, price, amount) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(quoteItemSql)) {
            for (JsonNode quote : quotes) {
                JsonNode items = quote.get("items");
                if (items == null || !items.isArray()) continue;
                int lineNo = 0;
                for (JsonNode item : items) {
                    statement.setString(1, companyId);
                    statement.setString(2, cleanId(str(quote, "id")));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "qty"));
                    statement.setBigDecimal(6, dec(item, "price"));
                    statement.setBigDecimal(7, dec(item, "amount"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
        String orderSql = "INSERT INTO sales_orders (company_id, id, no, order_date, customer_id, warehouse_id, quote_id, " +
                "status, note, tax_rate, subtotal, tax, total, cost_total, confirmed_at, shipped_at, completed_at, " +
                "created_at, created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int orderIndex = 0;
        try (PreparedStatement statement = connection.prepareStatement(orderSql)) {
            for (JsonNode order : salesOrders) {
                String quoteId = cleanId(str(order, "quoteId"));
                if (quoteId != null && !quoteIds.contains(quoteId)) quoteId = null;
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(order, "id")));
                statement.setString(3, str(order, "no"));
                statement.setDate(4, dateVal(order, "date"));
                statement.setString(5, str(order, "customerId"));
                statement.setString(6, str(order, "warehouseId"));
                statement.setString(7, quoteId);
                statement.setString(8, str(order, "status"));
                statement.setString(9, str(order, "note"));
                statement.setBigDecimal(10, dec(order, "taxRate"));
                statement.setBigDecimal(11, dec(order, "subtotal"));
                statement.setBigDecimal(12, dec(order, "tax"));
                statement.setBigDecimal(13, dec(order, "total"));
                statement.setBigDecimal(14, dec(order, "costTotal"));
                statement.setDate(15, dateVal(order, "confirmedAt"));
                statement.setDate(16, dateVal(order, "shippedAt"));
                statement.setDate(17, dateVal(order, "completedAt"));
                statement.setTimestamp(18, dateTimeVal(order, "createdAt"));
                statement.setString(19, str(order, "createdBy"));
                statement.setInt(20, (++orderIndex) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String itemSql = "INSERT INTO sales_order_items (company_id, sales_order_id, line_no, product_id, qty, price, amount, " +
                "cost, cost_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(itemSql)) {
            for (JsonNode order : salesOrders) {
                JsonNode items = order.get("items");
                if (items == null || !items.isArray()) continue;
                int lineNo = 0;
                for (JsonNode item : items) {
                    statement.setString(1, companyId);
                    statement.setString(2, cleanId(str(order, "id")));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "qty"));
                    statement.setBigDecimal(6, dec(item, "price"));
                    statement.setBigDecimal(7, dec(item, "amount"));
                    statement.setBigDecimal(8, dec(item, "cost"));
                    statement.setBigDecimal(9, dec(item, "costAmount"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
        String updateQuoteSql = "UPDATE quotes SET order_id = ? WHERE company_id = ? AND id = ?";
        try (PreparedStatement statement = connection.prepareStatement(updateQuoteSql)) {
            for (JsonNode quote : quotes) {
                String orderId = cleanId(str(quote, "orderId"));
                if (orderId == null || !orderIds.contains(orderId)) continue;
                statement.setString(1, orderId);
                statement.setString(2, companyId);
                statement.setString(3, cleanId(str(quote, "id")));
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void savePurchaseOrders(Connection connection, String companyId, ArrayNode orders) throws SQLException {
        String parentSql = "INSERT INTO purchase_orders (company_id, id, no, order_date, supplier_id, warehouse_id, status, " +
                "note, tax_rate, subtotal, tax, total, confirmed_at, received_at, completed_at, created_at, " +
                "created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(parentSql)) {
            for (JsonNode order : orders) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(order, "id")));
                statement.setString(3, str(order, "no"));
                statement.setDate(4, dateVal(order, "date"));
                statement.setString(5, str(order, "supplierId"));
                statement.setString(6, str(order, "warehouseId"));
                statement.setString(7, str(order, "status"));
                statement.setString(8, str(order, "note"));
                statement.setBigDecimal(9, dec(order, "taxRate"));
                statement.setBigDecimal(10, dec(order, "subtotal"));
                statement.setBigDecimal(11, dec(order, "tax"));
                statement.setBigDecimal(12, dec(order, "total"));
                statement.setDate(13, dateVal(order, "confirmedAt"));
                statement.setDate(14, dateVal(order, "receivedAt"));
                statement.setDate(15, dateVal(order, "completedAt"));
                statement.setTimestamp(16, dateTimeVal(order, "createdAt"));
                statement.setString(17, str(order, "createdBy"));
                statement.setInt(18, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String itemSql = "INSERT INTO purchase_order_items (company_id, purchase_order_id, line_no, product_id, qty, price, " +
                "amount, cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(itemSql)) {
            for (JsonNode order : orders) {
                JsonNode items = order.get("items");
                if (items == null || !items.isArray()) continue;
                int lineNo = 0;
                for (JsonNode item : items) {
                    statement.setString(1, companyId);
                    statement.setString(2, cleanId(str(order, "id")));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "qty"));
                    statement.setBigDecimal(6, dec(item, "price"));
                    statement.setBigDecimal(7, dec(item, "amount"));
                    statement.setBigDecimal(8, dec(item, "cost"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void savePayments(Connection connection, String companyId, ArrayNode payments) throws SQLException {
        String sql = "INSERT INTO payments (company_id, id, no, payment_date, order_type, order_id, party_type, party_id, " +
                "amount, method, note, created_at, created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : payments) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setString(3, str(row, "no"));
                statement.setDate(4, dateVal(row, "date"));
                statement.setString(5, str(row, "orderType"));
                statement.setString(6, str(row, "orderId"));
                statement.setString(7, str(row, "partyType"));
                statement.setString(8, str(row, "partyId"));
                statement.setBigDecimal(9, dec(row, "amount"));
                statement.setString(10, str(row, "method"));
                statement.setString(11, str(row, "note"));
                statement.setTimestamp(12, dateTimeVal(row, "createdAt"));
                statement.setString(13, str(row, "createdBy"));
                statement.setInt(14, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveBoms(Connection connection, String companyId, ArrayNode boms) throws SQLException {
        String parentSql = "INSERT INTO boms (company_id, id, bom_no, product_id, base_qty, note, created_at, " +
                "created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(parentSql)) {
            for (JsonNode bom : boms) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(bom, "id")));
                statement.setString(3, str(bom, "no"));
                statement.setString(4, str(bom, "productId"));
                statement.setBigDecimal(5, dec(bom, "baseQty"));
                statement.setString(6, str(bom, "note"));
                statement.setTimestamp(7, dateTimeVal(bom, "createdAt"));
                statement.setString(8, str(bom, "createdBy"));
                statement.setInt(9, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String itemSql = "INSERT INTO bom_items (company_id, bom_id, line_no, product_id, qty) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(itemSql)) {
            for (JsonNode bom : boms) {
                JsonNode items = bom.get("items");
                if (items == null || !items.isArray()) continue;
                int lineNo = 0;
                for (JsonNode item : items) {
                    statement.setString(1, companyId);
                    statement.setString(2, cleanId(str(bom, "id")));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "qty"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void saveProductionOrders(Connection connection, String companyId, ArrayNode orders) throws SQLException {
        String parentSql = "INSERT INTO production_orders (company_id, id, no, order_date, product_id, qty, bom_id, " +
                "warehouse_id, material_warehouse_id, plan_date, due_date, status, note, material_cost, unit_cost, " +
                "released_at, started_at, finished_at, created_at, created_by_name, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(parentSql)) {
            for (JsonNode order : orders) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(order, "id")));
                statement.setString(3, str(order, "no"));
                statement.setDate(4, dateVal(order, "date"));
                statement.setString(5, str(order, "productId"));
                statement.setBigDecimal(6, dec(order, "qty"));
                statement.setString(7, str(order, "bomId"));
                statement.setString(8, str(order, "warehouseId"));
                statement.setString(9, str(order, "materialWarehouseId"));
                statement.setDate(10, dateVal(order, "planDate"));
                statement.setDate(11, dateVal(order, "dueDate"));
                statement.setString(12, str(order, "status"));
                statement.setString(13, str(order, "note"));
                statement.setBigDecimal(14, dec(order, "materialCost"));
                statement.setBigDecimal(15, dec(order, "unitCost"));
                statement.setDate(16, dateVal(order, "releasedAt"));
                statement.setDate(17, dateVal(order, "startedAt"));
                statement.setDate(18, dateVal(order, "finishedAt"));
                statement.setTimestamp(19, dateTimeVal(order, "createdAt"));
                statement.setString(20, str(order, "createdBy"));
                statement.setInt(21, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        String itemSql = "INSERT INTO production_order_materials (company_id, production_order_id, line_no, product_id, " +
                "qty, unit_cost, amount) VALUES (?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement statement = connection.prepareStatement(itemSql)) {
            for (JsonNode order : orders) {
                JsonNode materials = order.get("materials");
                if (materials == null || !materials.isArray()) continue;
                int lineNo = 0;
                for (JsonNode item : materials) {
                    statement.setString(1, companyId);
                    statement.setString(2, cleanId(str(order, "id")));
                    statement.setInt(3, ++lineNo);
                    statement.setString(4, str(item, "productId"));
                    statement.setBigDecimal(5, dec(item, "qty"));
                    statement.setBigDecimal(6, dec(item, "unitCost"));
                    statement.setBigDecimal(7, dec(item, "amount"));
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    private static void saveApprovals(Connection connection, String companyId, ArrayNode approvals, Set<String> userIds)
            throws SQLException {
        String sql = "INSERT INTO approvals (company_id, id, no, approval_date, title, approval_type, amount, content, " +
                "applicant_id, approver_id, status, created_at, decided_at, comment, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : approvals) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setString(3, str(row, "no"));
                statement.setDate(4, dateVal(row, "date"));
                statement.setString(5, str(row, "title"));
                statement.setString(6, str(row, "type"));
                statement.setBigDecimal(7, dec(row, "amount"));
                statement.setString(8, str(row, "content"));
                statement.setString(9, cleanUserId(str(row, "applicantId"), userIds));
                statement.setString(10, cleanUserId(str(row, "approverId"), userIds));
                statement.setString(11, str(row, "status"));
                statement.setTimestamp(12, dateTimeVal(row, "createdAt"));
                statement.setTimestamp(13, dateTimeVal(row, "decidedAt"));
                statement.setString(14, str(row, "comment"));
                statement.setInt(15, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveAnnouncements(Connection connection, String companyId, ArrayNode announcements, Set<String> userIds)
            throws SQLException {
        String sql = "INSERT INTO announcements (company_id, id, title, content, author_id, created_at, pinned, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : announcements) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setString(3, str(row, "title"));
                statement.setString(4, str(row, "content"));
                statement.setString(5, cleanUserId(str(row, "authorId"), userIds));
                statement.setTimestamp(6, dateTimeVal(row, "createdAt"));
                statement.setBoolean(7, boolVal(row, "pinned"));
                statement.setInt(8, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveTasks(Connection connection, String companyId, ArrayNode tasks, Set<String> userIds)
            throws SQLException {
        String sql = "INSERT INTO tasks (company_id, id, title, assignee_id, due_date, priority, status, note, created_at, " +
                "sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : tasks) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setString(3, str(row, "title"));
                statement.setString(4, cleanUserId(str(row, "assigneeId"), userIds));
                statement.setDate(5, dateVal(row, "dueDate"));
                statement.setString(6, str(row, "priority"));
                statement.setString(7, str(row, "status"));
                statement.setString(8, str(row, "note"));
                statement.setTimestamp(9, dateTimeVal(row, "createdAt"));
                statement.setInt(10, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveEvents(Connection connection, String companyId, ArrayNode events, Set<String> userIds)
            throws SQLException {
        String sql = "INSERT INTO events (company_id, id, title, event_date, event_time, event_type, owner_id, note, " +
                "created_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : events) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setString(3, str(row, "title"));
                statement.setDate(4, dateVal(row, "date"));
                statement.setTime(5, timeVal(row, "time"));
                statement.setString(6, str(row, "type"));
                statement.setString(7, cleanUserId(str(row, "ownerId"), userIds));
                statement.setString(8, str(row, "note"));
                statement.setTimestamp(9, dateTimeVal(row, "createdAt"));
                statement.setInt(10, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveAfterSales(Connection connection, String companyId, ArrayNode rows, Set<String> userIds)
            throws SQLException {
        String sql = "INSERT INTO after_sales (company_id, id, no, after_sales_date, customer_id, product_id, issue, " +
                "status, assignee_id, note, created_at, created_by_name, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : rows) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setString(3, str(row, "no"));
                statement.setDate(4, dateVal(row, "date"));
                statement.setString(5, str(row, "customerId"));
                statement.setString(6, cleanId(str(row, "productId")));
                statement.setString(7, str(row, "issue"));
                statement.setString(8, str(row, "status"));
                statement.setString(9, cleanUserId(str(row, "assigneeId"), userIds));
                statement.setString(10, str(row, "note"));
                statement.setTimestamp(11, dateTimeVal(row, "createdAt"));
                statement.setString(12, str(row, "createdBy"));
                statement.setInt(13, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static void saveLogs(Connection connection, String companyId, ArrayNode logs) throws SQLException {
        String sql = "INSERT INTO operation_logs (company_id, id, log_time, user_name, action, detail, sort_order) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?)";
        int index = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (JsonNode row : logs) {
                statement.setString(1, companyId);
                statement.setString(2, cleanId(str(row, "id")));
                statement.setTimestamp(3, dateTimeVal(row, "time"));
                statement.setString(4, str(row, "user"));
                statement.setString(5, str(row, "action"));
                statement.setString(6, str(row, "detail"));
                statement.setInt(7, (++index) * 10);
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }
}
