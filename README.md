<img src="plugin/assets/icon.png" width="80" alt="ReadCloser">

# ReadCloser · 随句读

[Privacy Policy](docs/privacy-en.md) · [隐私政策](docs/privacy-zh.md)

**Read freely. Look closer.**  
**随句读，随时精读。**

Read local EPUB books in Chinese, English, Japanese, French or Spanish. Pick a sentence to see its natural reading groups, ask for a simpler version, or save a word with the passage where you found it.

![ReadCloser showing an EPUB alongside the reading companion](docs/readcloser.png)

## Install in Codex · 安装

You need Python 3.11+, Git, a modern browser and the Codex CLI. Sign in with `codex login` for live explanations. Tested on macOS with Chrome.

需要 Python 3.11+、Git、现代浏览器和 Codex CLI。实时讲解需要先通过 `codex login` 登录。已在 macOS 和 Chrome 上测试。

```sh
codex plugin marketplace add davidcaiyou/readcloser
codex plugin add english-reader@caiyou-reading
```

Start a new Codex conversation and say **Open ReadCloser**. Choose **Import EPUB** to open a DRM-free book. The language pair in the toolbar controls the reading and explanation languages. For example, select **JA → ES** to read Japanese with explanations in Spanish.

在新的 Codex 对话中输入 **打开随句读**。点击「导入 EPUB」选择未加密的电子书，点击顶部语言组合即可切换原文、辅助和界面语言。

## Privacy and offline use

Books are parsed locally. The bookshelf and reading position stay in your browser. Vocabulary and examples are stored in SQLite under `~/Documents/英文阅读助手/`. Live help uses your Codex quota and sends the selected sentence, up to one sentence on either side, any selected word or question, and language preferences. Context requests also include book and chapter metadata. No full book upload is needed.

To run from a checkout without live AI, use `python3 -B plugin/reader.py --offline` and visit [the local reader](http://127.0.0.1:18746/). Preset help for the original story *The Last Ferry* uses EN → ZH, B1 and book-language-first definitions.

## 从源码运行

Codex 本地插件，使用 Skill 启动本机网页阅读器。Python 3.11+，现代 Chrome 或 Safari。无需 npm 安装。项目根目录运行 `./install.sh` 后，在新的 Codex 对话里说「打开随句读」。也可直接运行以下命令。

```sh
python3 -B plugin/reader.py
```

打开 http://127.0.0.1:18746/ ，在启动终端按 Ctrl+C 停止。若端口被占用可指定 --port 18747。端口和浏览器配置不同会使用独立的书架。启动时加 --offline 可关闭实时讲解。

## 0.5.0 · 语言设置

点击顶部 EN → ZH 等语言组合按钮。界面、原文、讲解均可选择中文、英语、日语、法语或西班牙语。界面和辅助语言分别设置，新用户默认跟随支持的浏览器语言，已有阅读进度时默认保留中文。原文语言优先读取 EPUB 元数据，缺失时根据文字推断。每本书可单独纠正，原有书架不需重新导入。

例如读日语原著时，将原文选为日本語、辅助选为 Español，界面可保留中文。A1 到 C2 调节 AI 讲解的复杂程度，默认 B1。可选择先用简单原文语言释词。日语假名和罗马音、中文拼音、法西语音标由模型按语境提供，英文保留本地 IPA。不同语言的同形词分开保存。同句的不同语言释义可以共存。升级前，旧版词库会自动备份到 backups/vocabulary-before-languages.db，旧数据按英语原文与中文辅助迁移。

## 试读

点击[原创试读《The Last Ferry》的第二句](docs/readcloser-zh.png)，按顺序读意群。点击分块中的单词查看语境释义，或选择简易英语、中文、语法、背景。追问只关联当前选句及相邻句，不含上次回答。用面板底部的「上一句」「下一句」切换选句。英语原文、中文辅助、B1、优先原文释词组合下，内置原创短篇的八句的六种基础讲解可离线体验，指定单词和追问需要联网。

## 导入与隐私

选择未加密、含文字的 EPUB（最大 64 MiB，单个标记文件 4 MiB，总标记文件 32 MiB）。按书脊顺序提取纯文本，不保留插图、复杂排版和原始目录层级。分句使用浏览器 Intl.Segmenter，缩写和对白可能误分。书架与进度保存在当前浏览器的 IndexedDB 和 localStorage。清除此地址的网站数据会移除所有导入内容与进度，原 EPUB 不受影响。

实时讲解需要 PATH 中有已登录的 Codex CLI。用 codex login status 检查。每次未缓存的实时求助启动独立的 Codex App Server，使用临时目录、只读沙箱、临时会话和默认登录。请求包含语言组合、学习难度、释词偏好、当前句、前后各至多一句、选词及问题，消耗 Codex 额度。仅「背景」额外附上当前书名、作者、章节标题和章节序号，不附带文件路径或整本书。相同请求在服务进程内最多缓存 256 条。只读沙箱不等同于禁止读取本地文件，请使用可信来源的书籍。AI 释义可能出错。

## 验证

```sh
python3 -B -m unittest plugin.test_epub -v
python3 -B -m unittest discover -s tests
node --check plugin/web/app.js
codex plugin list
```

插件安装时会复制文件，修改源码后需更新安装副本。开发时可以直接启动项目内的 reader.py。

## 0.3.2 · 随句读

窗口宽度达到 900 px 后，右侧「随句读」固定显示。点右上角侧栏图标收起，点顶栏「随句读」再次展开，或直接点击原文选句自动展开。开合偏好保存在当前浏览器中。收起时生成继续，重新展开保留当前结果。按 Esc 取消选句，阅读位置自动保存。窄窗口使用弹层。

实时讲解收到首段文字后立即显示，随后随生成进度追加。词义、简易英语、中文、语法、背景、追问均支持流式输出。分块先按标点暂分，再逐组核对原文并更新，始终保留未分块的句尾。首段文字前会显示任务阶段和等待时长。示例预设和缓存命中会立即显示全文。想试用实时输出，可以选中试读第二句，追问「这里为什么用 had pitched？」。

## 0.4.0 · 生词本

在随句读中点选单词，查词历史立即记录原词、原句、书名和章节，生成成功后补写语境释义。点击「☆ 收藏」加入「我的生词」。取消收藏会保留查词历史。同一处重复查词累计次数，例句只列一次。次数不包含仅浏览过的单词。常见变形按本地规则合并，可能漏合并或误合并。支持 CSS 自定义高亮的浏览器会标出已收藏词，再点击即可查义和回顾旧例句。

点击顶部「生词本」切换收藏与历史，支持按书、单词、释义和原句查找。点击词条展开例句，再点击出处跳回原句。原书仍需在同一浏览器的书架内，若已清除浏览器数据，请重新导入同一文件。试读页点选单词也会产生记录。

默认数据目录为 ~/Documents/英文阅读助手/ ，可用 --data-dir 指定其他目录。vocabulary.db 为 SQLite 数据库，纯文本保存查词和例句。每天首次记录或变更收藏后创建一次 backups/ 快照，不保证包含当天后续变化。导出 Markdown 或 CSV 会把全部收藏及对应原句写入 exports/ 。清理浏览器不会清除这些文件。若启用了 iCloud 文稿同步，文件也可能随系统设置同步。

## 0.4.3 · 美式宽式音标

随句读和生词本按显示词头查询本地 [ipa-dict 美式英语数据](https://github.com/open-dict-data/ipa-dict/blob/master/data/en_US.txt)，用学习词典常见的宽式符号显示，例如 prior 为 /ˈpraɪər/。保留词典列出的读音，不根据上下文筛选多音词。未收录时隐藏音标。数据源包括 [cmudict-ipa](https://github.com/lingz/cmudict-ipa) 和 [CMUdict](https://github.com/cmusphinx/cmudict)，许可随附于 plugin/data/。
