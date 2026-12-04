# 学生优惠搜索

中文纯静态学生优惠检索网站，使用 HTML、CSS 和原生 JavaScript。初始数据由 Grok Bot 整理，优惠、价格与申请资格以厂商官方页面为准。

## 使用

支持关键词、分类、泰国适用情况、学校邮箱和存疑状态筛选。页面自动加载的资源均来自本站，官方链接由访客点击后另开页面。

线上网站：https://jayson8199.github.io/edu-perks/ 。

公开仓库：https://github.com/jayson8199/edu-perks 。

## 修改数据

维护 `data/edu-perks.json` 后运行 `python tools/make-data-js.py`，再一同提交 JSON 和生成的 data.js。双击 index.html 可通过 data.js 使用，HTTP 模式优先读取 JSON。

## 每周核对

每周官方核对由 Codex 任务执行，核验后的数据更新至本仓库；GitHub Pages 负责展示已发布的数据。任务按实际启用状态运行，执行时本机项目与网络需可用。

每周核对已配置为周一 10:00（Asia/Bangkok），由现有 Codex 本机任务执行，需本机与网络可用。只更新有明确官方依据的现有条目，生成数据后验证再同步；不自动新增、删除或猜测优惠。页面托管与每周核验独立，网页访问不依赖本机开机。
