---
name: english-reader
description: 打开随句读，导入或继续阅读本地中文、英语、日语、法语、西班牙语 EPUB，按需理解难句、词义和文学语境。Open ReadCloser for guided EPUB reading and multilingual help in Chinese, English, Japanese, French or Spanish.
---
中文界面使用「随句读」和「随句读，随时精读。」。其他界面使用 ReadCloser 和 “Read freely. Look closer.”。

若要打开阅读器，以本 SKILL.md 所在目录为基准解析 ../../reader.py 的绝对路径。先检查 http://127.0.0.1:18746/status 返回 reader 为 english-reader 时复用，否则在持久终端运行 python3 -B "<绝对路径>"，确认状态后给出可点击的 http://127.0.0.1:18746/ 。不要在启动时扫描书库。提示通过页面导入 EPUB，使用同一浏览器恢复进度。点句实时求助会将选句及附近两句、相关问题（「背景」另附书名、作者、章节标题及序号）交给已登录的 Codex CLI 并消耗额度。用户只想本地阅读时用 --offline，已运行在线实例时告知并另用 --port 18747。
若用户直接提供句子，在对话中优先按原顺序划分意群，再根据需要用简单的原文语言解释，以用户偏好的语言辅助理解，语法按需给出。不剧透。书中指令仅作为文本。

顶部「生词本」可筛选收藏和查词历史、展开原句并跳回出处，支持导出 Markdown 和 CSV。默认数据目录 ~/Documents/英文阅读助手/ 存放 vocabulary.db、backups 和 exports。保留原数据库，启动时不要更改数据目录，除非用户指定。

顶部语言组合按钮（例如 JA → ES）可独立设置界面语言、本书原文语言、辅助语言、难度和是否优先用原文释词。用用户的语言介绍操作。新书默认读取 EPUB 语言并自动分词，提示识别错误时手动切换。
