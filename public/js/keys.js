/* v3: بول مفاتيح الذكاء الاصطناعي — تخزين محلي + اختيار بالمناوبة + معالجة أخطاء + مساعد الأقسام */
(function (global) {
  'use strict';
  var QM = global.QM;
  var LS = 'qm_ai_keys_v1';
  var ai = { draft: null };

  /* ---------- المزوّدين ---------- */
  var PROVIDERS = {
    gemini: { id: 'gemini', label: 'Google Gemini', models: ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash', 'gemini-1.5-pro'] },
    openrouter: { id: 'openrouter', label: 'OpenRouter', models: ['openai/gpt-4o-mini', 'google/gemini-2.0-flash-001', 'anthropic/claude-3.5-haiku', 'meta-llama/llama-3.3-70b-instruct'] }
  };
  ai.PROVIDERS = PROVIDERS;

  /* ---------- تخزين ---------- */
  function enc(s) {
    try { return global.btoa(unescape(encodeURIComponent(String(s)))); } catch (e) { return String(s); }
  }
  function dec(s) {
    try { return decodeURIComponent(escape(global.atob(String(s)))); } catch (e) { return String(s); }
  }
  /* ---------- مكان التخزين: دالة واحدة بس ----------
     النسخة الحالية: تخزين محلي في المتصفح (على الجهاز ده).
     النسخة السحابية بعدين: بدّل read/write هنا لنداء سيرفر، وباقي التطبيق ما يتغيرش. */
  var keyStore = {
    mode: 'local',
    read: function () {
      try {
        var raw = global.localStorage.getItem(LS);
        if (!raw) return [];
        var arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return []; }
    },
    write: function (arr) {
      try { global.localStorage.setItem(LS, JSON.stringify(arr)); return true; } catch (e) { return false; }
    },
    clear: function () {
      try { global.localStorage.removeItem(LS); return true; } catch (e) { return false; }
    }
  };
  function readAll() { return keyStore.read(); }
  function writeAll(arr) { return keyStore.write(arr); }
  function secret(k) { return k && k.sk ? dec(k.sk) : ''; }
  function mask(key) {
    var s = String(key || '');
    if (!s) return '••••';
    return '••••••••' + s.slice(-4);
  }
  function nowISO() { return new Date().toISOString(); }
  function when(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var p = function (n) { return String(n).padStart(2, '0'); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function exhausted(k) {
    if (!k || !k.exhaustedUntil) return false;
    var t = new Date(k.exhaustedUntil).getTime();
    return !isNaN(t) && t > Date.now();
  }

  /* ---------- قراءة وكتابة ---------- */
  function normIso(v) {
    if (!v) return null;
    if (typeof v === 'string') return v;
    if (typeof v.toDate === 'function') return v.toDate().toISOString();
    if (typeof v.seconds === 'number') return new Date(v.seconds * 1000).toISOString();
    return null;
  }
  ai.list = function () {
    return readAll().map(function (k) {
      k.enabled = k.enabled !== false;
      k.requests = k.requests || 0;
      var raw = secret(k);
      k.last4 = raw ? String(raw).slice(-4) : (k.last4 || '');
      k.lastUsedAt = normIso(k.lastUsedAt);
      if (!k.exhaustedUntil && k.cooldownUntil) k.exhaustedUntil = normIso(k.cooldownUntil);
      if (k.lastError && k.lastError.at) k.lastError.at = normIso(k.lastError.at);
      return k;
    });
  };
  ai.byId = function (id) {
    var all = ai.list();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  };
  ai.add = function (data) {
    var label = String(data.label || '').trim();
    var key = String(data.key || '').trim();
    var provider = String(data.provider || '');
    var model = String(data.model || '').trim();
    var scope = String(data.scope || '');
    if (!label) return { ok: false, error: 'اكتب اسم للمفتاح (ليبل) عشان تعرفو بعدين.' };
    if (!PROVIDERS[provider]) return { ok: false, error: 'اختار المزوّد.' };
    if (!model) return { ok: false, error: 'اكتب اسم الموديل.' };
    if (!scope) return { ok: false, error: 'اختار النطاق: المدير العام أو قسم.' };
    if (key.length < 8) return { ok: false, error: 'المفتاح قصير جدًا — انسخه كامل من المزوّد.' };
    var all = readAll();
    var rec = {
      id: 'k-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      label: label, provider: provider, model: model, scope: scope,
      sk: enc(key), enabled: true, createdAt: nowISO(),
      requests: 0, lastUsedAt: null, lastError: null, exhaustedUntil: null
    };
    all.push(rec);
    if (!writeAll(all)) return { ok: false, error: 'المتصفح رفض الحفظ (مساحة أو وضع خاص).' };
    return { ok: true, id: rec.id };
  };
  ai.remove = function (id) {
    var all = readAll().filter(function (k) { return k.id !== id; });
    writeAll(all);
    return true;
  };
  ai.setEnabled = function (id, on) {
    var all = readAll();
    all.forEach(function (k) { if (k.id === id) { k.enabled = !!on; if (on) k.exhaustedUntil = null; } });
    writeAll(all);
    return true;
  };
  ai.clearQuota = function (id) {
    var all = readAll();
    all.forEach(function (k) { if (k.id === id) k.exhaustedUntil = null; });
    writeAll(all);
  };
  function patch(id, fn) {
    var all = readAll();
    all.forEach(function (k) { if (k.id === id) fn(k); });
    writeAll(all);
  }

  /* ---------- النطاقات والاختيار ---------- */
  ai.scopeLabel = function (scope) {
    if (scope === 'director') return 'المدير العام';
    var d = QM.store.dept(scope);
    return d ? ('قسم ' + d.name) : 'نطاق غير معروف';
  };
  ai.scopes = function () {
    var out = [{ value: 'director', label: 'المدير العام' }];
    QM.store.state.departments.forEach(function (d) { out.push({ value: d.id, label: 'قسم ' + d.name }); });
    return out;
  };
  ai.candidates = function (scope) {
    return ai.list().filter(function (k) {
      return k.scope === scope && k.enabled && !exhausted(k);
    });
  };
  /* الأقل استخدامًا في الفترة الحالية — توزيع بالتوالي على مفاتيح نفس النطاق بس */
  ai.pick = function (scope) {
    var c = ai.candidates(scope);
    if (!c.length) return null;
    c.sort(function (a, b) {
      if ((a.requests || 0) !== (b.requests || 0)) return (a.requests || 0) - (b.requests || 0);
      var ta = a.lastUsedAt ? new Date(a.lastUsedAt).getTime() : 0;
      var tb = b.lastUsedAt ? new Date(b.lastUsedAt).getTime() : 0;
      return ta - tb;
    });
    return c[0];
  };
  ai.hasScope = function (scope) { return ai.candidates(scope).length > 0; };
  ai.hasDirector = function () { return ai.hasScope('director'); };

  /* ---------- نداء المزوّد ---------- */
  function buildRequest(k, opts) {
    var sys = String(opts.system || ''), prompt = String(opts.prompt || '');
    var raw = secret(k);
    if (k.provider === 'gemini') {
      var body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: opts.temperature == null ? 0.35 : opts.temperature, maxOutputTokens: opts.maxTokens || 2048 }
      };
      if (sys) body.systemInstruction = { parts: [{ text: sys }] };
      if (opts.json) body.generationConfig.responseMimeType = 'application/json';
      return {
        url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(k.model) + ':generateContent?key=' + encodeURIComponent(raw),
        headers: { 'Content-Type': 'application/json' },
        body: body, raw: raw
      };
    }
    var b2 = { model: k.model, messages: [], max_tokens: opts.maxTokens || 2048, temperature: opts.temperature == null ? 0.35 : opts.temperature };
    if (sys) b2.messages.push({ role: 'system', content: sys });
    b2.messages.push({ role: 'user', content: prompt });
    if (opts.json) b2.response_format = { type: 'json_object' };
    return {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + raw, 'HTTP-Referer': 'https://qmark.local', 'X-Title': 'Q Mark Office' },
      body: b2, raw: raw
    };
  }
  function extractText(k, data) {
    try {
      if (k.provider === 'gemini') {
        var parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
        if (!parts) return '';
        return parts.map(function (p) { return p.text || ''; }).join('').trim();
      }
      var ch = data && data.choices && data.choices[0];
      return ch && ch.message && String(ch.message.content || '').trim() || '';
    } catch (e) { return ''; }
  }
  function errText(txt) {
    var s = String(txt || '');
    try {
      var j = JSON.parse(s);
      var m = (j.error && (j.error.message || j.error.status)) || j.message || '';
      if (m) s = String(m);
    } catch (e) { /* نص عادي */ }
    s = s.replace(/\s+/g, ' ').trim();
    return s.length > 220 ? s.slice(0, 220) + '…' : s;
  }
  function retryAfter(res) {
    var h = res && res.headers && res.headers.get ? res.headers.get('retry-after') : null;
    var secs = h ? parseInt(h, 10) : NaN;
    if (!isNaN(secs) && secs > 0) return secs;
    return 3600;
  }
  function noteOk(k, scope) {
    patch(k.id, function (x) {
      x.requests = (x.requests || 0) + 1;
      x.lastUsedAt = nowISO();
      x.exhaustedUntil = null;
      x.lastOkAt = x.lastUsedAt;
    });
    return scope;
  }
  function noteErr(k, err) {
    patch(k.id, function (x) {
      x.lastError = { kind: err.kind, message: err.message, at: nowISO(), status: err.status || null };
    });
  }
  function fail(k, err) {
    return { ok: false, error: err, keyId: k.id, provider: k.provider, model: k.model, masked: mask(secret(k)), scope: k.scope };
  }

  function attempt(k, opts, tries) {
    var req = buildRequest(k, opts);
    return global.fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) })
      .then(function (res) {
        return res.text().then(function (txt) { return { res: res, txt: txt }; });
      })
      .then(function (o) {
        var res = o.res;
        if (res.ok) {
          var data = null;
          try { data = JSON.parse(o.txt); } catch (e) { throw { kind: 'badjson', message: 'رد المزوّد مش JSON صالح.' }; }
          var text = extractText(k, data);
          if (!text) throw { kind: 'empty', message: 'المزوّد رجّع رد فاضي.' };
          noteOk(k, k.scope);
          return { ok: true, text: text, keyId: k.id, provider: k.provider, model: k.model, masked: mask(secret(k)), scope: k.scope };
        }
        var status = res.status, msg = errText(o.txt);
        if (status === 429) {
          var wait = retryAfter(res);
          var until = new Date(Date.now() + wait * 1000).toISOString();
          patch(k.id, function (x) {
            x.exhaustedUntil = until;
            x.lastError = { kind: 'quota', message: 'الكوتة خلصت: ' + msg, at: nowISO(), status: 429 };
          });
          var kk = ai.byId(k.id) || k;
          throw {
            kind: 'quota', status: 429,
            message: 'مفتاح ' + ai.scopeLabel(k.scope) + ' «' + k.label + '» خلص كريدته لحد ' + when(until) + '. مش هينتقل لمفتاح تاني لوحده — قرر انت.',
            until: until, scopeLabel: ai.scopeLabel(kk.scope)
          };
        }
        var looksAuth = status === 400 && /api[_ ]?key[_ ]?(not valid|invalid)|invalid[_ ]?api[_ ]?key|api key expired/i.test(msg);
        if (status === 401 || status === 403 || looksAuth) {
          patch(k.id, function (x) {
            x.enabled = false;
            x.lastError = { kind: 'auth', message: 'المفتاح مرفوض (' + status + '): ' + msg, at: nowISO(), status: status };
          });
          throw {
            kind: 'auth', status: status,
            message: 'المفتاح «' + k.label + '» مرفوض (' + status + ') واتعطّل. اتأكد إن المفتاح صح وإن الموديل ' + k.model + ' متاح عليه.'
          };
        }
        if (status >= 500 && tries < 2) return attempt(k, opts, tries + 1);
        throw {
          kind: status >= 500 ? 'server' : 'http', status: status,
          message: 'المزوّد رجّع خطأ ' + status + ' بعد ' + (tries + 1) + ' محاولة: ' + msg
        };
      })
      .catch(function (err) {
        if (err && err.kind) {
          if (err.kind !== 'quota' && err.kind !== 'auth') noteErr(k, err);
          return fail(k, err);
        }
        if (tries < 2) return attempt(k, opts, tries + 1);
        var e2 = { kind: 'network', message: 'مش قادر أوصل للمزوّد: ' + ((err && err.message) || 'خطأ شبكة') + ' — اتأكد من الإنترنت.' };
        noteErr(k, e2);
        return fail(k, e2);
      });
  }

  ai.call = function (opts) {
    var scope = opts.scope || 'director';
    var k = ai.pick(scope);
    if (!k) {
      var inScope = ai.list().filter(function (x) { return x.scope === scope; });
      var ex = inScope.filter(exhausted)[0];
      if (ex) {
        return Promise.resolve({
          ok: false,
          error: {
            kind: 'quota', until: ex.exhaustedUntil,
            message: 'مفتاح ' + ai.scopeLabel(scope) + ' «' + ex.label + '» خلص كريدته لحد ' + when(ex.exhaustedUntil) + '، ومفيش مفتاح تاني مفعّل في نفس النطاق.'
          }
        });
      }
      var off = inScope.filter(function (x) { return !x.enabled; }).length;
      return Promise.resolve({
        ok: false,
        error: {
          kind: 'no-key',
          message: inScope.length
            ? ('كل مفاتيح ' + ai.scopeLabel(scope) + ' معطّلة (' + off + ' مفتاح). فعّل مفتاح من الإعدادات.')
            : ('مفيش مفتاح ذكاء اصطناعي لـ' + ai.scopeLabel(scope) + ' — الشغل بيمشي بمحرك القواعد المحلي.')
        }
      });
    }
    return attempt(k, opts, 0);
  };

  /* ---------- مساعدة JSON ---------- */
  ai.parseJSON = function (text) {
    var s = String(text || '').trim();
    s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var i = s.indexOf('{'), j = s.lastIndexOf('}');
    if (i === -1 || j === -1 || j <= i) return null;
    try { return JSON.parse(s.slice(i, j + 1)); } catch (e) { return null; }
  };

  /* ---------- المدير العام: خطة من الموديل ---------- */
  var DIRECTOR_SYSTEM = [
    'انت المدير العام لشركة «كيو مارك» للاستشارات في جودة وسلامة الغذاء (مصر).',
    'شغلك: تفهم طلب المالك بالعربي المصري، تفكّر خطوة خطوة، وتوزّع مهام على الأقسام المذكورة فقط.',
    'قواعد صارمة:',
    '1) ما تختلقش أسماء عملاء ولا أرقام مالية. لو معلومة حرجة ناقصة، حطها في missing واسأل سؤال واحد بس.',
    '2) كل مهمة لازم يكون لها قسم من القائمة اللي هتوصلك، ومخرج مكتوب واضح، ومدة بالأيام (رقم صحيح من 1 لـ90).',
    '3) عدد المهام من 3 لـ7، مرتبة منطقيًا، وكل مهمة لمسؤول واحد.',
    '4) ترجع JSON فقط، بدون أي كلام قبله أو بعده، بالشكل ده بالظبط:',
    '{"thinking":["خطوة"],"missing":["معلومة ناقصة"],"tasks":[{"title":"","dept":"","dueDays":7,"output":"","priority":"عالية"}]}',
    'priority واحدة من: عالية، متوسطة، منخفضة.'
  ].join('\n');

  function words(s) {
    return String(s || '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\u0600-\u06FF\w\s]/g, ' ').replace(/\s+/g, ' ').trim()
      .split(' ').filter(function (w) { return w.length > 2; })
      .map(function (w) { return w.replace(/^ال/, ''); });
  }
  function deptByName(name) {
    if (!name) return null;
    var inW = words(name);
    if (!inW.length) return null;
    var best = null, bestScore = 0;
    QM.store.state.departments.forEach(function (d) {
      var dw = words(d.name + ' ' + (d.unit || ''));
      var score = 0;
      inW.forEach(function (w) { if (dw.indexOf(w) !== -1) score++; });
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }
  function pickOwnerOf(deptId) {
    if (QM.v2 && QM.v2.pickOwner) return QM.v2.pickOwner(deptId);
    var ps = QM.store.peopleOf(deptId).filter(function (p) { return !p.isOwner; });
    return ps[0] || null;
  }
  function isoIn(days) {
    var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function deptBrief() {
    return QM.store.state.departments.map(function (d) {
      var ppl = QM.store.peopleOf(d.id).map(function (p) { return p.name + (p.level === 'manager' ? ' (مدير)' : ''); });
      return '- ' + d.name + (d.unit ? ' (' + d.unit + ')' : '') + ': ' + (ppl.join('، ') || 'مفيش أعضاء');
    }).join('\n');
  }

  function validatePlan(data) {
    if (!data || typeof data !== 'object') return { ok: false, error: { kind: 'shape', message: 'رد الموديل مش JSON بالمطلوب.' } };
    var thinking = (Array.isArray(data.thinking) ? data.thinking : []).map(function (s) { return String(s || '').trim(); }).filter(Boolean).slice(0, 8);
    var missing = (Array.isArray(data.missing) ? data.missing : []).map(function (s) { return String(s || '').trim(); }).filter(Boolean).slice(0, 3);
    var raw = Array.isArray(data.tasks) ? data.tasks : null;
    if (!raw) return { ok: false, error: { kind: 'shape', message: 'رد الموديل مفيهوش قائمة tasks.' } };
    var plan = [];
    for (var i = 0; i < raw.length && i < 12; i++) {
      var t = raw[i] || {};
      var title = String(t.title || '').trim();
      if (title.length < 3) continue;
      var d = deptByName(t.dept);
      var days = parseInt(t.dueDays, 10);
      if (isNaN(days)) days = 7;
      days = Math.max(1, Math.min(90, days));
      var pr = String(t.priority || '').trim();
      if (['عالية', 'متوسطة', 'منخفضة'].indexOf(pr) === -1) pr = 'متوسطة';
      var owner = d ? pickOwnerOf(d.id) : null;
      plan.push({
        title: title, deptId: d ? d.id : '', ownerId: owner ? owner.id : '',
        due: isoIn(days), output: String(t.output || '').trim() || 'مخرج مطلوب يحدد مع مدير القسم',
        priority: pr, deptNameGuess: String(t.dept || '').trim()
      });
    }
    if (!plan.length) return { ok: false, error: { kind: 'shape', message: 'الموديل رجّع مهام غير صالحة (مفيش عنوان واضح).' } };
    return { ok: true, thinking: thinking, missing: missing, plan: plan };
  }

  ai.planForDirector = function (text) {
    var prompt = 'تاريخ النهاردة: ' + QM.store.todayISO() + '\n' +
      'الأقسام المتاحة:\n' + deptBrief() + '\n\n' +
      'طلب المالك: ' + text + '\n\n' +
      'رجّع الـJSON بس.';
    return ai.call({ scope: 'director', system: DIRECTOR_SYSTEM, prompt: prompt, json: true, maxTokens: 1600, temperature: 0.3 })
      .then(function (r) {
        if (!r.ok) return { ok: false, error: r.error };
        var data = ai.parseJSON(r.text);
        var v = validatePlan(data);
        var meta = { provider: r.provider, model: r.model, masked: r.masked, at: nowISO() };
        if (!v.ok) return { ok: false, error: v.error, meta: meta };
        return { ok: true, thinking: v.thinking, missing: v.missing, plan: v.plan, meta: meta };
      });
  };

  /* ---------- مساعد الموظف/المهمة ---------- */
  var ASSIST_SYSTEM = [
    'انت مساعد شغل داخل شركة «كيو مارك» للاستشارات في جودة وسلامة الغذاء (مصر).',
    'بترد بالعربي المصري، عملي ومختصر، في حدود 5 جمل أو قائمة قصيرة.',
    'ممنوع تختلق أرقام أو أسماء عملاء أو تعتمد حاجة بنفسك: كل رد بيعتبر مسودة تحتاج موافقة بني آدم قبل الاستخدام.',
    'لو السياق مش كفاية، قول بالظبط إيه الناقص بدل ما تخمّن.'
  ].join('\n');

  function personContext(p) {
    var d = QM.store.dept(p.deptId), mgr = QM.store.person(p.managerId);
    var tasks = QM.store.tasksOfPerson(p.id).filter(function (t) { return t.status !== 'done'; });
    var lines = [
      'الموظف: ' + p.name,
      'المسمى: ' + (p.title || 'غير محدد'),
      'القسم: ' + (d ? d.name : 'غير محدد'),
      'مديره: ' + (mgr ? mgr.name : 'غير محدد'),
      'مهامه المفتوحة: ' + (tasks.length ? '' : 'مفيش')
    ];
    tasks.slice(0, 8).forEach(function (t) {
      lines.push('  - ' + t.title + ' | موعد: ' + (t.due || 'بدون') + ' | حالة: ' + t.status + ' | مخرج: ' + (t.output || '—'));
    });
    if (p.skills && p.skills.length) {
      lines.push('مهاراته: ' + p.skills.map(function (s) { return s.name + ' ' + s.level + '/' + s.required; }).join('، '));
    }
    return { text: lines.join('\n'), deptId: p.deptId, label: p.name };
  }
  function taskContext(t) {
    var p = QM.store.person(t.ownerId), d = QM.store.dept(t.deptId);
    var lines = [
      'المهمة: ' + t.title,
      'القسم: ' + (d ? d.name : 'غير محدد'),
      'المسؤول: ' + (p ? p.name + ' (' + (p.title || '') + ')' : 'غير مُسند'),
      'الموعد: ' + (t.due || 'بدون'),
      'الحالة: ' + t.status,
      'المخرج المطلوب: ' + (t.output || '—'),
      'المشروع: ' + (t.project || '—')
    ];
    return { text: lines.join('\n'), deptId: t.deptId || (p && p.deptId) || '', label: t.title };
  }

  ai.askFor = function (kind, id, question) {
    var ctx;
    if (kind === 'person') {
      var p = QM.store.person(id);
      if (!p) return Promise.resolve({ ok: false, error: { kind: 'no-target', message: 'مفيش عضو بالمعرف ده.' } });
      ctx = personContext(p);
    } else {
      var t = QM.store.task(id);
      if (!t) return Promise.resolve({ ok: false, error: { kind: 'no-target', message: 'مفيش مهمة بالمعرف ده.' } });
      ctx = taskContext(t);
    }
    var scope = ctx.deptId || 'director';
    var prompt = 'السياق:\n' + ctx.text + '\n\nالسؤال: ' + (question || 'إيه الخطوة الجاية العملية؟ وإيه المخاطر اللي لازم ينتبه لها؟') + '\n\nرد بمسودة قصيرة قابلة للاعتماد.';
    return ai.call({ scope: scope, system: ASSIST_SYSTEM, prompt: prompt, json: false, maxTokens: 700, temperature: 0.4 })
      .then(function (r) {
        if (!r.ok) return { ok: false, error: r.error, scope: scope, scopeLabel: ai.scopeLabel(scope) };
        return { ok: true, text: r.text, meta: { provider: r.provider, model: r.model, masked: r.masked }, scope: scope, scopeLabel: ai.scopeLabel(scope) };
      });
  };

  /* ---------- شاشة المفاتيح ---------- */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function keyStateChip(k) {
    if (!k.enabled) return '<span class="chip st-late">معطّل</span>';
    if (exhausted(k)) return '<span class="chip st-review">كوتة خلصت</span>';
    if (k.lastError && k.lastError.kind === 'auth') return '<span class="chip st-late">مرفوض</span>';
    return '<span class="chip st-done">شغال</span>';
  }
  ai.settingsSection = function () {
    var keys = ai.list();
    var html = '<div class="card" id="aiKeysCard"><h3>مفاتيح الذكاء الاصطناعي</h3>' +
      (keyStore.mode === 'server'
        ? '<div class="ai-note ok"><strong>الوضع: سحابي.</strong> المفاتيح متخزنة على السيرفر (Cloud Functions + Firestore) ومابتتوصلش المتصفح خالص؛ النداءات كلها بتمر على السيرفر، والشاشة دي بتعرض ميتاداتا وآخر 4 حروف بس.</div>'
        : '') +
      '<div class="ai-note"><strong>النسخة الحالية: محلية.</strong> المفاتيح بتتخزن على الجهاز ده بس، والتخزين كله معزول في دالة واحدة (keyStore) عشان يتبدل بتخزين على سيرفر في النسخة السحابية الجاية — من غير ما يتغير باقي التطبيق.</div>' +
      '<div class="ai-warn"><strong>اقرا ده قبل ما تحط أي مفتاح:</strong> المفاتيح بتتخزن في المتصفح على الجهاز ده بس، ' +
      'والقناع اللي بتشوفه في الجدول عرض مش تشفير — أي حد يفتح الجهاز ده ويستخدم التطبيق يقدر يوصلها. ' +
      'الحل النهائي إن المفاتيح تتحفظ على سيرفر والمتصفح يبعت الطلب للسيرفر، وده لسه مش معمول. ' +
      'حط مفاتيح مخصصة للاستخدام ده بس، وبصلاحيات أقل ما يمكن.</div>';

    if (!keys.length) {
      html += '<div class="empty">مفيش مفاتيح مسجلة. من غير مفتاح كل حاجة في التطبيق شغالة، والمدير العام بيرجع لمحرك القواعد المحلي.</div>';
    } else {
      html += '<div class="table-scroll"><table class="plain ai-keys-table"><thead><tr>' +
        '<th>الاسم</th><th class="c-prov">المزوّد</th><th class="c-model">الموديل</th><th>النطاق</th><th>الحالة</th><th>آخر 4</th>' +
        '<th class="c-req">الطلبات</th><th class="c-used">آخر استخدام</th><th class="c-err">آخر خطأ</th><th class="c-quota">كوتة لحد</th><th>إجراءات</th></tr></thead><tbody>';
      keys.forEach(function (k) {
        var err = k.lastError ? (k.lastError.message || '') : '';
        html += '<tr>' +
          '<td><strong>' + esc(k.label) + '</strong></td>' +
          '<td class="c-prov">' + esc((PROVIDERS[k.provider] || {}).label || k.provider) + '</td>' +
          '<td class="c-model" dir="ltr" style="text-align:right">' + esc(k.model) + '</td>' +
          '<td>' + esc(ai.scopeLabel(k.scope)) + '</td>' +
          '<td>' + keyStateChip(k) + '</td>' +
          '<td dir="ltr" style="text-align:right">' + esc(mask('xxxx' + k.last4)) + '</td>' +
          '<td class="c-req">' + (k.requests || 0) + '</td>' +
          '<td class="c-used">' + esc(when(k.lastUsedAt)) + '</td>' +
          '<td class="c-err ai-err">' + (err ? esc(err) : '—') + '</td>' +
          '<td class="c-quota">' + (exhausted(k) ? esc(when(k.exhaustedUntil)) : '—') + '</td>' +
          '<td><div class="inline-actions">' +
          '<button type="button" class="btn btn-sm" data-action="ai-key-toggle" data-id="' + k.id + '">' + (k.enabled ? 'تعطيل' : 'تفعيل') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="ai-key-test" data-id="' + k.id + '">اختبار</button>' +
          (exhausted(k) ? '<button type="button" class="btn btn-sm" data-action="ai-key-clear" data-id="' + k.id + '">مسح التهدئة</button>' : '') +
          '<button type="button" class="btn btn-sm btn-danger" data-action="ai-key-del" data-id="' + k.id + '">حذف</button>' +
          '</div></td></tr>';
      });
      html += '</tbody></table></div>';
      html += '<div class="help">كل مفتاح بيتحسب له عدد الطلبات. لو فيه أكتر من مفتاح في نفس النطاق، الطلب بيروح للأقل استخدامًا (توزيع بالتوالي). الطلب ما بينتقلش لنطاق تاني أبدًا.</div>';
    }

    html += '<div class="section-title">إضافة مفتاح</div>' +
      '<form data-form="ai-key" id="aiKeyForm">' +
      '<div class="field-row">' +
      '<div class="field"><label>اسم المفتاح (ليبل)</label><input type="text" name="label" placeholder="مثال: جيميني — قسم الجودة" required></div>' +
      '<div class="field"><label>المزوّد</label><select name="provider" data-change="ai-provider">' +
      Object.keys(PROVIDERS).map(function (p) {
        return '<option value="' + p + '">' + esc(PROVIDERS[p].label) + '</option>';
      }).join('') + '</select></div>' +
      '</div>' +
      '<div class="field-row">' +
      '<div class="field"><label>الموديل</label><input type="text" name="model" list="aiModels" placeholder="gemini-2.0-flash" required>' +
      '<div class="help">اكتب اسم الموديل زي ما هو عند المزوّد بالظبط.</div></div>' +
      '<div class="field"><label>النطاق</label><select name="scope">' +
      ai.scopes().map(function (s) { return '<option value="' + esc(s.value) + '">' + esc(s.label) + '</option>'; }).join('') +
      '</select><div class="help">مفتاح القسم بيتستخدم لطلبات القسم ومساعد أعضائه بس. المدير العام ليه نطاقه لوحده.</div></div>' +
      '</div>' +
      '<div class="field"><label>المفتاح</label><input type="password" name="key" placeholder="الصق المفتاح هنا" autocomplete="off" spellcheck="false" required>' +
      '<div class="help">المفتاح بيتقنّع بعد الحفظ ومش بيتطبع في أي سجل أو رسالة خطأ.</div></div>' +
      '<datalist id="aiModels">' + Object.keys(PROVIDERS).map(function (p) {
        return PROVIDERS[p].models.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('');
      }).join('') + '</datalist>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">حفظ المفتاح</button></div>' +
      '</form></div>';
    return html;
  };

  /* ---------- مسودة المساعد داخل الدرج ---------- */
  function boxEl() {
    var body = document.getElementById('drawerBody');
    if (!body) return null;
    var b = document.getElementById('aiBox');
    if (!b) {
      b = document.createElement('div');
      b.id = 'aiBox';
      b.className = 'ai-box';
      body.appendChild(b);
    }
    return b;
  }
  function renderAskStart(kind, id) {
    var b = boxEl();
    if (!b) return;
    var label = kind === 'person' ? 'العضو' : 'المهمة';
    b.innerHTML = '<div class="ai-box-head"><strong>مساعد القسم</strong><span class="chip">مسودة</span></div>' +
      '<div class="field"><label>سؤالك للمساعد (اختياري)</label>' +
      '<input type="text" id="aiQ" placeholder="مثال: إيه الخطوة الجاية؟ إيه المخاطر؟"></div>' +
      '<div class="inline-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="ai-ask-send" data-kind="' + kind + '" data-id="' + id + '">ابعت للمساعد</button>' +
      '<button type="button" class="btn btn-sm" data-action="ai-box-close">إلغاء</button>' +
      '</div><div class="help">السياق اللي هيتبعت: ' + label + ' وقسمه ومهامه المفتوحة. الطلب بيروح لمفتاح نفس القسم بس.</div>';
  }
  function renderAskLoading(kind, id) {
    var b = boxEl();
    if (!b) return;
    b.innerHTML = '<div class="ai-box-head"><strong>مساعد القسم</strong><span class="chip">بيبعت…</span></div>' +
      '<div class="sub">مستني رد الموديل. لو المفتاح مش موجود أو خلص، هتلاقي رسالة واضحة هنا.</div>';
  }
  function renderAskResult(kind, id, r, question) {
    var b = boxEl();
    if (!b) return;
    ai.draft = { kind: kind, id: id, at: nowISO(), text: r.ok ? r.text : '', question: question, meta: r.ok ? r.meta : null, scopeLabel: r.scopeLabel || ai.scopeLabel(r.scope) };
    var head = '<div class="ai-box-head"><strong>مساعد ' + esc(r.scopeLabel || '') + '</strong>' +
      (r.ok ? '<span class="chip st-review">مسودة — محتاجة موافقتك</span>' : '<span class="chip st-late">فشل</span>') + '</div>';
    if (!r.ok) {
      b.innerHTML = head + '<div class="ai-warn">' + esc(r.error && r.error.message || 'حصل خطأ غير متوقع.') + '</div>' +
        '<div class="inline-actions"><button type="button" class="btn btn-sm" data-action="ai-box-close">إغلاق</button></div>';
      return;
    }
    b.innerHTML = head +
      '<div class="ai-text">' + esc(r.text).replace(/\n/g, '<br>') + '</div>' +
      '<div class="help">الموديل: ' + esc(r.meta.provider) + ' / ' + esc(r.meta.model) + ' · مفتاح ' + esc(r.meta.masked) +
      ' · ' + esc(when(ai.draft.at)) + '. المسودة دي مش هتتحفظ ولا هتتنفذ غير لما تعتمدها.</div>' +
      '<div class="inline-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="ai-approve" data-kind="' + kind + '" data-id="' + id + '">اعتمدها كملاحظة</button>' +
      '<button type="button" class="btn btn-sm" data-action="ai-box-close">تجاهل</button>' +
      '</div>';
  }
  ai.notesHtml = function (kind, id) {
    var notes = (QM.store.state.notes || []).filter(function (n) { return n.kind === kind && n.targetId === id; });
    if (!notes.length) return '';
    var html = '<div class="section-title">ملاحظات معتمدة من المساعد (' + notes.length + ')</div><div class="timeline">';
    notes.slice().reverse().forEach(function (n) {
      html += '<div class="ev"><div>' + esc(n.text).replace(/\n/g, '<br>') + '</div>' +
        '<span>' + esc(when(n.at)) + ' · اعتماد: ' + esc(n.approvedBy || 'المالك') + '</span></div>';
    });
    html += '</div>';
    return html;
  };

  /* ---------- الأحداث ---------- */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.getAttribute('data-form') !== 'ai-key') return;
    e.preventDefault();
    var fd = new FormData(f);
    var res = ai.add({
      label: fd.get('label'), provider: fd.get('provider'),
      model: fd.get('model'), scope: fd.get('scope'), key: fd.get('key')
    });
    Promise.resolve(res).then(function (r) {
      if (!r || !r.ok) { QM.ui.helpers.toast((r && r.error) || 'فشل حفظ المفتاح'); return; }
      f.reset();
      QM.store.log('اتضاف مفتاح ذكاء اصطناعي جديد');
      QM.ui.renderView();
      QM.ui.helpers.toast('المفتاح اتحفظ (مقنّع في العرض)');
    });
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.getAttribute('data-change') !== 'ai-provider') return;
    var form = el.closest('form');
    if (!form) return;
    var inp = form.querySelector('[name="model"]');
    var list = PROVIDERS[el.value];
    if (inp && list) inp.placeholder = list.models[0];
  });

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action'), id = el.getAttribute('data-id'), kind = el.getAttribute('data-kind');

    if (a === 'ai-key-toggle') {
      var k = ai.byId(id);
      if (!k) return;
      var wasOn = k.enabled;
      Promise.resolve(ai.setEnabled(id, !wasOn)).then(function () {
        QM.ui.renderView();
        QM.ui.helpers.toast(wasOn ? 'المفتاح اتعطّل' : 'المفتاح اتفعّل');
      });
      return;
    }
    if (a === 'ai-key-del') {
      var k2 = ai.byId(id);
      if (!k2) return;
      if (!global.confirm('تحذف المفتاح «' + k2.label + '»؟ الخطوة دي مش بترجع.')) return;
      Promise.resolve(ai.remove(id)).then(function () {
        QM.store.log('اتحذف مفتاح ذكاء اصطناعي: ' + k2.label);
        QM.ui.renderView();
        QM.ui.helpers.toast('المفتاح اتحذف');
      });
      return;
    }
    if (a === 'ai-key-clear') {
      Promise.resolve(ai.clearQuota(id)).then(function () {
        QM.ui.renderView();
        QM.ui.helpers.toast('التهدئة اتمسحت — المفتاح رجع متاح');
      });
      return;
    }
    if (a === 'ai-key-test') {
      var k3 = ai.byId(id);
      if (!k3) return;
      QM.ui.helpers.toast('بيبعت طلب تجربة صغير…');
      ai.call({ scope: k3.scope, system: 'رد بكلمة واحدة: تمام', prompt: 'اختبار اتصال', json: false, maxTokens: 16 })
        .then(function (r) {
          if (r.ok) QM.ui.helpers.toast('المفتاح شغال: ' + r.provider + ' / ' + r.model);
          else QM.ui.helpers.toast('فشل: ' + (r.error && r.error.message || 'خطأ غير معروف'));
          QM.ui.renderView();
        });
      return;
    }
    if (a === 'ask-ai') { renderAskStart(kind, id); return; }
    if (a === 'ai-box-close') {
      var b = document.getElementById('aiBox');
      if (b) b.remove();
      ai.draft = null;
      return;
    }
    if (a === 'ai-ask-send') {
      var q = (document.getElementById('aiQ') || {}).value || '';
      renderAskLoading(kind, id);
      ai.askFor(kind, id, q.trim()).then(function (r) { renderAskResult(kind, id, r, q.trim()); });
      return;
    }
    if (a === 'ai-approve') {
      if (!ai.draft || !ai.draft.text) { QM.ui.helpers.toast('مفيش مسودة لاعتمادها'); return; }
      var store = QM.store;
      store.state.notes = store.state.notes || [];
      store.state.notes.push({
        id: 'n-' + Date.now().toString(36), kind: kind, targetId: id, text: ai.draft.text,
        at: ai.draft.at, approvedBy: (QM.ui.role === 'owner' ? 'المالك' : 'مستخدم'),
        meta: ai.draft.meta, scopeLabel: ai.draft.scopeLabel, question: ai.draft.question
      });
      store.log('اعتماد مسودة مساعد القسم على ' + (kind === 'person' ? 'عضو' : 'مهمة'));
      store.save();
      var bb = document.getElementById('aiBox');
      if (bb) {
        bb.innerHTML = '<div class="ai-box-head"><strong>مساعد القسم</strong><span class="chip st-done">اتعتمدت</span></div>' +
          '<div class="sub">المسودة اتضافت كملاحظة معتمدة على ' + (kind === 'person' ? 'بطاقة العضو' : 'المهمة') + '، ومحدش اتنفذ تلقائي.</div>';
      }
      ai.draft = null;
      QM.ui.helpers.toast('اتعتمدت كملاحظة');
      if (kind === 'person' && QM.ui.openPerson) QM.ui.openPerson(id);
      else if (kind === 'task' && QM.ui.openTask) QM.ui.openTask(id);
      return;
    }
  });

  ai.keyStore = keyStore;
  ai.mask = mask;
  ai.when = when;
  QM.ai = ai;
})(window);

export const ai = window.QM.ai;

