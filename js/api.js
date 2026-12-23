/* 晓枫 ERP · 浏览器与 Java 后端之间的 API 适配层 */
(function (root) {
  'use strict';
  const XF = root.XF = root.XF || {};

  function request(method, url, body) {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, false); // 保持现有同步业务逻辑，页面操作完成后立即落库
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    if (body !== undefined && body !== null) {
      xhr.setRequestHeader('Content-Type', 'application/json; charset=UTF-8');
    }
    try {
      xhr.send(body === undefined || body === null ? null : JSON.stringify(body));
    } catch (e) {
      const err = new Error('无法连接晓枫 ERP 后端服务，请确认数据库版服务已启动');
      err.status = 0;
      throw err;
    }
    let data = null;
    if (xhr.responseText) {
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
    }
    if (xhr.status >= 200 && xhr.status < 300) {
      return data;
    }
    const message = data && data.error ? data.error : '请求失败（HTTP ' + xhr.status + '）';
    const err = new Error(message);
    err.status = xhr.status;
    throw err;
  }

  XF.api = {
    request: request,
    bootstrap() {
      try {
        return request('GET', '/api/bootstrap');
      } catch (e) {
        if (e.status === 401) return null;
        throw e;
      }
    },
    login(account, password) {
      return request('POST', '/api/login', { account: account, password: password });
    },
    logout() {
      return request('POST', '/api/logout', {});
    },
    saveState(meta, companyData) {
      return request('POST', '/api/state', { meta: meta, companyData: companyData });
    },
    changePassword(oldPassword, newPassword) {
      return request('POST', '/api/change-password', { oldPassword: oldPassword, newPassword: newPassword });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
