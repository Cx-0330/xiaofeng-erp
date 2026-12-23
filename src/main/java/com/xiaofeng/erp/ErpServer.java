package com.xiaofeng.erp;

import com.sun.net.httpserver.HttpServer;

import java.awt.Desktop;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 晓枫 ERP 数据库版启动入口。
 *
 * 启动流程：连接 MySQL → 检查/种入默认账号公司与角色 → 启动 HTTP 服务 → 打开浏览器。
 * 浏览器只通过 /api 与后端通信，不接触数据库账号密码。
 */
public final class ErpServer {
    private static final int DEFAULT_PORT = 8089;

    private ErpServer() {
    }

    public static void main(String[] args) throws Exception {
        boolean openBrowser = true;
        int port = DEFAULT_PORT;
        String host = System.getProperty("erp.host", "127.0.0.1");

        String portProperty = System.getProperty("port");
        if (portProperty != null && !portProperty.trim().isEmpty()) {
            port = parsePort(portProperty, port);
        }
        for (String arg : args) {
            if ("--no-browser".equalsIgnoreCase(arg) || "--no-browser".equals(arg)) {
                openBrowser = false;
            } else if (arg.matches("\\d+")) {
                port = parsePort(arg, port);
            }
        }

        Path root = Paths.get(System.getProperty("erp.root", ".")).toAbsolutePath().normalize();
        if (!Files.isRegularFile(root.resolve("index.html"))) {
            Path nestedWeb = root.resolve("web").normalize();
            if (Files.isRegularFile(nestedWeb.resolve("index.html"))) {
                root = nestedWeb;
            } else {
                throw new IllegalStateException("未找到 index.html，请确认 IDEA 的运行工作目录是项目根目录。");
            }
        }

        Database.initialize();

        final Path webRoot = root;
        final int actualPort = port;
        HttpServer server;
        try {
            server = HttpServer.create(new InetSocketAddress(host, actualPort), 0);
        } catch (IOException e) {
            Database.close();
            throw new IOException("无法监听 " + host + ":" + actualPort + "。请检查 MySQL 是否启动、端口是否被占用，"
                    + "或在运行配置中添加 VM 参数 -Dport=8090", e);
        }

        ExecutorService executor = Executors.newFixedThreadPool(8);
        server.setExecutor(executor);
        server.createContext("/api/", new ApiHandler());
        server.createContext("/", new StaticFiles(webRoot));
        server.start();

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            server.stop(0);
            executor.shutdownNow();
            Database.close();
        }));

        String url = "http://" + host + ":" + actualPort + "/?demo=1";
        System.out.println("============================================================");
        System.out.println(" 晓枫 ERP 数据库版已启动");
        System.out.println(" 访问地址: " + url);
        System.out.println(" 数据库: MySQL / xiaofeng_erp");
        System.out.println(" 演示账号: admin / 123456（其余账号见登录页）");
        System.out.println(" 按 Ctrl+C 停止服务");
        System.out.println("============================================================");
        if (openBrowser) {
            openBrowser(url);
        }
    }

    private static int parsePort(String value, int fallback) {
        try {
            int parsed = Integer.parseInt(value.trim());
            return parsed > 0 && parsed < 65536 ? parsed : fallback;
        } catch (Exception e) {
            return fallback;
        }
    }

    private static void openBrowser(String url) {
        try {
            URI uri = new URI(url);
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(uri);
            } else {
                System.out.println("请手动在浏览器打开: " + url);
            }
        } catch (Exception e) {
            System.out.println("自动打开浏览器失败，请手动打开: " + url);
        }
    }
}
