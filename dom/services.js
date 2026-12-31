// Замена сервисов claude.ai на своём домене: сохранение файлов и запросы к Claude по ключу владельца. Проекты приложения сами хранят в браузере.
if (!window.claude) {
  const K = 'dom.claude-key', get = () => { try { return localStorage.getItem(K) || sessionStorage.getItem(K) || ''; } catch { return ''; } };
  const put = (v, keep) => { try { localStorage.removeItem(K); sessionStorage.removeItem(K); if (v) (keep ? localStorage : sessionStorage).setItem(K, v); } catch { /* хранилище закрыто */ } };
  const fail = (code, message) => Object.assign(new Error(message), { code });
  // Окно ключа. Возвращает ключ или пустую строку, если человек передумал.
  function askKey(note = '') {
    return new Promise(done => {
      const d = document.createElement('dialog'); d.className = 'keyd';
      d.innerHTML = `<style>.keyd{border:0;border-radius:14px;padding:22px;width:min(460px,calc(100vw - 32px));font:16px/1.5 system-ui,sans-serif;background:light-dark(#fff,#20262b);color:light-dark(#17211d,#f0f2ee)}.keyd::backdrop{background:#0008}.keyd h2{margin:0 0 8px;font-size:21px}.keyd p{margin:0 0 12px}.keyd input[type=password]{width:100%;height:46px;padding:0 12px;font:16px monospace;border:1px solid #8889;border-radius:8px;background:none;color:inherit}.keyd label{display:flex;gap:8px;align-items:center;margin:12px 0}.keyd div{display:flex;gap:8px;flex-wrap:wrap}.keyd button{min-height:44px;padding:0 16px;border:0;border-radius:8px;font:600 15px system-ui;cursor:pointer;background:#8883;color:inherit}.keyd .go{background:#cf3518;color:#fff}.keyd a{color:inherit}</style>
<h2>Подключить Claude</h2><p class="n" role="status"></p><p>Фото и просьбы словами разбирает Claude. Здесь ему нужен ваш ключ API из <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">консоли Claude</a>. Запросы оплачиваются с этого ключа.</p><input id="claudeKey" type="password" autocomplete="off" spellcheck="false" aria-label="Ключ API Claude" placeholder="sk-ant-…"><label><input id="claudeKeep" type="checkbox"> Запомнить на этом устройстве</label><p style="font-size:14px;opacity:.8">Ключ хранится только в этом браузере и уходит только в Claude. На чужом компьютере не запоминайте.</p><div><button type="button" class="go" value="ok">Подключить</button><button type="button" value="no">Не сейчас</button></div>`;
      d.querySelector('.n').textContent = note; document.body.append(d);
      d.addEventListener('click', e => { e.stopPropagation(); if (e.target.value === 'ok' || e.target.value === 'no') d.close(e.target.value); }); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.type === 'password') d.close('ok'); });
      d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? d.querySelector('#claudeKey').value.trim() : ''; if (v) put(v, d.querySelector('#claudeKeep').checked); d.remove(); done(v); }); d.showModal();
    });
  }
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  function parse(t) { const a = t.search(/[[{]/), z = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')); try { return JSON.parse(t.slice(a, z + 1)); } catch { throw fail('invalid_json', 'Ответ нейросети пришёл неполным, попробуйте ещё раз'); } }
  async function text(prompt, { images = [], signal, onText } = {}) {
    const key = get() || await askKey(); if (!key) throw fail('not_granted', 'Claude не подключён');
    const content = await Promise.all([...images].map(async b => ({ type: 'image', source: { type: 'base64', media_type: b.type, data: await b64(b) } }))); content.push({ type: 'text', text: prompt });
    let r; try {
      r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'server-side-fallback-2026-07-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: 'claude-opus-5-6', max_tokens: 64000, stream: true, output_config: { effort: 'medium' }, fallbacks: 'default', messages: [{ role: 'user', content }] }) });
    } catch (e) { if (e.name === 'AbortError') throw fail('cancelled', 'Остановлено'); throw fail('network', 'Нет связи с Claude, проверьте интернет'); }
    if (r.status === 401) { put(''); throw fail('not_granted', 'Ключ не подошёл, нажмите ещё раз и введите другой'); }
    if (r.status === 429 || r.status === 529) throw fail('rate_limited', 'Лимит запросов, попробуйте через минуту');
    if (!r.ok) throw fail('api_' + r.status, (await r.json().catch(() => null))?.error?.message || 'Claude ответил ошибкой ' + r.status);
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', out = '', stop = '';
    try { for (;;) { const { done, value } = await rd.read(); if (done) break; buf += value; const l = buf.split('\n'); buf = l.pop();
      for (const s of l) { if (!s.startsWith('data:')) continue; const e = JSON.parse(s.slice(5)); if (e.type === 'error') throw fail(e.error?.type === 'overloaded_error' ? 'rate_limited' : 'api', e.error?.message || 'Claude прервал ответ');
        if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') { out += e.delta.text; onText?.({ text: out }); } if (e.type === 'message_delta') stop = e.delta.stop_reason || stop; } } }
    catch (e) { if (e.name === 'AbortError') throw fail('cancelled', 'Остановлено'); throw e; }
    if (stop === 'refusal') throw fail('refused', 'Claude отказался отвечать на такой запрос'); if (stop === 'max_tokens') throw fail('invalid_json', 'Ответ получился слишком длинным, упростите просьбу');
    return out;
  }
  const S = { sample: { text, json: async (p, o) => parse(await text(p + '\n\nОтветь только JSON, без пояснений.', o)), limits: async () => ({ images: { maxCount: 8 } }) },
    downloads: { async save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } } };
  window.claude = { use: async n => S[n] || null };
  window.domKey = { has: () => !!get(), ask: askKey, forget: () => put('') };
}
