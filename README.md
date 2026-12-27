# dsh-alert-sound

<div align="center">
  <b>不用盯着屏幕，也能知道 DeepSeek Harness 什么时候在等你</b><br /><br />
  <a href="https://www.npmjs.com/package/@machine-126/dsh-alert-sound"><img alt="npm version" src="https://img.shields.io/npm/v/@machine-126/dsh-alert-sound" /></a>
  <a href="https://www.npmjs.com/package/@machine-126/dsh-alert-sound"><img alt="npm downloads" src="https://img.shields.io/npm/dm/@machine-126/dsh-alert-sound" /></a>
  <a href="https://github.com/Machine-126/dsh-alert-sound/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Machine-126/dsh-alert-sound" /></a>
  <a href="https://opensource.org/licenses/MIT"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
  <a href="https://www.npmjs.com/package/@deepseek-ai/dsh?activeTab=versions"><img alt="支持的 DSH 版本：0.3.0-rc.1+" src="https://img.shields.io/badge/DSH-0.3.0--rc.1%2B-4d6bfe" /></a>
  <br /><br />
  <a href="./README.md"><b>中文</b></a> · <a href="./README.en.md">English</a>
</div>

## 为什么需要它

DSH 跑一个任务经常要几分钟到几十分钟。人在切窗口、在开会、在写别的东西的时候，最怕的不是慢，而是**它跑完了、卡住了、不知道怎么办，在那里傻等**——审批挂在窗口里、问题悬着没人答，整个任务就一直原地卡着。

这个插件把「老大，现在怎么办？」变成**声音**：不同场景配不同提示音，或者直接念出它在问什么、哪里出错了。你可以去干别的，听到了再回来处理。

## 核心特性

- **四类场景，各自区分**：需要审批 / 需要回答 / 输出完成 / 发生错误，每种都有独立开关、音色和试听按钮。
- **支持语音直说内容**：选「语音」时，审批会念出工具名和原因，提问会念出问题原文；开启「朗读输出」后，回答完成还能直接念出最后一条回复（自动略过代码块和 Markdown 符号）。
- **只在该叫的时候叫**：可开启「仅失焦时提醒」，正盯着窗口时不打扰；开会或录屏也能一键临时静音；并发启动多个子 Agent 时默认只保留它们的审批和提问，不被海量“已完成”刷屏。
- **不漏掉重要卡点**：审批和提问没处理前会按间隔重复提醒；万一浏览器语音合成卡住，会自动回退成提示音，不会无声错过。
- **系统通知带上会话名**：多任务并行时一眼看清是哪个会话在找你，点击通知会直接切到对应会话。
- **完全本地运行**：不发起任何网络请求，不上传对话内容。

## 安装

推荐从 npm 安装（无需额外构建授权）：

```sh
dsh plugin --profile web add @machine-126/dsh-alert-sound
```

> 请把 `web` 换成你实际使用的 profile 名称——**桌面端通常是 `desktop`**。如果不确定，可以先执行 `dsh plugin --profile <名称> list` 查看。

也可以直接从 GitHub 安装（纯客户端 JS，无构建步骤）：

```sh
dsh plugin --profile web add github:Machine-126/dsh-alert-sound
```

或者从本地源码目录安装（**需使用绝对路径**）：

```sh
dsh plugin --profile web add D:\path\to\dsh-alert-sound
```

装完后**重启 DSH**（桌面端通常需要重启才会加载新插件），接着打开 **设置 → 提醒音** 即可调整。

## 四类提醒与音色

| 提醒类型 | 触发时机 | 默认音色 | 浮条色点 |
|---|---|---|---|
| 需要审批 | Agent 准备执行敏感操作，等你点允许 | 警醒 | 琥珀 |
| 需要回答 | Agent 主动提问，等你回复 | 轻点 | 紫 |
| 输出完成 | 这一轮回答结束 | 叮咚 | 绿 |
| 发生错误 | 本轮执行出错 | 低沉 | 红 |

可选音色：**叮咚 / 低沉 / 轻点 / 警醒 / 语音 / 自定义 / 无声（仅通知）**。

- **「语音」与「朗读输出」的关系**：审批和提问选「语音」后就会念出详情；「输出完成」出于性能和隐私考虑，默认只念“输出完成”，只有同时打开**「朗读输出」**才会去读取并念出最后一条回复（最多 400 字）。
- **「无声（仅通知）」vs 左侧开关**：选「无声（仅通知）」适合只想静默弹系统通知不出声的场景；如果把左侧开关直接关掉，这一类就不会触发任何声音或通知。
- **「自定义」音色**：支持上传 2MB 以内的本地音频（可随时清除），全部存在当前浏览器的 `localStorage` 里。

## 设置说明

打开 **设置 → 提醒音**，设置项按使用频率分成 4 组：

| 分组 | 选项 | 说明 | 默认值 |
|---|---|---|---|
| **基础** | 音量 | 0%–200% 主音量控制 | 70% |
| | 临时静音 | 关 / 30 分钟 / 1 小时 / 持续静音 | 关 |
| | 提醒范围 | 所有会话 / 仅当前正在看的会话 | 所有会话 |
| | 仅失焦时提醒 | 开启后，仅在切走窗口或后台标签页时提醒 | 关 |
| | 子 Agent 提醒 | 关闭时屏蔽子 Agent / 工作流的完成与错误刷屏，仅保留其审批和提问 | 关 |
| | 重复提醒 | 审批/提问未处理前按间隔重播（关 / 10 秒 / 20 秒 / 30 秒） | 每 20 秒 |
| | 系统通知 | 弹出系统级通知（带会话标题，点击可切到该会话） | 关 |
| **提醒类型** | 4 类提醒行 | 各自独立配置开关、音色、试听，以及自定义音频的上传与清除 | 全部开启 |
| **语音朗读** | *(条件显示)* | **只有至少一类选了「语音」时才会展开这一组** | — |
| | 朗读输出 | 回答完成时念出最后一条回复（自动过滤代码块和 Markdown 符号） | 关 |
| | 语音语速 | 慢 / 标准 / 快 | 标准 |
| | 语音音色 | 自动 / 选择本机浏览器支持的语音合成声音 | 自动 |
| **高级与调试** | 勿扰时段 | 每天固定整点区间内全部静默 | 关 |
| | 界面语言 | 自动（跟随 DSH 宿主语言）/ 中文 / English | 自动 |
| | 调试浮条 | 触发提醒时在顶部显示浮条并在控制台打印日志，排查问题用 | 关 |

页面底部提供 **恢复默认设置** 按钮（带二次确认，不会删掉你上传的自定义音频）。

## 兼容版本

> 维护策略：仅保证当前最新次版本及前一个次版本（目前为 `0.3.0` – `0.4.0`）的兼容性，更早版本不做保证。

| DSH 版本 | 支持情况 |
|---|---|
| `0.4.0-rc.1` | 全部功能正常（当前实机验证版本，已适配 `uiSession:sessionStatus`） |
| `0.3.0-rc.1` – `0.3.0-rc.5` | 全部功能正常 |
| `< 0.3.0` | 不再保证兼容（旧宿主请安装插件 `0.4.0`） |

## 常见问题

**1. 装完没有声音？**
浏览器规定网页必须先有一次点击或键盘操作才能发声——**先在页面任意位置点一下**再试。如果还是没响，检查总音量是不是 0、「临时静音」和「勿扰时段」是否打开、该类是不是设成了「无声（仅通知）」，或者是否开了「仅失焦时提醒」却一直停在当前窗口。

**2. 只听到音符尾巴，开头好像被吞了？**
因为音频设备休眠唤醒大约有 100 多毫秒延迟，插件已在每次播放前加了 200ms 静音预热。如果特定设备仍然出现，欢迎提 issue 并附上系统和浏览器环境。

**3. 语音只念了「输出完成」，没念回复内容？**
需要同时满足两件事：「输出完成」的音色选了**语音**，且展开的语音朗读分组里打开了**朗读输出**。另外，如果这个会话目前处于后台（没有打开它的对话正文视图），浏览器拿不到回复原文，也会退回只念“输出完成”。

**4. 点系统通知切换到了对应会话，但桌面端窗口没有自动弹到最前面？**
受操作系统和 Electron 安全策略限制，网页侧的 `window.focus()` 只能在浏览器同窗口切换标签页时把标签切回前台；在 DSH 桌面端或从其他软件切回来时，系统会阻止渲染层主动抢占焦点，目前需手动点一下任务栏图标切回窗口。

**5. 万一版本不兼容导致界面异常，怎么卸载？**
```sh
dsh plugin --profile <你的profile> remove @machine-126/dsh-alert-sound
```

## 隐私说明

- **零网络请求**：插件不连接任何外部服务器，也不采集统计数据。
- **只读内存状态**：仅在浏览器内存里读取运行状态、挂起交互详情、会话标题与报错信息；只有打开「朗读输出」时，才会临时读取最后一条回复文本用于本地语音合成。
- **本地存储范围**：唯一写入磁盘的是浏览器 `localStorage` 里的你的配置（`dsh-alert-sound.v1`）和上传的自定义音频（`dsh-alert-sound.custom.v1`）。

## 路线图与变更

- 规划与进展：[ROADMAP.md](./ROADMAP.md)
- 版本历史：[CHANGELOG.md](./CHANGELOG.md)

## 致谢

设计思路和插件结构参考了以下开源项目，**代码为独立实现，未复用其中任何源码**：

- 状态监听思路（从运行状态与挂起交互推导提醒）：[dsh-session-notification](https://github.com/dingyi222666/dsh-session-notification)（BSD-3-Clause）
- 完成提示音概念：[dsh-chime](https://github.com/HtO404/dsh-chime)（Apache-2.0）
- Web 客户端插件结构参考：官方 `docs/user/develop/basic/publish.md`，以及 [dsh-plugin-tts](https://github.com/1624318455/dsh-plugin-tts)、[dsh-status-rotator](https://github.com/01Virex/dsh-status-rotator)、[dsh-web-ui-notify](https://github.com/omdsh-dev/dsh-web-ui-notify)

内置合成音色为原创波形设计，二次分发或参考请保留本致谢。

## 关于本项目

由 [@Machine-126](https://github.com/Machine-126) 负责需求定义与实机验收，代码全程由 AI 编程代理协助开发。单人业余维护，如果遇到 Bug 或有好点子，欢迎来 [Issues](https://github.com/Machine-126/dsh-alert-sound/issues) 交流。

## 许可

[MIT](./LICENSE)
