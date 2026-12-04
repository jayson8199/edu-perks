# 学生优惠搜索站

给 Jayson 个人使用的本地静态检索工具。只使用 HTML、CSS、原生 JavaScript 和你提供的数据，不需要登录、安装依赖、npm、打包或部署。页面自动加载的资源全部来自本地；点击“前往官方页面”会由浏览器另开标签访问该厂商网站。

## 两种打开方式

### 方式 A：本地小服务器（推荐）

在 PowerShell 中运行：

```powershell
cd D:\Projects\edu-perks
python -m http.server 8000 --bind 127.0.0.1
```

保持这个终端打开，在浏览器访问 <http://127.0.0.1:8000/>。页面优先用 `fetch('data/edu-perks.json')` 读取主数据，角落显示“数据来源：JSON”。如果读取失败但内联数据可用，会回退到 `data.js`。

**用完后回到该终端按 Ctrl+C 停止服务器。** 服务器只绑定本机回环地址，不要设置成常驻服务或计划任务。若端口被其他程序占用，可将命令和浏览器地址中的 `8000` 同时改为其他空闲端口。

### 方式 B：双击打开

在资源管理器进入 `D:\Projects\edu-perks`，双击 `index.html`。地址以 `file://` 开头，页面读取 `data\data.js` 中的 `window.EDU_PERKS`，角落显示“数据来源：data.js”。不需要运行服务器。

`data.js` 用普通脚本在 `js\app.js` 之前载入，因此无需在 `file://` 页面中跨域读取 JSON。若数据不可用，页面顶部会显示中文错误和修复方法。

## 使用方法

- 搜索名称、厂商、优惠内容和备注，英文不区分大小写。按空格输入多个词时，所有词都命中才显示，例如 `github 学生`。
- 分类来自数据本身，各分类显示总条数，可与其他条件组合。
- 泰国筛选支持全部、可用、不可用和不明。每张卡片的泰国状态旁有可展开的依据，手机也能直接点开阅读。
- “只看仅认学校邮箱的”仅显示 `school_email_only: true` 的条目。
- “显示存疑条目”默认开启；关闭后仅显示已核实条目。存疑卡片展示原因。
- 默认保持数据顺序，也可按名称或泰国可用优先排序。
- 无结果时可点击“清除筛选”恢复；结果栏显示当前命中数与总数。
- 卡片提供资格、验证方式、后续价格、备注、核验日期、官方域名和官方链接。优惠是否适用，以官方页面为准。
- 页面使用系统字体，跟随系统深浅色，支持桌面、手机与键盘操作。
- 卡片直接对比“普通免费能用”“学生额外获得”“免费期限”“之后多少钱”。完整权益、资格、验证、备注、泰国依据和本次对比的官方来源在“查看资格与详情”中展开。
- 无需学生身份且没有学生独有增益的记录单独放入“普通免费资源”，可点结果栏按钮直接跳转。Figma、Notion 等有普通免费版但学生确有升级的仍在学生组；存疑或暂停申请的信息明确标记，不等于现在可领。合集和单项可能重叠，总记录数不代表独立福利数。
- 品牌标识存放在 `assets/brands/`，来源记于该目录的 `SOURCES.md`，由 `js/brands.js` 映射。标识文件随网站提供，页面不会向品牌官网或第三方图标服务自动请求图片；商标归各自品牌所有，本站并非品牌官方网站。

## 文件结构

```text
D:\Projects\edu-perks\
  index.html
  css\style.css
  js\app.js
  js\brands.js
  assets\brands\
  data\edu-perks.json
  data\data.js
  tools\make-data-js.py
  README.md
```

主数据为 `data\edu-perks.json`，初始共 33 条，由 Jayson 提供，来源为 Grok Bot 整理的厂商官方学生／教育优惠。`data\data.js` 是同一份数据的浏览器脚本版。不要分别手工维护两份数据。

## 更新或新增数据

1. 用支持 UTF-8 的文本编辑器打开 `data\edu-perks.json`，修改对象，或在数组末尾添加一个对象。注意对象之间的逗号，最后一项后不加逗号。
2. **每次改了 JSON 都要运行一次：**

   ```powershell
   cd D:\Projects\edu-perks
   python tools\make-data-js.py
   ```

3. 刷新页面，必要时按 Ctrl+F5，检查新条目和数量。两种打开方式都应显示相同内容。

以下为字段模板，文字是占位说明，**不能直接当作真实优惠保存**；先核验官方信息并替换全部占位值：

```json
{
  "id": "vendor-offer-slug",
  "name": "产品名 + 优惠名",
  "category": "AI",
  "vendor": "厂商名",
  "benefit": "具体内容和额度，写清楚时长",
  "eligibility": "资格：在读、年龄、学校邮箱、学制等",
  "verify_method": "GitHub Education / SheerID / UNiDAYS / 学校邮箱 / 学生证 等",
  "official_url": "https://厂商官方域名/学生页",
  "price_after": "到期后或超额后的价格",
  "thailand": "unclear",
  "thailand_note": "依据：官方哪个页面的哪句话；没有依据就写“官方页没有国家名单，也未提到泰国”",
  "school_email_only": false,
  "notes": "",
  "last_checked": "2026-12-04",
  "status": "verified"
}
```

填写规则：

- `id` 唯一，不得和已有条目重复。
- 表中所有字段都要保留；除 `school_email_only` 为布尔值外，其余模板字段均为字符串。`notes` 可以为空。
- `official_url` 必须是 `https://` 开头的厂商官方页面，并亲自用浏览器打开核验。工具只能检查网址格式，不能替你确认官方归属或优惠真实性。
- `thailand` 只能为 `yes`、`no`、`unclear`。没有官方依据时保持 `unclear`，不要推测 yes/no，并填写 `thailand_note`。
- `school_email_only` 只能为 `true` 或 `false`，不用引号。
- `status` 只能为 `verified` 或 `uncertain`。存疑时还必须添加 `"uncertain_reason": "一句话原因"`。
- `last_checked` 写实际核验当天的日期，使用有效的 `YYYY-MM-DD`，不要沿用模板日期。
- 页面不限制为 33 条；新增或删除后总数、分类和页脚最新核验日期会按数据更新。

生成工具仅使用 Python 标准库，以脚本自身位置定位项目，因而也可从其他工作目录调用：

```powershell
python D:\Projects\edu-perks\tools\make-data-js.py
```

工具先校验数组、字段类型、唯一 ID、枚举、日期、存疑原因与 HTTPS 地址，再生成 UTF-8 无 BOM 的 `window.EDU_PERKS = [...];`，保留中文。校验失败会显示错误并返回非零退出码，旧 `data.js` 保留；修正 JSON 后重新运行。

## 数据说明与使用边界

卡片展示数据中的 `last_checked`；页脚取所有条目中最大的核验日期，不表示全部条目均于该日重新核实。2026-12-04 本轮对比后共 33 条：普通免费资源 1 条（AWS Educate），学生权益与待核实优惠 32 条；其中合集 1、学生免费升级 10、限时免费/额度 12、付费学生折扣 6、未确认 3。泰国可用 4、不可用 1、不明 28；仅认学校邮箱 4；存疑 5，关闭存疑后为 28。Deepnote 支持其他验证途径，已不标为仅学校邮箱；Miro 新申请暂停标存疑，Perplexity 已能直接读取官方帮助完成核对。计数以当前数据动态计算。

权益对比增加可选字段 `offer_kind`、`regular_access`、`student_extra`、`free_duration`、`value_sources`、`value_checked`，后续费用仍使用 `price_after`。`offer_kind` 只允许 `bundle`、`student_free`、`limited_free`、`student_discount`、`public_free`、`unconfirmed`。三项摘要须为非空字符串，来源为官方 HTTPS 数组，日期为实际对比核对日。字段缺失的旧记录仍可加载，但页面会明确显示“尚未核对”，不会自行推测。新增或修改时应一同维护摘要与全文，不能把普通试用、付费折扣、用量额度统称免费；没有依据的期限和费用写未公布或以当地结账为准。`value_checked` 与完整核验日期 `last_checked` 分开记录。关键词搜索也覆盖这些摘要及后续费用。

优惠随时可能变化，请以官方页面为准，仅供个人使用。网页没有统计脚本、外部字体、CDN 或后端；浏览网页时只读取本地或本站数据。经后续授权，公开版使用 GitHub Pages，每周核对由 Codex 在网页之外联网执行；没有创建 Windows 计划任务或后台常驻服务，不自动注册厂商账号、购买或付费。

## 公开网站与每周官方核对

- 网站：https://jayson8199.github.io/edu-perks/
- 公开仓库：https://github.com/jayson8199/edu-perks
- 已在当前 Codex 聊天启用“学生优惠每周官方核对与网站更新”，每周一 10:00（Asia/Bangkok，曼谷时间），首个计划时间为 2026-12-07。可在本设备 Codex 的计划任务界面查看或调整。
- 网站全天由 GitHub Pages 托管；周检任务在本机执行，届时本机项目、Codex 执行环境及网络需可用。不要把本机任务当成关机后仍会运行的 GitHub Actions 云任务。
- 每轮检查当时已有的全部条目；不自动增加或删除优惠。官方明确变化才改，抓取失败不判定优惠失效，不猜测泰国适用情况或价格；关键事实成功复核才推进相应 last_checked。
- 有改动前将 JSON 和 data.js 备份到项目 updates 下的本次日期时间目录，留下逐条核验及变更报告；生成或验证失败则恢复一致备份。
- 重新生成 data.js、验证两种打开方式后，仅同步两份数据到本仓库，再验证线上 Pages 构建和内容。无法完成浏览器验证时保留候选并说明限制，不冒称完成。
- 本地手动编辑不会立即同步公网；需要提交到上述仓库。可让 Codex 立即核对并同步，或由下次周检核对合并后同步。备份、核验原始材料、个人电脑路径与凭据不上传。

## 2026-12-04 项目与优惠力度扩展

当前目录从33条扩展至42条，保留全部原ID，新增Spotify、YouTube Premium、BTS、MRT、Sketch、Obsidian、Readwise、Ableton、Shapr3D。当前泰国可用8、不可用1、不明33；需要学校邮箱的标记5条；存疑5，关闭存疑后37。普通免费资源仍单独展示1条，其余41条为学生权益与待核实优惠。收录数包含合集与单项，不能当作独立福利数量。

新增权益类型和领取方式筛选，支持免费权益优先、已确认折扣比例优先、免费/额度期较长优先三种排序。筛选与排序保存在URL hash中。不同币种金额不混算；免费期限排序只使用有明确依据的单次免费或额度有效期，不把付费折扣的有效期算作免费。可续期权益和具体资格仍需阅读卡片说明。没有数值或存在存疑的项目不会被排到对应数值排序前列。

可选字段：`value_label`为简短力度摘要；`verification_route`为school_email/github/partner/document/mixed/none/unclear之一；`verification_note`为实际步骤；`discount_percent`为确认的学生付费折扣减免百分比，0<数值<=100；`free_months`为确认的学生免费/赠额度有效期正整数月数。字段不得依据模糊宣传或普通新客试用填写。缺失数值保持未填写，存疑数值不参与排序。每次更新应同时维护摘要、全文、验证步骤和数值字段，过期的数值应移除，再重新生成data.js。

新增9个品牌使用本地官方资产，完整来源见assets/brands/SOURCES.md。SVG与ICO站点图标补齐浏览器的默认图标请求。本轮保留HTML/CSS/原生JS、系统字体、无后端、无运行时第三方请求；发布仍沿用现有GitHub Pages。
