# 更新日志 / Changelog

[English](./CHANGELOG_EN.md) | 中文

版本遵循 [语义化版本](https://semver.org/lang/zh-CN/)。核心里程碑：`0.4.0`（2026-12-13）聚焦日常防打扰（仅失焦提醒、临时静音）、Markdown 清洗朗读、设置页分组瘦身与文档重写；`0.3.x` 系列完成 DSH `0.1.2` → `0.3.0-rc.1` 兼容适配、宿主 UI 对齐与子 Agent 提醒过滤。

## [0.4.1]

### 修复（DSH 0.4.0-rc.1 适配）
- **优先适配冒号服务键 `uiSession:sessionStatus`**：DSH `0.4.0-rc.1` 起将 Cordis 关联子服务键从 `.` 改为 `:`（`@deepseek-ai/cordis@4.3.0` 仅提供临时过渡归一化补丁 P19）。插件现优先读取并注入 `uiSession:sessionStatus`，同时保留 `uiSession.sessionStatus` 回退以兼容 DSH `0.3.0`，并在订阅绑定中按服务实例引用去重、幂等释放，避免过渡补丁导致重复订阅。
- **清理 `ChatSnapshot.legacy` 及 `< 0.3.0` 兼容分支**：DSH `0.4.0-rc.1` 已移除 `ChatSnapshot.legacy`；`finalTextOf()` 现直接倒序读取 `chat.order` + `chat.nodes.get()` 下的 `assistant-step` 节点，同时移除面向 DSH `0.2.x` 的 `uiSession.sessionStatus` 属性回退与 3 秒延迟告警。
- **明确兼容范围（DSH `0.3.0` – `0.4.0`）**：`engines.dsh` 提升为 `>=0.3.0-rc.1`，在 README（中/英）写明“仅保证当前及前一个次版本兼容”的维护策略（更早宿主可继续使用插件 `0.4.0`）。

## [0.4.0]

### 新增
- **仅失焦时提醒**：开启后仅在切走窗口或标签页处于后台时提醒，正盯着 DSH 看时不打扰。
- **临时静音**：支持在设置页一键静音 **30 分钟 / 1 小时 / 持续静音**（未到期前显示截止时刻，切回「关」可立即恢复）。
- **语音朗读音色选择 + Markdown 自动清洗**：
  - 在「语音朗读」新增本机浏览器音色选择器（基于 `speechSynthesis.getVoices()`，当前语言音色排在前列）。
  - 「朗读输出」在念出助手最后一条回复前，纯本地清除围栏代码块（播报「代码已省略」）、表格分隔线、HTML 标签、Markdown 链接/标题/引用/列表符与行内反引号，保留 `snake_case` 标识符下划线。
- **系统通知升级**：通知标题带上当前会话名，点击通知会自动切换到触发提醒的会话（在浏览器同窗口内也会切回标签页；桌面端窗口置顶受限于操作系统/Electron 焦点策略）。

### 改进
- **设置页分组收纳**：将零散开关重排为「基础」「提醒类型」「语音朗读」「高级与调试」四组；默认隐藏「语音朗读」，只有至少一类提醒选了「语音」时才展开；「界面语言」与「调试浮条」沉入底部，自动语言模式优先跟随 DSH 宿主语言。
- **「静音」改名为「无声（仅通知）」**：明确区分“仅弹通知不出声”与“关闭该类左侧开关”。
- **调试浮条完善**：开启「调试浮条」后，除了顶部宿主 Toast 也会向浏览器控制台输出 `console.debug` 日志，方便排查问题。
- **DSH 0.3 准确度提升**：审批详情优先读取本地化 `displayReason`，错误检测补充支持 `completionFailed`；移除「发生错误」旧的“尚未实测”提示。
- **自定义音色体验完善**：增加超 2MB 与 `localStorage` 存储空间不足报错、未上传音频点试听提示，以及「已上传」状态展示与「清除」按钮。
- **重写文档**：重写 `README.md`、`README.en.md`、`ROADMAP.md` 并同步更新 `SECURITY.md` 与包简介。

### 移除
- **移除实验性「卡住 / 停滞检测」**：基于 `updatedAt` 的停滞判定误报高且占用了两行设置项，已从核心体验中移除。

### 修复
- **关闭某类提醒开关后不再漏出通知与浮条**：此前某类右侧音色未设为静音时，关闭左侧开关仍会弹出系统通知、调试浮条并启动重复计时器；现关闭左侧开关会完整拦截整条提醒链路。

## [0.3.19]

### 新增 / 改进
- **新增「子 Agent 提醒」开关（默认关闭）**（回应 [#3](https://github.com/Machine-126/dsh-alert-sound/issues/3)）：主 Agent 并发启动多个子 Agent（含 workflow 子任务、Agent Team 成员）时，默认不再为每个子 Agent 的「输出完成 / 发生错误 / 卡住」单独响铃或触发错误重复提醒；普通后台会话、手动 Fork 会话与 `side` 会话不受影响（通过 `SessionSummary.origin === "subagent"` 与 `sessions.subagentAddress(id)` 精确识别）。
- **保留子 Agent 阻断交互提醒**：即便关闭「子 Agent 提醒」，子 Agent 触发的「需要审批 / 需要回答」仍照常响铃，避免主任务在后台无声卡住。

## [0.3.18]

### 修复（DSH 0.3.0-rc.1 适配）
- **适配拆分后的 `uiSession.sessionStatus` 子服务**：DSH `0.3.0-rc.1` 将 `sessionStatus` 从 `uiSession` 拆至独立包 `@deepseek-ai/dsh-client-ui-session-status`（Cordis 子服务 `uiSession.sessionStatus`），且未声明 `inject` 直接读取点分属性会被 Cordis 拦截抛错。插件现优先注入并订阅 `uiSession.sessionStatus`，同时保留带异常保护的 `uiSession.sessionStatus` 属性回退路径，兼容 `0.2.0-rc.2`–`0.2.2-rc.5`。
- **延迟旧宿主降级告警**：仅在确认无 `uiSession.sessionStatus` 子服务也无旧版属性 3 秒后再打印警告，避免 `0.3.0-rc.1` 上 `uiSession` 先于 `uiSession.sessionStatus` 就绪时误报。
- **清单与对等依赖**：`dsh.client.inject` 补充 `@deepseek-ai/dsh-client-ui-session-status`；`peerDependencies.react` 放宽为 `^18.2.0 || ^19.0.0`，匹配 `0.3.0-rc.1` 的 React 19 升级。

## [0.3.17]

### 改进
- **设置页与悬浮提示改用宿主自己的 UI 与主题**（来自 PR [#2](https://github.com/Machine-126/dsh-alert-sound/pull/2)，感谢 [@rngfbbbffhjgggd-commits](https://github.com/rngfbbbffhjgggd-commits)）：设置页改成宿主的竖排字段语法（标签在上、控件在下、字段间 0.5px 分隔线），开关与按钮直接用 `ui-primitives` 的 `Switch` / `Button`，颜色与圆角走 `--dsw-*` 主题变量 —— 深浅色 / 高对比主题自动跟随，不再有写死的灰色。
- **悬浮提示改为宿主的 `Toast` 组件**：顶部居中、滑入 + 固定 1 秒淡出，总时长仍是 3.6 秒；通知类别由前置的状态色点表达。⚠️ 宿主自己的提示也在同一位置，两者恰好同时弹出时会重叠。
- **设置页不再自绘「🔔 提醒音设置」标题**：设置导航的条目已经写着页面名，面板里再画一个只是重复。
- **表单可访问性**：下拉框与音量滑杆补上了无障碍名称（`aria-label`，滑杆另有 `aria-valuetext`），勿扰起止时间与每类音色各有独立名称 —— 屏幕阅读器不再只念一串"组合框"。

### 修复
- **PR #2 里「用了宿主 Button」实际没生效**：`ui-primitives` 的 `Button` 由 `forwardRef` 创建，`typeof Button === "function"` 恒为假 → 试听 / 恢复默认一直在用兜底按钮。改为真值判断后，宿主按钮的焦点环与禁用态才真正生效。
- **关闭「悬浮提示」时不再缓存一条待显示的提醒**：此前关着开关也会记录消息，重新打开时会立刻冒出一条过期的横幅。

## [0.3.16]
### 修复
- **完成提醒的语音只念固定短语、没有正文**（0.3.15 引入）：0.3.15 把取文改走 rc2 主路径 `ChatSnapshot.order` + `nodes.get(key)`，但节点判断仍沿用旧事件层的形状 `n.kind === "assistant"` + `n.blocks`。rc2 的 `chat` target 里助手节点是 **`kind: "assistant-step"`**、正文在 **`node.data.blocks`**（`kind: "assistant"` + `node.blocks` 属 trajectory 事件层），两者永不匹配 → `finalTextOf` 恒返回 `""` → 只念「输出完成」。现**两种形状都认**，向后兼容。
- **「朗读输出」成为真正的开关**：此前它只控制"是否订阅激活 chat target"与截断上限（120 / 400 字），**关着也会把正文前 120 字念出来**，与 README 及设置页提示（"开启后才朗读最后回复"）相反。现在关闭即**只念固定短语**，且**不再为该会话建 conversation binding**（隐私表述与实际行为一致）。

## [0.3.15]
### 修复（DSH 0.2.0-rc.2 适配，破坏性变更）
- **启动注入 `timer` 会让整个 `dsh web` 起不来**：0.1.7 起客户端 `client/runtime` 被拆掉后，浏览器 Cordis 树里**没有任何行提供 `timer`**（`cordis-plugin-timer` 只剩 host 行）。插件注入它会永久 `pending`，而启动审计（`boot-client.ts` 的 `assertEntriesActive`）把 pending 条目判为失败并抛错 → **整个前端白屏**。现改为**不注入任何服务**，提示条/看门狗/重复提醒/停滞检测改用 `ctx.effect(() => setTimeout/setInterval)` 自持原生定时器（随插件 fiber 释放）。
- **审批/提问提醒全哑**：`ctx.uiSession.pendingInteractions`（0.1.2 起的公开 observable）在 rc2 已变成私有实现，公开面是 **`sessionStatus`**（`HostObservable<Map<SessionId, { running, pendingInteraction, completionUnread }>>`）。现改读/订阅 `sessionStatus`，详情节字段（approval 的 `toolName`/`reason`、question 与 plan-review 的 `questions[]`）不变。
- **「仅当前会话」范围会完全不响**：rc2 的 `SessionListState` 已无 `current`；该事实改为会话行的 `retainedBy.mainView` 计数（主区域持有引用者即“当前会话”）。
- `running` 改以 **`sessionStatus.running` 为准**（list 行的 `running` 在 rc2 只是 Host 列表成员的展示回退），避免为不在 Host 列表里的会话误报完成。
- 「朗读输出」取最后一条助手回复时，**优先走 `ChatSnapshot.order` + `nodes.get(key)`** 这一 rc2 主路径，`legacy.nodes` 退为兜底。
- 清单：`dsh.client.inject` 里已消失的 `@deepseek-ai/dsh-client-runtime`（及不再使用的 `dsh-client-connection`）替换为**实际消费其服务**的四个包；补 `dsh.manifestVersion: 1` 与 `engines.dsh: ">=0.2.0-rc.2"`。

## [0.3.14]
### 发布链（无插件行为变更）
- 发布改用 **GitHub Actions + OIDC trusted publishing + staged publishing**：推 `v*` tag → CI 只把版本提交到 npm 暂存区 → 由维护者用 2FA 批准后才公开（包内代码与 0.3.13 一致）。
- `publishConfig.registry` 固定为 `registry.npmjs.org`（本机默认 registry 是淘宝镜像）。

## [0.3.13]
### 修复
- **提示音只有尾音**（老问题）：根因是**输出设备的启动延迟**——提醒间隔久，音频设备处于省电/空闲态，唤醒需 ~150ms，而首音只有 0.18s，于是开头被吞。修法：每次播提示音前排 **200ms 静音预热**再排真音符。

## [0.3.12]
### 文档
- 补 0.3.11 的 CHANGELOG 条目、统一日期标注、修正 `ROADMAP.md`「现状」段（五类、恢复默认、自定义音色键）。

## [0.3.11]
### 文档
- README（中/英）与代码对齐：五类提醒、**要求 DSH ≥ 0.1.2**、恢复默认设置、隐私/致谢的字段表述、通知类型的触发条件。
- 新增本 `CHANGELOG.md`；`ROADMAP.md` 的 v0.3 兼容性小节补齐 v0.3.3–0.3.10 脉络。

## [0.3.10]
### 修复
- 语音兜底**防重入**：看门狗触发时的 `speechSynthesis.cancel()` 会再次触发 `onerror`，不加标志会让兜底提示音播两遍。

## [0.3.9]
### 修复
- **完成提醒不再静音**：浏览器 `speechSynthesis` 会静默丢弃 utterance（`speak()` 已调用但 `onstart` 永不触发，既无声也无报错）。现加 **1 秒看门狗 + 各类提示音兜底**（审批→警醒 / 提问→轻点 / 完成→叮咚 / 错误·卡住→低沉）+ 启动时 `getVoices()` 预热。

## [0.3.8]
### 文档 / 体验
- 修正过时文案（底部提示原写“会用中文朗读”，实际随界面语言）与文件头注释（四类 → 五类）。
- 「恢复默认设置」加**二次确认**，避免误点清空。

## [0.3.7]
### 修复
- 修 v0.3.6 引入的**回归**：重建挂起基线时误重置 `running`，会吞掉当轮「完成/失败」（新增 `reseedPending()`，只刷新 pending、不碰 running）。

## [0.3.6]
### 修复（复查）
- 提示音队列的“释放”改为按**实际排程**计时，避免 context 晚启动时与下一条重叠。
- 挂起基线在 `uiSession` 就绪后重建，避免刷新页面时对既有挂起误报。
- 槽位注册改用 `ctx.inject(["slots"], …)`（消除同一类“服务晚到则永不注册”的隐患）。

## [0.3.5]
### 文档
- 「发生错误」加“**尚未经作者实测**”免责说明。
- 说明**只有打开「停滞检测」，第 5 类「卡住」提醒才会触发**。

## [0.3.4]
### 新增 / 文档
- 新增 **「恢复默认设置」** 按钮。
- 重写「朗读输出」说明，点明它**只对「语音」音色生效**。

## [0.3.3]
### 修复
- 等 `AudioContext.resume()` 完成再排程 + 加大启动余量（治“只播尾音”）。
- 语音播报前不再无条件 `cancel()`（会吞掉新句开头）。
- 新增**播放队列**：同一时刻的多条提醒串行播放，不再互相打断。

## [0.3.2]
### 修复
- **完成/失败完全不响**：会话列表订阅用 `ctx.get("sessions")` + 早退，服务未就绪时**订阅从未建立**；改用 `ctx.inject(["sessions"], …)`。

## [0.3.1]
### 修复
- 恢复“朗读最后回复”：DSH 0.1.2 移除了快照里的 `chat`，改从会话视图 `uiConversation.binding(id).target('chat')` 取最后一条助手文本。

## [0.3.0]
### 修复（DSH 0.1.2 兼容，破坏性变更）
- `SessionSummary.pendingInteraction` 与 `SessionSnapshot.pending` / `chat` 已被核心移除；审批/提问改读 **`ctx.uiSession.pendingInteractions`**，失败检测改用 `lastAgentError`。

## [0.2.1]
### 修复
- 包名改为 scoped（`@machine-126/dsh-alert-sound`）后，客户端 bundle 注册 id 未同步 → 修正 “loaded without registering” 报错。
- 规范化 `repository.url`。

## [0.2.0]
### 变更
- 完成 A–I 全部功能：i18n（zh/en）、语音朗读、重复提醒、浏览器系统通知、自定义音色上传、停滞检测（实验性）、勿扰时段、语音语速、悬浮提示开关。
- 包名改为 scoped 并发布到 npm。

## [0.1.0]
- 首个版本：四类提醒（审批 / 提问 / 完成 / 错误）+ 合成音色 + 设置页。
