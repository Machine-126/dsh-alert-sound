// dsh-alert-sound — Client half (browser bundle).
// Hand-written in the harness module-loader format; `require` answers the
// platform externals (react), everything else is inlined.
//
// Watches sessionStatus (DSH 0.3.0-rc.1 `uiSession.sessionStatus` sub-service;
// DSH 0.2.0-rc.2+ `ctx.uiSession.sessionStatus`) for the running,
// pending-interaction and completion facts — and raises four notification kinds:
// approval / question / completed / failed. Each plays a distinct synthesized
// tone, a spoken utterance or an uploaded clip, with a Settings section for
// per-kind sound+enable, focus gating, temporary mute and a master volume.
window.__ModuleLoader__.load({
  id: "@machine-126/dsh-alert-sound",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    const react = require("react");
    // The settings panel and the toast render with the Host's own UI primitives —
    // shared with client plugins through the web shell's static-module table — plus
    // the theme tokens. Guarded: on a host without the module the panel falls back
    // to plain form controls and the toast to a token-styled banner, instead of
    // failing to render (the failure mode this plugin hit once with an injected
    // service). Not named `ui`: `statusOf` already has a local `ui` for the
    // uiSession service, and a shared name invites mixing the two up.
    let uiKit = {};
    try { uiKit = require("@deepseek-ai/dsh-client-ui-primitives") || {}; } catch (e) { uiKit = {}; }

    const name = "@machine-126/dsh-alert-sound";
    // 不订阅任何服务：浏览器的 Cordis 树里没有 `timer`（0.1.7 起 client/runtime 拆掉后
    // cordis-plugin-timer 只剩 host 行），注入它会永久 pending，让整个 dsh web 启动审计失败。
    const inject = [];

    // ================= settings (localStorage) =================
    const STORE_KEY = "dsh-alert-sound.v1";
    const DEFAULT_TYPES = {
      approval: { enabled: true, sound: "alarm" },
      question: { enabled: true, sound: "tap" },
      done: { enabled: true, sound: "ding" },
      failed: { enabled: true, sound: "fault" },
    };
    const DEFAULTS = { volume: 0.7, scope: "all", onlyWhenUnfocused: false, includeSubagents: false, muteUntil: 0, repeatMs: 20000, notifyEnabled: false, readOutput: false, showToast: false, voiceRate: 1, voiceURI: "", dndEnabled: false, dndStart: 22, dndEnd: 8, lang: "auto", types: DEFAULT_TYPES };

    function deepMerge(base, over) {
      const out = {};
      for (const k of Object.keys(base)) {
        const b = base[k];
        const o = over && over[k] !== undefined ? over[k] : undefined;
        if (b && typeof b === "object" && !Array.isArray(b)) out[k] = deepMerge(b, o || {});
        else out[k] = o !== undefined ? o : b;
      }
      return out;
    }

    let settings = deepMerge(DEFAULTS, {});
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") settings = deepMerge(DEFAULTS, p);
      }
    } catch (e) { /* ignore */ }

    const settingsSubs = new Set();
    function notifySettings() {
      settingsSubs.forEach(fn => { try { fn(); } catch (e) {} });
    }
    function subscribeSettings(fn) {
      settingsSubs.add(fn);
      try { fn(); } catch (e) {}
      return () => settingsSubs.delete(fn);
    }
    function persistSettings(next) {
      settings = next;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch (e) {}
      notifySettings();
    }

    // ---- 自定义音色（每类一份，存 localStorage） ----
    const CUSTOM_KEY = "dsh-alert-sound.custom.v1";
    let customAudio = {}; // kind -> dataUrl
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object" && !Array.isArray(p)) customAudio = p;
      }
    } catch (e) { /* ignore */ }
    function persistCustomAudio() {
      try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(customAudio)); return true; } catch (e) { return false; }
    }
    function hasCustomAudio(kind) {
      return !!(customAudio && typeof customAudio[kind] === "string" && customAudio[kind]);
    }
    function clearCustomAudio(kind) {
      if (customAudio && Object.prototype.hasOwnProperty.call(customAudio, kind)) {
        delete customAudio[kind];
        persistCustomAudio();
        notifySettings();
      }
    }

    // ================= sounds (original tones + Chinese voice) =================
    const SOUND_IDS = ["ding", "fault", "tap", "alarm", "voice", "custom", "none"];
    const PATTERNS = {
      ding:  { notes: [{ at: 0, f: 523.25, d: 0.18, t: "sine", g: 0.8 }, { at: 0.15, f: 783.99, d: 0.35, t: "sine", g: 0.8 }] },
      fault: { notes: [{ at: 0, f: 196, d: 0.2, t: "sawtooth", g: 0.35 }, { at: 0.18, f: 130.81, d: 0.4, t: "sawtooth", g: 0.35 }] },
      tap:   { notes: [{ at: 0, f: 1046.5, d: 0.07, t: "triangle", g: 0.7 }, { at: 0.1, f: 1046.5, d: 0.07, t: "triangle", g: 0.7 }] },
      alarm: { notes: [{ at: 0, f: 880, d: 0.1, t: "square", g: 0.3 }, { at: 0.16, f: 1174.66, d: 0.12, t: "square", g: 0.3 }, { at: 0.34, f: 1567.98, d: 0.22, t: "square", g: 0.3 }] },
    };
    // Toast accents. The surface now belongs to the Host's toast, so the kind is
    // carried by a leading dot: a theme token where one exists, the previous
    // hardcoded tone kept as the fallback. The display text comes from t( kind ).
    const TOAST_MAP = {
      approval: { accent: "var(--dsw-alias-state-warn-label, #f59e0b)" },
      question: { accent: "var(--dsw-alias-state-business-primary, #7c3aed)" },
      done: { accent: "var(--dsw-alias-state-success-primary, #16a34a)" },
      failed: { accent: "var(--dsw-alias-state-error-primary, #dc2626)" },
      connected: { accent: "var(--dsw-alias-state-business-primary, #2563eb)" },
    };
    // How long one banner stays up in total. The Host's Toast holds for `holdMs`
    // and then fades for a fixed 1s, so its hold is this total minus the fade —
    // the plugin has always dismissed at 3.6s.
    const TOAST_MS = 3600;
    const TOAST_HOLD_MS = TOAST_MS - 1000;
    const KINDS = ["approval", "question", "done", "failed"];
    // 语音朗读失败（浏览器 TTS 丢 utterance）时，用哪一声提示音兜底——保证一定有声。
    const VOICE_FALLBACK = { approval: "alarm", question: "tap", done: "ding", failed: "fault" };

    // ---- i18n: zh/en dictionaries + t() ----
    let activeCtx = null;
    const I18N = {
      zh: {
        approval: "需要审批", question: "需要回答", done: "输出完成", failed: "发生错误", connected: "🔔 提醒已连接",
        "sound.ding": "叮咚", "sound.fault": "低沉", "sound.tap": "轻点", "sound.alarm": "警醒", "sound.voice": "语音", "sound.custom": "自定义", "sound.none": "无声（仅通知）",
        "sec.basic": "基础", "sec.types": "提醒类型", "sec.voice": "语音朗读", "sec.advanced": "高级与调试",
        "lang.label": "界面语言", "lang.auto": "自动（跟随宿主）", "lang.zh": "中文", "lang.en": "English",
        "nav.title": "提醒音", "overlay.label": "DSH 提醒", "volume": "音量",
        "mute": "临时静音", "mute.off": "关", "mute.30m": "30 分钟", "mute.1h": "1 小时", "mute.forever": "持续静音", "mute.until": "已静音至 ",
        "scope": "提醒范围", "scope.all": "所有会话", "scope.current": "仅当前会话",
        "unfocused": "仅失焦时提醒", "unfocused.hint": "开启后，仅在切走窗口或后台标签页时提醒；正盯着 DSH 时不打扰",
        "subagents": "子 Agent 提醒", "subagents.hint": "开启后，子 Agent / 工作流子任务的完成与错误也会响；关闭时仅保留它们的审批与提问提醒",
        "repeat": "重复提醒", "repeat.off": "关", "repeat.10": "每10秒", "repeat.20": "每20秒", "repeat.30": "每30秒",
        "notify": "系统通知", "notify.hint": "浏览器系统通知（带会话标题；点击可切换到该会话，浏览器同窗口内也可切回标签页）",
        "read": "朗读输出", "read.hint": "开启后，完成时念出助手最后一条回复（自动过滤代码块与 Markdown 符号，较长时截取开头）",
        "toast": "调试浮条", "toast.hint": "调试用：触发提醒时在顶部显示浮条并输出控制台日志，用于排查抓取与音频问题",
        "rate": "语音语速", "rate.slow": "慢", "rate.normal": "标准", "rate.fast": "快",
        "voice": "语音音色", "voice.auto": "自动",
        "dnd": "勿扰时段", "dnd.on": "开启", "dnd.to": "至", "dnd.start": "开始", "dnd.end": "结束",
        "sound.label": "音色", "preview": "试听", "upload": "上传",
        "custom.uploaded": "已上传", "custom.clear": "清除", "custom.empty": "请先上传音频", "custom.tooLarge": "文件超过 2MB 上限", "custom.quota": "浏览器存储空间不足，保存失败",
        "speech.codeOmitted": "代码已省略",
        "sep": "：", "reset": "恢复默认设置", "reset.hint": "恢复全部选项为默认值（已上传的自定义音色保留）", "reset.confirm": "确定恢复全部选项为默认值？",
        "hint": "提示：选“语音”时会用浏览器语音合成播报具体内容；选“无声（仅通知）”则只触发系统通知而不出声。",
      },
      en: {
        approval: "Needs approval", question: "Needs answer", done: "Output complete", failed: "Error", connected: "🔔 Alerts ready",
        "sound.ding": "Ding-dong", "sound.fault": "Low", "sound.tap": "Tap", "sound.alarm": "Alert", "sound.voice": "Voice", "sound.custom": "Custom", "sound.none": "Silent (notify only)",
        "sec.basic": "General", "sec.types": "Alert types", "sec.voice": "Voice", "sec.advanced": "Advanced & debug",
        "lang.label": "Language", "lang.auto": "Auto (follow host)", "lang.zh": "中文", "lang.en": "English",
        "nav.title": "Alerts", "overlay.label": "DSH Alerts", "volume": "Volume",
        "mute": "Temporary mute", "mute.off": "Off", "mute.30m": "30 min", "mute.1h": "1 hour", "mute.forever": "Until turned off", "mute.until": "Muted until ",
        "scope": "Scope", "scope.all": "All sessions", "scope.current": "Current session only",
        "unfocused": "Only when unfocused", "unfocused.hint": "When on, alert only while the window or tab is unfocused",
        "subagents": "Subagent alerts", "subagents.hint": "When on, subagent / workflow child completions and errors also alert; when off, only their approvals and questions alert",
        "repeat": "Repeat", "repeat.off": "Off", "repeat.10": "Every 10s", "repeat.20": "Every 20s", "repeat.30": "Every 30s",
        "notify": "System notification", "notify.hint": "Browser notification (includes session title; clicking switches to that session and focuses the tab where supported)",
        "read": "Read-aloud", "read.hint": "On completion, speak the final reply (code blocks and Markdown symbols stripped; truncated if long)",
        "toast": "Debug toast", "toast.hint": "For debugging: show a top banner and log to console on alert",
        "rate": "Voice rate", "rate.slow": "Slow", "rate.normal": "Normal", "rate.fast": "Fast",
        "voice": "Voice", "voice.auto": "Auto",
        "dnd": "Do-not-disturb", "dnd.on": "On", "dnd.to": "to", "dnd.start": "Start", "dnd.end": "End",
        "sound.label": "Sound", "preview": "Preview", "upload": "Upload",
        "custom.uploaded": "Uploaded", "custom.clear": "Clear", "custom.empty": "Upload an audio file first", "custom.tooLarge": "File exceeds 2 MB limit", "custom.quota": "Browser storage quota exceeded",
        "speech.codeOmitted": "code omitted",
        "sep": ": ", "reset": "Restore defaults", "reset.hint": "Reset all options to defaults (uploaded custom sounds are kept)", "reset.confirm": "Restore all options to defaults?",
        "hint": "Tip: “Voice” speaks event details via browser speech synthesis; “Silent (notify only)” triggers notifications without sound.",
      },
    };
    function resolveLang() {
      const pref = settings.lang || "auto";
      if (pref === "zh" || pref === "en") return pref;
      try {
        const loc = activeCtx && activeCtx.get("locale");
        const snap = loc && loc.getSnapshot && loc.getSnapshot();
        if (snap && typeof snap.active === "string" && snap.active) {
          return /^zh/i.test(snap.active) ? "zh" : "en";
        }
      } catch (e) {}
      let code = "";
      try { code = (navigator && navigator.language) || ""; } catch (e) {}
      return /^zh/i.test(code) ? "zh" : "en";
    }
    function t(key) {
      const lang = resolveLang();
      const d = I18N[lang] || I18N.zh;
      return d[key] !== undefined ? d[key] : (I18N.zh[key] !== undefined ? I18N.zh[key] : key);
    }

    let audioCtx = null;
    let master = null;
    function ensureCtx() {
      if (typeof window === "undefined") return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) {
        try {
          audioCtx = new AC();
          master = audioCtx.createGain();
          master.connect(audioCtx.destination);
        } catch (e) { return null; }
      }
      if (audioCtx.state === "suspended") { try { audioCtx.resume(); } catch (e) {} }
      return audioCtx;
    }
    // ---- 播放队列：同一时刻的多条提醒串行播放，避免互相打断/只出尾音 ----
    const playQueue = [];
    let playingNow = false;
    function enqueuePlay(start) {
      playQueue.push(start);
      if (playQueue.length > 8) playQueue.shift(); // 极端堆积时丢弃最早排队的
      drainPlay();
    }
    function drainPlay() {
      if (playingNow) return;
      const start = playQueue.shift();
      if (!start) return;
      playingNow = true;
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        playingNow = false;
        drainPlay();
      };
      try { start(release); } catch (e) { release(); }
    }
    function later(fn, ms) {
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") { window.setTimeout(fn, ms); return true; }
      return false;
    }
    function patternMs(pattern) {
      let end = 0;
      for (const n of pattern.notes) end = Math.max(end, n.at + n.d + 0.06);
      return end * 1000;
    }
    // 立即排程一个音型（不排队；供 playPattern 与语音失败兜底共用）。
    function schedulePatternNow(pattern, done) {
      let finished = false;
      const finish = () => { if (finished) return; finished = true; if (done) done(); };
      const ac = ensureCtx();
      if (!ac || !master) { finish(); return; }
      let fired = false;
      const schedule = () => {
        if (fired) return;
        fired = true;
        if (!audioCtx || audioCtx !== ac || !master) { finish(); return; }
        const vol = Math.min(2, Math.max(0, settings.volume));
        const base = ac.currentTime + 0.06; // 排程基准（留启动余量）
        const warmup = 0.2;                 // 静音预热：先喂一段音频把输出设备唤醒
        master.gain.setValueAtTime(vol, base);
        try {
          const wg = ac.createGain();
          wg.gain.value = 0;
          const wo = ac.createOscillator();
          wo.frequency.value = 440;
          wo.connect(wg);
          wg.connect(master);
          wo.start(base);
          wo.stop(base + warmup);
        } catch (e) { /* ignore */ }
        const start = base + warmup;
        for (const n of pattern.notes) {
          const osc = ac.createOscillator();
          const g = ac.createGain();
          osc.type = n.t;
          osc.frequency.value = n.f;
          const at = start + n.at;
          g.gain.setValueAtTime(0, at);
          g.gain.linearRampToValueAtTime(n.g, at + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, at + n.d);
          osc.connect(g);
          g.connect(master);
          osc.start(at);
          osc.stop(at + n.d + 0.05);
        }
        // 释放排在“实际排程之后”：context 晚启动时也按真实时长放行下一条，
        // 否则下一条会在本条还没播完时就插进来（互相重叠）。
        if (!later(finish, (warmup * 1000) + patternMs(pattern) + 80)) finish();
      };
      // resume() 是异步的：等它 resolve 再排程，否则 context 尚未运行时
      // 前面几个音符会被丢弃（表现为“只播尾音”）。
      if (ac.state === "running") schedule();
      else {
        try { ac.resume().then(schedule, schedule); } catch (e) { schedule(); }
        // 兜底：context 起不来（例如无用户手势）时不要卡死整个队列。
        later(() => { if (!fired) { fired = true; finish(); } }, 1200);
      }
    }
    function playPattern(sound) {
      const pattern = PATTERNS[sound];
      if (!pattern) return;
      enqueuePlay((release) => schedulePatternNow(pattern, release));
    }
    function listVoices() {
      try {
        if (typeof window === "undefined" || !window.speechSynthesis || typeof window.speechSynthesis.getVoices !== "function") return [];
        const all = window.speechSynthesis.getVoices() || [];
        const lang = resolveLang();
        const re = lang === "en" ? /^en/i : /^zh/i;
        const primary = [];
        const other = [];
        for (const v of all) {
          if (!v || !v.voiceURI) continue;
          if (re.test(v.lang || "")) primary.push(v);
          else other.push(v);
        }
        return primary.concat(other);
      } catch (e) { return []; }
    }
    // 语音朗读。浏览器 TTS 会偶发“吞掉 utterance / 不触发 onstart”，
    // 因此加 1 秒看门狗：没真正开始就改播该类提示音兜底，保证一定有声音。
    function speak(text, fallbackSound) {
      enqueuePlay((release) => {
        let started = false;
        let released = false;
        let fellBack = false;
        const done = () => { if (released) return; released = true; release(); };
        const fallback = () => {
          // 防重入：看门狗触发后 cancel() 往往会再触发 onerror，
          // 不设标志会把兜底音播两次。
          if (started || released || fellBack) return;
          fellBack = true;
          try { if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
          const pattern = PATTERNS[fallbackSound];
          if (pattern) schedulePatternNow(pattern, done); else done();
        };
        try {
          if (typeof window === "undefined" || !window.speechSynthesis || !window.SpeechSynthesisUtterance) { fallback(); return; }
          const synth = window.speechSynthesis;
          const u = new window.SpeechSynthesisUtterance(text);
          u.lang = resolveLang() === "en" ? "en-US" : "zh-CN";
          if (settings.voiceURI && typeof synth.getVoices === "function") {
            const matched = (synth.getVoices() || []).find(v => v && v.voiceURI === settings.voiceURI);
            if (matched) u.voice = matched;
          }
          u.volume = Math.min(1, Math.max(0, settings.volume));
          u.rate = Math.min(2, Math.max(0.5, settings.voiceRate || 1));
          u.onstart = () => { started = true; };
          u.onend = done;
          u.onerror = () => { if (started) done(); else fallback(); };
          // 只在真的还在朗读时才 cancel：无条件 cancel 会把新句开头一起吞掉。
          if (synth.speaking || synth.pending) { try { synth.cancel(); } catch (e) {} }
          const go = () => { try { synth.speak(u); } catch (e) { fallback(); } };
          if (!later(go, 60)) go();
          // 看门狗：1 秒内没有 onstart → 判定 TTS 失败，改播提示音。
          later(() => { if (!started) fallback(); }, 1000);
          // 总兜底：onend 未触发时也不卡住队列。
          const capMs = Math.max(4000, Math.min(20000, (text ? text.length : 0) * 150));
          later(done, capMs);
        } catch (e) { fallback(); }
      });
    }
    function clip(text, max) {
      if (!text) return "";
      return text.length <= max ? text : text.slice(0, max - 1) + "…";
    }
    // 纯本地清理 Markdown 语法，供语音朗读使用（零依赖、不联网）。
    function cleanForSpeech(raw) {
      if (!raw || typeof raw !== "string") return "";
      const pause = resolveLang() === "en" ? ". " : "，";
      let s = raw.replace(/\r\n?/g, "\n");
      // 围栏代码块（含未闭合尾部）替换为简短提示
      s = s.replace(/```[\s\S]*?(?:```|$)/g, " " + t("speech.codeOmitted") + " ");
      s = s.replace(/~~~[\s\S]*?(?:~~~|$)/g, " " + t("speech.codeOmitted") + " ");
      // 表格分隔线 & HTML 标签
      s = s.replace(/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{0,}:?\s*$/gm, "");
      s = s.replace(/<[^>]+>/g, "");
      // 图片、链接与裸 URL
      s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
      s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
      s = s.replace(/https?:\/\/\S+/g, "");
      // 标题、引用、列表前缀
      s = s.replace(/^\s{0,3}#{1,6}\s+/gm, "");
      s = s.replace(/^\s{0,3}>\s?/gm, "");
      s = s.replace(/^\s*[-*+]\s+/gm, "");
      s = s.replace(/^\s*\d+\.\s+/gm, "");
      // 行内代码与强调标记（保留 snake_case 标识符中的下划线）
      s = s.replace(/`([^`]*)`/g, "$1").replace(/`/g, "");
      s = s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/~~([^~]+)~~/g, "$1");
      s = s.replace(/(^|[^\w*])\*([^*]+)\*(?=[^\w*]|$)/g, "$1$2");
      s = s.replace(/(^|[^\w_])_([^_]+)_(?=[^\w_]|$)/g, "$1$2");
      s = s.replace(/\*\*|~~/g, "");
      // 表格竖线
      s = s.replace(/\|/g, " ");
      // 换行整理为自然停顿并折叠空白
      const parts = s.split(/\n+/).map(line => line.trim()).filter(Boolean);
      let out = "";
      for (const line of parts) {
        if (!out) out = line;
        else if (/[。！？；，、.!?;,:：]$/.test(out)) out += " " + line;
        else out += pause + line;
      }
      return out.replace(/\s+/g, " ").trim();
    }
    function isMuted() {
      const m = settings.muteUntil || 0;
      if (m === -1) return true;
      if (m > 0) return Date.now() < m;
      return false;
    }
    function isPageFocused() {
      if (typeof document === "undefined") return false;
      const visible = document.visibilityState === undefined || document.visibilityState === "visible";
      let focused = true;
      try { if (typeof document.hasFocus === "function") focused = !!document.hasFocus(); } catch (e) {}
      return visible && focused;
    }
    function inDnd() {
      if (!settings.dndEnabled) return false;
      const h = new Date().getHours();
      const start = settings.dndStart, end = settings.dndEnd;
      if (start <= end) return h >= start && h < end;
      return h >= start || h < end; // 跨天（如 22-8）
    }
    function playCustom(kind) {
      const url = customAudio[kind];
      if (!url) return;
      enqueuePlay((release) => {
        try {
          if (typeof Audio === "undefined") { release(); return; }
          const a = new Audio(url);
          a.volume = Math.min(1, Math.max(0, settings.volume));
          a.onended = release;
          a.onerror = release;
          a.play().catch(() => release());
          later(release, 20000); // 兜底
        } catch (e) { release(); }
      });
    }
    function uploadCustomAudio(kind, file, onResult) {
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        if (onResult) onResult({ ok: false, error: t("custom.tooLarge") });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const hadPrev = Object.prototype.hasOwnProperty.call(customAudio, kind);
        const prevVal = customAudio[kind];
        customAudio[kind] = String(reader.result);
        if (!persistCustomAudio()) {
          if (hadPrev) customAudio[kind] = prevVal;
          else delete customAudio[kind];
          if (onResult) onResult({ ok: false, error: t("custom.quota") });
          return;
        }
        notifySettings();
        playType(kind, "", { force: true });
        if (onResult) onResult({ ok: true });
      };
      reader.onerror = () => {};
      reader.readAsDataURL(file);
    }
    function playType(kind, detail, opts) {
      const cfg = settings.types && settings.types[kind];
      if (!(opts && opts.force) && (!cfg || !cfg.enabled)) return false;
      const sound = (cfg && cfg.sound) || (DEFAULT_TYPES[kind] && DEFAULT_TYPES[kind].sound);
      if (!sound || sound === "none") return true;
      if (sound === "voice") speak(t(kind) + (detail ? t("sep") + clip(detail, settings.readOutput ? 400 : 120) : ""), VOICE_FALLBACK[kind] || "ding");
      else if (sound === "custom") {
        if (!hasCustomAudio(kind)) return false;
        playCustom(kind);
      } else playPattern(sound);
      return true;
    }
    function requestNotifyPermission() {
      try {
        if (typeof window === "undefined" || !("Notification" in window)) return Promise.resolve(null);
        if (window.Notification.permission === "granted") return Promise.resolve("granted");
        return window.Notification.requestPermission();
      } catch (e) { return Promise.resolve(null); }
    }
    function notify(kind, detail, sessionTitle, sessionId) {
      try {
        if (!settings.notifyEnabled) return;
        if (typeof window === "undefined" || !("Notification" in window)) return;
        if (window.Notification.permission !== "granted") return;
        const baseTitle = t(kind) || "dsh-alert-sound";
        const title = sessionTitle ? (baseTitle + " · " + clip(sessionTitle, 40)) : baseTitle;
        const body = detail ? clip(detail, 120) : "";
        const n = new window.Notification(title, { body: body || undefined });
        n.onclick = () => {
          try {
            if (sessionId) {
              const ws = activeCtx && activeCtx.get("uiWorkspace");
              if (ws && typeof ws.openSession === "function") ws.openSession(sessionId);
            }
          } catch (e) {}
          try { if (typeof window.focus === "function") window.focus(); } catch (e) {}
          try { if (typeof n.close === "function") n.close(); } catch (e) {}
        };
      } catch (e) { /* ignore */ }
    }

    // ================= apply =================
    function apply(ctx) {
      activeCtx = ctx;
      ctx.effect(() => () => { if (activeCtx === ctx) activeCtx = null; });
      // rc2 的浏览器 Cordis 树里没有 `timer` 服务（见上面的 inject 注释），
      // 因此自己持有原生定时器并挂到插件 fiber 上，插件卸载时统一清理。
      // 与 cordis 自带 `ctx.timeout` 语义对齐：一次性定时器**触发时自释放**，不在 fiber 上留残项；
      // 返回值既是 disposer，也可当取消句柄用（幂等）。fiber 已卸载时不再排程（返回空 disposer）。
      const ownTimeout = (fn, ms) => {
        let dispose = () => {};
        try {
          dispose = ctx.effect(() => {
            const id = window.setTimeout(() => {
              try { dispose(); } catch (e) {}
              fn();
            }, ms);
            return () => { try { window.clearTimeout(id); } catch (e) {} };
          });
        } catch (e) { return () => {}; }
        return dispose;
      };
      const ownInterval = (fn, ms) => {
        try {
          return ctx.effect(() => {
            const id = window.setInterval(fn, ms);
            return () => { try { window.clearInterval(id); } catch (e) {} };
          });
        } catch (e) { return () => {}; }
      };

      // ---- toast store ----
      // `seq` identifies one show. The Host's Toast restarts its cycle only when
      // the component remounts, so every emit gets a fresh key; `dismiss(seq)`
      // ignores a late completion report from a show that was already replaced.
      let current = null;
      let currentSeq = 0;
      const subs = new Set();
      let dismissTimer = null;
      function publish() { subs.forEach(fn => { try { fn(); } catch (e) {} }); }
      function dismiss(seq) {
        if (!current || current.seq !== seq) return;
        current = null;
        publish();
      }
      function emit(kind, sessionTitle) {
        if (dismissTimer) { dismissTimer(); dismissTimer = null; }
        // Nothing renders while the banner is switched off (the default), so a
        // message parked here would surface — stale — the moment the switch is
        // turned on.
        if (!kind || !settings.showToast) { current = null; publish(); return; }
        currentSeq += 1;
        const seq = currentSeq;
        current = { kind: kind, seq: seq, sessionTitle: sessionTitle || "" };
        publish();
        // Backstop on every path. The Host Toast normally reports the end of its
        // hold + fade through `onDone`, but the message must also be dropped when
        // that callback never runs: the preference is turned off mid-show, or the
        // banner fails to mount.
        dismissTimer = ownTimeout(() => { dismiss(seq); dismissTimer = null; }, TOAST_MS);
      }
      function subscribe(fn) {
        subs.add(fn);
        try { fn(); } catch (e) {}
        return () => subs.delete(fn);
      }
      // 一次提醒 = 声音/语音 + 系统通知 + 悬浮提示（先检查该类是否开启，再检查静音/勿扰/失焦）
      // detail 可以是字符串，也可以是 thunk：正文（助手最后回复）要建 conversation binding 并折叠
      // 该会话整段事件窗口，所以只在**真会用到它**时才求值——即"该类音色是语音"或"开着系统通知"。
      function alert(kind, detail, sessionTitle, sessionId) {
        const cfg = settings.types && settings.types[kind];
        if (!cfg || !cfg.enabled) return;
        if (isMuted() || inDnd()) return;
        if (settings.onlyWhenUnfocused && isPageFocused()) return;
        let text = detail;
        if (typeof detail === "function") {
          const needed = (cfg.sound === "voice") || !!settings.notifyEnabled;
          text = "";
          if (needed) { try { text = detail(); } catch (e) { text = ""; } }
        }
        if (settings.showToast) {
          try { console.debug("[dsh-alert-sound]", kind, sessionTitle || "", text || ""); } catch (e) {}
        }
        try { playType(kind, text); } catch (e) {}
        try { notify(kind, text, sessionTitle, sessionId); } catch (e) {}
        try { emit(kind, sessionTitle); } catch (e) {}
      }

      // ---- detection: session-list edges ----
      const prev = new Map();
      const runs = new Map();
      const settling = new Set();
      const lastFire = new Map();
      // 只在第一次发现"宿主太旧"时告警一次，避免刷屏。
      let warnedNoSessionStatus = false;
      // Skip a repeat of the same kind for a session within 1.5s (anti-race).
      function shouldFire(id, kind) {
        const now = Date.now();
        const last = lastFire.get(id);
        if (last && last.kind === kind && now - last.at < 1500) return false;
        lastFire.set(id, { kind, at: now });
        return true;
      }
      // DSH 0.3.0-rc.1+ owns the status table in Cordis sub-service `uiSession.sessionStatus`
      // (`@deepseek-ai/dsh-client-ui-session-status`); DSH 0.2.0-rc.2..0.2.2-rc.5 exposes it
      // directly on `ctx.uiSession.sessionStatus`. `c.get()` bypasses Cordis's dotted-service
      // inject check, while reading `.sessionStatus` on `uiSession` stays guarded in try/catch
      // so Cordis 0.3.0+ cannot throw `cannot get property "uiSession.sessionStatus" without inject`.
      function sessionStatusSource(c) {
        try {
          const ss = c.get("uiSession.sessionStatus");
          if (ss && typeof ss.getSnapshot === "function") return ss;
        } catch (e) {}
        try {
          const ui = c.get("uiSession");
          const legacy = ui && ui.sessionStatus;
          if (legacy && typeof legacy.getSnapshot === "function") return legacy;
        } catch (e) {}
        return undefined;
      }
      function statusOf(id) {
        const ss = sessionStatusSource(ctx);
        if (!ss) return undefined;
        try {
          const m = ss.getSnapshot();
          return m ? m.get(id) : undefined;
        } catch (e) { return undefined; }
      }
      // The detail rides the domain object itself (approval: toolName/reason;
      // question & plan-review: questions[]).
      function pendingOf(id) {
        const st = statusOf(id);
        return st ? st.pendingInteraction : undefined;
      }
      // Map a pending interaction to a notification kind; plan-review reads as a question.
      // 只覆盖 rc2 的两个 pending 领域（ui-approval 的 'approval'、ui-user-questions 的
      // 'question'/'plan-review'）；将来内核新增第三个领域，需要在这里显式映射。
      function pendingKindOf(id) {
        const p = pendingOf(id);
        if (!p || typeof p.kind !== "string") return undefined;
        return p.kind === "approval" ? "approval" : "question";
      }
      // Authoritative running state is sessionStatus.running; a list row's `running`
      // is a display fallback only (see SessionSummary).
      function runningOf(id, fallback) {
        const st = statusOf(id);
        return st && typeof st.running === "boolean" ? st.running : !!fallback;
      }
      // 当前会话 = 主区域正持有引用的那个。rc2 的 SessionListState 已无 current，
      // 该事实改为行上的 retainedBy.mainView 计数（旧快照的 list.current 不再兜底）。
      function isCurrentSession(row) {
        return !!(row && row.retainedBy && (row.retainedBy.mainView || 0) > 0);
      }
      // 子 Agent / 工作流子任务 / Agent Team 成员在 DSH SessionSummary 中均带 origin: "subagent"；
      // 不可按 parentId 判定，因为用户手动 Fork 的会话与 side 会话也带 parentId。
      function isSubagentSession(row, id) {
        if (row && row.origin === "subagent") return true;
        try {
          const sessions = ctx.get("sessions");
          if (sessions && typeof sessions.subagentAddress === "function" && sessions.subagentAddress(id)) return true;
        } catch (e) {}
        return false;
      }
      function seed(list) {
        const byId = (list && list.byId) || {};
        for (const id of Object.keys(byId)) {
          const s = byId[id] || {};
          prev.set(id, { running: runningOf(id, s.running), pending: pendingKindOf(id) });
        }
      }
      // 只刷新“挂起”基线，绝不碰 running —— 否则在某一轮运行途中执行会把
      // prev.running 记成 true，让这一轮的完成/失败被漏掉。
      function reseedPending(list) {
        const byId = (list && list.byId) || {};
        for (const id of Object.keys(byId)) {
          const p = prev.get(id);
          if (p) p.pending = pendingKindOf(id);
        }
      }
      function detailOf(id) {
        const s = ctx.get("sessions");
        try {
          const b = s && s.binding && s.binding(id);
          return b && b.session ? b.session.getSnapshot() || null : null;
        } catch (e) { return null; }
      }
      function sessionTitleOf(id) {
        try {
          const sessions = ctx.get("sessions");
          const snap = sessions && sessions.list && sessions.list.getSnapshot();
          const row = snap && snap.byId && snap.byId[id];
          const raw = row && (row.displayTitle || row.title || "");
          return typeof raw === "string" ? raw.trim() : "";
        } catch (e) { return ""; }
      }
      function resolveDisplayReason(dr) {
        if (!dr) return "";
        if (typeof dr === "string") return dr;
        if (typeof dr === "object") {
          const lang = resolveLang();
          if (typeof dr[lang] === "string" && dr[lang]) return dr[lang];
          try {
            const loc = ctx.get("locale");
            if (loc && typeof loc.resolveText === "function") {
              const resolved = loc.resolveText(dr);
              if (typeof resolved === "string" && resolved) return resolved;
            }
          } catch (e) {}
          if (typeof dr.en === "string" && dr.en) return dr.en;
          for (const k of Object.keys(dr)) {
            if (typeof dr[k] === "string" && dr[k]) return dr[k];
          }
        }
        return "";
      }
      // 提取审批/提问的具体内容（toolName/reason、问题文本），供语音播报。
      // 详情现在直接来自 pending interaction 本身（DSH 0.1.2+），优先读取 DSH 0.3 displayReason。
      function pendingDetailOf(id) {
        const out = { approval: null, question: null };
        try {
          const p = pendingOf(id);
          if (!p) return out;
          if (p.kind === "approval") {
            const toolName = typeof p.toolName === "string" ? p.toolName : "";
            const reason = resolveDisplayReason(p.displayReason) || (typeof p.reason === "string" ? p.reason : "");
            out.approval = reason ? toolName + t("sep") + reason : toolName;
          } else {
            const qs = p.questions;
            if (Array.isArray(qs) && qs.length && qs[0] && typeof qs[0].question === "string") out.question = qs[0].question;
          }
        } catch (e) {}
        return out;
      }
      // 最后一条助手文本：会话快照没有 `chat`，改从 uiConversation 的 chat target 取。
      // rc2 的 ctx.uiConversation.binding(id).target("chat") 与 0.2.0 一致（UiConversation
      // 服务的公开面），ChatSnapshot 仍是 { order, nodes } + legacy 兼容投影。
      function finalTextOf(id) {
        try {
          const uiConv = ctx.get("uiConversation");
          if (!uiConv || !uiConv.binding) return "";
          const binding = uiConv.binding(id);
          if (!binding || !binding.target) return "";
          const src = binding.target("chat");
          if (!src || !src.getSnapshot) return "";
          // chat target 需被订阅才会激活；仅在开启“朗读输出”时激活，
          // 避免为所有会话常驻组装会话视图。
          if (settings.readOutput && src.subscribe) {
            try { const off = src.subscribe(() => {}); if (typeof off === "function") off(); } catch (e) {}
          }
          const chat = src.getSnapshot();
          if (!chat) return "";
          let nodes = null;
          if (Array.isArray(chat.order) && chat.nodes && typeof chat.nodes.get === "function") {
            nodes = [];
            for (const key of chat.order) { const n = chat.nodes.get(key); if (n) nodes.push(n); }
          } else if (chat.legacy && Array.isArray(chat.legacy.nodes)) nodes = chat.legacy.nodes;
          if (!nodes) return "";
          for (let i = nodes.length - 1; i >= 0; i--) {
            const n = nodes[i];
            if (!n) continue;
            // rc2 的 chat target 把助手节点建成 kind: "assistant-step"，正文在 node.data.blocks；
            // kind: "assistant" + node.blocks 是旧的事件层（trajectory）投影。两种都认，向后兼容。
            if (n.kind !== "assistant-step" && n.kind !== "assistant") continue;
            const blocks = Array.isArray(n.blocks)
              ? n.blocks
              : (n.data && Array.isArray(n.data.blocks) ? n.data.blocks : null);
            if (blocks) {
              const text = blocks
                .filter(b => b && b.kind === "text" && typeof b.text === "string")
                .map(b => b.text)
                .join("");
              if (text) return cleanForSpeech(text);
            }
          }
        } catch (e) {}
        return "";
      }
      // 提取完成/失败时的详情。错误文本取 lastAgentError（快照里就有，便宜）；
      // 助手正文**不在这里取**（见 settleRun 里的 thunk），因为它要建 conversation binding。
      function completionDetail(id) {
        const out = { finalText: "", failMsg: "" };
        try {
          const snap = detailOf(id);
          if (snap && typeof snap.lastAgentError === "string" && snap.lastAgentError) out.failMsg = snap.lastAgentError;
        } catch (e) {}
        return out;
      }
      function armRun(id) {
        const snap = detailOf(id);
        runs.set(id, { agentErr: snap ? snap.lastAgentError || null : null });
      }
      function settleRun(id) {
        const run = runs.get(id);
        if (!run || settling.has(id)) return;
        runs.delete(id);
        settling.add(id);
        ownTimeout(() => {
          if (runs.has(id)) { settling.delete(id); return; }
          try {
            const snap = detailOf(id);
            const st = statusOf(id);
            // 优先使用 DSH 0.3 的 completionFailed，同时保留 lastAgentError 增量判定以兼容老宿主。
            const failed = !!((st && st.completionFailed === true) || (snap && snap.lastAgentError != null && snap.lastAgentError !== run.agentErr));
            const kind = failed ? "failed" : "done";
            if (shouldFire(id, kind)) {
              const cd = completionDetail(id);
              const title = sessionTitleOf(id);
              // 正文用 thunk 延迟取：取它要建 conversation binding 并折叠该会话整段事件窗口，
              // 只有真要念（语音）或要写进通知正文时才值得付这个代价。
              // 「朗读输出」是完成提醒正文的唯一开关：关着时不建 conversation binding，
              // 也不把回复正文交给语音/系统通知（README 的隐私表述以此为准）。
              alert(kind, kind === "failed" ? cd.failMsg : () => (settings.readOutput ? finalTextOf(id) : ""), title, id);
              if (kind === "failed") startRepeat(id, "failed", 3);
            }
          } finally {
            // 必须放 finally：alert 链上任何一步抛异常都不能让 id 永远留在 settling 里，
            // 否则该会话此后再也不响“完成”。
            settling.delete(id);
          }
        }, 250);
      }
      // ---- 阻断事件重复提醒：审批/提问挂着时每 N 秒再响，直到处理；错误重复几次 ----
      const repeatTimers = new Map(); // id -> { disposer, kind, count, limit }
      function stopRepeat(id) {
        const rec = repeatTimers.get(id);
        if (rec) { rec.disposer(); repeatTimers.delete(id); }
      }
      function startRepeat(id, kind, limit) {
        const cfg0 = settings.types && settings.types[kind];
        if (!cfg0 || !cfg0.enabled) return;
        const existing = repeatTimers.get(id);
        if (existing) {
          if (existing.kind === kind) return; // 已在重复同类型
          stopRepeat(id); // 类型变了，重启
        }
        const rawMs = settings.repeatMs || 0;
        if (rawMs <= 0) return; // 关闭重复（用户选“关”）——须在 clamp 之前判断
        const intervalMs = Math.max(3000, rawMs);
        const rec = { disposer: null, kind, count: 0, limit };
        const tick = () => {
          const cfg = settings.types && settings.types[kind];
          if (!cfg || !cfg.enabled) { stopRepeat(id); return; }
          const sessions = ctx.get("sessions");
          if (!sessions || !sessions.list) { stopRepeat(id); return; }
          const pend = pendingKindOf(id);
          if (kind === "approval" || kind === "question") {
            // 挂在“审批/提问”直到处理掉
            if (pend !== kind) { stopRepeat(id); return; }
          } else {
            rec.count += 1;
            if (rec.count >= rec.limit) { stopRepeat(id); return; }
          }
          const title = sessionTitleOf(id);
          if (kind === "failed") {
            if (!settings.includeSubagents) {
              const snap = sessions.list.getSnapshot();
              const row = snap && snap.byId && snap.byId[id];
              if (isSubagentSession(row, id)) { stopRepeat(id); return; }
            }
            const cd = completionDetail(id);
            alert("failed", cd.failMsg, title, id);
          } else {
            const pd = pendingDetailOf(id);
            const d = kind === "question" ? pd.question : pd.approval;
            alert(kind, d, title, id);
          }
        };
        rec.disposer = ownInterval(tick, intervalMs);
        repeatTimers.set(id, rec);
      }
      function observe(list) {
        // 提醒范围：默认对所有会话提醒（多会话用户也能收到任何会话的审批/提问/出错/完成）；
        // 设置为“仅当前会话”时，只响用户正在看的那个。
        const byId = (list && list.byId) || {};
        const scope = (settings.scope) || "all";
        for (const id of Object.keys(byId)) {
          const s = byId[id] || {};
          const running = runningOf(id, s.running);
          const pending = pendingKindOf(id);
          const subagent = isSubagentSession(s, id);
          // scope=current 只决定"发不发声"，基线照常记账 —— 否则会话重新可见时会拿陈旧基线比边沿，漏掉完成。
          const p = prev.get(id);
          if (p && (scope !== "current" || isCurrentSession(s))) {
            if (pending !== p.pending) {
              if (pending === "approval") {
                const pd = pendingDetailOf(id);
                if (shouldFire(id, "approval")) { alert("approval", pd.approval, sessionTitleOf(id), id); startRepeat(id, "approval", Infinity); }
              } else if (pending === "question") {
                const pd = pendingDetailOf(id);
                if (shouldFire(id, "question")) { alert("question", pd.question, sessionTitleOf(id), id); startRepeat(id, "question", Infinity); }
              } else {
                stopRepeat(id);
              }
            }
            if (p.running && !running) {
              if (!subagent || settings.includeSubagents) settleRun(id);
              else runs.delete(id);
            } else if (!p.running && running) armRun(id);
          }
          prev.set(id, { running, pending });
        }
        // 清理已离开列表的会话（settling 也要清：否则该 id 再出现时 settleRun 会永远早退）
        for (const id2 of prev.keys()) {
          if (!Object.prototype.hasOwnProperty.call(byId, id2)) { prev.delete(id2); runs.delete(id2); settling.delete(id2); stopRepeat(id2); }
        }
      }
      // 会话列表订阅必须等服务就绪后再建立：若在 apply 时 sessions 尚未就绪，
      // 旧的 ctx.get 写法会永久返回空 disposer，导致 running 真→假（完成/失败）
      // 这条路径从未被订阅——这正是“完成不响”的根因。
      ctx.inject(["sessions"], (scope) => {
        scope.effect(() => {
          const sessions = scope.get("sessions");
          if (!sessions || !sessions.list) return () => {};
          const list = sessions.list;
          seed(list.getSnapshot());
          return list.subscribe(() => observe(list.getSnapshot()));
        });
      });
      // 挂起交互（审批/提问）与运行状态都在 sessionStatus 上发布，
      // 它的变化不会再触发会话列表订阅，必须单独订阅。
      // DSH >= 0.3.0-rc.1 将其拆分为独立 Cordis 子服务 `uiSession.sessionStatus`；
      // 0.2.0-rc.2..0.2.2-rc.5 挂在 `uiSession.sessionStatus` 属性上。两者互斥订阅。
      let sessionStatusSubscribed = false;
      function bindSessionStatus(scope, ss) {
        if (!ss || typeof ss.subscribe !== "function") return () => {};
        sessionStatusSubscribed = true;
        // sessionStatus 就绪后只刷新“挂起”基线（不动 running）：否则若 seed 早于
        // sessionStatus 就绪（prev.pending 记为 undefined），加载前就已挂起的
        // 审批/提问会在下一次 observe 时被误判为“新事件”而响。
        const sessions0 = scope.get("sessions");
        const list0 = sessions0 && sessions0.list;
        if (list0) reseedPending(list0.getSnapshot());
        const off = ss.subscribe(() => {
          const sessions = scope.get("sessions");
          const list = sessions && sessions.list;
          if (list) observe(list.getSnapshot());
        });
        return () => {
          sessionStatusSubscribed = false;
          if (typeof off === "function") off();
        };
      }
      ctx.inject(["uiSession.sessionStatus"], (scope) => {
        scope.effect(() => bindSessionStatus(scope, scope.get("uiSession.sessionStatus")));
      });
      ctx.inject(["uiSession"], (scope) => {
        scope.effect(() => {
          let hasNewService = false;
          try { hasNewService = !!scope.get("uiSession.sessionStatus"); } catch (e) {}
          if (sessionStatusSubscribed || hasNewService) return () => {};
          let legacy = null;
          try {
            const ui = scope.get("uiSession");
            legacy = ui && ui.sessionStatus;
          } catch (e) { legacy = null; }
          if (legacy && typeof legacy.subscribe === "function") {
            return bindSessionStatus(scope, legacy);
          }
          // 老宿主（< 0.2.0-rc.2）没有 sessionStatus，审批/提问**不会**响。
          // 延迟 3 秒再告警，避免 0.3.0-rc.1 上 `uiSession` 先于 `uiSession.sessionStatus`
          // 就绪时误报；仅在第一次确认仍无服务时告警一次。
          if (!warnedNoSessionStatus) {
            return ownTimeout(() => {
              if (warnedNoSessionStatus || sessionStatusSubscribed || sessionStatusSource(ctx)) return;
              warnedNoSessionStatus = true;
              try {
                console.warn("[dsh-alert-sound] uiSession.sessionStatus is unavailable (DSH >= 0.2.0-rc.2 required): approval/question alerts are disabled");
              } catch (e) {}
            }, 3000);
          }
          return () => {};
        });
      });

      // ---- UI ----
      // Matches the Host's own settings grammar (dsh-client-ui-primitives
      // lib/settings-form): one stacked field per setting — 13px/500 label,
      // control underneath, 12px tertiary hint, 12px vertical padding, a 0.5px
      // separator between fields. Colours, radii and control heights come from
      // the theme tokens, so light/dark/contrast themes follow the shell.
      const T = {
        label: "var(--dsw-alias-label-primary)",
        label2: "var(--dsw-alias-label-secondary)",
        label3: "var(--dsw-alias-label-tertiary)",
        line2: "var(--dsw-alias-border-l2, rgba(128,128,128,0.18))",
        line3: "var(--dsw-alias-border-l3, rgba(128,128,128,0.26))",
        line4: "var(--dsw-alias-border-l4, rgba(128,128,128,0.34))",
        layer3: "var(--dsw-alias-bg-layer-3, transparent)",
        radiusMd: "var(--dsw-radius-md, 10px)",
        radiusSm: "var(--dsw-radius-sm, 6px)",
      };
      const fieldStyle = (first) => Object.assign(
        { display: "flex", flexDirection: "column", gap: "6px", padding: "12px 0" },
        first ? {} : { borderTop: "0.5px solid " + T.line2 }
      );
      const labelStyle = { fontSize: 13, fontWeight: 500, lineHeight: 1.5, color: T.label };
      const hintStyle = { margin: 0, fontSize: 12, lineHeight: 1.5, color: T.label3 };
      const controlStyle = {
        height: 34,
        padding: "0 12px",
        border: "0.5px solid " + T.line4,
        borderRadius: T.radiusMd,
        background: T.layer3,
        font: "inherit",
        fontSize: 13,
        lineHeight: 1.5,
        color: T.label,
        // The Host's own settings selects are column-wide; keep ours compact.
        maxWidth: "200px",
      };
      const rangeStyle = Object.assign({}, controlStyle, { border: 0, background: "transparent", padding: 0, flex: "0 0 auto", width: "200px", accentColor: "var(--dsw-alias-brand-primary, currentColor)" });
      const rowStyle = { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" };
      const btnStyle = {
        appearance: "none",
        border: "0.5px solid " + T.line3,
        borderRadius: T.radiusSm,
        background: "transparent",
        color: "inherit",
        height: 28,
        padding: "0 10px",
        font: "inherit",
        fontSize: 12,
        lineHeight: "18px",
        cursor: "pointer",
      };
      const footerStyle = { display: "flex", alignItems: "center", gap: "8px", paddingTop: "16px" };

      // The Host's own controls, when the shell shares them through its static
      // module table. Switch is a plain function component, but Button is a
      // forwardRef object — so neither may be detected with
      // `typeof === "function"`: that test silently skipped the Button and
      // always rendered the fallback below while still claiming the Host's
      // control. Having the module is the only condition that matters.
      function Toggle(props) {
        if (uiKit.Switch) {
          return react.createElement(uiKit.Switch, { checked: !!props.checked, onChange: props.onChange, label: props.label });
        }
        return react.createElement("input", { type: "checkbox", checked: !!props.checked, "aria-label": props.label, onChange: e => props.onChange(!!e.target.checked) });
      }
      function Action(props) {
        if (uiKit.Button) {
          return react.createElement(uiKit.Button, { variant: props.variant || "outline", size: "sm", onClick: props.onClick }, props.children);
        }
        return react.createElement("button", { type: "button", style: btnStyle, onClick: props.onClick }, props.children);
      }
      // The field label is a plain <div> for layout, so it names nothing by
      // itself: every control carries its own accessible name (`label` here
      // becomes aria-label). Screen readers otherwise announce a bare "combobox"
      // and the page has a dozen of them.
      function Select(props) {
        return react.createElement("select", { value: props.value, "aria-label": props.label, style: Object.assign({}, controlStyle, props.style), onChange: props.onChange }, props.children);
      }
      function Field(props) {
        return react.createElement("div", { style: fieldStyle(props.first) },
          react.createElement("div", { style: labelStyle }, props.label),
          props.children,
          props.hint ? react.createElement("p", { style: hintStyle }, props.hint) : null
        );
      }
      function SectionHeading(props) {
        return react.createElement("div", {
          style: {
            fontSize: 12,
            fontWeight: 600,
            color: T.label2,
            padding: props.first ? "4px 0 6px" : "20px 0 6px",
            letterSpacing: "0.02em",
          },
        }, props.title);
      }

      function formatMuteTime(ms) {
        const d = new Date(ms);
        return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
      }

      function SettingsPanel(props) {
        const pair = react.useState(props.getSettings());
        const s = pair[0], setS = pair[1];
        const voicesPair = react.useState(() => listVoices());
        const voices = voicesPair[0], setVoices = voicesPair[1];
        const fbPair = react.useState({});
        const kindFeedback = fbPair[0], setKindFeedback = fbPair[1];

        react.useEffect(() => props.subscribeSettings(() => setS(Object.assign({}, props.getSettings()))), []);
        react.useEffect(() => {
          setVoices(listVoices());
          if (typeof window === "undefined" || !window.speechSynthesis || typeof window.speechSynthesis.addEventListener !== "function") return;
          const onVoices = () => setVoices(listVoices());
          try { window.speechSynthesis.addEventListener("voiceschanged", onVoices); } catch (e) {}
          return () => { try { window.speechSynthesis.removeEventListener("voiceschanged", onVoices); } catch (e) {} };
        }, [s.lang]);

        function commit(next) { setS(next); props.setSettings(next); }
        function patchKind(kind, patch) {
          const ts = (s.types && s.types[kind]) || DEFAULT_TYPES[kind];
          commit(Object.assign({}, s, { types: Object.assign({}, s.types, { [kind]: Object.assign({}, ts, patch) }) }));
        }
        function setFeedback(kind, msg) {
          setKindFeedback(prev => Object.assign({}, prev, { [kind]: msg || "" }));
        }
        const hourOpts = () => Array.from({ length: 24 }, (_, h) => react.createElement("option", { key: h, value: String(h) }, String(h).padStart(2, "0") + ":00"));
        const items = [];
        let firstField = true;
        const section = (key, title, first) => {
          firstField = true;
          items.push(react.createElement(SectionHeading, { key: "sec." + key, title, first }));
        };
        const field = (key, label, control, hint) => {
          const isFirst = firstField;
          firstField = false;
          items.push(react.createElement(Field, { key, first: isFirst, label, hint }, control));
        };

        // ---- 1. 基础 ----
        section("basic", t("sec.basic"), true);

        field("volume", t("volume"),
          react.createElement("div", { style: rowStyle },
            react.createElement("input", { type: "range", "aria-label": t("volume"), "aria-valuetext": Math.round(s.volume * 100) + "%", min: "0", max: "2", step: "0.05", value: s.volume, style: rangeStyle, onChange: e => commit(Object.assign({}, s, { volume: Number(e.target.value) })) }),
            react.createElement("span", { style: { fontSize: 13, color: T.label2, minWidth: "44px" } }, Math.round(s.volume * 100) + "%")));

        const now = Date.now();
        const timedMute = s.muteUntil > 0 && s.muteUntil > now;
        const muteVal = s.muteUntil === -1 ? "forever" : (timedMute ? "active" : "off");
        const muteOpts = [react.createElement("option", { key: "off", value: "off" }, t("mute.off"))];
        if (timedMute) muteOpts.push(react.createElement("option", { key: "active", value: "active" }, t("mute.until") + formatMuteTime(s.muteUntil)));
        muteOpts.push(
          react.createElement("option", { key: "30m", value: "30m" }, t("mute.30m")),
          react.createElement("option", { key: "1h", value: "1h" }, t("mute.1h")),
          react.createElement("option", { key: "forever", value: "forever" }, t("mute.forever"))
        );
        field("mute", t("mute"),
          react.createElement(Select, {
            label: t("mute"),
            value: muteVal,
            onChange: e => {
              const v = e.target.value;
              let nextMute = 0;
              if (v === "30m") nextMute = Date.now() + 30 * 60000;
              else if (v === "1h") nextMute = Date.now() + 60 * 60000;
              else if (v === "forever") nextMute = -1;
              else if (v === "active") nextMute = s.muteUntil;
              commit(Object.assign({}, s, { muteUntil: nextMute }));
            },
          }, muteOpts),
          timedMute ? (t("mute.until") + formatMuteTime(s.muteUntil)) : null);

        field("scope", t("scope"),
          react.createElement(Select, { label: t("scope"), value: s.scope || "all", onChange: e => commit(Object.assign({}, s, { scope: e.target.value })) },
            react.createElement("option", { value: "all" }, t("scope.all")),
            react.createElement("option", { value: "current" }, t("scope.current"))));

        field("unfocused", t("unfocused"),
          react.createElement(Toggle, { checked: !!s.onlyWhenUnfocused, label: t("unfocused"), onChange: v => commit(Object.assign({}, s, { onlyWhenUnfocused: v })) }),
          t("unfocused.hint"));

        field("subagents", t("subagents"),
          react.createElement(Toggle, { checked: !!s.includeSubagents, label: t("subagents"), onChange: v => commit(Object.assign({}, s, { includeSubagents: v })) }),
          t("subagents.hint"));

        field("repeat", t("repeat"),
          react.createElement(Select, { label: t("repeat"), value: String(s.repeatMs || 0), onChange: e => commit(Object.assign({}, s, { repeatMs: Number(e.target.value) })) },
            react.createElement("option", { value: "0" }, t("repeat.off")),
            react.createElement("option", { value: "10000" }, t("repeat.10")),
            react.createElement("option", { value: "20000" }, t("repeat.20")),
            react.createElement("option", { value: "30000" }, t("repeat.30"))));

        field("notify", t("notify"),
          react.createElement(Toggle, { checked: !!s.notifyEnabled, label: t("notify"), onChange: v => { commit(Object.assign({}, s, { notifyEnabled: v })); if (v) props.requestNotify(); } }),
          t("notify.hint"));

        // ---- 2. 提醒类型 ----
        section("types", t("sec.types"), false);

        KINDS.forEach(kind => {
          const ts = (s.types && s.types[kind]) || DEFAULT_TYPES[kind];
          const opts = SOUND_IDS.map(sid => react.createElement("option", { key: sid, value: sid }, t("sound." + sid)));
          const controls = [
            react.createElement(Toggle, { key: "toggle", checked: !!ts.enabled, label: t(kind), onChange: v => patchKind(kind, { enabled: v }) }),
            react.createElement(Select, { key: "sound", label: t(kind) + " " + t("sound.label"), value: ts.sound, style: { minWidth: "136px" }, onChange: e => { setFeedback(kind, ""); patchKind(kind, { sound: e.target.value }); } }, opts),
            react.createElement(Action, {
              key: "preview",
              onClick: () => {
                const ok = props.preview(kind);
                if (!ok && ts.sound === "custom") setFeedback(kind, t("custom.empty"));
                else setFeedback(kind, "");
              },
            }, t("preview")),
          ];
          if (ts.sound === "custom") {
            controls.push(react.createElement("label", { key: "upload", style: Object.assign({}, btnStyle, { display: "inline-flex", alignItems: "center" }) },
              react.createElement("input", {
                type: "file",
                accept: "audio/*",
                style: { display: "none" },
                onChange: e => {
                  const f = e.target.files && e.target.files[0];
                  props.uploadCustom(kind, f, res => {
                    if (res && !res.ok && res.error) setFeedback(kind, res.error);
                    else setFeedback(kind, "");
                  });
                  e.target.value = "";
                },
              }),
              t("upload")));
            if (props.hasCustom(kind)) {
              controls.push(react.createElement("span", { key: "uploaded", style: hintStyle }, t("custom.uploaded")));
              controls.push(react.createElement(Action, {
                key: "clear",
                onClick: () => { props.clearCustom(kind); setFeedback(kind, ""); },
              }, t("custom.clear")));
            }
          }
          field("kind." + kind, t(kind), react.createElement("div", { style: rowStyle }, controls), kindFeedback[kind] || null);
        });

        // ---- 3. 语音朗读（仅当至少一类选了“语音”时展开） ----
        const hasVoiceKind = KINDS.some(k => {
          const ts = (s.types && s.types[k]) || DEFAULT_TYPES[k];
          return ts && ts.sound === "voice";
        });
        if (hasVoiceKind) {
          section("voice", t("sec.voice"), false);

          field("read", t("read"),
            react.createElement(Toggle, { checked: !!s.readOutput, label: t("read"), onChange: v => commit(Object.assign({}, s, { readOutput: v })) }),
            t("read.hint"));

          field("rate", t("rate"),
            react.createElement(Select, { label: t("rate"), value: String(s.voiceRate || 1), onChange: e => commit(Object.assign({}, s, { voiceRate: Number(e.target.value) })) },
              react.createElement("option", { value: "0.7" }, t("rate.slow")),
              react.createElement("option", { value: "1" }, t("rate.normal")),
              react.createElement("option", { value: "1.3" }, t("rate.fast"))));

          const voiceOpts = [react.createElement("option", { key: "", value: "" }, t("voice.auto"))];
          for (const v of voices) {
            voiceOpts.push(react.createElement("option", { key: v.voiceURI, value: v.voiceURI }, v.name + (v.lang ? " (" + v.lang + ")" : "")));
          }
          field("voiceURI", t("voice"),
            react.createElement(Select, { label: t("voice"), value: s.voiceURI || "", style: { maxWidth: "280px" }, onChange: e => commit(Object.assign({}, s, { voiceURI: e.target.value })) }, voiceOpts));
        }

        // ---- 4. 高级与调试 ----
        section("advanced", t("sec.advanced"), false);

        field("dnd", t("dnd"),
          react.createElement("div", { style: rowStyle },
            react.createElement(Toggle, { checked: !!s.dndEnabled, label: t("dnd"), onChange: v => commit(Object.assign({}, s, { dndEnabled: v })) }),
            react.createElement("span", { style: hintStyle }, t("dnd.on")),
            react.createElement(Select, { label: t("dnd") + " " + t("dnd.start"), value: String(s.dndStart), style: { width: "96px" }, onChange: e => commit(Object.assign({}, s, { dndStart: Number(e.target.value) })) }, hourOpts()),
            react.createElement("span", { style: hintStyle }, t("dnd.to")),
            react.createElement(Select, { label: t("dnd") + " " + t("dnd.end"), value: String(s.dndEnd), style: { width: "96px" }, onChange: e => commit(Object.assign({}, s, { dndEnd: Number(e.target.value) })) }, hourOpts())));

        field("lang", t("lang.label"),
          react.createElement(Select, { label: t("lang.label"), value: s.lang || "auto", onChange: e => commit(Object.assign({}, s, { lang: e.target.value })) },
            react.createElement("option", { value: "auto" }, t("lang.auto")),
            react.createElement("option", { value: "zh" }, t("lang.zh")),
            react.createElement("option", { value: "en" }, t("lang.en"))));

        field("toast", t("toast"),
          react.createElement(Toggle, { checked: !!s.showToast, label: t("toast"), onChange: v => commit(Object.assign({}, s, { showToast: v })) }),
          t("toast.hint"));

        // No heading of our own: the settings navigation already names this page,
        // so a second title only repeats it.
        return react.createElement("div", { style: { display: "flex", flexDirection: "column" } },
          items,
          react.createElement("div", { style: footerStyle },
            react.createElement(Action, { onClick: () => { if (typeof window === "undefined" || typeof window.confirm !== "function" || window.confirm(t("reset.confirm"))) { setKindFeedback({}); commit(deepMerge(DEFAULTS, {})); } } }, t("reset")),
            react.createElement("span", { style: hintStyle }, t("reset.hint"))),
          react.createElement("p", { style: Object.assign({}, hintStyle, { paddingTop: "12px" }) }, t("hint"))
        );
      }

      function AlertToast(props) {
        const pair = react.useState(props.getCurrent());
        const msg = pair[0], setMsg = pair[1];
        react.useEffect(() => props.subscribe(() => setMsg(props.getCurrent())), []);
        if (!msg) return null;
        if (!settings.showToast) return null;
        const s = TOAST_MAP[msg.kind] || TOAST_MAP.connected;
        const baseLabel = t(msg.kind);
        const label = msg.sessionTitle ? (baseLabel + " · " + clip(msg.sessionTitle, 32)) : baseLabel;
        // One dot carries the kind in the theme's own state colour.
        const dot = react.createElement("span", {
          style: { flex: "none", display: "block", width: "8px", height: "8px", borderRadius: "50%", background: s.accent },
        });
        // The Host's own Toast: fixed top-centre, dark in both themes, slid in, held
        // for `holdMs`, then faded over a fixed 1s and reported through `onDone`.
        // It owns the timing. `key` forces a fresh mount per show so a replaced
        // banner restarts its cycle instead of inheriting the previous fade.
        if (uiKit.Toast) {
          return react.createElement(uiKit.Toast, {
            key: "dsh-alert-" + msg.seq,
            text: label,
            icon: dot,
            holdMs: TOAST_HOLD_MS,
            onDone: () => props.dismiss(msg.seq),
          });
        }
        // Host without the primitive: the token-styled banner, anchored at the
        // bottom so it cannot sit on the shell's own top-centre toast lane.
        return react.createElement("div", {
          role: "alert",
          style: {
            position: "fixed", bottom: "28px", left: "50%", transform: "translateX(-50%)",
            zIndex: 2147483000, pointerEvents: "none",
            display: "flex", alignItems: "center", gap: "10px",
            width: "max-content", maxWidth: "min(640px, calc(100vw - 48px))",
            padding: "12px 16px", borderRadius: "var(--dsw-radius-lg, 12px)",
            background: "var(--dsw-alias-toast-bg, rgba(24,28,38,0.94))",
            color: "var(--dsw-alias-toast-label, #ffffff)",
            fontSize: 14, lineHeight: "22px", fontWeight: 500,
            boxShadow: "var(--dsw-shadow-lv3, 0 8px 30px rgba(0,0,0,.28))",
          },
        },
          dot,
          react.createElement("span", { style: { minWidth: 0 } }, label)
        );
      }

      // ---- audio unlock (browser autoplay) ----
      ctx.effect(() => {
        if (typeof window === "undefined") return () => {};
        // 预热语音合成：提前触发浏览器加载语音列表（否则首次朗读易被丢）。
        try { if (window.speechSynthesis && window.speechSynthesis.getVoices) window.speechSynthesis.getVoices(); } catch (e) {}
        const unlock = () => {
          const ac = ensureCtx();
          if (ac && ac.state === "suspended") { try { ac.resume(); } catch (e) {} }
          try { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); } catch (e) {}
        };
        try { window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock); } catch (e) {}
        return () => { try { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); } catch (e) {} };
      });

      // ---- slots ----
      // 同样用 ctx.inject 等服务就绪：ctx.get + 早退在服务晚到时会永久不注册。
      ctx.inject(["slots"], (scope) => {
        const slots = scope.get("slots");
        if (!slots) return;
        scope.effect(() => slots.inject("settings.section", () => slots.register(
          { name: "settings.section", id: "dsh-alert", order: 45, label: () => t("nav.title") },
          props => react.createElement(SettingsPanel, Object.assign({}, props, {
            getSettings: () => settings,
            setSettings: persistSettings,
            subscribeSettings,
            preview: kind => playType(kind, "", { force: true }),
            requestNotify: requestNotifyPermission,
            uploadCustom: uploadCustomAudio,
            hasCustom: hasCustomAudio,
            clearCustom: clearCustomAudio,
          }))
        )));
        scope.effect(() => slots.inject("shell.overlay", () => slots.register(
          { name: "shell.overlay", id: "dsh-alert-toast", order: 50, label: () => t("overlay.label") },
          () => react.createElement(AlertToast, { subscribe, getCurrent: () => current, dismiss })
        )));
      });

      ownTimeout(() => emit("connected"), 600);
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.name = name;
    return module.exports;
  },
});
