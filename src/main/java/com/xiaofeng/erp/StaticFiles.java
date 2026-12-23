package com.xiaofeng.erp;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * 只向前端暴露必要静态资源的处理器。
 *
 * 仅允许 index.html、css/、js/、assets/、tests/，避免 db.properties、src/ 等敏感文件被下载。
 */
final class StaticFiles implements HttpHandler {
    private static final Map<String, String> CONTENT_TYPES = new HashMap<>();

    static {
        CONTENT_TYPES.put("html", "text/html; charset=UTF-8");
        CONTENT_TYPES.put("css", "text/css; charset=UTF-8");
        CONTENT_TYPES.put("js", "application/javascript; charset=UTF-8");
        CONTENT_TYPES.put("json", "application/json; charset=UTF-8");
        CONTENT_TYPES.put("svg", "image/svg+xml");
        CONTENT_TYPES.put("png", "image/png");
        CONTENT_TYPES.put("jpg", "image/jpeg");
        CONTENT_TYPES.put("jpeg", "image/jpeg");
        CONTENT_TYPES.put("gif", "image/gif");
        CONTENT_TYPES.put("webp", "image/webp");
        CONTENT_TYPES.put("ico", "image/x-icon");
        CONTENT_TYPES.put("md", "text/markdown; charset=UTF-8");
        CONTENT_TYPES.put("txt", "text/plain; charset=UTF-8");
    }

    private final Path root;

    StaticFiles(Path root) {
        this.root = root;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try {
            String method = exchange.getRequestMethod();
            if (!"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method)) {
                sendText(exchange, 405, "Method Not Allowed", "只支持 GET / HEAD 请求。");
                return;
            }
            String requestPath = exchange.getRequestURI().getPath();
            if (requestPath == null || requestPath.isEmpty()) {
                requestPath = "/";
            }
            String decoded = URLDecoder.decode(requestPath, "UTF-8");
            String relative = decoded.startsWith("/") ? decoded.substring(1) : decoded;
            if (relative.isEmpty()) {
                relative = "index.html";
            }
            if (!isPublicAsset(relative)) {
                sendText(exchange, 404, "Not Found", "请求的资源不存在。");
                return;
            }
            Path file = root.resolve(relative).normalize();
            if (!file.startsWith(root)) {
                sendText(exchange, 403, "Forbidden", "非法路径。");
                return;
            }
            if (Files.isDirectory(file)) {
                file = file.resolve("index.html");
            }
            if (!Files.isRegularFile(file)) {
                sendText(exchange, 404, "Not Found", "请求的资源不存在。");
                return;
            }
            byte[] body = Files.readAllBytes(file);
            Headers headers = exchange.getResponseHeaders();
            headers.set("Content-Type", contentType(file.getFileName().toString()));
            headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
            headers.set("X-Content-Type-Options", "nosniff");
            if ("HEAD".equalsIgnoreCase(method)) {
                exchange.sendResponseHeaders(200, -1);
            } else {
                exchange.sendResponseHeaders(200, body.length);
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(body);
                }
            }
        } catch (Exception e) {
            try {
                sendText(exchange, 500, "Internal Server Error", String.valueOf(e.getMessage()));
            } catch (Exception ignored) {
                // 客户端已断开
            }
        } finally {
            exchange.close();
        }
    }

    private static boolean isPublicAsset(String relative) {
        String normalized = relative.replace('\\', '/');
        while (normalized.startsWith("./")) {
            normalized = normalized.substring(2);
        }
        if (normalized.contains("..")) {
            return false;
        }
        return "index.html".equals(normalized)
                || normalized.startsWith("css/")
                || normalized.startsWith("js/")
                || normalized.startsWith("assets/")
                || normalized.startsWith("tests/");
    }

    private static void sendText(HttpExchange exchange, int status, String title, String message) throws IOException {
        byte[] body = (title + "\n\n" + message).getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=UTF-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-cache");
        exchange.sendResponseHeaders(status, body.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(body);
        }
    }

    private static String contentType(String name) {
        int dot = name.lastIndexOf('.');
        String ext = dot >= 0 ? name.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
        String type = CONTENT_TYPES.get(ext);
        return type != null ? type : "application/octet-stream";
    }
}
