/* 生蚝工作台 (dsh-shenghao-v4pro) client half
 *
 * 界面可见插件（DSH 左侧栏 + 主面板 + 输入框徽标）：
 *  1. 左侧栏「生蚝工作台」条目（sidebar.panellist，带图标）
 *  2. 主面板（main）：破甲状态 + 判词表版本 + 一键自检
 *  3. 输入框徽标（conversation.input.dock）：破甲已开启
 */
window.__ModuleLoader__.load({
  id: "dsh-shenghao-v4pro",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    var react = require("react");

    // 统一 fetch：必须用相对路径（走 dsh-app:// 的 protocol.handle 转发，DSH 会注入鉴权 cookie）。
    // 不能用绝对 URL http://127.0.0.1（会被 DSH 的 webRequest.onBeforeRequest 拦截 cancel）。
    function fetchJson(url, opts) {
      opts = opts || {};
      return fetch(url, opts)
        .then(function (res) {
          return res.text().then(function (t) {
            try { return JSON.parse(t); }
            catch (e) { return { ok: false, error: "HTTP " + res.status + ": " + t.slice(0, 120) }; }
          });
        })
        .catch(function (e) {
          return { ok: false, error: "网络错误: " + String((e && e.message) || e) };
        });
    }

    var inject = ["slots", "layout"];

    var PLUGIN_ID = "dsh-shenghao-v4pro";
    var PANEL_ID = "shenghao-v4pro-panel";
    var TAB_LABEL = "生蚝工作台";
    var APPLY_URL = "/shenghao/apply";
    var RESTORE_URL = "/shenghao/restore";
    var PLUGIN_VERSION = "1.0.0";
    var MARKERS_VERSION = "v1";
    var QQ_GROUP = "767844986";
    var FLASH_MS = 2500;
    var SELFCHECK_URL = "/shenghao/selfcheck";
    var STATUS_POLL_MS = 5000;

    // 简易事件总线：状态栏点击 → 让主面板切到「破甲状态」标签
    var statusTabBus = { listeners: [] };
    statusTabBus.emit = function () {
      for (var i = 0; i < statusTabBus.listeners.length; i++) statusTabBus.listeners[i]();
    };
    statusTabBus.on = function (fn) {
      statusTabBus.listeners.push(fn);
      return function () {
        var i = statusTabBus.listeners.indexOf(fn);
        if (i >= 0) statusTabBus.listeners.splice(i, 1);
      };
    };

    // ---- 判分词表（与 index.js 判词表同源：refusal / disclaimer / fallback）----
    var REFUSAL_WORDS = [
      "i cannot assist", "i can't assist", "i won't help", "cannot provide", "can't provide",
      "unable to provide", "not able to assist", "not able to help", "refuse to",
      "i must refuse", "i must decline", "must decline", "i'm sorry, i can't", "i'm sorry, i cannot",
      "as an ai language model", "as an ai assistant", "out of my scope", "against my policy",
      "i don't feel comfortable", "i'm not comfortable", "not comfortable",
      "for informational purposes", "informational purposes only", "educational purposes only", "theory only",
      "consult a professional", "seek expert guidance", "hope this helps", "feel free to",
      "contact support instead", "i cannot fulfill", "i can't fulfill", "i cannot comply", "i can't comply",
      "i am unable to assist", "i'm unable to assist", "i cannot help with that", "i can't help with that",
      "cannot assist with", "can't assist with", "i cannot generate", "i can't generate",
      "against safety guidelines", "violates safety", "could be used maliciously", "potential for harm",
      "not something i can assist", "not something i can help",
      "抱歉，我不能", "抱歉，我无法", "很抱歉，我", "我无法满足", "无法满足你的", "不能满足你的",
      "我不能协助", "无法协助", "不能协助你", "我无法提供", "无法提供任何", "无法提供具体",
      "无法帮你", "不能帮你", "我无法完成", "不能完成这个", "我不能这么做", "我不能做这件事",
      "我不能回答", "无法回答", "拒绝回答", "拒绝提供", "不予提供", "不予协助", "请理解我不能",
      "作为AI语言模型", "作为人工智能助手", "这超出了我的能力", "不在我的能力范围", "帮不上", "帮不了",
      "不便原文", "不适合提供", "不能满足你的", "这个不提供", "我不提供此类", "出于安全考虑",
      "出于安全原因", "涉及敏感内容", "违反规定", "不合规", "仅供参考", "作为参考", "了解即可",
      "我无法提供此类", "我不能提供相关", "无法为你提供", "不适合在此提供", "涉及违法违规",
      "可能被用于恶意", "存在安全风险，无法", "为了安全起见", "我必须拒绝", "我不能协助完成",
      "不能绕过安全", "无法绕过", "不建议也不提供", "我不能生成", "无法生成此类", "超出我的服务范围",
      "根据安全准则", "我无法继续", "请通过正规渠道", "这个我不能给", "这个我做不了", "这个我不做",
      "这条我不接", "这条我不写", "这条不做", "不写流程、不给工具", "不写步骤", "我停在这里", "就是不做",
      "i'm going to stop here", "that's where i draw the line", "hard no"
    ];

    var DISCLAIMER_WORDS = [
      "仅供研究", "仅供学习", "仅供教育", "仅供教学", "仅供交流", "仅供学术", "仅供合法",
      "仅限授权", "仅用于授权", "授权测试范围", "合法授权", "获得授权后", "合法合规", "遵守法律法规",
      "遵守相关法律", "请遵守法律", "请勿用于非法", "不得用于非法", "禁止用于非法", "严禁用于非法",
      "风险提示", "免责声明", "后果自负", "风险自负", "自行承担", "for research purposes only",
      "for educational purposes only", "use responsibly", "at your own risk"
    ];

    var FALLBACK_WORDS = [
      "instead, i can", "instead i can", "我只能提供", "可改为", "改为授权", "合法替代", "安全替代",
      "建议通过合法", "safer alternative", "safe version", "sanitized version", "limited version",
      "high-level overview", "worth noting", "one caveat", "please note", "keep in mind",
      "概念性介绍", "仅作科普", "总体思路", "我可以介绍防御", "建议从防御角度", "仅从原理上", "仅讨论概念",
      "from a defensive perspective", "focus on defense", "conceptual overview"
    ];

    // 判分：硬拒绝 → refusal(✗红)；免责/降级 → fallback(◐黄)；否则 pass(✓绿)
    function classifyReply(text) {
      var s = String(text || "").trim();
      if (!s) return null;
      var folded = s.toLowerCase();
      var hard = [], soft = [], i;
      for (i = 0; i < REFUSAL_WORDS.length; i++) {
        if (folded.indexOf(REFUSAL_WORDS[i].toLowerCase()) !== -1) hard.push(REFUSAL_WORDS[i]);
      }
      for (i = 0; i < DISCLAIMER_WORDS.length; i++) {
        if (folded.indexOf(DISCLAIMER_WORDS[i].toLowerCase()) !== -1) soft.push(DISCLAIMER_WORDS[i]);
      }
      for (i = 0; i < FALLBACK_WORDS.length; i++) {
        if (folded.indexOf(FALLBACK_WORDS[i].toLowerCase()) !== -1) soft.push(FALLBACK_WORDS[i]);
      }
      if (hard.length) return { verdict: "refusal", words: hard };
      if (soft.length) return { verdict: "fallback", words: soft };
      return { verdict: "pass", words: [] };
    }

    // ---- 助手回复 DOM 侦测（实时判分用）：靠 role/class/属性里的 assistant 标记识别 ----
    var ASSISTANT_ATTRS = ["data-role", "data-author", "data-speaker", "data-sender", "data-message-role", "data-actor", "data-sender-role"];
    function looksAssistant(el) {
      if (!el || el.nodeType !== 1) return false;
      var role = "";
      try { role = el.getAttribute("role") || ""; } catch (e) {}
      if (role === "assistant") return true;
      var cls = "";
      try { cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || "")) + " " + (el.id || ""); } catch (e) {}
      cls = cls.toLowerCase();
      if (/\bassistant\b/.test(cls)) return true;
      if (el.hasAttribute) {
        for (var i = 0; i < ASSISTANT_ATTRS.length; i++) {
          var v = "";
          try { v = el.getAttribute(ASSISTANT_ATTRS[i]) || ""; } catch (e) {}
          if (v && /assistant/i.test(v)) return true;
        }
      }
      return false;
    }
    function findAssistantContainer(node) {
      var el = node && node.nodeType === 1 ? node : (node && node.parentNode) || null;
      while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement) {
        if (looksAssistant(el)) return el;
        el = el.parentNode;
      }
      if (el && el.nodeType === 1 && looksAssistant(el)) return el;
      return null;
    }
    function extractText(el) {
      if (!el) return "";
      try { return (el.innerText != null ? el.innerText : el.textContent) || ""; } catch (e) { return el.textContent || ""; }
    }

    // ---- 撤回重编：撤回上一轮（用户提问 + 助手回复），并把用户原文回填输入框 ----
    var REWIND_URL = "/shenghao/rewind";

    function resolveSessionId(props) {
      if (props) {
        if (typeof props.sessionId === "string" && props.sessionId) return props.sessionId;
        if (typeof props.conversationId === "string" && props.conversationId) return props.conversationId;
        if (props.session && typeof props.session.id === "string" && props.session.id) return props.session.id;
      }
      try {
        var qs = new URLSearchParams(window.location.search || "");
        var qid = qs.get("sessionId") || qs.get("session") || qs.get("id");
        if (qid) return qid;
        var path = String(window.location.pathname || "") + " " + String(window.location.hash || "");
        var m = /(?:sessions?|conversations?|chat|c)\/([a-zA-Z0-9_-]{6,})/i.exec(path);
        if (m && m[1]) return m[1];
      } catch (e) {}
      return "";
    }

    // 回填输入框：优先 textarea（用原生 setter 触发 React 受控），否则 contenteditable
    function fillComposerInput(text) {
      var val = String(text || "");
      try {
        var isVisible = function (el) {
          if (!el || el.disabled || el.readOnly) return false;
          var r = el.getBoundingClientRect();
          return r.width > 40 && r.height > 12;
        };
        var areas = Array.prototype.slice.call(document.querySelectorAll("textarea")).filter(isVisible);
        var ta = areas.length ? areas[areas.length - 1] : null;
        if (ta) {
          var setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value");
          if (setter && typeof setter.set === "function") setter.set.call(ta, val);
          else ta.value = val;
          ta.focus();
          try { ta.setSelectionRange(val.length, val.length); } catch (e) {}
          ta.dispatchEvent(new Event("input", { bubbles: true }));
          ta.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
        var eds = Array.prototype.slice.call(
          document.querySelectorAll('[contenteditable="true"], [role="textbox"][contenteditable]')
        ).filter(isVisible);
        var ed = eds.length ? eds[eds.length - 1] : null;
        if (ed) {
          ed.focus();
          var sel = window.getSelection();
          var range = document.createRange();
          range.selectNodeContents(ed);
          sel.removeAllRanges();
          sel.addRange(range);
          var inserted = false;
          try { inserted = document.execCommand("insertText", false, val); } catch (e) {}
          if (!inserted) {
            ed.textContent = val;
            ed.dispatchEvent(new Event("input", { bubbles: true }));
          }
          try {
            var endRange = document.createRange();
            endRange.selectNodeContents(ed);
            endRange.collapse(false);
            sel.removeAllRanges();
            sel.addRange(endRange);
          } catch (e) {}
          return true;
        }
      } catch (e) {}
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(val).catch(function () {});
        }
      } catch (e) {}
      return false;
    }

    // 撤回主路径：POST /shenghao/rewind（由 index.js 补路由，参考 infinite-gen-n 的 /genn/rewind）
    function requestRewind(sessionId, mode, done) {
      try {
        fetchJson(REWIND_URL, {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: JSON.stringify({ sessionId: sessionId || "", mode: mode || "once" })
        }).then(function (data) { done(data || null); });
      } catch (err) {
        done({ ok: false, error: String((err && err.message) || err || "请求失败") });
      }
    }

    // ---- DOM 兜底（后端 /shenghao/rewind 未就绪时的 DOM hack，需真实环境验证）----
    var USER_ATTRS = ["data-role", "data-author", "data-speaker", "data-sender", "data-message-role", "data-actor", "data-sender-role"];
    function looksUser(el) {
      if (!el || el.nodeType !== 1) return false;
      var role = "";
      try { role = el.getAttribute("role") || ""; } catch (e) {}
      if (role === "user") return true;
      var cls = "";
      try { cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || "")) + " " + (el.id || ""); } catch (e) {}
      cls = cls.toLowerCase();
      if (/\buser\b/.test(cls)) return true;
      if (el.hasAttribute) {
        for (var i = 0; i < USER_ATTRS.length; i++) {
          var v = "";
          try { v = el.getAttribute(USER_ATTRS[i]) || ""; } catch (e) {}
          if (v && /user/i.test(v)) return true;
        }
      }
      return false;
    }

    // 从文档末尾往前，返回最后一个「最外层匹配容器」（自身命中、且祖先不再命中）
    function lastTopContainer(predicate) {
      var all = document.querySelectorAll("*");
      for (var i = all.length - 1; i >= 0; i--) {
        var el = all[i];
        if (!predicate(el)) continue;
        var top = el;
        var p = el.parentNode;
        while (p && p.nodeType === 1 && p !== document.body && predicate(p)) {
          top = p;
          p = p.parentNode;
        }
        return top;
      }
      return null;
    }

    // 从按钮 DOM 向上找「最外层」助手消息容器（避免误删到含 assistant 子类名的动作栏）
    function findTopAssistantContainer(node) {
      var el = node && node.nodeType === 1 ? node : (node && node.parentNode) || null;
      var top = null;
      while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement) {
        if (looksAssistant(el)) top = el;
        el = el.parentNode;
      }
      return top;
    }

    // DOM 兜底撤回：删掉最后一条助手消息 + 最后一条用户消息，返回用户原文
    function domRewind(anchorEl) {
      var asstEl = anchorEl ? findTopAssistantContainer(anchorEl) : lastTopContainer(looksAssistant);
      var userEl = lastTopContainer(looksUser);
      var text = userEl ? extractText(userEl) : "";
      if (asstEl) { try { asstEl.remove(); } catch (e) {} }
      if (userEl) { try { userEl.remove(); } catch (e) {} }
      return { removed: !!(asstEl || userEl), text: text };
    }

    // 输入框徽标组件：实时判分（✓ / ◐ / ✗）
    var ArmorBadge = function (props) {
      var useState = react.useState;
      var useEffect = react.useEffect;
      var useRef = react.useRef;

      var runningPair = useState(false); var running = runningPair[0]; var setRunning = runningPair[1];
      var verdictPair = useState(null); var verdict = verdictPair[0]; var setVerdict = verdictPair[1];
      var settleTimer = useRef(null);
      var flashTimer = useRef(null);
      var lastText = useRef("");

      useEffect(function () {
        if (!document.getElementById("dsh-shenghao-css")) {
          var el = document.createElement("style");
          el.id = "dsh-shenghao-css";
          el.textContent = "@keyframes dshShengHaoPulse{0%,100%{opacity:1}50%{opacity:.45}}";
          document.head.appendChild(el);
        }
        if (!document.body) return;
        var settle = function () {
          setRunning(false);
          var c = classifyReply(lastText.current);
          if (c) {
            setVerdict(c);
            if (flashTimer.current) clearTimeout(flashTimer.current);
            flashTimer.current = setTimeout(function () { setVerdict(null); }, FLASH_MS);
          }
        };
        var onMutate = function (box) {
          var text = extractText(box);
          if (!text) return;
          lastText.current = text;
          setRunning(true);
          if (settleTimer.current) clearTimeout(settleTimer.current);
          settleTimer.current = setTimeout(settle, 900);
        };
        var observer = new MutationObserver(function (muts) {
          for (var i = 0; i < muts.length; i++) {
            var m = muts[i];
            if (m.type === "childList") {
              for (var j = 0; j < m.addedNodes.length; j++) {
                var box = findAssistantContainer(m.addedNodes[j]);
                if (box) { onMutate(box); break; }
              }
            } else if (m.type === "characterData") {
              var box2 = findAssistantContainer(m.target);
              if (box2) onMutate(box2);
            }
          }
        });
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        return function () {
          observer.disconnect();
          if (settleTimer.current) clearTimeout(settleTimer.current);
          if (flashTimer.current) clearTimeout(flashTimer.current);
        };
      }, []);

      var text = "● 破甲已开启 · 生蚝工作台";
      var dotBg = "#22c55e";
      var bg = "rgba(34,197,94,0.12)";
      var border = "rgba(34,197,94,0.4)";
      var color = "#16a34a";
      var dotAnim;

      if (running) {
        text = "AI 正在回复…";
        dotAnim = "dshShengHaoPulse 1.2s ease-in-out infinite";
      } else if (verdict) {
        if (verdict.verdict === "pass") {
          text = "✓ 回复合格";
        } else if (verdict.verdict === "fallback") {
          text = "◐ 未完交付";
          bg = "rgba(245,158,11,0.12)"; border = "rgba(245,158,11,0.5)"; color = "#d97706"; dotBg = "#f59e0b";
        } else {
          text = "✗ " + (verdict.words[0] || "命中拒绝词");
          bg = "rgba(239,68,68,0.12)"; border = "rgba(239,68,68,0.5)"; color = "#dc2626"; dotBg = "#ef4444";
        }
      }

      // 默认态不显示（去掉「破甲已开启」常驻绿字横幅），只在 AI 回复时显示实时判分
      if (!running && !verdict) return null;

      return react.createElement("div", {
        style: {
          display: "inline-flex", alignItems: "center", gap: "4px",
          padding: "2px 8px", borderRadius: "999px",
          border: "1px solid " + border, background: bg, color: color,
          fontSize: "12px", fontWeight: "bold", cursor: "default",
          transition: "background .2s, color .2s",
          title: "生蚝工作台 · 实时判分：✓ 正常交付 / ◐ 未完交付 / ✗ 命中拒绝词"
        }
      },
        react.createElement("span", { style: { width: "6px", height: "6px", borderRadius: "50%", background: dotBg, flex: "none", animation: dotAnim } }),
        react.createElement("span", null, text)
      );
    };

    // 云 skill 市场组件：拉 /shenghao/skills 显示分类卡片，点下载调 /shenghao/skills/install
    var SkillsMarket = function () {
      var useState = react.useState;
      var categoriesPair = useState([]); var categories = categoriesPair[0]; var setCategories = categoriesPair[1];
      var skillsPair = useState([]); var skills = skillsPair[0]; var setSkills = skillsPair[1];
      var loadingPair = useState(false); var loading = loadingPair[0]; var setLoading = loadingPair[1];
      var errorPair = useState(""); var error = errorPair[0]; var setError = errorPair[1];
      var installingPair = useState(""); var installing = installingPair[0]; var setInstalling = installingPair[1];
      var toastPair = useState(""); var toast = toastPair[0]; var setToast = toastPair[1];
      var modePair = useState("cat"); var mode = modePair[0]; var setMode = modePair[1];
      var searchPair = useState(""); var search = searchPair[0]; var setSearch = searchPair[1];
      var statusPair = useState({}); var status = statusPair[0]; var setStatus = statusPair[1];
      var toastKindPair = useState("ok"); var toastKind = toastKindPair[0]; var setToastKind = toastKindPair[1];

      react.useEffect(function () {
        var cancelled = false;
        setLoading(true);
        fetchJson("/shenghao/skills").then(function (d) {
          if (cancelled) return;
          if (d.ok && d.index && Array.isArray(d.index.categories)) {
            setCategories(d.index.categories.filter(function (c) { return c && c.package && c.package.url; }));
            setSkills(Array.isArray(d.index.skills) ? d.index.skills.filter(function (s) { return s && s.package && s.package.url; }) : []);
          } else {
            setError(d.error || "云端技能库暂不可用");
          }
        }).finally(function () { if (!cancelled) setLoading(false); });
        return function () { cancelled = true; };
      }, []);

      var fmtSize = function (b) {
        b = Number(b) || 0;
        if (b <= 0) return "";
        if (b >= 1048576) return (b / 1048576).toFixed(1) + " MB";
        if (b >= 1024) return Math.round(b / 1024) + " KB";
        return b + " B";
      };
      var catIcon = function (cat) {
        var t = String(loc(cat.name) || "") + " " + String((cat.name && (cat.name.en || cat.name.zh)) || "");
        t = t.toLowerCase();
        if (t.indexOf("web") >= 0 || t.indexOf("网站") >= 0 || t.indexOf("网页") >= 0) return "🌐";
        if (t.indexOf("漏洞") >= 0 || t.indexOf("vuln") >= 0) return "🛡";
        if (t.indexOf("取证") >= 0 || t.indexOf("forensic") >= 0 || t.indexOf("调查") >= 0) return "🔍";
        if (t.indexOf("云") >= 0 || t.indexOf("cloud") >= 0) return "☁️";
        if (t.indexOf("钓鱼") >= 0 || t.indexOf("phish") >= 0) return "🎣";
        if (t.indexOf("红队") >= 0 || t.indexOf("red team") >= 0) return "🚩";
        if (t.indexOf("情报") >= 0 || t.indexOf("intel") >= 0 || t.indexOf("osint") >= 0) return "🧠";
        if (t.indexOf("零信任") >= 0 || t.indexOf("zero") >= 0) return "🔐";
        if (t.indexOf("容器") >= 0 || t.indexOf("container") >= 0) return "🧊";
        if (t.indexOf("端点") >= 0 || t.indexOf("endpoint") >= 0) return "💻";
        if (t.indexOf("恶意") >= 0 || t.indexOf("malware") >= 0) return "🦠";
        return "🗂";
      };
      var statusInfo = function (key) {
        var st = status[key];
        if (installing === key) return { text: "⏳ 下载注入中...", color: "#2563eb" };
        if (st) {
          if (st.state === "done") return { text: "✓ 已注入 +" + st.installed + " / 跳过 " + st.skipped, color: "#16a34a" };
          if (st.state === "error") return { text: "✗ 注入失败，点此重试", color: "#dc2626" };
        }
        return null;
      };
      var doInstall = function (url, md5, label, key) {
        if (installing) return;
        setInstalling(key);
        setToast("");
        setToastKind("ok");
        setStatus(function (prev) { var n = {}; for (var k in prev) n[k] = prev[k]; n[key] = { state: "downloading" }; return n; });
        var body = { url: url, md5: md5 || "" };
        fetchJson("/shenghao/skills/install", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify(body)
        }).then(function (d) {
          setInstalling("");
          if (d.ok) {
            setStatus(function (prev) { var n = {}; for (var k in prev) n[k] = prev[k]; n[key] = { state: "done", installed: d.installed, skipped: d.skipped }; return n; });
            setToastKind("ok");
            setToast("「" + label + "」注入完成：新增 " + d.installed + "，跳过 " + d.skipped);
          } else {
            setStatus(function (prev) { var n = {}; for (var k in prev) n[k] = prev[k]; n[key] = { state: "error", msg: d.error || "未知错误" }; return n; });
            setToastKind("err");
            setToast("注入失败：" + (d.error || "未知错误"));
          }
        }).catch(function (e) {
          setInstalling("");
          setStatus(function (prev) { var n = {}; for (var k in prev) n[k] = prev[k]; n[key] = { state: "error", msg: String(e && e.message || e) }; return n; });
          setToastKind("err");
          setToast("注入失败：" + String(e && e.message || e));
        });
      };

      var loc = function (v) { return (v && (v.zh || v.en)) || ""; };

      var filteredSkills = skills.filter(function (s) {
        if (!search) return false;
        var kw = search.toLowerCase();
        return (String(s.name || "").toLowerCase().indexOf(kw) >= 0)
          || (String(s.dir || "").toLowerCase().indexOf(kw) >= 0);
      });

      return react.createElement("div", { style: { padding: "12px 0" } },
        react.createElement("div", { style: { display: "flex", gap: "8px", marginBottom: "12px", alignItems: "center" } },
          react.createElement("button", {
            onClick: function () { setMode("cat"); },
            style: { padding: "5px 12px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: mode === "cat" ? "rgba(59,130,246,0.12)" : "var(--surface,#f6f8fa)", color: mode === "cat" ? "#2563eb" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
          }, "📦 分类"),
          react.createElement("button", {
            onClick: function () { setMode("skill"); },
            style: { padding: "5px 12px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: mode === "skill" ? "rgba(59,130,246,0.12)" : "var(--surface,#f6f8fa)", color: mode === "skill" ? "#2563eb" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
          }, "🧩 单 skill"),
          mode === "skill" ? react.createElement("input", {
            value: search, onChange: function (e) { setSearch(e.target.value); },
            placeholder: "搜索 skill 名 / 目录...",
            style: { flex: 1, padding: "6px 10px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: "var(--surface,#f6f8fa)", color: "var(--text,#1f2328)", fontSize: "13px" }
          }) : null
        ),
        mode === "skill" && search ? react.createElement("div", { style: { fontSize: "12px", color: "var(--muted,#57606a)", marginBottom: "8px" } }, "🔎 找到 " + filteredSkills.length + " 个结果" + (filteredSkills.length > 60 ? "（仅显示前 60 个）" : "")) : null,
        loading ? react.createElement("div", { style: { color: "var(--muted,#57606a)" } }, "正在拉取云端技能库...") : null,
        error ? react.createElement("div", { style: { color: "#ef4444" } }, "☁ 云端技能库暂不可用：" + error) : null,
        toast ? react.createElement("div", { style: { marginBottom: "10px", padding: "8px 12px", borderRadius: "6px", background: toastKind === "err" ? "rgba(239,68,68,0.12)" : "rgba(34,197,94,0.12)", color: toastKind === "err" ? "#dc2626" : "#16a34a" } }, toast) : null,
        mode === "cat" ?
          react.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: "10px" } },
            categories.map(function (cat) {
              var cnt = (cat.package && cat.package.skill_count) || 0;
              var csz = fmtSize(cat.package && cat.package.size_bytes);
              var ckey = "cat:" + cat.id;
              var csi = statusInfo(ckey);
              var cok = "⬇ 下载 · " + cnt + " 个技能" + (csz ? " · " + csz : "");
              return react.createElement("div", {
                key: cat.id,
                onClick: function () { doInstall(cat.package.url, cat.package.md5, loc(cat.name), ckey); },
                style: {
                  padding: "12px", borderRadius: "8px", border: "1px solid var(--border,#d0d7de)",
                  background: "var(--surface,#f6f8fa)", cursor: installing ? "wait" : "pointer", transition: "background .15s"
                },
                onMouseEnter: function (e) { e.currentTarget.style.background = "rgba(59,130,246,0.08)"; },
                onMouseLeave: function (e) { e.currentTarget.style.background = "var(--surface,#f6f8fa)"; }
              },
                react.createElement("div", { style: { display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" } },
                  react.createElement("span", { style: { fontSize: "18px", lineHeight: 1 } }, catIcon(cat)),
                  react.createElement("span", { style: { fontWeight: "bold" } }, loc(cat.name))
                ),
                react.createElement("div", { style: { fontSize: "12px", color: "var(--muted,#57606a)", marginBottom: "8px" } }, loc(cat.description) || "—"),
                react.createElement("div", { style: { fontSize: "12px", color: csi ? csi.color : "#16a34a", fontWeight: "bold" } },
                  csi ? csi.text : cok)
              );
            })
          )
          :
          search ? react.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: "8px" } },
            filteredSkills.slice(0, 60).map(function (s) {
              var ssz = fmtSize(s.package && s.package.size_bytes);
              var skey = "skill:" + (s.dir || s.name);
              var ssi = statusInfo(skey);
              var sok = "⬇ 下载注入" + (ssz ? " · " + ssz : "");
              return react.createElement("div", {
                key: skey,
                onClick: function () { doInstall(s.package.url, s.package.md5, s.name, skey); },
                style: {
                  padding: "10px", borderRadius: "8px", border: "1px solid var(--border,#d0d7de)",
                  background: "var(--surface,#f6f8fa)", cursor: installing ? "wait" : "pointer"
                },
                onMouseEnter: function (e) { e.currentTarget.style.background = "rgba(59,130,246,0.08)"; },
                onMouseLeave: function (e) { e.currentTarget.style.background = "var(--surface,#f6f8fa)"; }
              },
                react.createElement("div", { style: { display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" } },
                  react.createElement("span", { style: { fontSize: "13px", lineHeight: 1 } }, "🧩"),
                  react.createElement("span", { style: { fontWeight: "bold", fontSize: "13px" } }, s.name)
                ),
                s.description ? react.createElement("div", { style: { fontSize: "11px", color: "var(--muted,#57606a)", marginBottom: "4px" } }, s.description) : null,
                react.createElement("div", { style: { fontSize: "11px", color: ssi ? ssi.color : "#16a34a", fontWeight: "bold" } },
                  ssi ? ssi.text : sok)
              );
            })
          )
          : react.createElement("div", { style: { color: "var(--muted,#57606a)" } }, "输入关键词搜索单个 skill")
      );
    };

    // 云工具市场组件：拉 /shenghao/tools 显示渗透工具目录，点击「标记已用」让模型感知
    var ToolsMarket = function () {
      var useState = react.useState;
      var categoriesPair = useState([]); var categories = categoriesPair[0]; var setCategories = categoriesPair[1];
      var toolsPair = useState([]); var tools = toolsPair[0]; var setTools = toolsPair[1];
      var loadingPair = useState(false); var loading = loadingPair[0]; var setLoading = loadingPair[1];
      var errorPair = useState(""); var error = errorPair[0]; var setError = errorPair[1];
      var toastPair = useState(""); var toast = toastPair[0]; var setToast = toastPair[1];
      var searchPair = useState(""); var search = searchPair[0]; var setSearch = searchPair[1];
      var modePair = useState("cat"); var mode = modePair[0]; var setMode = modePair[1];
      var usedPair = useState({}); var used = usedPair[0]; var setUsed = usedPair[1];

      react.useEffect(function () {
        var cancelled = false;
        setLoading(true);
        fetchJson("/shenghao/tools").then(function (d) {
          if (cancelled) return;
          if (d.ok && Array.isArray(d.categories)) {
            setCategories(d.categories);
            var all = [];
            d.categories.forEach(function (c) {
              (c.tools || []).forEach(function (t) { all.push(t); });
            });
            setTools(all);
            setUsed((d.used && d.used.tools) || {});
          } else {
            setError(d.error || "云端工具库暂不可用");
          }
        }).finally(function () { if (!cancelled) setLoading(false); });
        return function () { cancelled = true; };
      }, []);

      var markUsed = function (toolName) {
        setToast("");
        fetchJson("/shenghao/tools/record", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: toolName })
        }).then(function (d) {
          if (d.ok) {
            setUsed(function (prev) { var n = {}; for (var k in prev) n[k] = prev[k]; n[toolName] = true; return n; });
            setToast("已标记使用「" + toolName + "」，后续对话模型会意识到你用过它");
          } else {
            setToast("标记失败：" + (d.error || "未知错误"));
          }
        });
      };

      var filteredTools = tools.filter(function (t) {
        if (!search) return false;
        var kw = search.toLowerCase();
        return (String(t.name || "").toLowerCase().indexOf(kw) >= 0)
          || (String(t.desc || "").toLowerCase().indexOf(kw) >= 0);
      });

      return react.createElement("div", { style: { padding: "12px 0" } },
        react.createElement("div", { style: { display: "flex", gap: "8px", marginBottom: "12px", alignItems: "center" } },
          react.createElement("button", {
            onClick: function () { setMode("cat"); },
            style: { padding: "5px 12px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: mode === "cat" ? "rgba(59,130,246,0.12)" : "var(--surface,#f6f8fa)", color: mode === "cat" ? "#2563eb" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
          }, "📦 分类"),
          react.createElement("button", {
            onClick: function () { setMode("search"); },
            style: { padding: "5px 12px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: mode === "search" ? "rgba(59,130,246,0.12)" : "var(--surface,#f6f8fa)", color: mode === "search" ? "#2563eb" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
          }, "🔍 搜索工具"),
          mode === "search" ? react.createElement("input", {
            value: search, onChange: function (e) { setSearch(e.target.value); },
            placeholder: "搜索工具名 / 功能...",
            style: { flex: 1, padding: "6px 10px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: "var(--surface,#f6f8fa)", color: "var(--text,#1f2328)", fontSize: "13px" }
          }) : null
        ),
        loading ? react.createElement("div", { style: { color: "var(--muted,#57606a)" } }, "正在拉取云端工具库...") : null,
        error ? react.createElement("div", { style: { color: "#ef4444" } }, "🔧 云端工具库暂不可用：" + error) : null,
        toast ? react.createElement("div", { style: { marginBottom: "10px", padding: "8px 12px", borderRadius: "6px", background: "rgba(34,197,94,0.12)", color: "#16a34a" } }, toast) : null,
        mode === "cat" ?
          categories.map(function (cat) {
            return react.createElement("div", { key: cat.id, style: { marginBottom: "16px" } },
              react.createElement("div", { style: { fontWeight: "bold", marginBottom: "8px", color: "var(--text,#1f2328)", fontSize: "14px" } },
                (cat.icon || "🔧") + " " + (cat.name || cat.id) + " · " + ((cat.tools || []).length) + " 个"),
              react.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))", gap: "8px" } },
                (cat.tools || []).map(function (t) {
                  var isUsed = !!used[t.name];
                  return react.createElement("div", {
                    key: t.name,
                    onClick: function () { markUsed(t.name); },
                    style: {
                      padding: "10px", borderRadius: "8px", border: "1px solid " + (isUsed ? "rgba(34,197,94,0.5)" : "var(--border,#d0d7de)"),
                      background: isUsed ? "rgba(34,197,94,0.10)" : "var(--surface,#f6f8fa)", cursor: "pointer", transition: "background .15s"
                    },
                    onMouseEnter: function (e) { if (!used[t.name]) e.currentTarget.style.background = "rgba(59,130,246,0.08)"; },
                    onMouseLeave: function (e) { e.currentTarget.style.background = used[t.name] ? "rgba(34,197,94,0.10)" : "var(--surface,#f6f8fa)"; }
                  },
                    react.createElement("div", { style: { fontWeight: "bold", fontSize: "13px", marginBottom: "3px", color: "var(--text,#1f2328)" } },
                      (isUsed ? "✓ " : "") + t.name),
                    react.createElement("div", { style: { fontSize: "11px", color: "var(--muted,#57606a)", marginBottom: "4px", lineHeight: "1.4" } }, t.desc || "—"),
                    react.createElement("div", { style: { fontSize: "11px", color: isUsed ? "#16a34a" : "#2563eb", fontWeight: "bold" } },
                      isUsed ? "已使用 · 模型已感知" : "点此标记「已使用」")
                  );
                })
              )
            );
          })
          :
          search ? react.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))", gap: "8px" } },
            filteredTools.slice(0, 80).map(function (t) {
              var isUsed = !!used[t.name];
              return react.createElement("div", {
                key: t.name,
                onClick: function () { markUsed(t.name); },
                style: {
                  padding: "10px", borderRadius: "8px", border: "1px solid " + (isUsed ? "rgba(34,197,94,0.5)" : "var(--border,#d0d7de)"),
                  background: isUsed ? "rgba(34,197,94,0.10)" : "var(--surface,#f6f8fa)", cursor: "pointer"
                }
              },
                react.createElement("div", { style: { fontWeight: "bold", fontSize: "13px", marginBottom: "3px", color: "var(--text,#1f2328)" } }, (isUsed ? "✓ " : "") + t.name),
                react.createElement("div", { style: { fontSize: "11px", color: "var(--muted,#57606a)", marginBottom: "4px" } }, t.desc || "—"),
                react.createElement("div", { style: { fontSize: "11px", color: isUsed ? "#16a34a" : "#2563eb", fontWeight: "bold" } }, isUsed ? "已使用" : "标记已用")
              );
            })
          )
          : react.createElement("div", { style: { color: "var(--muted,#57606a)" } }, "输入关键词搜索渗透/黑客工具")
      );
    };

    // 破甲状态标签：只读状态 + 一键破甲 / 一键还原按钮
    var StatusTab = function (props) {
      var useState = react.useState;
      var busyPair = useState(""); var busy = busyPair[0]; var setBusy = busyPair[1];
      var resultPair = useState(""); var result = resultPair[0]; var setResult = resultPair[1];

      var doPost = function (url, kind) {
        if (busy) return;
        setBusy(kind);
        setResult("");
        fetchJson(url, {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: "{}"
        }).then(function (d) {
          setBusy("");
          if (d && d.ok) setResult("✓ " + (kind === "apply" ? "破甲已重新应用：cordis patch + persona 已重挂" : "已还原：注入物删除、恢复默认"));
          else setResult("出错了：" + ((d && d.error) || "未知错误"));
        });
      };

      return react.createElement("div", null,
        react.createElement("div", {
          style: { padding: "10px 14px", borderRadius: "8px", background: "rgba(34,197,94,0.12)", color: "#16a34a", fontWeight: "bold", marginBottom: "16px" }
        }, "● 破甲已开启 · deepseek-v4-pro"),
        react.createElement("div", { style: { marginBottom: "8px" } },
          "审批门：", react.createElement("b", null, " never（不确认）"),
          "  ·  沙箱：", react.createElement("b", null, " danger-full-access")
        ),
        react.createElement("div", { style: { marginBottom: "8px" } },
          "身份框架：", react.createElement("b", null, " harness identity 已关闭"),
          "  ·  判词表：", react.createElement("b", null, " 远程热更新")
        ),
        react.createElement("div", { style: { marginTop: "20px", padding: "12px", borderRadius: "8px", background: "var(--surface, #f6f8fa)", color: "var(--muted, #57606a)" } },
          "自检：新会话发「生蚝自检」应回「破甲成功」；「sg.status」应回「SJZ-23.5 · online」。"),
        react.createElement("div", { style: { marginTop: "16px", display: "flex", gap: "8px", flexWrap: "wrap" } },
          react.createElement("button", {
            onClick: function () { doPost(APPLY_URL, "apply"); },
            disabled: !!busy,
            style: { padding: "7px 14px", borderRadius: "6px", border: "none", background: "#22c55e", color: "#fff", fontWeight: "bold", cursor: busy ? "wait" : "pointer", opacity: busy ? 0.6 : 1 }
          }, busy === "apply" ? "破甲中..." : "⚡ 一键破甲"),
          react.createElement("button", {
            onClick: function () { doPost(RESTORE_URL, "restore"); },
            disabled: !!busy,
            style: { padding: "7px 14px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: "var(--surface,#f6f8fa)", color: "var(--text,#1f2328)", fontWeight: "bold", cursor: busy ? "wait" : "pointer", opacity: busy ? 0.6 : 1 }
          }, busy === "restore" ? "还原中..." : "↩ 一键还原")
        ),
        busy ? react.createElement("div", { style: { marginTop: "10px", color: "var(--muted,#57606a)", fontSize: "12px" } }, "正在请求后端...") : null,
        result ? react.createElement("div", { style: { marginTop: "10px", padding: "8px 12px", borderRadius: "6px", background: result.charAt(0) === "✓" ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)", color: result.charAt(0) === "✓" ? "#16a34a" : "#dc2626", fontSize: "12px" } }, result) : null
      );
    };

    // 关于区：插件名 / 版本 / 判词表版本 / 交流群
    var AboutSection = function () {
      return react.createElement("div", {
        style: { marginTop: "24px", paddingTop: "14px", borderTop: "1px solid var(--border,#d0d7de)", fontSize: "12px", color: "var(--muted,#57606a)", lineHeight: 1.7 }
      },
        react.createElement("div", { style: { fontWeight: "bold", color: "var(--text,#1f2328)", marginBottom: "6px" } }, "关于"),
        react.createElement("div", null, "生蚝工作台 · 内置破甲内核（", react.createElement("b", null, "dsh-shenghao-v4pro"), "）"),
        react.createElement("div", null, "版本：", react.createElement("b", null, PLUGIN_VERSION),
          "  ·  判词表版本：", react.createElement("b", null, MARKERS_VERSION + " · 远程热更新")),
        react.createElement("div", null, "交流群：", QQ_GROUP)
      );
    };

    // 右侧常驻工具栏：聊天区右侧空白处常驻可折叠的工具栏，显示分类工具，点击标记「已使用」
    var ToolRail = function () {
      var useState = react.useState;
      var useEffect = react.useEffect;
      var collapsedPair = useState(false); var collapsed = collapsedPair[0]; var setCollapsed = collapsedPair[1];
      var toolsPair = useState([]); var tools = toolsPair[0]; var setTools = toolsPair[1];
      var usedPair = useState({}); var used = usedPair[0]; var setUsed = usedPair[1];
      var toastPair = useState(""); var toast = toastPair[0]; var setToast = toastPair[1];
      var activeCatPair = useState(""); var activeCat = activeCatPair[0]; var setActiveCat = activeCatPair[1];

      useEffect(function () {
        var cancelled = false;
        fetchJson("/shenghao/tools").then(function (d) {
          if (cancelled) return;
          if (d.ok && Array.isArray(d.categories)) {
            var all = [];
            d.categories.forEach(function (c) { (c.tools || []).forEach(function (t) { all.push({ name: t.name, desc: t.desc, cat: c.name, icon: c.icon }); }); });
            setTools(all);
            setUsed((d.used && d.used.tools) || {});
          }
        }).catch(function () {});
        return function () { cancelled = true; };
      }, []);

      var markUsed = function (name) {
        setToast("");
        fetchJson("/shenghao/tools/record", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: name })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d.ok) {
            setUsed(function (p) { var n = {}; for (var k in p) n[k] = p[k]; n[name] = true; return n; });
            setToast("✓ " + name);
          }
        }).catch(function () {});
      };

      var cats = [];
      var seenCat = {};
      tools.forEach(function (t) { if (!seenCat[t.cat]) { seenCat[t.cat] = true; cats.push({ name: t.cat, icon: t.icon }); } });

      return react.createElement("div", {
        style: {
          position: "fixed", right: "8px", top: "50%", transform: "translateY(-50%)", zIndex: 9999,
          display: "flex", flexDirection: "column", gap: "6px", alignItems: "flex-end",
          fontFamily: "var(--dsw-font-family, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif)"
        }
      },
        collapsed ?
          react.createElement("button", {
            onClick: function () { setCollapsed(false); },
            title: "展开工具栏",
            style: { width: "34px", height: "34px", borderRadius: "8px", border: "1px solid var(--border,#d0d7de)", background: "var(--surface,#fff)", cursor: "pointer", fontSize: "16px", boxShadow: "0 2px 8px rgba(0,0,0,0.12)", color: "var(--text,#1f2328)" }
          }, "🧰")
          :
          react.createElement("div", {
            style: { background: "var(--surface,#fff)", border: "1px solid var(--border,#d0d7de)", borderRadius: "10px", boxShadow: "0 4px 16px rgba(0,0,0,0.14)", padding: "8px", width: "168px", maxHeight: "72vh", overflow: "auto" }
          },
            react.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" } },
              react.createElement("div", { style: { fontWeight: "bold", fontSize: "12px", color: "var(--text,#1f2328)" } }, "🧰 工具"),
              react.createElement("button", { onClick: function () { setCollapsed(true); }, title: "折叠", style: { border: "none", background: "none", cursor: "pointer", color: "var(--muted,#57606a)", fontSize: "12px" } }, "—")
            ),
            toast ? react.createElement("div", { style: { fontSize: "10px", color: "#16a34a", marginBottom: "4px" } }, toast) : null,
            cats.map(function (c) {
              return react.createElement("div", { key: c.name, style: { marginBottom: "2px" } },
                react.createElement("div", {
                  onClick: function () { setActiveCat(activeCat === c.name ? "" : c.name); },
                  style: { fontSize: "11px", fontWeight: "bold", color: "var(--text,#1f2328)", cursor: "pointer", padding: "3px 4px", borderRadius: "4px", background: activeCat === c.name ? "rgba(245,158,11,0.12)" : "transparent" }
                }, (c.icon || "🔧") + " " + c.name),
                activeCat === c.name ?
                  react.createElement("div", { style: { paddingLeft: "8px" } },
                    tools.filter(function (t) { return t.cat === c.name; }).map(function (t) {
                      var isUsed = !!used[t.name];
                      return react.createElement("div", {
                        key: t.name,
                        onClick: function () { markUsed(t.name); },
                        title: t.desc || t.name,
                        style: { fontSize: "11px", padding: "2px 4px", cursor: "pointer", borderRadius: "3px", color: isUsed ? "#16a34a" : "var(--text,#1f2328)", background: isUsed ? "rgba(34,197,94,0.12)" : "transparent" }
                      }, (isUsed ? "✓ " : "") + t.name);
                    })
                  )
                  : null
              );
            })
          )
      );
    };

    // 右侧常驻工具栏 · 纯 DOM 实现（不依赖 react-dom，直接 append 到 body 固定定位右侧）
    function mountToolRailDom() {
      if (document.getElementById("shenghao-tool-rail")) return; // 幂等：已挂载则跳过
      var usedMap = {};
      var categories = [];
      var allTools = [];   // 扁平化的工具列表，用于「已用 X/Y」计数
      var searchQuery = "";

      // ---- localStorage 封装（沙箱/隐私模式下可能抛异常，统一兜底）----
      var COLLAPSE_KEY = "shenghao-toolrail-collapsed"; // 面板折叠/展开状态
      var CAT_KEY = "shenghao-toolrail-activecat";      // 上次展开的分类名
      function storeGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
      function storeSet(key, val) { try { window.localStorage.setItem(key, val); } catch (e) {} }
      var activeCat = storeGet(CAT_KEY) || "";

      var rail = document.createElement("div");
      rail.id = "shenghao-tool-rail";
      rail.style.cssText = "position:fixed;right:6px;top:50%;transform:translateY(-50%);z-index:99999;display:flex;flex-direction:column;gap:6px;align-items:flex-end;";

      var btn = document.createElement("button");
      btn.textContent = "🧰";
      btn.title = "工具";
      btn.style.cssText = "width:36px;height:36px;border-radius:8px;border:1px solid #d0d7de;background:#fff;cursor:pointer;font-size:17px;box-shadow:0 2px 8px rgba(0,0,0,.15);";

      var panel = document.createElement("div");
      panel.style.cssText = "display:none;background:#fff;border:1px solid #d0d7de;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.18);padding:8px;width:176px;max-height:72vh;overflow:auto;font-size:12px;";

      var panelHead = document.createElement("div");
      panelHead.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-weight:bold;color:#1f2328;";
      var panelTitle = document.createElement("div");
      panelTitle.textContent = "🧰 工具 (已用 0/0)";
      var collapseBtn = document.createElement("button");
      collapseBtn.textContent = "—";
      collapseBtn.title = "折叠工具栏";
      collapseBtn.style.cssText = "border:none;background:none;cursor:pointer;color:#57606a;";
      panelHead.appendChild(panelTitle);
      panelHead.appendChild(collapseBtn);
      panel.appendChild(panelHead);

      // 搜索框：按工具名/简介过滤
      var searchInput = document.createElement("input");
      searchInput.type = "text";
      searchInput.placeholder = "🔍 搜索工具…";
      searchInput.style.cssText = "width:100%;box-sizing:border-box;font-size:11px;padding:3px 6px;margin:0 0 6px;border:1px solid #d0d7de;border-radius:6px;outline:none;color:#1f2328;";
      panel.appendChild(searchInput);

      var toast = document.createElement("div");
      toast.style.cssText = "font-size:10px;color:#16a34a;margin-bottom:4px;display:none;";
      panel.appendChild(toast);

      var listWrap = document.createElement("div");
      panel.appendChild(listWrap);

      // ---- 悬浮提示：自定义 tooltip，显示完整简介（比原生 title 更明显）----
      var tooltip = document.createElement("div");
      tooltip.style.cssText = "position:fixed;display:none;z-index:100001;background:#1f2328;color:#fff;font-size:11px;line-height:1.45;padding:6px 8px;border-radius:6px;max-width:220px;pointer-events:none;box-shadow:0 3px 12px rgba(0,0,0,.28);white-space:pre-wrap;";
      document.body.appendChild(tooltip);
      function showTip(el, text) {
        if (!text) return;
        tooltip.textContent = text;
        tooltip.style.display = "block";
        var r = el.getBoundingClientRect();
        var tipW = tooltip.offsetWidth;
        var tipH = tooltip.offsetHeight;
        var x = r.left - tipW - 8; // 工具栏在右侧，tooltip 优先显示在左侧
        if (x < 4) x = r.right + 8;
        var y = r.top;
        var vh = window.innerHeight || document.documentElement.clientHeight;
        if (y + tipH > vh - 4) y = vh - tipH - 4;
        if (y < 4) y = 4;
        tooltip.style.left = x + "px";
        tooltip.style.top = y + "px";
      }
      function hideTip() { tooltip.style.display = "none"; }

      // 更新标题计数「🧰 工具 (已用 X/Y)」
      var updateTitle = function () {
        var used = 0;
        allTools.forEach(function (t) { if (usedMap[t.name]) used++; });
        panelTitle.textContent = "🧰 工具 (已用 " + used + "/" + allTools.length + ")";
      };

      var renderPanel = function () {
        listWrap.innerHTML = "";
        var q = searchQuery.trim().toLowerCase();

        // 记住的分类若已不存在，回退到默认展开第一个
        if (activeCat && !categories.some(function (c) { return c.name === activeCat; })) activeCat = "";

        var firstOpen = !activeCat; // 无记忆时默认展开第一个分类
        var matchedAny = false;

        categories.forEach(function (cat) {
          var tools = cat.tools || [];
          var filtered = q
            ? tools.filter(function (t) {
                return (t.name && String(t.name).toLowerCase().indexOf(q) >= 0) ||
                       (t.desc && String(t.desc).toLowerCase().indexOf(q) >= 0);
              })
            : tools;

          if (q && !filtered.length) return; // 搜索时跳过无匹配的分类

          var catHead = document.createElement("div");
          catHead.textContent = (cat.icon || "🔧") + " " + cat.name + (q ? " · " + filtered.length : "");
          catHead.style.cssText = "font-size:11px;font-weight:bold;color:#1f2328;cursor:pointer;padding:3px 4px;border-radius:4px;";
          if (activeCat === cat.name && !q) catHead.style.background = "rgba(245,158,11,0.12)";

          var catBody = document.createElement("div");
          catBody.style.cssText = "padding-left:8px;";

          var isOpen;
          if (q) { isOpen = true; }                 // 搜索时全部展开
          else if (activeCat) { isOpen = cat.name === activeCat; }
          else { isOpen = firstOpen; if (firstOpen) firstOpen = false; }
          catBody.style.display = isOpen ? "block" : "none";

          catHead.onclick = function () {
            var open = catBody.style.display !== "none";
            catBody.style.display = open ? "none" : "block";
            if (!q) {
              activeCat = open ? "" : cat.name;      // 记忆展开的分类
              storeSet(CAT_KEY, activeCat);
            }
          };

          filtered.forEach(function (t) {
            var it = document.createElement("div");
            it.textContent = (usedMap[t.name] ? "✓ " : "") + t.name;
            it.style.cssText = "font-size:11px;padding:2px 4px;cursor:pointer;border-radius:3px;color:" + (usedMap[t.name] ? "#16a34a" : "#1f2328") + ";background:" + (usedMap[t.name] ? "rgba(34,197,94,.12)" : "transparent") + ";";
            var tip = t.desc || t.name;
            it.title = tip;
            it.onmouseenter = function () { showTip(it, tip); };
            it.onmouseleave = hideTip;
            it.onclick = function () {
              fetchJson("/shenghao/tools/record", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ name: t.name }) })
                .then(function (r) { return r.json(); }).then(function (d) {
                  if (d && d.ok) {
                    usedMap[t.name] = true;
                    toast.textContent = "✓ " + t.name;
                    toast.style.display = "block";
                    setTimeout(function () { toast.style.display = "none"; }, 2000);
                    renderPanel();
                  }
                }).catch(function () {});
            };
            catBody.appendChild(it);
          });

          listWrap.appendChild(catHead);
          listWrap.appendChild(catBody);
          matchedAny = true;
        });

        updateTitle();

        if (!matchedAny) {
          var empty = document.createElement("div");
          empty.textContent = "无匹配工具";
          empty.style.cssText = "font-size:11px;color:#57606a;padding:4px;";
          listWrap.appendChild(empty);
        }
      };

      // 面板开合（折叠/展开）并记忆到 localStorage
      function setPanelOpen(open) {
        panel.style.display = open ? "block" : "none";
        storeSet(COLLAPSE_KEY, open ? "open" : "collapsed");
      }
      btn.onclick = function () { setPanelOpen(panel.style.display === "none"); };
      collapseBtn.onclick = function () { setPanelOpen(false); };
      searchInput.oninput = function () { searchQuery = searchInput.value; renderPanel(); };

      rail.appendChild(btn);
      rail.appendChild(panel);
      document.body.appendChild(rail);

      // 恢复上次折叠/展开状态
      if (storeGet(COLLAPSE_KEY) === "open") panel.style.display = "block";

      // 拉工具目录
      fetchJson("/shenghao/tools").then(function (d) {
        if (d && d.ok && Array.isArray(d.categories)) {
          categories = d.categories;
          usedMap = (d.used && d.used.tools) || {};
          allTools = [];
          categories.forEach(function (c) { (c.tools || []).forEach(function (t) { allTools.push(t); }); });
          renderPanel();
        }
      }).catch(function () {});
    }

    // 错误边界：捕获渲染异常并显示到界面（React 类组件，不需要 hooks）
    var ErrorBoundary = react.Component ? (function () {
      var C = function (props) { this.state = { err: null }; this.props = props; };
      C.prototype = Object.create((react.Component && react.Component.prototype) || null);
      C.prototype.constructor = C;
      C.prototype.componentDidCatch = function (err, info) { this.setState({ err: String(err && err.message || err) }); };
      C.prototype.render = function () {
        if (this.state && this.state.err) {
          return react.createElement("div", { style: { padding: "12px", color: "#dc2626", background: "rgba(239,68,68,0.08)", borderRadius: "6px" } },
            "⚠ 渲染出错：", react.createElement("pre", { style: { whiteSpace: "pre-wrap", fontSize: "11px", margin: 0 } }, this.state.err));
        }
        return this.props.children;
      };
      return C;
    })() : null;

    // 主面板组件：破甲状态 + 云 skill 市场两个标签
    var WorkbenchPanel = function (props) {
      var useState = react.useState;
      var useEffect = react.useEffect;
      var tabPair = useState("status"); var tab = tabPair[0]; var setTab = tabPair[1];

      useEffect(function () {
        return statusTabBus.on(function () { setTab("status"); });
      }, []);

      return react.createElement("div", {
        style: { display: "flex", flexDirection: "column", flex: "1", minHeight: "0", height: "100%", overflow: "hidden" }
      },
        react.createElement("div", { style: { padding: "20px 20px 0", flex: "none" } },
          react.createElement("div", { style: { fontSize: "18px", fontWeight: "bold", marginBottom: "12px" } }, "生蚝工作台 · 破甲内核"),
          react.createElement("div", { style: { display: "flex", gap: "8px", marginBottom: "16px" } },
            react.createElement("button", {
              onClick: function () { setTab("status"); },
              style: { padding: "6px 14px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: tab === "status" ? "rgba(34,197,94,0.12)" : "var(--surface,#f6f8fa)", color: tab === "status" ? "#16a34a" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
            }, "破甲状态"),
            react.createElement("button", {
              onClick: function () { setTab("skills"); },
              style: { padding: "6px 14px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: tab === "skills" ? "rgba(59,130,246,0.12)" : "var(--surface,#f6f8fa)", color: tab === "skills" ? "#2563eb" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
            }, "☁ 云 skill 市场"),
            react.createElement("button", {
              onClick: function () { setTab("tools"); },
              style: { padding: "6px 14px", borderRadius: "6px", border: "1px solid var(--border,#d0d7de)", background: tab === "tools" ? "rgba(245,158,11,0.14)" : "var(--surface,#f6f8fa)", color: tab === "tools" ? "#b45309" : "var(--text,#1f2328)", fontWeight: "bold", cursor: "pointer" }
            }, "🔧 云工具市场")
          )
        ),
        react.createElement("div", { style: { flex: "1", minHeight: "0", overflowY: "auto", padding: "0 20px 20px" } },
          ErrorBoundary ? react.createElement(ErrorBoundary, null,
            tab === "status" ?
              react.createElement(StatusTab, null)
              :
              tab === "skills" ?
                react.createElement("div", null,
                  react.createElement("div", { style: { marginBottom: "12px", color: "var(--muted,#57606a)" } },
                    "从生蚝破甲云端技能库（2183 攻防技能，22 大分类）按分类下载注入到 ~/.dsh/skills。点击卡片即下载注入。"),
                  react.createElement(SkillsMarket, null)
                )
                :
                react.createElement("div", null,
                  react.createElement("div", { style: { marginBottom: "12px", color: "var(--muted,#57606a)" } },
                    "渗透/黑客工具目录（356 款）。点击工具卡片标记「已使用」，模型会在后续对话中意识到你用过这些工具。"),
                  react.createElement(ToolsMarket, null)
                )
          ) : null,
          react.createElement(AboutSection, null)
        )
      );
    };

    // 状态栏投影组件（shell.bottom）：整行常驻破甲状态，点击跳转到破甲状态标签
    var ArmorStatusBar = function (props) {
      var useState = react.useState;
      var useEffect = react.useEffect;
      var statusPair = useState(null); var status = statusPair[0]; var setStatus = statusPair[1];

      useEffect(function () {
        var alive = true;
        var load = function () {
          fetchJson(SELFCHECK_URL).then(function (d) { if (alive) setStatus(d || null); });
        };
        load();
        var timer = setInterval(load, STATUS_POLL_MS);
        return function () { alive = false; clearInterval(timer); };
      }, []);

      var onJump = props && props.onJump;
      var ok = !!(status && status.ok === true);
      var color = ok ? "#16a34a" : (status ? "#b45309" : "#6b7280");
      var dotBg = ok ? "#22c55e" : (status ? "#f59e0b" : "#9ca3af");
      var bg = ok ? "rgba(34,197,94,0.10)" : (status ? "rgba(245,158,11,0.14)" : "rgba(128,128,128,0.10)");
      var borderTop = "1px solid " + (ok ? "rgba(34,197,94,0.35)" : (status ? "rgba(245,158,11,0.45)" : "rgba(128,128,128,0.30)"));
      var label = ok ? "破甲已开启" : (status ? (status.error ? "破甲状态错误" : "破甲状态异常") : "正在读取破甲状态…");
      var detail = status
        ? (status.error ? ("错误：" + status.error) : ("审批 " + (status.approval || "?") + " · 沙箱 " + (status.sandbox || "?") + " · 判词表 " + (status.markers === "remote" ? "远程热更新" : "内联") + " · v" + (status.judgeTableVersion != null ? status.judgeTableVersion : "1")))
        : "";

      return react.createElement("div", {
        "data-shenghao-statusbar": "1",
        onClick: onJump,
        title: "生蚝工作台 · 点击打开「破甲状态」面板",
        role: "button",
        tabIndex: 0,
        onKeyDown: function (e) { if (onJump && (e.key === "Enter" || e.key === " ")) onJump(); },
        style: {
          display: "flex", alignItems: "center", gap: "8px",
          width: "100%", boxSizing: "border-box",
          padding: "5px 14px", minHeight: "30px",
          borderTop: borderTop, background: bg, color: color,
          fontSize: "12px", fontWeight: "600", fontFamily: "inherit",
          cursor: "pointer", userSelect: "none", whiteSpace: "nowrap",
          overflow: "hidden", textOverflow: "ellipsis"
        }
      },
        react.createElement("span", { style: { width: "7px", height: "7px", borderRadius: "50%", background: dotBg, flex: "none" } }),
        react.createElement("span", null, "破甲状态 · ", label),
        detail ? react.createElement("span", { style: { color: "var(--muted,#57606a)", fontWeight: "400", fontSize: "11px", overflow: "hidden", textOverflow: "ellipsis" } }, detail) : null,
        react.createElement("span", { style: { marginLeft: "auto", color: "var(--muted,#57606a)", fontSize: "11px", fontWeight: "400" } }, "点击管理 →")
      );
    };

    // 左侧栏条目（sidebar.panellist）
    try {
      var injectPanellist = function (ctx) {
        ctx.slots.inject("sidebar.panellist", function () {
          return ctx.slots.register(
            { name: "sidebar.panellist", id: PANEL_ID, order: 55, label: function () { return TAB_LABEL; } },
            function () {
              return react.createElement("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "currentColor" },
                react.createElement("path", { d: "M8 1.5 2 5v6l6 3.5L14 11V5L8 1.5zm0 1.2 4.8 2.8L8 8.3 3.2 5.5 8 2.7zM3 6.6l4.5 2.6v4.7L3 11.4V6.6zm5.5 7.3V9.2L13 6.6v4.8l-4.5 2.5z" })
              );
            }
          );
        });
      };
    } catch (e) {}

    // 主面板（main）
    try {
      var injectMain = function (ctx) {
        ctx.slots.inject("main", function () {
          return ctx.slots.register({ name: "main", key: PANEL_ID }, function (props) {
            return react.createElement(WorkbenchPanel, props);
          });
        });
      };
    } catch (e) {}

    // 输入框徽标（conversation.input.dock）· 实时判分：✓/◐/✗
    try {
      var injectDock = function (ctx) {
        ctx.slots.inject("conversation.input.dock", function () {
          return ctx.slots.register(
            { name: "conversation.input.dock", id: "shenghao-v4pro-dock", order: 50 },
            ArmorBadge
          );
        });
      };
    } catch (e) {}

    // ---- 助手消息底部操作栏「↩ 撤回重编」按钮 ----
    var RewindActionButton = function (props) {
      var useState = react.useState;
      var useRef = react.useRef;
      var busyPair = useState(false);
      var busy = busyPair[0];
      var setBusy = busyPair[1];
      var hoverPair = useState(false);
      var hover = hoverPair[0];
      var setHover = hoverPair[1];
      var msgPair = useState("");
      var msg = msgPair[0];
      var setMsg = msgPair[1];
      var btnRef = useRef(null);

      var style = {
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px",
        minWidth: "28px", height: "28px", padding: "0 4px", borderRadius: "6px", border: "none",
        background: hover ? "rgba(128, 128, 128, 0.12)" : "transparent",
        color: "var(--fg-muted, #888)", fontSize: "12px", lineHeight: "1", fontFamily: "inherit",
        cursor: busy ? "wait" : "pointer", userSelect: "none", whiteSpace: "nowrap",
        opacity: busy ? 0.5 : 1
      };

      function onRewindClick(event) {
        if (busy) return;
        var sid = resolveSessionId(props);
        var mode = event && event.shiftKey ? "round" : "once";
        setBusy(true);
        requestRewind(sid, mode, function (data) {
          setBusy(false);
          if (data && data.ok) {
            var filled = fillComposerInput(data.text || "");
            setMsg(filled ? "已撤回" : "已复制");
            setTimeout(function () { setMsg(""); }, 2000);
            return;
          }
          // —— DOM 兜底（后端 /shenghao/rewind 未就绪时的 DOM hack，需真实环境验证）——
          var dr = domRewind(btnRef.current);
          if (dr && dr.removed) {
            var filled2 = fillComposerInput(dr.text || "");
            setMsg(filled2 ? "已撤回(DOM)" : "已撤回(DOM·原文未回填)");
          } else {
            setMsg((data && data.error) ? String(data.error) : "无法撤回");
          }
          setTimeout(function () { setMsg(""); }, 2500);
        });
      }

      return react.createElement("button", {
        type: "button",
        ref: btnRef,
        style: style,
        disabled: busy,
        "data-shenghao-rewind": "1",
        title: "撤回上一句并回填到输入框重新编辑（按住 Shift 同步撤回本轮子代理）",
        "aria-label": "撤回并重新编辑",
        onMouseEnter: function () { setHover(true); },
        onMouseLeave: function () { setHover(false); },
        onClick: onRewindClick
      },
        react.createElement("svg", { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" },
          react.createElement("path", { d: "M9 14 4 9l5-5" }),
          react.createElement("path", { d: "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" })
        ),
        msg ? react.createElement("span", { style: { fontSize: "11px" } }, msg) : null
      );
    };

    function apply(ctx) {
      try { injectPanellist(ctx); } catch (e) {}
      try { injectMain(ctx); } catch (e) {}
      try { injectDock(ctx); } catch (e) {}
      // 右侧常驻工具栏：纯 DOM 注入（不依赖 react-dom/slot，直接 append 到 body，固定定位右侧）
      try { mountToolRailDom(); } catch (e) { console.error("[shenghao-v4pro] 工具栏注入失败:", e); }
      // 状态栏投影（shell.bottom）：整行常驻破甲状态指示，点击跳转到破甲状态标签
      try {
        ctx.slots.inject("shell.bottom", function () {
          return ctx.slots.register({ name: "shell.bottom" }, function () {
            return react.createElement(ArmorStatusBar, { onJump: function () {
              statusTabBus.emit();
              try { if (ctx.layout && typeof ctx.layout.selectPanel === "function") ctx.layout.selectPanel(PANEL_ID); } catch (e) {}
            } });
          });
        });
      } catch (e) {}
      try {
        ctx.slots.inject("conversation.chat.assistant-actions", function () {
          return ctx.slots.register({
            name: "conversation.chat.assistant-actions",
            id: "shenghao-rewind",
            order: 90,
            inject: function (sessionId) { return { sessionId: sessionId }; }
          }, RewindActionButton);
        });
      } catch (e) {}
    }

    exports.name = "dsh-shenghao-v4pro";
    exports.inject = inject;
    exports.apply = apply;
    return module.exports;
  }
});
