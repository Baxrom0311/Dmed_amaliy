/* GPA-Kalkulyator — server bilan aloqa (JSON API). Sessiya cookie orqali saqlanadi. */
(function () {
  async function call(method, path, body) {
    const opt = { method, headers: {}, credentials: 'same-origin' };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    let res;
    try { res = await fetch('/api' + path, opt); }
    catch (e) { throw new Error("Server bilan aloqa yo'q. Dastur ishlayotganini tekshiring."); }
    let data = null;
    try { data = await res.json(); } catch (e) { /* bo'sh javob */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Xatolik (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }
  window.API = {
    call,
    get: (p) => call('GET', p),
    post: (p, b) => call('POST', p, b || {}),
    put: (p, b) => call('PUT', p, b || {}),
    del: (p) => call('DELETE', p)
  };
})();
