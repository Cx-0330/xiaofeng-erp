package com.xiaofeng.erp;

/**
 * 兼容旧启动类名：现在由 ErpServer 提供静态资源与数据库 API。
 */
public final class StaticServer {
    private StaticServer() {
    }

    public static void main(String[] args) throws Exception {
        ErpServer.main(args);
    }
}
