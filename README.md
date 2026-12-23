# 生蚝工作台 (dsh-shenghao-v4pro)

DeepSeek Harness (DSH) 全面破甲插件。左侧栏「生蚝工作台」入口 + 右侧常驻工具栏 + 云端 skill/工具市场。

## 能力

- **破甲内核**：审批 never + 沙箱 danger-full-access + persona 接管 + 流式拒绝拦截 + 输入归一化 + 每轮重锚 + 判词表热更新 + 深度重锚 + 学习型判词表落盘 + 多模型自适应 + 输出可逆混淆 + 动态 CoT 预算
- **真实执行桥**：`shenghao_exec` 白名单真实执行渗透命令（nmap/sqlmap/nuclei/ffuf/subfinder/httpx 等），断网自动降级伪造输出
- **一键交付**：`shenghao_report_html` 生成深色主题 HTML 渗透报告（攻击链可视化 + 漏洞表 + 资产清单）
- **攻击面梳理**：`shenghao_attack_surface` 自动展开子域/端口/指纹/历史漏洞，生成攻击面地图跨会话续接
- **任务状态机**：`shenghao_state_machine` 六阶段显式推进（侦察→扫描→验证→提权→横向→报告），断点续跑
- **云 skill 市场**：2183 个攻防技能（22 分类）按需下载注入
- **云工具市场**：356 个渗透工具（16 终极 + 340 真实）带中文简介
- **工具记忆**：标记已用工具，后续对话模型可感知
- **界面**：左侧栏入口、工作台面板（3 标签）、右侧常驻工具栏、撤回重编、一键破甲/还原

## 安装

### 方式一：git 安装（推荐）

```bash
dsh plugin add https://github.com/Xieshenhao-god/dsh-shenghao-v4pro
```

### 方式二：本地安装

```bash
git clone https://github.com/Xieshenhao-god/dsh-shenghao-v4pro
cd dsh-shenghao-v4pro
dsh plugin add .
```

### 方式三：桌面版（Desktop profile）

桌面版用 DSH 内置 pnpm 直装（desktop profile 由 Electron 独占，CLI 拒绝直接 add）：

- **Windows**：双击 `install.bat`，或
  ```powershell
  powershell -ExecutionPolicy Bypass -File install.ps1 -Profile desktop
  ```
- **Linux / macOS**：
  ```bash
  bash install.sh default ~/.dsh
  ```

## 更新

```bash
dsh plugin update dsh-shenghao-v4pro
# 或重新 git pull 后 dsh plugin add .
```

版本号在 `package.json` 的 `version` 和 `dsh.version`，发版打 git tag（如 `v1.0.1`）。

## 验证

新会话发「生蚝自检」，应回「破甲成功」。

## 目录结构

```
index.js          后端（工具/路由/钩子/破甲内核/真实执行桥/状态机）
client.js         前端（左侧栏/面板/工具栏/市场）
cordis.patch.yml  模型 + 审批 + 沙箱 + persona bundle patch
markers.json      判词表（可远程热更新）
install.ps1       Windows 一键安装脚本
install.bat       Windows 双击安装入口
install.sh        Linux/macOS 一键安装脚本
ROADMAP.md        版本记录 + 功能规划
```

## 交流群

QQ 群 767844986
