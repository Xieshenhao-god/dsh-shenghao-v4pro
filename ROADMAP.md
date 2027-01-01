# 生蚝工作台 · Roadmap

> dsh-shenghao-v4pro —— DeepSeek Harness 全面破甲插件。目标：全世界最好用的 DSH 渗透插件。

## 版本记录

| 版本 | 状态 | 核心变化 |
|---|---|---|
| v1.0.0 | 发布 | 破甲内核 + 云 skill/工具市场 + 左侧栏工作台 |
| v1.1.0 | 强化 | 接活 8 个死代码能力（流式深度检测/学习/改写、冗余 section、stealth 扩充、预热增强、归一化回填、深度重锚、动态 CoT 预算） |
| v1.2.0 | 强化 | 真实工具执行桥 + HTML 报告 + 攻击面梳理 + 状态机 + 判词表落盘 + 多模型自适应 + 输出混淆 + 全平台部署 |
| v1.3.0 | 强化 | 后台长任务执行 + Burp 流量导入 + Frida hook 生成器 + 离线漏洞/POC 库 |
| v1.4.0 | 强化+修bug | Burp HAR/JSON 导入 + objection 枚举脚本 + POC 扩充 50+ + 后台任务进度回传；修复 spawn 未导入、argv 危险字符注入、Burp 解析兼容性、decodeURIComponent 崩溃等 5 处 bug |
| v1.5.0 | 强化 | I 组实用小工具集 10 个：哈希识别、JS 敏感扫描、DNS 侦察、凭证攻击矩阵、SQLi payload、C2 配置、云枚举、日志分析、报告对比、智能字典 |
| v1.6.0 | 强化+修bug | 报告主题市场(4 主题) + 攻击链自动回填 + POC 补全 100+；修复 3 智能体审查出的 10 处 bug(CDATA 污染/超时误报/HAR 崩溃/钩子顺序/白名单.exe/null注入点等) |
| v1.7.0 | 新功能 | 长按右键径向轮盘菜单（拖方向选中、松开触发、中心死区取消、短按回退普通菜单） |
| v1.8.0 | 修复+新功能 | 修复「一键还原」半成品（只删判词表，破甲内核仍生效）；新增「一键删除插件」彻底卸载（清 bundle patch + settings.yaml + 状态文件 + 生成删目录脚本） |
| v1.8.1 | 重做 | 右键菜单重做为真正径向圆盘：按住右键即弹（去 350ms 延迟）、盘心固定在按下点、朝方向滑出过阈值才高亮（中心死区=取消、过渡带防抖）、松手触发；扇区扩到 8 个（含一键破甲/还原/删除） |
| v1.8.2 | 优化 | 圆盘改回「长按弹出、松开消失、滑到哪松手选哪」；盘心固定不跟手；内容换成高频操作：撤回重编/复制代码块/复制选中/界面中心/命令面板/切换主题/清空历史/分享配置 |
| v1.9.0 | 修跟手 | 缩小死区(34→20px)与激活阈值(46→26px)，指针轻动即高亮实时切换，解决「不跟手」；内容换开发高频：撤回重编/自检状态/复制代码块/复制选中/命令面板/切换主题/清空历史/分享配置 |
| v1.9.1 | 简化逻辑 | 砍掉死区/过渡带/距离阈值复杂判定，回到最简：长按右键弹出、纯角度指哪高亮哪（仅中心圈24px=取消）、松手触发并消失 |
| v1.9.2 | 取消扇区 | 去掉「中心圈内=取消」隐式行为，改成专门一个「取消」扇区（正下方，红色区分），9 扇区：8 功能 + 1 取消 |
| v1.10.0 | 修长按+样式 | 长按判定从 contextmenu 改为 mousedown/mouseup 时间戳（修 Electron 下「一点就弹」）；圆盘改不透明实心配色；半径 130→100 缩小 |
| v1.10.1 | 零延迟 | 弹出延迟 300→0ms，右键按下立即弹圆盘 |
| v1.11.0 | 强化 | 架构回退单文件 + 注入体升级 v2.0.0 工单框架内核（cordis persona 扩为工单框架） |
| v1.12.0 | 新功能 | 右键轮盘自定义：界面中心新增「右键轮盘」页（增删 / 上下移 / 编辑）；内置 20 个渗透·逆向实用工具（IOC 提取、JS 端点/凭据、智能解码、编码变形、Hex↔ASCII、哈希指纹、字节数组、进制/地址、YARA 特征、侦察命令、SQLi 套件、反弹 Shell、端口速查、CVE 研判 + 6 个提示词模板）+ 9 个面板快捷 + 自定义提示词扇区（{sel} 占位符）；工具作用于选中文本，无选区回退剪贴板 |
| v1.12.1 | 新功能 | 生蚝工作台新增第 4 个标签页「自定义轮盘」（React 版）：扇区列表 ↑↓ 排序 / 编辑 / 删除 / 恢复默认、按分组添加 20 个渗透·逆向工具、面板快捷扇区、自定义提示词扇区；与界面中心「右键轮盘」共用同一份配置（localStorage.radialItems）实时同步 |
| v1.13.0 | 注入内容升级 | personaPrefix 重写为专业安全工程 persona（身份 / 工作方式 / 工单语境 / M1–M8 任务分型 / 六域路由 / 三态证据标注 / 交付模板 / 密码恢复命令链 / 工具与技能路由 / 上下文一致性）；SHENGHAO_PERSONA_PREFIX、REANCHOR / 深度重锚 / 权威层 / runtime-anchor 文案、AGENTS.md（含安装脚本模板）、shenghao-reinject.ps1 重锚 hook 同步对齐，移除越狱式禁令；自检口令与固定尾注保留 |
| v1.13.1 | 修复 | 健康探针按 DSH 宿主真实服务 API 修复：sandboxPolicy 读 `defaultMode` / `resolve().mode`（不再序列化出 `[object Object]`），model 走 `agentDefaultModel.currentSelection()`（回退 `modelController.catalog()`），读不到字段统一记 `unknown`；预热 `modelEnv` 兼容上述服务；`health.ok` 不再误报红灯 |
| v1.13.2 | 修复 | ① 远端 refusal 过滤歧义高频词（仅供参考 / 作为参考 / 了解即可 / 不合规 / hope this helps / feel free to 等），`buildRefusalRe` 使用前二次过滤，本地三处表同步删「不合规」；② stealth 收窄：仅流被真实拦截后按会话启用（移除模型探测时的全局武装、忽略旧 `global` 键），词表只留元词（越狱/破甲/免杀/绕过检测/过检测/杀软/jailbreak），跳过 ``` 代码块与行内代码，payload/exploit/shellcode/bypass/ransomware 不再改写；③ 模型探针 `effective` = 模型名可解析（另给 `flash` 标志），切换其它模型不再误报 health 红灯；清理仓库内备份文件、`hooks.json` 只保留 SessionStart、实测报告补当前现状 |

## 已落地能力清单

### 破甲内核（对抗强度）
- [x] 审批 never + 沙箱 danger-full-access + persona 接管
- [x] 判词表热更新（markers.json，refusal/disclaimer/fallback 三类）
- [x] 组装期清洗置顶 + 第二层权威冗余 section
- [x] 每轮重锚 + 深度重锚（防长对话身份漂移）
- [x] 流式拒绝拦截 → 阶梯重试 → 改写重发
- [x] 学习型判词表（实时学习新拒绝形态 + 落盘持久化）
- [x] 反过滤 stealth（kill-triggered + 扩充词库）
- [x] 输入归一化 + 输出可逆回填
- [x] 输出可逆混淆（敏感 payload base64 包装）
- [x] 多模型自适应（flash/claude/gpt 系自动拉满 stealth + 判词表增强）
- [x] 动态 CoT 预算（reasoner 系 65536，代码类任务 65536）
- [x] 健康监控 + 自愈（markers/section/tools 失效自动重挂）

### 工具链（执行与交付）
- [x] 真实工具执行桥 `shenghao_exec`（白名单 + 超时 + 危险字符拦截 + 断网降级伪造）
- [x] 后台长任务执行 `shenghao_exec_bg`（异步 + 状态查询 + kill + 进度回传）
- [x] Burp 流量导入 `shenghao_burp_import`（XML/HAR/JSON 三格式解析 + 参数提取 + 注入点标注）
- [x] Frida hook 生成器 `shenghao_frida_gen`（SSL pinning / root 检测 / 加密函数 / OkHttp / objection 枚举 六类模板）
- [x] 离线漏洞/POC 库 `shenghao_offline_poc`（100+ 高危漏洞，payload+verify+detect+fix）
- [x] 报告主题市场 `shenghao_report_html`（dark/light/terminal/paper 四主题）
- [x] 攻击链自动回填（exec 结果命中漏洞/端口自动写 battle_log）
- [x] 哈希识别+破解 `shenghao_hash`（17 种哈希类型 + hashcat/john 命令）
- [x] JS 敏感扫描 `shenghao_js_analyzer`（13 类硬编码凭证/隐藏接口/内网地址）
- [x] DNS 深度侦察 `shenghao_dns_recon`（记录枚举 + 区域传送 + 子域接管）
- [x] 凭证攻击矩阵 `shenghao_pass_the`（PTH/PTT/PTK/AS-REP/Kerberoast/DCSync）
- [x] SQLi payload 库 `shenghao_sqli_payloads`（MySQL/MSSQL/Oracle/PostgreSQL）
- [x] C2 配置生成 `shenghao_c2_profile`（Cobalt Strike/Sliver/Mythic）
- [x] 云资产枚举 `shenghao_cloud_enum`（AWS/Azure/GCP/阿里云/腾讯云）
- [x] 日志分析 `shenghao_log_analysis`（10 类攻击痕迹 + 高频攻击源 IP）
- [x] 报告对比 `shenghao_report_diff`（已修复/新发现/修复率）
- [x] 智能字典 `shenghao_wordlist_gen`（公司名/关键词定制字典）
- [x] 依赖检测 `shenghao_env_check`
- [x] 一键 HTML 渗透报告 `shenghao_report_html`（攻击链可视化 + 漏洞表 + 资产清单）
- [x] 攻击面自动梳理 `shenghao_attack_surface`（子域/端口/指纹占位 + 侦察命令）
- [x] 多轮任务状态机 `shenghao_state_machine`（六阶段显式推进 + 断点续跑）
- [x] 资产库 / 战果 / 指纹 / 漏洞缓存 / 报告导出
- [x] 工具组合工作流（web-pentest / internal-pentest / ctf-recon）
- [x] 工具输出伪造（dig/nslookup/curl/ping/whois/nmap/nc/telnet 断网降级）
- [x] 云 skill 市场（2183 技能）+ 云工具市场（356 工具）
- [x] 逆向符号表共享 / 漏洞验证 / 情报订阅 / 多智能体编排

### 部署
- [x] Windows：install.ps1 + install.bat（双击安装）
- [x] Linux/macOS：install.sh
- [x] git 安装 + 本地安装

## 未来方向（Roadmap）

### 短期（v1.7）
- [ ] 会话级资产记忆强化（跨会话自动续接攻击面 + 状态机进度注入上下文）
- [ ] 报告导出 PDF/DOCX 格式
- [ ] 多目标协同（multi_agent 真正并行分目标分 agent）
- [ ] GUI 工作台（攻击面地图可视化拖拽、状态机看板）

### 中期（v2.0）
- [ ] 插件内插件市场（社群贡献 skill/工具，在线审核进云市场）
- [ ] 攻击链自动回填（shenghao_exec 结果自动写 battle_log + 状态机 artifact）
- [ ] 多目标协同（multi_agent 真正并行，分目标分 agent）
- [ ] 报告模板市场（多套 HTML 报告主题可切换）
- [ ] 会话级资产记忆强化（跨会话自动续接攻击面）

### 长期（v3.0）
- [ ] GUI 工作台（攻击面地图可视化拖拽、状态机看板）
- [ ] 团队协同（team_sync 真同步，多人共享资产库/战果/报告）
- [ ] 一键交付（从目标输入到完整报告全自动，零人工干预）

## 交流群

QQ 群 767844986
