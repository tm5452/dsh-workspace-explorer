<p align="center">
  <img src="assets/card-icon.svg" width="88" alt="">
</p>

<h1 align="center">DSH 工作区资源管理器</h1>

<p align="center">在 DeepSeek Harness 里浏览文件、预览文档，把选中的内容引用到对话中。</p>

<p align="center">
  <a href="https://github.com/tm5452/dsh-workspace-explorer/releases/latest"><img src="https://img.shields.io/npm/v/dsh-workspace-explorer/latest?label=stable&amp;color=16845B" alt="正式版"></a>&nbsp;<a href="https://github.com/tm5452/dsh-workspace-explorer/releases"><img src="https://img.shields.io/npm/v/dsh-workspace-explorer/beta?label=beta&amp;color=8854C4" alt="预发布版"></a>&emsp;<a href="https://www.npmjs.com/package/dsh-workspace-explorer"><img src="https://img.shields.io/npm/dm/dsh-workspace-explorer?logo=npm&amp;label=npm&amp;color=CB3837" alt="npm 月下载量"></a>&nbsp;<a href="https://github.com/tm5452/dsh-workspace-explorer/releases"><img src="https://img.shields.io/github/downloads/tm5452/dsh-workspace-explorer/total?logo=github&amp;label=downloads&amp;color=2674C8" alt="GitHub 累计下载量"></a>
  <br>
  <a href="https://github.com/tm5452/dsh-workspace-explorer/actions/workflows/build-check.yml"><img src="https://img.shields.io/github/actions/workflow/status/tm5452/dsh-workspace-explorer/build-check.yml?branch=main&amp;label=build" alt="主分支构建状态"></a>&nbsp;<a href="LICENSE"><img src="https://img.shields.io/github/license/tm5452/dsh-workspace-explorer?label=license&amp;color=667085" alt="MIT 许可证"></a>&emsp;<a href="#安装与平台"><img src="https://img.shields.io/badge/desktop-Windows%20%7C%20macOS%20%7C%20Linux-526982" alt="支持 Windows、macOS 和 Linux"></a>&nbsp;<a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/languages-8-087F8C" alt="支持 8 种语言"></a>
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="https://github.com/tm5452/dsh-workspace-explorer/releases/download/v1.4.6/dsh-workspace-explorer-1.4.6.tgz">下载 1.4.6</a> · <a href="https://github.com/tm5452/dsh-workspace-explorer/releases/tag/v1.4.6">版本说明</a>
</p>

<p align="center">
  <img src="docs/screenshots/1.3.0-floating-preview.png" width="880" alt="在浮窗中预览视频，右侧栏继续浏览文件">
  <br>
  <sub>浮窗预览视频，侧栏继续浏览文件 · 桌面版 v1.3.0 界面示例</sub>
</p>

支持 Windows、macOS 和兼容的 Linux 桌面宿主。界面跟随 DSH 的语言设置，支持简体中文、英语、俄语、日语、德语、法语、西班牙语和葡萄牙语。欢迎通过 [PR](CONTRIBUTING.md) 修订翻译或调整长文本排版。

在「设置 → 电脑文件资源管理器 → 文件打开预设」中可选择「默认」「浏览后细看」或「全屏阅读」。首次使用时，单击文件会展开底部预览，双击文件或点击会话文件会打开小窗。选择「浏览后细看」可将双击交给系统默认应用。原来设为「会话旁阅读」的打开方式会改用小窗。

拖动已吸附小窗的顶栏时，鼠标到右边缘的距离保持不变，左边缘随宽度调整。普通拖动和屏幕边界限制保持原有行为。

## 1.4.6 正式版

在 DSH 的「插件 → 添加插件」中输入 `dsh-workspace-explorer`，或选择本地安装包 `dsh-workspace-explorer-1.4.6.tgz`，安装后完全退出并重新启动 DSH。[查看更新记录](CHANGELOG.md)

桌面端单击 AI 回复中的本地文件链接或交付卡片，由插件定位文件并按设置打开。点击变更列表中的单个文件先看当前内容，点「＋/−」切换到该轮差异，可并排查看或自动换行。文件已删除时打开原生差异窗口。打开统一格式的 diff 补丁可切换增删行着色。

在「通用布局 → 地址栏」分别设置「收藏夹」和「仅浏览工作区」。新安装默认折叠到工具栏「…」，原有显示偏好会保留。「视图调整」在首组末尾。下一组只显示折叠的按钮。点收藏夹打开二级菜单，点工作区按钮直接切换限制。

文件浏览和预览窗中的滚动条只在滚动时显示，停滚 1 秒后渐隐。移动指针或切换窗口不会唤出滚动条。

「减少动态效果」位于文件打开预设的第四格，独立于三种预设。侧列快捷项右键选中后，可用默认应用打开文件或在新标签中定位。

**插件启用后，所有页面都显示完整设置。** 「远程访问」默认折叠，点击标题展开。 在「设置 → 电脑文件资源管理器 → 远程访问」中，两个开关分别控制文件功能。

- **桌面远程控制** 适用于桌面端提供的远程页面，沿用原远程开关。本机桌面不受影响。
- **独立 WebUI** 适用于单独启动的 DSH Web 服务，包括本机浏览器访问，默认关闭。只需要在 Web 配置中安装插件，安装后重启 Web 服务。若同时使用桌面端，两个进程需共用配置目录才能共享授权。
- 在本机桌面或仅监听本机回环地址的独立 WebUI 上修改授权。局域网、手机、反向代理页面可以查看开关状态。开启后刷新对应页面。请优先使用 HTTPS，HTTP 下部分浏览器可能限制剪贴板。

**只有独立 WebUI 时**，仅监听回环地址可直接在本机切换。若开关只读，按设置页提示在服务器上打开 `.dsh-workspace-explorer/web-access.json`。首次启动会尝试创建默认关闭的文件，已有文件保持原样。用 UTF-8 保存 `{"enabled":true}` 开启或 `{"enabled":false}` 关闭，刷新页面即可。容器部署请持久化配置目录。

远程用户访问的是运行 DSH 的电脑上的文件，可按该电脑的账户权限读取、修改和删除文件。「仅浏览工作区」是可切换的浏览选项。请只向可信用户开放。代理应保留原始 Host 和来源信息，不要将远程请求改写成本机请求。关闭后新请求会被拒绝，已下载的内容不会被收回。权限保存在宿主 DSH_HOME 下的 `.dsh-workspace-explorer/remote-access.json` 和 `.dsh-workspace-explorer/web-access.json`，未提供 DSH_HOME 时使用系统用户主目录。

在「通用布局 → 右侧栏宽度」选择「按比例」或「按固定宽度」。按比例默认 30%，调整窗口后平滑恢复占比。固定宽度默认 500 px，滑块可选 50–1500 px，每档 50 px。手动拖动分隔线后，两种模式分别记住当前布局的比例和实际像素值。「应用到当前侧栏」只重置当前模式的手动记录。

固定宽度的实际下限由宿主决定。例如，设置 50 px 后，最低支持 300 px 的宿主仍会显示 300 px。窗口过窄时会受 DSH 可用宽度限制，放大窗口后恢复设定。会话空间不足时沿用 DSH 的覆盖模式。右侧栏全屏时，点击左侧快捷键旁的空白处即可收起右侧栏。

底部预览从下方滑入和收回。上下拖动分隔条时，文件列表或预览达到最小高度后，另一侧会填满剩余空间。右上角的「…」菜单停靠在按钮左侧，优先与按钮顶部对齐。下方空间不足时菜单上移，窗口过矮时分列或缩放显示。

文件浏览的排序与显示方式收进「… → 视图调整」。PDF 右下角可缩小、切换适宽和原始大小、放大。图片缩放或移动后可点「贴合窗口」复位。底部预览打开但没有选中文件时，仅显示「点击预览文件」，可用文件列表右下角的悬浮按钮隐藏预览。

Linux 支持拖动文件或文件夹引用到会话、拖动文件夹到标签栏新建标签。同目录复制会自动生成带编号的副本。

右侧栏展开时，悬停图片或视频快捷键可查看独立的圆角缩略图。右侧栏收起，或右侧栏全屏且左侧栏关闭时，仍显示文件名标签，隐藏缩略图。

右键单击会话中可定位的文件链接、附件或交付文件，可以选择小窗打开、最大化预览或固定到侧列。「定位文件位置」会在插件文件浏览中选中目标文件。另存为沿用 DSH 的原生操作。上传文件卡片使用 DSH 保存的本地副本。仅显示名称、没有可定位文件或附件记录的内容保留原有操作。

## 常用操作

| 要做的事 | 在文件浏览区操作 |
| --- | --- |
| 连续比较文件 | Ctrl+F 打开搜索，切换「工作区」「仅当前页面内文件」或「当前目录内全部文件」，单击不同结果。右键「打开所在文件夹」后，按 Alt+← 或鼠标后退键回到结果。 |
| 按路径打开 | 单击路径栏空白或按 Ctrl+L，输入本机文件或目录的绝对路径后回车。文件会被选中并预览。 |
| 空白处框选 | 按住鼠标左键拖动。Ctrl 反选框内项目，Shift 追加，Esc 取消。靠近上下边缘时自动滚动。拖动文件仍执行文件拖放。 |
| 调整文件浏览留白 | 在「设置 → 电脑文件资源管理器 → 通用布局 → 文件浏览两侧安全区」拖动滑块。列表和网格每侧默认留白 24 px，可调范围为 0–48 px，窄分栏会自动限制留白。 |
| 显示导航按钮 | 在「设置 → 电脑文件资源管理器 → 通用布局 → 工具栏」分别开启「回到此电脑」和「回到工作区」。仅浏览工作区时，「回到此电脑」不可用。 |
| 选中和打开 | 方向键移动，Shift 连选，Ctrl 增减选区，Ctrl+A 全选。Enter 和双击使用同一设置。底部预览的文件名可单击定位、双击按此设置打开。 |
| 整理文件 | Ctrl+Shift+N 输入新文件夹名称，Enter 创建，Esc 取消。F2 改名，Delete 打开确认框，F5 刷新。 |
| 移动与复制 | Ctrl+X、Ctrl+C、Ctrl+V。工具栏粘贴到当前目录，右击文件夹粘贴到该文件夹。先退出搜索结果再粘贴。 |
| 把文件给会话 | 拖入会话或选择「引用到会话」插入路径引用。「添加为附件」读取文件并交给草稿。需要纯文本时选中文件，在「更多操作」里插入路径。 |
| 限制浏览范围 | 在工具栏「…」或地址栏点「仅浏览工作区」。开启后只能在当前工作区内浏览。 |
| 查找、整理和切换视图 | 在工具栏右端点「…」，选择搜索、新建文件夹，或在单独的排序与视图栏中修改排序和显示方式。再点「…」收起。 |
| 管理小窗 | 侧列底端的「…」可以添加空白小窗、收起全部小窗或关闭全部侧列预览。 |
| 定位和固定 | 悬停在底部文件名标签上会显示固定按钮。点文件名可在当前列表定位，点「…」中的「在新标签中定位」会保留原预览，在新的文件浏览标签中选中文件。 |
| 点击文件时自动开关预览窗 | 默认开启，选中文件时展开，取消选择时收起。关闭后用右下角按钮控制，切换目录保持当前状态，新标签沿用上次手动开关。旧版「保持打开」和「保持关闭」转入手动模式并保留初始状态。两种模式下右键均只选中文件，已显示的预览不会切换。 |
| 切换阅读位置 | 从底部预览的「…」切换到小窗或最大化预览，也可从小窗返回底部预览。 |

在 macOS 上使用对应的 Command 组合键。无论是否开启「仅浏览工作区」，都可搜索。「工作区」显示文件夹名。「工作区」与「当前目录内全部文件」递归匹配文件和文件夹名称，按页读取，按本页排序。「仅当前页面内文件」只筛选该页面已加载的项目。底栏可翻页，列表聚焦时也可使用 Page Up 和 Page Down。递归搜索在读到末尾后显示总页数。单个目录首批读取 2,000 项，可继续加载到 10,000 项。复制、剪切、删除每批不超过 128 项。插件读取附件的上限为单文件 32 MB，最终接收情况请在 DSH 草稿中确认。

## 文件预览方式

- **单击快速预览。** 文件浏览页下方可以随时开关预览窗格。双击使用你在「设置 → 电脑文件资源管理器」中选定的打开方式。
- **Markdown 直接排版阅读。** Markdown 文件默认渲染标题、列表、任务清单、引文、表格、代码块和本地图片，预览底部可在「预览」和「源码」之间切换。原始 HTML 按文本显示，远程图片不会联网加载。
- **拖动小窗吸附。** 右侧栏展开时，小窗默认以直角覆盖整个右栏，包括原生分栏和底部预览。拖出后恢复圆角和原尺寸，再拖回右栏即可重新吸附。右栏收起时，新小窗默认居中。
- **把常看的文件留在侧列。** 侧列快捷键能重新打开预览，悬停可查看文件名和所在窗口状态。收起预览后，右侧栏回到原来的浏览或工具界面。
- **文件夹标签独立保留浏览状态。** 切换标签或被右侧预览覆盖时，文件列表保留位置、选择和搜索。只要标签没有关闭，就不会因闲置而清空。桌面端恢复标签布局时还会尝试恢复普通目录列表的滚动位置。
- **阅读和播放接着进行。** 同一文件在下方窗格和小窗之间移动时复用阅读器。关闭文件或离开预览满 30 分钟后可释放阅读器，重新打开时再加载。持续阅读不会触发自动刷新。音乐小窗收起后仍可播放。将鼠标移到侧列快捷键上，点击音乐标签上的按钮即可播放或暂停。全屏侧栏中播放按钮位于右侧，关闭按钮位于左侧。粉色底条显示进度，调整进度请使用预览内的进度条。

## 界面一览

### 侧栏入口

从右侧栏的「+」打开「电脑文件资源管理器」。点卡片主体进入当前会话的工作区，点右侧电脑图标浏览本机磁盘或宗卷。

<img src="docs/screenshots/1.3.0-sidebar-entry.png" alt="DeepSeek Harness 右侧栏中的电脑文件资源管理器入口" width="370">

### 资源浏览

在文件浏览页用多标签、路径栏、收藏夹和搜索找文件，支持列表与大图标视图。单击图片即可在下方预览，文件列表仍可继续操作。

![文件浏览页的图片缩略图和下方预览窗格](docs/screenshots/1.3.0-file-browser.png)

### 侧列快捷键

将要反复查看的文件加入侧列，点图标即可恢复预览。下图为旧版侧列示意，现已改用吸附小窗，其他文件仍可通过侧列快捷键访问。

![右侧栏的 Word 预览和侧列文件快捷键](docs/screenshots/1.3.0-preview-shortcuts.png)

### 分屏操作

把文件列表和独立预览放到相邻窗格。在一栏找资料、切换目录，另一栏继续阅读。

![分屏并排显示文件列表和 Word 文档预览](docs/screenshots/1.3.0-split-view.png)

### 独立窗口

在 DSH 浮窗中预览视频、图片或文档，右侧栏保留资源浏览。小窗可移动、最小化、最大化，也可以重新吸附。

## 本地预览与依赖

**PDF 和 Office 预览在本机读取、解析和渲染。** 安装包内含 PDF.js、Office 预览引擎及其运行资源。打开文件时，DSH 的本机服务按需读取文件，桌面端在本机渲染。预览无需联网、CDN 或云端文档转换，无需另装 PDF 阅读器、Microsoft Office、LibreOffice 或 npm 依赖。

| 类型 | 支持范围 |
| --- | --- |
| 文档 | PDF、DOC / DOCX、XLS / XLSX / XLSM、PPT / PPTX。XLSM 仅预览表格内容，不运行宏。PDF 按需读取并绘制可见页，Office 在后台 Worker 中解析文件，支持文档缩放和工作表切换。 |
| 图像和媒体 | 常见图片、音频和视频。图片支持缩放与平移，视频适配预览区域，音乐小窗使用透明顶栏，封面和曲目信息在整个窗口内居中。 |
| 文本和其他格式 | 文本、代码，Markdown（可渲染预览并切回源码），以及部分压缩包、3D 模型等扩展格式。 |

预览本身只在本地处理。你主动把文件作为附件发送，或把选中的原文发送给会话时，内容由 DSH 按会话设置处理。文本、Markdown、Word、PowerPoint 和 Excel 支持在预览中选取内容并引用到会话。

## 安装与平台

需要能加载本插件的 **DeepSeek Harness 桌面宿主**。Windows、macOS 和兼容的 Linux 桌面宿主使用同一份安装包。磁盘和目录访问遵循运行 DSH 的账户权限。原生文件操作使用各系统的文件服务，Linux 上部分宗卷的回收站操作需要系统提供 `gio`。

在 DSH 的「插件 → 添加插件」输入 `dsh-workspace-explorer`，或从 [GitHub Releases](https://github.com/tm5452/dsh-workspace-explorer/releases/latest) 下载 `.tgz` 后填入本地路径。用命令行也可以安装：

```sh
dsh plugin --profile web add dsh-workspace-explorer
```

使用本地测试包或目录链接的用户可以先移除旧条目。安装后完全退出并重新启动 DSH。

## 开源许可与致谢

本项目采用 [MIT 许可证](LICENSE)。安装包保留内置组件及其附带资源的版权声明和许可证。

- PDF 预览使用 Mozilla 的 [PDF.js 5.6.205](https://github.com/mozilla/pdf.js/releases/tag/v5.6.205)，采用 Apache-2.0。许可证随引擎、字体、CMap 和 WebAssembly 资源分发。 [PDF.js 许可与资源](assets/pdf-engine/)
- Office 预览使用 p10node 的 [office-engine 0.14.2](https://github.com/p10node/office-engine/tree/v0.14.2)，采用 MIT。本项目在嵌入版上适配了内容引用。 [Office 引擎许可证](assets/office-engine/LICENSE) · [内置组件版权声明](assets/office-engine/THIRD_PARTY_LICENSES.txt)
- 快捷键拖放使用 [Motion](https://github.com/motiondivision/motion) 的弹簧生成器，采用 MIT 许可证。[Motion 许可证](src/vendor/motion-spring/LICENSE.md)
- 部分扩展格式预览沿用 [dsh-preview-extra](https://github.com/LeiYuXingZhou/dsh-preview-extra)。 [扩展预览许可证](LICENSE-preview-extra)

贡献方式见 [贡献指南](CONTRIBUTING.md)。
