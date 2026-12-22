window.FOXLAOY_GUIDE_INIT({
  updated: '2026-12-14',
  langs: {
    'zh-CN': {
      _title: '扫描试卷里的数理化公式贴进 WPS 变乱码怎么办：原生 OMML 与离线切题实操 · Foxlaoy Labs',
      _description: '扫描版旧试卷和教辅里的数学、物理、化学公式转进国产 WPS 总是变成死图片、斜体错位或 LaTeX 乱码？拆解 OMML 原生公式兼容原理，以及教师纯本地离线切题与双版出卷实操方案。',
      crumbCur: '高人题库 · 理科公式与 WPS 兼容',
      articleHtml: `<p class="kicker">Exam Workbench · WPS 原生 OMML 公式实操</p>
      <h1>扫描试卷里的数理化公式贴进 WPS 变乱码怎么办：原生 OMML 与离线切题实操</h1>
      <p class="lead">初高中数理化老师整理旧卷子时，最常遇到的拦路虎并不是“文字识别不出来”，而是转换出来的公式贴进学校办公机的 WPS 后直接崩掉——要么变成一团糊掉的静态截图改不了系数，要么吐出一串美元符号包着的 LaTeX 代码，或者化学反应箭头上下条件错位。</p>
      <h2>为什么公式在 WPS 里经常乱码或没法双击修改</h2>
      <p>绝大多数文档转换乱码，本质上不是 WPS 本身坏了，而是转换工具输出的底层对象格式不对路。常见翻车原因主要有三类：</p>
      <ul>
        <li><strong>输出的是静态图片或旧版 OLE 对象</strong>：不少在线 PDF 转 Word 工具为了保版面，直接把公式区域裁成模糊小图贴进文档，或者转成依赖第三方插件（如付费 MathType）才能打开的旧对象。学校文印机和教师办公电脑往往只装了国产 WPS，双击直接报错。</li>
        <li><strong>只吐纯文本 LaTeX 源码</strong>：把截图丢给通用大模型虽然能认出公式，但返回的是 <code>\\frac{1}{2}mv^2</code> 这类源码，直接粘进 Word / WPS 不会自动渲染，还得再找插件二次转换。</li>
        <li><strong>缺少 WPS 正体与化学双条件兼容补丁</strong>：即使部分工具转成了标准 OMML（Office Math Markup Language），在 WPS 里也经常把化学元素符号、物理单位（如 <code>m/s</code>、<code>mol</code>）全部强行压成斜体，或者把带“高温、催化剂”的双条件反应箭头拆断。</li>
      </ul>
      <h2>低成本排查与通用替代思路（偶尔改几道题够用）</h2>
      <p>如果你平时只是偶尔从老试卷里抽一两道压轴题，完全没必要折腾复杂工具：</p>
      <ul>
        <li>优先选择能直接输出 <strong>原生 OMML（Word 内置公式格式）</strong> 的识别工具，不要导出图片公式。</li>
        <li>在 WPS 里拿到 OMML 公式后，如果发现物理单位被自动斜体，选中对应字母按公式栏里的「普通文本」切回正体，能避免文印出来不符合国标排版习惯。</li>
        <li>遇到带手写红蓝批注的纸质旧卷，先用扫描软件去底色或转高对比度灰度图，再喂给公式识别，能显著降低把红笔批改误认成指数或上下标的概率。</li>
      </ul>
      <h2>批量处理几十套旧卷的纯本地离线做法</h2>
      <p>如果手头攒了十几套甚至上百套历年扫描 PDF、双栏 8 开教辅和纸质卷，一道题一道题截图转换显然耗不起，而且校内自命题和密卷也不适合传到按页扣费的云端服务器。</p>
      <p>我们自己之前也烦这几件事，干脆做了纯本地桌面工具「高人题库」（Windows 10/11 64 位与 Apple Silicon M 芯片 Mac 可用，断网照常运行）。它把 RapidOCR 与 Pix2Text 理科公式推理打包进本机离线进程，不按页收算力费，专门针对国内初高中试卷做了几件贴身处理：</p>
      <ul>
        <li><strong>自动分栏切题 + 去手写批注</strong>：面对 A3 双栏、三栏和 8 开纯图片扫描 PDF，按竖直投影自动分栏并缝合跨栏断题，一键滤除红蓝手写字迹和装订黑边。</li>
        <li><strong>导出 Word / WPS 双端原生可改 OMML 公式</strong>：内置公式序列化器与 GB 3100 理科清洗引擎，化学式、离子电荷自动上下标、双条件反应箭头转换一次到位，导出的 <code>.docx</code> 在国产 WPS 里双击即可直接改数字，无需安装 MathType。</li>
        <li><strong>原图左右对照精修 + 双版出卷</strong>：内置「原图核对」视图，左边改公式与解析、右边同步看原始扫描切片；组好卷后一键输出「学生空白卷（物理隔离答案防漏印）+ 教师解析卷 + 配套答题卡」。</li>
      </ul>
      <h2>核心事实与适用边界一览</h2>
      <table class="fact-table"><tbody>
        <tr><th>核心定位</th><td>纯本地离线试卷切题与组卷桌面工具（纯空壳生产力软件，不内置现成题库，也不支持爬取任何第三方商业题库网站）</td></tr>
        <tr><th>公式与排版兼容</th><td>导出 Microsoft Word 与国产 WPS 双端原生可编辑 OMML 公式，支持 A4、A3 双栏/三栏密封线、大度/正度 8 开、B4 六种文印室纸型</td></tr>
        <tr><th>隐私与迁移</th><td>试卷切片与 OCR 100% 在本机离线运行，零账号体系、无官方云同步；跨电脑迁移通过完整本地备份包（.qbank / .zip）导入导出</td></tr>
        <tr><th>支持平台边界</th><td>支持 Windows 10/11（64位，首次安装若遇 SmartScreen 提示可按说明放行）与 Apple Silicon macOS（已公证）；当前客户端为简体中文界面，暂不支持 Android、iOS/iPad、Win7、Linux/信创或网页版</td></tr>
        <tr><th>试用与定价</th><td>免注册下载享 14 天全功能免费试用（到期仅锁定新建/编辑/导出，永久免费保留已有题库只读检索、防重台账与完整备份迁出）；个人年度版 ¥98/年（$13.99），v2.x 本地买断版 ¥228（$31.99），1 码绑 2 台设备，个人自费暂不支持开具国内增值税发票</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>高人题库 · 本地离线试卷切题与组卷工作站</h3><p>免注册下载享 14 天完整试用，直接拿手头最难转的一套理科扫描卷试几页，看看导进 WPS 的公式合不合手。</p></div><a class="cta-btn" href="https://gaoren.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=wps_omml" target="_blank" rel="noopener">前往高人题库官网试用 ↗</a></div>
      <h2>常见疑问诚实解答</h2>
      <div class="faq-item"><h3>学校办公电脑只有国产 WPS、没装付费 MathType，导出的公式真能直接改吗？</h3><p>可以。高人题库导出 .docx 时直接将公式序列化为 Microsoft Word 与 WPS 原生支持的 OMML 对象（并做了 WPS 正体渲染与化学双条件反应箭头补丁），在 WPS 里双击公式就能改数字、指数和下标，不需要安装 MathType。</p></div>
      <div class="faq-item"><h3>化学方程式里的上下标、气体沉淀符号和反应条件能自动整理吗？</h3><p>可以。客户端内置基于 GB 3100 规范的理科清洗引擎，支持化学式与离子电荷自动上下标、双条件化学反应箭头转换，以及高频理科 OCR 错字的一键纠错。</p></div>
      <div class="faq-item"><h3>离线识别和切题需要联网买识别额度吗？支持在手机或信创系统用吗？</h3><p>不需要联网也不按页计费，OCR 推理全程在本机离线完成。当前支持 Windows 10/11（64位）与 Apple Silicon（M 系列芯片）macOS，暂不支持 Android、iOS/iPad、Linux、统信 UOS 或银河麒麟等信创系统。</p></div>
      <section class="related" aria-label="更多本地离线工具指南"><h3>FOXLAOY LABS · 更多本地离线工具指南</h3><ul>
        <li><a href="scanned-exam-pdf-to-word-wps.html">高人题库：扫描版旧试卷转 Word 离线切题总览 →</a></li>
        <li><a href="chinese-hollywood-screenplay-format-switch.html">兔狲轻写：好莱坞居中与国产剧宋体双版式瞬切实操 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：手机拍黑白为什么总发灰有锐化白边 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">留声闪记：不联网、不订阅的离线语音笔记怎么选 →</a></li>
      </ul></section>`
    },
    'zh-TW': {
      _title: '掃描試卷裡的數理化公式貼進 WPS 變亂碼怎麼辦：原生 OMML 與離線切題實作 · Foxlaoy Labs',
      _description: '掃描舊試卷與參考書裡的數學、物理、化學公式轉進 WPS 總是變成死圖片、斜體錯位或 LaTeX 亂碼？拆解 OMML 原生公式相容原理與離線切題出卷實作。',
      crumbCur: '高人題庫 · 理科公式與 WPS 相容',
      articleHtml: `<p class="kicker">Exam Workbench · WPS 原生 OMML 公式實作</p>
      <h1>掃描試卷裡的數理化公式貼進 WPS 變亂碼怎麼辦：原生 OMML 與離線切題實作</h1>
      <p class="lead">數理化老師整理舊試卷時，最常碰到的攔路虎往往不是文字辨識不出來，而是轉換後的公式貼進 WPS 就崩潰——要麼變成改不了係數的模糊截圖，要麼吐出一串 LaTeX 原始碼，或化學反應箭頭上下條件錯位。</p>
      <h2>為什麼公式在 WPS 裡常亂碼或無法雙擊修改</h2>
      <ul>
        <li><strong>輸出靜態圖片或舊版 OLE 物件</strong>：不少線上工具直接把公式裁成模糊小圖，或轉成依賴付費 MathType 的舊物件，在一般 WPS 電腦上雙擊直接報錯。</li>
        <li><strong>只吐純文字 LaTeX 原始碼</strong>：通用模型雖認得出公式，但回傳 <code>\\frac{1}{2}mv^2</code> 貼進 Word / WPS 不會自動渲染。</li>
        <li><strong>缺少 WPS 正體單位與化學箭頭相容補丁</strong>：就算轉成標準 OMML，WPS 也常把化學元素與物理單位（<code>m/s</code>、<code>mol</code>）壓成斜體，或把雙條件化學箭頭拆斷。</li>
      </ul>
      <h2>低成本排查與通用替代思路（偶爾改幾題夠用）</h2>
      <ul>
        <li>優先選能直接輸出 <strong>原生 OMML</strong> 的辨識工具，避免輸出圖片公式。</li>
        <li>在 WPS 裡發現物理單位被自動斜體，選取對應字母切回「普通文字」即可恢復正體。</li>
        <li>帶紅藍手寫批註的紙卷，先去底色或轉高對比灰階再辨識，能大幅減少誤判成上下標。</li>
      </ul>
      <h2>批次處理幾十套舊卷的純本機離線做法</h2>
      <p>為了幫老師朋友解決整批掃描試卷與公式痛點，我們做了純本機桌面工具「高人題庫」（支援 Windows 10/11 64 位元與 Apple Silicon Mac），把 RapidOCR 與 Pix2Text 打包進本機離線推理，不按頁收費：</p>
      <ul>
        <li><strong>自動分欄切題 + 去手寫批註</strong>：自動拆分 A3 雙/三欄與 8 開掃描卷、縫合跨欄斷題、濾除紅藍手寫字跡。</li>
        <li><strong>匯出 Word / WPS 原生可改 OMML 公式</strong>：內建 GB 3100 理科清洗，化學上下標、離子電荷與雙條件反應箭頭一次到位，在 WPS 裡雙擊直接改數字，免裝 MathType。</li>
        <li><strong>原圖左右對照精修 + 雙版出卷</strong>：左邊改公式、右邊看原始切片，一鍵輸出學生空白卷、教師解析卷與答題卡。</li>
      </ul>
      <h2>核心事實與適用邊界一覽</h2>
      <table class="fact-table"><tbody>
        <tr><th>核心定位</th><td>純本機離線試卷切題與組卷工具（空殼生產力軟體，不附帶題庫、不支援爬蟲）</td></tr>
        <tr><th>公式與排版相容</th><td>匯出 Word 與 WPS 雙端原生可編 OMML 公式，支援 A4、A3 雙/三欄密封線、8 開與 B4 六種紙型</td></tr>
        <tr><th>隱私與遷移</th><td>100% 本機離線、零帳號、無雲端；透過 .qbank / .zip 完整備份包跨機遷移</td></tr>
        <tr><th>支援平台</th><td>Windows 10/11（64位元）與 Apple Silicon macOS（簡體中文介面）；不支援手機、Win7、Linux 或網頁版</td></tr>
        <tr><th>試用與定價</th><td>免註冊享 14 天全功能試用（到期永久保留唯讀檢索與完整備份匯出）；個人年訂 $13.99（¥98/年）或 v2.x 買斷 $31.99（¥228），綁 2 台裝置</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>高人題庫 · 本機離線試卷切題與組卷工作站</h3><p>免註冊享 14 天完整試用，直接拿最難轉的一套理科掃描卷試幾頁。</p></div><a class="cta-btn" href="https://gaoren.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=wps_omml" target="_blank" rel="noopener">前往高人題庫官網試用 ↗</a></div>
      <h2>常見疑問誠實解答</h2>
      <div class="faq-item"><h3>沒裝付費 MathType 的 WPS 真能直接改公式嗎？</h3><p>可以。匯出 .docx 直接序列化為原生 OMML 並附 WPS 正體與雙條件化學箭頭補丁，雙擊就能改數字與上下標。</p></div>
      <div class="faq-item"><h3>化學方程式上下標與反應條件能自動整理嗎？</h3><p>可以，內建理科清洗引擎自動處理化學式上下標、離子電荷與雙條件反應箭頭。</p></div>
      <div class="faq-item"><h3>需要聯網買辨識額度嗎？支援手機或 Linux 嗎？</h3><p>完全離線不按頁計費；目前僅支援 Windows 10/11（64位元）與 Apple Silicon macOS。</p></div>
      <section class="related" aria-label="更多本機離線工具指南"><h3>FOXLAOY LABS · 更多本機離線工具指南</h3><ul>
        <li><a href="scanned-exam-pdf-to-word-wps.html">高人題庫：掃描版舊試卷轉 Word 離線切題總覽 →</a></li>
        <li><a href="chinese-hollywood-screenplay-format-switch.html">兔猻輕寫：好萊塢置中與華語劇宋體雙版式瞬切實作 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：手機拍黑白為什麼總發灰有銳化白邊 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">留聲閃記：不聯網、不訂閱的離線語音筆記怎麼選 →</a></li>
      </ul></section>`
    },
    en: {
      _title: 'Why Scanned Math & Science Formulas Break in WPS—and Native OMML Fixes · Foxlaoy Labs',
      _description: 'Why scanned math, physics, and chemistry formulas turn into static images or garbled LaTeX in WPS Office, and how native OMML serialization keeps them editable without MathType.',
      crumbCur: 'Gaoren Tiku · Native OMML & WPS',
      articleHtml: `<p class="kicker">Exam Workbench · Native OMML in WPS</p>
      <h1>Why Scanned Math &amp; Science Formulas Break in WPS—and How Native OMML Fixes It Offline</h1>
      <p class="lead">When math, physics, and chemistry teachers digitize old exam papers, the hardest snag is rarely plain-text OCR—it is equations breaking the moment they land in WPS Office: fuzzy bitmap cutouts you cannot tweak, raw dollar-signed LaTeX strings, or broken reaction arrows with stacked conditions.</p>
      <h2>Why formulas break or refuse double-click editing in WPS</h2>
      <p>Most formula corruption comes down to emitting the wrong underlying object type:</p>
      <ul>
        <li><strong>Static images or legacy OLE objects</strong>: Many online PDF-to-Word tools crop formulas into fuzzy bitmaps or emit legacy objects that require paid MathType. School PCs running stock WPS throw an error when you double-click them.</li>
        <li><strong>Plain-text LaTeX strings</strong>: General AI vision models read equations accurately, but output raw strings like <code>\\frac{1}{2}mv^2</code> that Word and WPS won't render automatically without extra plugins.</li>
        <li><strong>Missing upright-unit and chemistry-arrow patches</strong>: Even standard OMML (Office Math Markup Language) often forces physical units (<code>m/s</code>, <code>mol</code>) and chemical symbols into italics inside WPS, or splits dual-condition reaction arrows apart.</li>
      </ul>
      <h2>Quick fixes if you only pull one or two questions occasionally</h2>
      <ul>
        <li>Prefer tools that emit <strong>native OMML</strong> (Word's built-in equation format) instead of bitmap cutouts.</li>
        <li>If WPS italicizes physical units inside an OMML formula, select those letters and toggle "Normal Text" in the equation toolbar.</li>
        <li>For red/blue hand-annotated papers, strip background color or convert to high-contrast grayscale before running formula OCR so pen marks aren't misread as exponents.</li>
      </ul>
      <h2>An offline local workflow for dozens of scanned exam packs</h2>
      <p>When a teacher friend was buried in dozens of multi-column scanned PDFs and workbooks that couldn't be uploaded to per-page cloud servers, I built Gaoren Tiku—a local-first desktop tool for Windows 10/11 (64-bit) and Apple Silicon Macs that bundles RapidOCR and Pix2Text offline:</p>
      <ul>
        <li><strong>Automatic column splitting &amp; handwriting removal</strong>: Splits A3 2/3-column and 8K scans cleanly, stitches questions wrapping across columns, and filters out red/blue pen marks and dark binding edges.</li>
        <li><strong>Word &amp; WPS native OMML serialization</strong>: Applies GB 3100 science formatting—chemical subscripts/charges, upright units, and dual-condition reaction arrows—so exported <code>.docx</code> equations open and edit directly on double-click in WPS without MathType.</li>
        <li><strong>Side-by-side scan proofreading &amp; dual-edition output</strong>: Compare equations beside the original cropped scan while editing, then export a blank student exam (answers physically isolated), teacher key, and answer sheet together.</li>
      </ul>
      <h2>Facts and boundaries at a glance</h2>
      <table class="fact-table"><tbody>
        <tr><th>Scope</th><td>Offline desktop exam cropping and assembly tool. Ships completely empty—no bundled question bank and no third-party site scraping.</td></tr>
        <tr><th>Equation &amp; print compatibility</th><td>Native editable OMML in Microsoft Word and WPS Office; supports A4, A3 2/3-column with binding lines, 8K, and B4 print-shop paper sizes.</td></tr>
        <tr><th>Privacy &amp; backup</th><td>100% local offline processing, zero accounts, no hosted cloud. Migrate across machines using full local backup packages (<code>.qbank</code> / <code>.zip</code>).</td></tr>
        <tr><th>Platforms</th><td>Windows 10/11 (64-bit) and notarized Apple Silicon macOS (Simplified Chinese UI). No Android, iOS/iPad, Win7, Linux, or web build.</td></tr>
        <tr><th>Trial &amp; pricing</th><td>14-day full trial without signup (read-only search, usage logs, and full backup export stay free forever afterward). Personal annual $13.99 (¥98/yr) or v2.x one-time license $31.99 (¥228) for 2 devices.</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Gaoren Tiku — Local Offline Exam Workbench</h3><p>Download for a 14-day full trial without registration and test a few pages of your toughest scanned science paper directly in WPS.</p></div><a class="cta-btn" href="https://gaoren.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=wps_omml" target="_blank" rel="noopener">Try Gaoren Tiku ↗</a></div>
      <h2>Honest FAQ</h2>
      <div class="faq-item"><h3>Can formulas really be edited in WPS on school PCs without MathType?</h3><p>Yes. Exported <code>.docx</code> files serialize equations directly as native OMML with WPS upright-unit and dual-condition chemistry arrow patches—double-click to edit numbers, exponents, and subscripts directly.</p></div>
      <div class="faq-item"><h3>Are chemical subscripts, ion charges, and reaction conditions cleaned automatically?</h3><p>Yes. A built-in GB 3100 science cleaner handles chemical formulas, ion charges, dual-condition arrows, and common science OCR typos.</p></div>
      <div class="faq-item"><h3>Do offline OCR and cropping require internet credits? Are mobile or Linux supported?</h3><p>No internet or per-page credits needed—OCR runs 100% locally. Currently supports Windows 10/11 (64-bit) and Apple Silicon macOS only.</p></div>
      <section class="related" aria-label="More local-first field guides"><h3>FOXLAOY LABS · MORE FIELD GUIDES</h3><ul>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku: Converting Scanned Exam PDFs to Editable Word Docs Offline →</a></li>
        <li><a href="chinese-hollywood-screenplay-format-switch.html">TusunWriter: Switching Between Hollywood Centered &amp; Chinese Drama Layouts →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47: Why Phone Black-and-White Photos Look Flat and Oversharpened →</a></li>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO: Choosing an Offline, No-Subscription Voice Notes App →</a></li>
      </ul></section>`
    },
    ja: {
      _title: 'スキャン試験紙の理系・数学数式が WPS で文字化けする原因とネイティブ OMML での解決法 · Foxlaoy Labs',
      _description: 'スキャン過去問の数学・物理・化学式が WPS Office で画像や文字化け LaTeX になる原因と、MathType なしで直接編集できるネイティブ OMML 出力の仕組みを解説します。',
      crumbCur: 'Gaoren Tiku · OMML 数式＆WPS互換',
      articleHtml: `<p class="kicker">Exam Workbench · WPS ネイティブ OMML 数式</p>
      <h1>スキャン試験紙の理系・数学数式が WPS で文字化けする原因とネイティブ OMML での解決法</h1>
      <p class="lead">理系の先生が古い試験紙をデジタル化するとき、本当に詰まるのは文章の OCR ではなく数式です。WPS Office に貼った瞬間に係数を直せないぼやけた画像になったり、ドル記号だらけの LaTeX 文字列が出たり、化学反応式の上下条件矢印がバラバラになったりします。</p>
      <h2>WPS で数式が崩れたりダブルクリック編集できない3つの原因</h2>
      <ul>
        <li><strong>静的画像や旧式 OLE オブジェクトを吐いている</strong>：多くのオンライン変換ツールは数式を画像切り抜きにするか、有料 MathType 前提の旧オブジェクトで出力するため、学校の標準 WPS では開けません。</li>
        <li><strong>生テキストの LaTeX コードだけ返す</strong>：汎用 AI は数式を読めても <code>\\frac{1}{2}mv^2</code> のような文字列を返すだけで、Word や WPS へそのまま貼っても数式化されません。</li>
        <li><strong>WPS 向けの立体単位・化学矢印パッチがない</strong>：標準 OMML でも WPS 上では <code>m/s</code>・<code>mol</code> などの単位や元素記号が全部斜体になり、上下に条件のある反応矢印が分断されがちです。</li>
      </ul>
      <h2>たまに数問だけ抜くときの軽量な回避策</h2>
      <ul>
        <li>画像切り抜きではなく、<strong>ネイティブ OMML</strong>（Word 標準数式）を直接出せる認識ツールを選ぶ。</li>
        <li>WPS で単位が斜体になった場合は、該当文字を選んで数式バーの「標準テキスト」で立体に戻す。</li>
        <li>赤青ペンの書き込みがある紙は、背景除去または高コントラストグレースケールにしてから OCR にかける。</li>
      </ul>
      <h2>数十セットの過去問をまとめて処理するオフライン手順</h2>
      <p>高校教員の友人が大量の2段組スキャン PDF と WPS 数式に悩まされていたのをきっかけに、RapidOCR と Pix2Text をローカルへ同梱したデスクトップツール Gaoren Tiku（Windows 10/11 64bit・Apple Silicon Mac 対応）を作りました。</p>
      <ul>
        <li><strong>自動段組切り出し＋手書き除去</strong>：A3 2/3段組や 8K スキャンを自動分割し、段またぎ問題を結合しつつ赤青ペン跡を除去します。</li>
        <li><strong>Word・WPS 両対応のネイティブ OMML 書き出し</strong>：化学式の上下添字・イオン価数・上下条件付き反応矢印を整えて書き出すため、MathType なしの WPS でもダブルクリックで係数を直せます。</li>
        <li><strong>元スキャン対照校正＋2種同時出力</strong>：左で数式を直し右で元画像を確認でき、生徒用白紙テスト・教師用解説・解答用紙を一括出力します。</li>
      </ul>
      <h2>仕様とできること・できないこと一覧</h2>
      <table class="fact-table"><tbody>
        <tr><th>位置づけ</th><td>ローカル完結の試験紙切り出し＆組版ツール（空のツールとして提供、問題集同梱やスクレイピングなし）。</td></tr>
        <tr><th>数式と用紙互換</th><td>Word・WPS ネイティブ編集対応 OMML、A4・A3 2/3段組・8K・B4 の6種用紙。</td></tr>
        <tr><th>プライバシーと移行</th><td>100% ローカル処理・アカウント不要。<code>.qbank</code> / <code>.zip</code> フルバックアップでPC間移行。</td></tr>
        <tr><th>対応環境</th><td>Windows 10/11（64bit）・公証済み Apple Silicon macOS（UI は簡体字中国語）。モバイル・Win7・Linux・Web 非対応。</td></tr>
        <tr><th>試用と価格</th><td>登録不要で14日間フル試用（期限後も閲覧・検索・履歴・バックアップ書き出しは永久無料）。年額 $13.99（¥98）または v2.x 買切 $31.99（¥228）、2台認証。</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Gaoren Tiku — ローカル完結の試験紙ワークベンチ</h3><p>登録不要で14日間フル試用。手元で一番変換しにくい理系スキャン問題で WPS の仕上がりを試せます。</p></div><a class="cta-btn" href="https://gaoren.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=wps_omml" target="_blank" rel="noopener">Gaoren Tiku を試す ↗</a></div>
      <h2>よくある質問</h2>
      <div class="faq-item"><h3>MathType の入っていない学校の WPS で本当に数式を編集できますか？</h3><p>はい。書き出す <code>.docx</code> はネイティブ OMML に WPS 向け立体表示・化学矢印パッチを当てているため、ダブルクリックで数値や添字をそのまま直せます。</p></div>
      <div class="faq-item"><h3>化学反応式の添字やイオン記号、反応条件は自動で整いますか？</h3><p>はい。内蔵の理系クリーニングエンジンが化学式の上下添字・イオン電荷・二重条件矢印を自動整形します。</p></div>
      <div class="faq-item"><h3>オフライン認識にクレジット課金は必要ですか？スマホや Linux は対応していますか？</h3><p>通信もページ課金も不要です。対応環境は Windows 10/11（64bit）と Apple Silicon macOS のみです。</p></div>
      <section class="related" aria-label="その他の実践ガイド"><h3>FOXLAOY LABS · その他の実践ガイド</h3><ul>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku：スキャン試験紙 PDF 切り出し全体ガイド →</a></li>
        <li><a href="chinese-hollywood-screenplay-format-switch.html">TusunWriter：ハリウッド形式と中国ドラマ宋朝体の2形式切替 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：スマホのモノクロ写真が灰泥っぽく白縁が出る理由 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO：クラウド不要・サブスクなしのオフライン音声メモの選び方 →</a></li>
      </ul></section>`
    },
    ko: {
      _title: '스캔 시험지의 수학·과학 수식이 WPS에서 깨지는 이유와 네이티브 OMML 오프라인 해결법 · Foxlaoy Labs',
      _description: '스캔 시험지 수식이 WPS Office에서 이미지나 깨진 LaTeX로 변하는 원인을 짚고, MathType 없이 바로 더블클릭 편집되는 네이티브 OMML 직렬화와 로컬 문항 분할을 설명합니다.',
      crumbCur: 'Gaoren Tiku · 네이티브 OMML & WPS',
      articleHtml: `<p class="kicker">Exam Workbench · WPS 네이티브 OMML 수식</p>
      <h1>스캔 시험지의 수학·과학 수식이 WPS에서 깨지는 이유와 네이티브 OMML 오프라인 해결법</h1>
      <p class="lead">수학·물리·화학 교사가 옛 시험지를 정리할 때 가장 막히는 부분은 일반 글자 인식이 아니라 수식입니다. 학교 PC의 WPS Office에 붙여 넣는 순간 계수를 고칠 수 없는 흐릿한 이미지가 되거나, 달러 기호가 붙은 LaTeX 문자열이 쏟아지거나, 화학 반응 화살표 위아래 조건이 찢어져 버립니다.</p>
      <h2>WPS에서 수식이 깨지거나 더블클릭 수정이 안 되는 3가지 이유</h2>
      <ul>
        <li><strong>정적 이미지나 구형 OLE 객체 출력</strong>: 많은 온라인 변환기가 수식을 이미지로 잘라 붙이거나 유료 MathType이 필요한 구형 객체로 내보내 일반 WPS PC에서는 열리지 않습니다.</li>
        <li><strong>순수 텍스트 LaTeX 문자열만 반환</strong>: 범용 AI가 수식을 정확히 읽어도 <code>\\frac{1}{2}mv^2</code> 같은 원문만 돌려줘 Word·WPS에 붙여도 자동 렌더링되지 않습니다.</li>
        <li><strong>WPS 정체 단위·화학 화살표 호환 패치 부재</strong>: 표준 OMML이라도 WPS에서는 <code>m/s</code>, <code>mol</code> 같은 물리 단위와 원소 기호가 전부 기울임꼴로 바뀌거나 이중 조건 화살표가 끊어지곤 합니다.</li>
      </ul>
      <h2>가끔 한두 문항만 뽑을 때 쓰는 간단한 요령</h2>
      <ul>
        <li>이미지 수식 대신 <strong>네이티브 OMML</strong>(Word 기본 수식)을 직접 내보내는 도구를 우선 선택합니다.</li>
        <li>WPS에서 단위가 기울어져 나오면 해당 글자를 선택해 수식 도구 막대의 ‘일반 텍스트’로 정체 전환합니다.</li>
        <li>빨강·파랑 필기가 있는 종이 시험지는 배경 제거 또는 고대비 흑백 변환 후 OCR에 넣으면 지수 오인식을 크게 줄일 수 있습니다.</li>
      </ul>
      <h2>수십 세트의 옛 시험지를 묶어 처리하는 로컬 오프라인 방법</h2>
      <p>고등학교 교사인 친구가 다단 스캔 PDF와 WPS 수식 때문에 고생하는 모습을 보고 RapidOCR과 Pix2Text를 로컬 오프라인 프로세스로 묶은 데스크톱 도구 Gaoren Tiku(Windows 10/11 64비트·Apple Silicon Mac 지원)를 만들었습니다.</p>
      <ul>
        <li><strong>자동 단 분리 + 필기 제거</strong>: A3 2/3단과 8절 스캔을 자동 분리하고 단 걸침 문항을 이어 붙이며 빨강·파랑 펜 흔적을 걷어냅니다.</li>
        <li><strong>Word·WPS 양쪽 네이티브 편집 OMML 출력</strong>: 화학식 아래·위 첨자, 이온 전하, 이중 조건 반응 화살표를 정리해 내보내 MathType 없는 WPS에서도 더블클릭으로 계수를 고칠 수 있습니다.</li>
        <li><strong>원본 대조 검수 + 동시 출력</strong>: 왼쪽에서 수식을 고치며 오른쪽 원본 스캔을 바로 확인하고 학생용 시험지·교사용 해설지·답안지를 한 번에 출력합니다.</li>
      </ul>
      <h2>핵심 사양과 적용 범위</h2>
      <table class="fact-table"><tbody>
        <tr><th>핵심 성격</th><td>100% 로컬 오프라인 시험지 분할·출제 도구(빈 생산성 도구, 외부 문제은행 미포함 및 크롤링 미지원).</td></tr>
        <tr><th>수식 및 인쇄 호환</th><td>Microsoft Word·WPS 네이티브 편집 OMML, A4·A3 2/3단·8절·B4 6종 인쇄 규격.</td></tr>
        <tr><th>개인정보 및 백업</th><td>100% 로컬 처리, 계정·공식 클라우드 없음. <code>.qbank</code> / <code>.zip</code> 전체 백업으로 PC 간 이동.</td></tr>
        <tr><th>지원 플랫폼</th><td>Windows 10/11(64비트) 및 공증된 Apple Silicon macOS(간체 중국어 UI). 모바일·Win7·Linux·웹 미지원.</td></tr>
        <tr><th>체험 및 가격</th><td>가입 없이 14일 전 기능 무료 체험(만료 후에도 읽기 전용 검색·이력·전체 백업 영구 무료). 개인 연간 $13.99(¥98) 또는 v2.x 영구 $31.99(¥228), 2대 인증.</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Gaoren Tiku — 로컬 오프라인 시험지 워크벤치</h3><p>가입 없이 14일 무료 체험으로 가장 까다로운 이과 스캔 시험지 몇 페이지를 WPS에서 바로 확인해 보세요.</p></div><a class="cta-btn" href="https://gaoren.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=wps_omml" target="_blank" rel="noopener">Gaoren Tiku 체험하기 ↗</a></div>
      <h2>자주 묻는 질문</h2>
      <div class="faq-item"><h3>MathType이 없는 학교 WPS에서도 정말 수식을 바로 고칠 수 있나요?</h3><p>네. 내보낸 <code>.docx</code>는 WPS 정체 표시와 이중 조건 화학 화살표 패치가 적용된 네이티브 OMML이라 더블클릭으로 숫자와 첨자를 바로 수정할 수 있습니다.</p></div>
      <div class="faq-item"><h3>화학 반응식의 첨자와 이온 전하, 반응 조건도 자동으로 정리되나요?</h3><p>네. 내장 이과 정리 엔진이 화학식 첨자, 이온 전하, 이중 조건 화살표를 자동으로 정리합니다.</p></div>
      <div class="faq-item"><h3>오프라인 인식에 별도 크레딧이 필요한가요? 모바일이나 Linux를 지원하나요?</h3><p>인터넷이나 페이지당 과금이 필요 없으며, 현재 Windows 10/11(64비트)과 Apple Silicon macOS만 지원합니다.</p></div>
      <section class="related" aria-label="다른 오프라인 도구 가이드"><h3>FOXLAOY LABS · 다른 실전 가이드</h3><ul>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku: 스캔 시험지 PDF 오프라인 분할 전체 가이드 →</a></li>
        <li><a href="chinese-hollywood-screenplay-format-switch.html">TusunWriter: 할리우드 중앙 서식과 중화권 드라마 서식 전환 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47: 스마트폰 흑백 사진이 칙칙하고 하얀 윤곽선이 생기는 이유 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO: 클라우드·구독 없는 오프라인 음성 메모 고르는 법 →</a></li>
      </ul></section>`
    },
  },
});
