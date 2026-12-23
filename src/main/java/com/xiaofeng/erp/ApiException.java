package com.xiaofeng.erp;

/**
 * 带 HTTP 状态码的业务异常。
 */
final class ApiException extends Exception {
    final int status;

    ApiException(int status, String message) {
        super(message);
        this.status = status;
    }
}
