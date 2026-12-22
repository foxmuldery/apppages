window.FOXLAOY_GUIDE_INIT({
  updated: '2026-12-14',
  langs: {
    'zh-CN': {
      _title: '同一份剧本既要投创投好莱坞格式又要交国产剧宋体 Word，怎么免重排一键切换 · Foxlaoy Labs',
      _description: '写影视剧或短剧剧本时，投创投要用好莱坞居中格式，交国内制片又要改成国产剧宋体左对齐带△动作号。介绍用纯文本 Markdown 一次写稿、零改原文瞬切双版式并免费导出无水印 Word/PDF 的方法。',
      crumbCur: '兔狲轻写 · 中西双版式瞬切',
      articleHtml: `<p class="kicker">TusunWriter · 中西双版式无损切换指南</p>
      <h1>同一份剧本既要投创投好莱坞格式又要交国产剧宋体 Word，怎么免重排一键切换</h1>
      <p class="lead">国内编剧写戏有一个绕不开的现实麻烦：投节展创投或跟海外团队沟通时，对方习惯好莱坞标准居中对话格式；一进国内制片审稿和演员围读环节，又得交一份严格左对齐、带每场「人物：…」清单和「△」动作三角号的国产剧宋体 Word（.docx）。</p>
      <h2>手工在文字处理软件里维护两份格式的三大坑</h2>
      <ul>
        <li><strong>一改剧情就得双倍返工</strong>：一旦把同一部剧本另存成“创投版”和“剧组版”两个文档，后面每次改台词、调场序都得两边同步修改，极易出现两版剧情对不上的事故。</li>
        <li><strong>删场插场后手改场次号最耗神</strong>：五六十场之后随便挪动一场戏，手动往后顺延场次号既枯燥又容易漏改，而且国产剧版式里每场开头的出场人物清单还要人工重新核对。</li>
        <li><strong>字体和样式跨机错乱</strong>：在自己电脑里用空格和 Tab 强行敲出来的居中缩进，发给制片人电脑一打开经常全线错位；用云端在线工具又担心未开拍底稿泄密或订阅到期锁导出。</li>
      </ul>
      <h2>根治思路：让“语义底稿”和“版式渲染”彻底分离</h2>
      <p>想避免一稿两排，最干净的办法不是在 Word 里反复刷格式刷，而是把底稿回归成带轻量语义标记的纯文本（类似 Markdown 或 Fountain 的思路）：写作时只标清楚这一行是“场景、动作、人物、括号提示还是台词”，排版样式全部交给渲染器和导出器自动生成。</p>
      <p>这样无论以后换什么设备、投什么渠道，你的核心资产始终是一份任何记事本都能打开的纯文本文件，彻底摆脱私有格式绑架。</p>
      <h2>用「兔狲轻写」实现 6 符号写戏与双版式无损瞬切</h2>
      <p>我自己在一线写剧本时也常被双版式和改场号拖慢节奏，干脆用纯 Swift 原生做了「兔狲轻写」（macOS 与 iOS/iPadOS 可用，0 元永久免费、纯本地离线运行）：</p>
      <ul>
        <li><strong>6 个纯文本符号管全稿</strong>：底稿为标准 <code>.md</code> 纯文本，只用 <code>!</code>（场景）、<code>+</code>（动作）、<code>@</code>（人物）、<code>#</code>（台词）、<code>¥</code>（括号提示）、<code>//</code>（编剧内部批注，导出正式稿自动剔除）六个符号；写前期大纲与人物小传还能一键切回纯净「笔记模式」。</li>
        <li><strong>快捷键 ⌘⇧L 零修改瞬切中西双版式</strong>：不改动底稿任何一个字符，即可在「好莱坞居中版式」与「国产剧宋体版式（自动汇总每场人物清单、左槽 △ 动作号、角色同行悬挂缩进并严格左基准线对齐）」之间即时切换，所见即所得一键导出无水印 PDF 与 Word（.docx），全程调用系统原生字体无版权隐患。</li>
        <li><strong>双侧场号顺延 + 8 槽位纯离线语音</strong>：正文双侧显示场次号，点任一场号修改即可自动向后顺延重排；敲键盘累了还能用底部「1 场景 · 2 动作 · A–F 六位角色」8 槽位本机离线语音边走边念（开飞行模式可用，零音频上传，仅做语音转文字与槽位归位，不含 AI 代笔）。</li>
      </ul>
      <h2>核心事实与适用边界一览</h2>
      <table class="fact-table"><tbody>
        <tr><th>费用与导出规则</th><td>¥0 / $0 全功能永久免费，零广告、零内购、无字数场次限制；导出 PDF / Word（.docx）/ Markdown 100% 无水印</td></tr>
        <tr><th>当前支持平台</th><td>macOS 13.0+（官网直下 Apple 官方公证通用版 v0.8.4，约 4.6 MB，支持 M 芯片与 Intel）与 iPhone / iPad（iOS/iPadOS 16.0+，App Store 免费下载）</td></tr>
        <tr><th>隐私与跨端接力</th><td>100% 纯本地离线、零账号体系、无私有云盘；苹果三端通过系统「文件」个人 iCloud 目录或 AirDrop 无损接力 .md 底稿</td></tr>
        <tr><th>暂不支持的边界</th><td>暂不支持 Windows、Linux、网页在线写稿；Android 仍在适配中暂未公开上线；暂不支持直接导入 .docx / .fdx 专有格式；不做多人在线实时协同、不做 AI 代笔、不按页数折算银幕时长</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>兔狲轻写 — 原生离线剧本编辑器（TusunWriter）</h3><p>0 元永久免费，无水印、免登录；内置新手用法模板与完整剧作样稿，3 分钟上手。</p></div><a class="cta-btn" href="https://writer.bianjuziyuan.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=dual_layout" target="_blank" rel="noopener">前往兔狲轻写官网下载 ↗</a></div>
      <h2>常见疑问诚实解答</h2>
      <div class="faq-item"><h3>切换好莱坞版式和国产剧宋体版式会修改我的原始文字吗？</h3><p>不会修改原文任何一个字符。底层始终是同一份标准 .md 纯文本底稿，快捷键 ⌘⇧L 只切换渲染引擎与导出模板，导出 PDF 和 Word（.docx）均所见即所得且全程无水印。</p></div>
      <div class="faq-item"><h3>兔狲轻写真的永久免费吗？支持导入以前的 Word 或 .fdx 剧本吗？</h3><p>0 元永久免费，无广告、无内购、无字数场次限制，导出 PDF/Word/Markdown 均无水印。目前导出支持 .docx / PDF / .md，打开与导入仅支持 .md 和纯文本，暂不支持直接解析导入 .docx 或 .fdx 专有格式。</p></div>
      <div class="faq-item"><h3>有没有 Windows 或安卓版？能帮我按页数算时长或者 AI 续写吗？</h3><p>目前正式支持 macOS 13.0+（通用公证包约 4.6 MB）与 iOS/iPadOS 16.0+；Android 版仍在合规适配中暂未公开上线，Windows 与网页版暂不支持（但 .md 底稿可在任意电脑文本编辑器打开）。软件不含生成式 AI 代笔，也绝不按页数折算银幕分钟数。</p></div>
      <section class="related" aria-label="更多本地离线工具指南"><h3>FOXLAOY LABS · 更多本地离线工具指南</h3><ul>
        <li><a href="offline-screenplay-editor-markdown.html">兔狲轻写：纯文本 Markdown 离线剧本编辑器总览 →</a></li>
        <li><a href="wps-omml-formula-not-garbled.html">高人题库：扫描试卷数理化公式贴进 WPS 变乱码怎么办 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">留声闪记：不联网、不订阅的离线语音笔记怎么选 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：手机拍黑白为什么总发灰有锐化白边 →</a></li>
      </ul></section>`
    },
    'zh-TW': {
      _title: '同一份劇本既要投創投好萊塢格式又要交華語劇宋體 Word，怎麼免重排一鍵切換 · Foxlaoy Labs',
      _description: '寫影視劇本時，投創投要用好萊塢置中格式，交製片又要改成華語劇宋體左對齊帶 △ 動作號。介紹用純文字 Markdown 一次寫稿、不改原文瞬切雙版式並免費匯出無浮水印 Word/PDF 的做法。',
      crumbCur: '兔猻輕寫 · 中西雙版式瞬切',
      articleHtml: `<p class="kicker">TusunWriter · 中西雙版式無損切換指南</p>
      <h1>同一份劇本既要投創投好萊塢格式又要交華語劇宋體 Word，怎麼免重排一鍵切換</h1>
      <p class="lead">華語編劇寫戲常遇到一個現實麻煩：投影展創投或與海外團隊溝通時，對方習慣好萊塢標準置中對白格式；進到劇組審稿與演員讀本時，又得交一份嚴格左對齊、附每場「人物：…」清單與「△」動作三角號的宋體 Word（.docx）。</p>
      <h2>在文書軟體裡手動維護兩份格式的三大痛點</h2>
      <ul>
        <li><strong>一改劇情就得雙倍返工</strong>：一旦另存成「創投版」與「劇組版」兩個檔案，每次修台詞、調場序都得兩邊同步，很容易發生版本對不上的意外。</li>
        <li><strong>刪場插場後手改場次號最耗神</strong>：寫到五六十場後隨手挪動一場戲，手動往後順延場號又枯燥又容易漏改，每場開頭的出場人物清單還得人工重核。</li>
        <li><strong>字型與縮排跨機走位</strong>：用空白鍵與 Tab 硬敲出來的置中縮排，傳到製片電腦打開常全線跑版；用雲端工具又擔心未開拍劇本外洩或訂閱到期鎖匯出。</li>
      </ul>
      <h2>治本思路：讓「語意底稿」與「版式渲染」分離</h2>
      <p>想擺脫一稿兩排，最乾淨的方式是把底稿回歸成帶輕量語意符號的純文字（類似 Markdown 或 Fountain）：寫作時只標明這一行是場景、動作、人物、括號提示或對白，排版與匯出全部交給渲染器自動生成。</p>
      <p>這樣無論換什麼設備、投哪種管道，你的核心資產始終是一份任何純文字編輯器都打得開的檔案。</p>
      <h2>用「兔猻輕寫」實現 6 符號寫戲與雙版式無損瞬切</h2>
      <p>我自己寫劇本時常被雙版式和改場號打斷節奏，乾脆用純 Swift 原生寫了「兔猻輕寫」（支援 macOS 與 iOS/iPadOS，免費且純本機離線）：</p>
      <ul>
        <li><strong>6 個純文字符號管全稿</strong>：底稿為標準 <code>.md</code> 純文字，只用 <code>!</code>（場景）、<code>+</code>（動作）、<code>@</code>（人物）、<code>#</code>（台詞）、<code>¥</code>（括號提示）、<code>//</code>（內部註記，匯出正式稿自動剔除）六個符號；寫大綱與人物小傳還可一鍵切換為「筆記模式」。</li>
        <li><strong>快捷鍵 ⌘⇧L 零修改瞬切雙版式</strong>：不改動底稿任何字元，即可在好萊塢置中版式與華語劇宋體版式（自動彙整每場人物清單、左槽 △ 動作號、角色同行懸掛縮排）之間即時切換，所見即所得匯出無浮水印 PDF 與 Word（.docx）。</li>
        <li><strong>雙側場號自動順延 + 8 槽位純離線語音</strong>：正文雙側顯示場次號，修改任一場號會自動往後順延；打字累了可用底部 8 槽位本機離線語音（場景、動作＋A–F 六位角色）邊走邊唸，飛航模式也能用、零音訊上傳、不含 AI 代筆。</li>
      </ul>
      <h2>核心事實與適用邊界一覽</h2>
      <table class="fact-table"><tbody>
        <tr><th>費用與匯出規則</th><td>$0 / ¥0 全功能永久免費，零廣告、零內購、無字數場次限制；匯出 PDF / Word（.docx）/ Markdown 100% 無浮水印</td></tr>
        <tr><th>支援平台</th><td>macOS 13.0+（官網直載 Apple 公證通用版約 4.6 MB）與 iPhone / iPad（iOS/iPadOS 16.0+，App Store 免費下載）</td></tr>
        <tr><th>隱私與跨端接力</th><td>100% 純本機離線、零帳號、無私有雲；透過系統「檔案」個人 iCloud 目錄或 AirDrop 接力 .md 底稿</td></tr>
        <tr><th>目前邊界</th><td>暫不支援 Windows、Linux、網頁版；Android 適配中尚未上線；開啟與匯入僅支援 .md 與純文字（暫不直接解析 .docx / .fdx）；不做多人線上協同、不做 AI 代筆、不按頁數換算片長</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>兔猻輕寫 — 原生離線劇本編輯器（TusunWriter）</h3><p>永久免費、無浮水印、免登入；內建新手範本與完整劇作樣稿，3 分鐘上手。</p></div><a class="cta-btn" href="https://writer.bianjuziyuan.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=dual_layout" target="_blank" rel="noopener">前往兔猻輕寫官網下載 ↗</a></div>
      <h2>常見疑問誠實解答</h2>
      <div class="faq-item"><h3>切換好萊塢版式與華語劇宋體版式會改動原始文字嗎？</h3><p>不會改動任何一個字元。底層始終是同一份標準 .md 純文字底稿，⌘⇧L 只切換渲染引擎與匯出範本，匯出 PDF 與 .docx 皆無浮水印。</p></div>
      <div class="faq-item"><h3>真的永久免費嗎？能直接匯入以前的 Word 或 .fdx 劇本嗎？</h3><p>永久免費、無廣告無內購。匯出支援 .docx / PDF / .md，開啟與匯入目前僅支援 .md 與純文字，暫不直接解析 .docx 或 .fdx。</p></div>
      <div class="faq-item"><h3>有 Windows 或 Android 版嗎？能算片長或 AI 續寫嗎？</h3><p>目前正式支援 macOS 13.0+ 與 iOS/iPadOS 16.0+；Android 準備中，不支援 Windows 與網頁版（但 .md 可在任何電腦純文字編輯器打開）。不含生成式 AI 代筆，也不按頁數估算片長。</p></div>
      <section class="related" aria-label="更多本機離線工具指南"><h3>FOXLAOY LABS · 更多本機離線工具指南</h3><ul>
        <li><a href="offline-screenplay-editor-markdown.html">兔猻輕寫：純文字 Markdown 離線劇本編輯器總覽 →</a></li>
        <li><a href="wps-omml-formula-not-garbled.html">高人題庫：掃描試卷數理化公式貼進 WPS 變亂碼怎麼辦 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">留聲閃記：不聯網、不訂閱的離線語音筆記怎麼選 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：手機拍黑白為什麼總發灰有銳化白邊 →</a></li>
      </ul></section>`
    },
    en: {
      _title: 'One Script, Two Formats: Hollywood Centered & Chinese Drama Layouts · Foxlaoy Labs',
      _description: 'Write once in plain-text Markdown and switch cleanly between Hollywood centered and Chinese Songti Word screenplay formats without reformatting or watermarks.',
      crumbCur: 'TusunWriter · Dual Screenplay Layout',
      articleHtml: `<p class="kicker">TusunWriter · Dual Screenplay Layout Guide</p>
      <h1>One Script, Two Formats: Switching Between Hollywood Centered and Chinese Drama Word Layouts Without Reformatting</h1>
      <p class="lead">Screenwriters working between international labs and Chinese productions run into the same friction every time: festival pitches and overseas collaborators expect standard centered Hollywood pages, while local producers and table reads ask for a left-aligned Chinese Songti Word (.docx) draft with per-scene character lists and △ action markers.</p>
      <h2>Three traps of maintaining two Word files by hand</h2>
      <ul>
        <li><strong>Double work on every rewrite</strong>: The moment you save separate "pitch" and "production" copies, every dialogue tweak or scene reorder has to be mirrored twice—making version drift almost inevitable.</li>
        <li><strong>Manual scene renumbering drains focus</strong>: Inserting or moving one scene past scene 50 means renumbering everything downstream and double-checking each scene's cast header by hand.</li>
        <li><strong>Fragile spacing across machines</strong>: Centered dialogue faked with spaces and tabs shifts the second a producer opens it on another computer, while cloud script tools raise confidentiality and subscription lock-in worries.</li>
      </ul>
      <h2>The clean fix: separate plain-text meaning from visual layout</h2>
      <p>Instead of repainting styles in Word, keep your manuscript as plain text with lightweight semantic markers (similar in spirit to Markdown or Fountain). While writing, you only mark whether a line is a scene heading, action, character, parenthetical, or dialogue—and let the renderer and exporter generate the layout.</p>
      <p>Whatever device or submission format comes next, your script stays a plain-text file any text editor can open.</p>
      <h2>How TusunWriter handles 6-symbol drafting and instant dual layouts</h2>
      <p>Tired of wrestling Word formatting while writing my own scripts, I built TusunWriter in native Swift for macOS and iOS/iPadOS—completely free and 100% offline:</p>
      <ul>
        <li><strong>Six plain-text prefixes for the whole script</strong>: Your source is standard <code>.md</code> text using <code>!</code> (scene), <code>+</code> (action), <code>@</code> (character), <code>#</code> (dialogue), <code>¥</code> (parenthetical), and <code>//</code> (private writer notes, automatically stripped on export). Switch to clean Notes Mode when working on outlines or bios.</li>
        <li><strong>Instant ⌘⇧L layout switch without editing source text</strong>: Toggle between Hollywood centered layout and Chinese drama Songti layout (auto-compiled per-scene character list, left-margin △ action markers, and hanging dialogue indents) without changing a single character of your source. Export watermark-free PDF and Word (.docx) using system fonts.</li>
        <li><strong>Auto scene renumbering + 8-slot offline voice drafting</strong>: Scene numbers appear along both margins—edit any number to cascade downstream automatically. When stepping away from the keyboard, use the 8-slot on-device voice bar (Scene, Action, plus Characters A–F) to dictate completely offline in airplane mode—pure transcription and slot routing, no AI ghostwriting.</li>
      </ul>
      <h2>Facts and boundaries at a glance</h2>
      <table class="fact-table"><tbody>
        <tr><th>Price &amp; exports</th><td>$0 / ¥0 permanently free. Zero ads, zero in-app purchases, no scene/word caps. PDF, Word (.docx), and Markdown exports are 100% watermark-free.</td></tr>
        <tr><th>Platforms</th><td>macOS 13.0+ (notarized universal build, ~4.6 MB for Apple Silicon &amp; Intel) and iPhone / iPad (iOS/iPadOS 16.0+ on the App Store).</td></tr>
        <tr><th>Privacy &amp; handoff</th><td>100% local and offline, no accounts, no proprietary cloud. Move <code>.md</code> scripts across Apple devices via your own iCloud Drive folder in Files or AirDrop.</td></tr>
        <tr><th>Current boundaries</th><td>No Windows, Linux, or web editor; Android is still in preparation. Opening/importing supports <code>.md</code> and plain text (no direct <code>.docx</code> or <code>.fdx</code> import yet). No cloud co-editing, no AI ghostwriting, and no page-to-minute runtime guessing.</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>TusunWriter — Native Offline Screenplay Editor</h3><p>Free forever, no watermarks, no login. Ships with a quick-start template and full sample script.</p></div><a class="cta-btn" href="https://writer.bianjuziyuan.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=dual_layout" target="_blank" rel="noopener">Visit TusunWriter Website ↗</a></div>
      <h2>Honest FAQ</h2>
      <div class="faq-item"><h3>Does switching between Hollywood and Chinese drama layouts alter my source text?</h3><p>Not a single character changes. Underneath it is always the same plain <code>.md</code> file; ⌘⇧L only switches the renderer and export template, producing WYSIWYG watermark-free PDF and Word (.docx) files.</p></div>
      <div class="faq-item"><h3>Is TusunWriter really free forever? Can it import Word or .fdx files?</h3><p>Yes—$0 permanently with no ads, paywalls, or export watermarks. Export supports <code>.docx</code>, PDF, and <code>.md</code>; opening and importing currently target <code>.md</code> and plain text, not proprietary <code>.docx</code> or <code>.fdx</code> parsing.</p></div>
      <div class="faq-item"><h3>Is there a Windows or Android version, or AI continuation?</h3><p>macOS 13.0+ and iOS/iPadOS 16.0+ are supported today; Android is still being adapted, and there is no Windows or web app (though <code>.md</code> files open in any text editor on any OS). There is no generative AI ghostwriting and no page-count runtime estimator.</p></div>
      <section class="related" aria-label="More local-first field guides"><h3>FOXLAOY LABS · MORE FIELD GUIDES</h3><ul>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter: Plain-Text Markdown Offline Screenplay Editor Overview →</a></li>
        <li><a href="wps-omml-formula-not-garbled.html">Gaoren Tiku: Why Scanned Math &amp; Science Formulas Break in WPS →</a></li>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO: Choosing an Offline, No-Subscription Voice Notes App →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47: Why Phone Black-and-White Photos Look Flat and Oversharpened →</a></li>
      </ul></section>`
    },
    ja: {
      _title: '1つの脚本をハリウッド形式と中国ドラマ宋朝体 Word の両方で出す：再整形なしの Markdown 執筆術 · Foxlaoy Labs',
      _description: '国際企画ではハリウッド中央揃え、中華圏制作では宋朝体 Word が求められる手間を、プレーンテキスト Markdown の単一原稿から1キーで切り替えて無料書き出しする方法を解説します。',
      crumbCur: 'TusunWriter · 2形式ワンタッチ切替',
      articleHtml: `<p class="kicker">TusunWriter · 2形式無劣化切替ガイド</p>
      <h1>1つの脚本をハリウッド形式と中国ドラマ宋朝体 Word の両方で出す：再整形なしの Markdown 執筆術</h1>
      <p class="lead">国際企画マーケットや海外チームと動く脚本家がよく直面するのが書式の二重管理です。ピッチ提出ではハリウッド標準の中央揃え書式、中華圏の制作現場や本読みでは各シーンの登場人物一覧と「△」ト書き記号が付いた左揃えの宋朝体 Word（.docx）が求められます。</p>
      <h2>Word で2種類の書式を手管理する3つの落とし穴</h2>
      <ul>
        <li><strong>修正のたびに作業が2倍になる</strong>：「ピッチ版」と「現場版」を別ファイルにした瞬間、セリフやシーン順を直すたびに両方を同期しなければならず、版ズレが起きやすくなります。</li>
        <li><strong>シーン番号の手打ち修正が集中力を奪う</strong>：50〜60シーンを超えてから1シーン入れ替えるだけで、後続の番号と登場人物リストをすべて手で追い直す羽目になります。</li>
        <li><strong>別PCでレイアウトが崩れる</strong>：スペースやタブで作った中央揃えは別環境で開くとずれやすく、クラウド型ツールでは未公開脚本の機密やサブスク停止時のロックが気になります。</li>
      </ul>
      <h2>根本解決：「意味のある原稿」と「組版」を分ける</h2>
      <p>Word 上で何度も書式を塗り直す代わりに、原稿は軽い意味記号付きのプレーンテキスト（Markdown や Fountain の考え方）として持ち、シーン見出し・ト書き・人物・ト書き括弧・セリフを記号で分けるだけにして、見た目と書き出しは専用レンダラーに任せます。</p>
      <p>こうしておけば、どの端末へ移っても原稿はメモ帳で開けるテキストのまま残り、独自形式に縛られません。</p>
      <h2>TusunWriter の6記号記法とワンタッチ2形式切替</h2>
      <p>自分自身が脚本執筆中に書式調整とシーン番号修正に煩わされていたため、macOS・iOS/iPadOS 向けに純 Swift ネイティブで完全無料・オフラインの TusunWriter を作りました。</p>
      <ul>
        <li><strong>6つの記号だけで全編を記述</strong>：原稿は標準 <code>.md</code> テキスト。<code>!</code>（シーン）、<code>+</code>（ト書き）、<code>@</code>（人物）、<code>#</code>（セリフ）、<code>¥</code>（ト書き括弧）、<code>//</code>（書き出し時に自動除外される内部メモ）の6つだけ。プロットや設定整理には「ノートモード」へ切り替えられます。</li>
        <li><strong>⌘⇧L で原稿を変えずに2形式を即切替</strong>：本文を1文字も変えず、ハリウッド中央揃えと中国ドラマ宋朝体（毎シーンの人物一覧自動生成・左マージン △ ト書き・ぶら下げインデント）を瞬時に切り替え。システムフォントで透かしなし PDF・Word（.docx）を書き出せます。</li>
        <li><strong>シーン番号自動連番＋8スロット端末内音声執筆</strong>：両端のシーン番号を1か所直せば後続が自動連番。画面下部の8スロット（シーン・ト書き・人物 A〜F）を使えば機内モードのままオフライン音声入力でき、音声のクラウド送信や AI 代筆は一切ありません。</li>
      </ul>
      <h2>仕様とできること・できないこと一覧</h2>
      <table class="fact-table"><tbody>
        <tr><th>価格と書き出し</th><td>完全無料（$0 / ¥0）。広告・課金・文字数制限なし。PDF / Word（.docx）/ Markdown 書き出しはすべて透かしゼロ。</td></tr>
        <tr><th>対応プラットフォーム</th><td>macOS 13.0+（Apple 公証済みユニバーサル版 約 4.6 MB）および iPhone / iPad（iOS/iPadOS 16.0+、App Store 無料）。</td></tr>
        <tr><th>プライバシーと連携</th><td>100% ローカルオフライン、アカウント不要。Apple 端末間は個人の iCloud Drive フォルダや AirDrop で .md をやり取りできます。</td></tr>
        <tr><th>現在の制限</th><td>Windows・Linux・Web 版なし、Android は準備中。読み込みは .md とプレーンテキストのみ（.docx / .fdx の直接インポート未対応）。リアルタイム共同編集・AI 代筆・ページ数からの尺換算は行いません。</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>TusunWriter — ネイティブオフライン脚本エディタ</h3><p>完全無料・透かしなし・ログイン不要。入門テンプレートとサンプル脚本付きで3分で使い始められます。</p></div><a class="cta-btn" href="https://writer.bianjuziyuan.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=dual_layout" target="_blank" rel="noopener">TusunWriter 公式サイトへ ↗</a></div>
      <h2>よくある質問</h2>
      <div class="faq-item"><h3>ハリウッド形式と中国ドラマ形式を切り替えると元の文章が変わりますか？</h3><p>1文字も変わりません。中身は常に同じ <code>.md</code> テキストで、⌘⇧L は表示と書き出しテンプレートだけを切り替えます。</p></div>
      <div class="faq-item"><h3>本当に永久無料ですか？過去の Word や .fdx 脚本は読み込めますか？</h3><p>広告も課金も制限もありません。書き出しは .docx / PDF / .md に対応していますが、読み込みは現在 .md とプレーンテキストのみ対応しています。</p></div>
      <div class="faq-item"><h3>Windows 版や Android 版、AI 続き執筆はありますか？</h3><p>現在は macOS 13.0+ と iOS/iPadOS 16.0+ のみ正式対応です（.md 原稿自体は Windows でも任意のエディタで開けます）。生成 AI による代筆やページ数からの尺推定は実装していません。</p></div>
      <section class="related" aria-label="その他の実践ガイド"><h3>FOXLAOY LABS · その他の実践ガイド</h3><ul>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter：プレーンテキスト Markdown 脚本エディタ全体像 →</a></li>
        <li><a href="wps-omml-formula-not-garbled.html">Gaoren Tiku：スキャン試験紙の数式が WPS で崩れる原因と解決法 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO：クラウド不要・サブスクなしのオフライン音声メモの選び方 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：スマホのモノクロ写真が灰泥っぽく白縁が出る理由 →</a></li>
      </ul></section>`
    },
    ko: {
      _title: '대본 하나로 할리우드 중앙 서식과 중화권 드라마 Word 서식을 재편집 없이 전환하는 법 · Foxlaoy Labs',
      _description: '피칭용 할리우드 중앙 서식과 제작 현장용 송체 Word 문서를 따로 고치지 않고, 순수 Markdown 원본 하나로 즉시 전환해 무워터마크 Word·PDF를 내보내는 방법을 소개합니다.',
      crumbCur: 'TusunWriter · 이중 대본 서식 전환',
      articleHtml: `<p class="kicker">TusunWriter · 이중 대본 서식 전환 가이드</p>
      <h1>대본 하나로 할리우드 중앙 서식과 중화권 드라마 Word 서식을 재편집 없이 전환하는 법</h1>
      <p class="lead">국제 피칭 마켓과 중화권 제작 현장을 오가는 작가는 늘 같은 번거로움에 부딪힙니다. 영화제 피칭에는 할리우드 표준 중앙 정렬 서식이 필요하지만, 제작사 검토나 대본 리딩에는 장면별 등장인물 목록과 ‘△’ 지문 표시가 붙은 좌측 정렬 송체 Word(.docx)가 요구됩니다.</p>
      <h2>워드프로세서에서 두 버전을 손으로 관리할 때 생기는 문제</h2>
      <ul>
        <li><strong>수정할 때마다 두 배의 작업</strong>: ‘피칭용’과 ‘제작팀용’을 따로 저장하는 순간 대사나 씬 순서를 바꿀 때마다 양쪽을 맞춰야 해서 버전 불일치가 쉽게 생깁니다.</li>
        <li><strong>씬 번호 수동 정리의 피로</strong>: 50~60씬이 넘어간 뒤 한 장면을 옮기면 뒤쪽 씬 번호와 장면별 인물 목록을 모두 손으로 다시 고쳐야 합니다.</li>
        <li><strong>다른 컴퓨터에서 무너지는 줄맞춤</strong>: 공백과 탭으로 맞춘 중앙 정렬은 다른 PC에서 열면 깨지기 쉽고, 클라우드 도구는 미공개 대본 유출이나 구독 만료 시 내보내기 제한이 부담스럽습니다.</li>
      </ul>
      <h2>근본 해결책: ‘의미 원본’과 ‘레이아웃 렌더링’을 분리하기</h2>
      <p>워드에서 서식 복사를 반복하는 대신, 대본 원본을 가벼운 의미 기호가 붙은 순수 텍스트(Markdown·Fountain 방식)로 유지하고 레이아웃과 내보내기는 렌더러에 맡기는 것이 가장 깔끔합니다.</p>
      <p>이렇게 해 두면 기기를 바꾸거나 다른 포맷이 필요해져도 원본은 메모장으로도 열리는 순수 텍스트로 안전하게 남습니다.</p>
      <h2>TusunWriter의 6기호 집필과 무손실 이중 서식 전환</h2>
      <p>직접 대본을 쓰며 서식 조정과 씬 번호 정리에 지쳐 macOS·iOS/iPadOS용 순수 Swift 네이티브 무료 오프라인 편집기 TusunWriter를 만들었습니다.</p>
      <ul>
        <li><strong>6개 텍스트 기호로 전체 대본 작성</strong>: 표준 <code>.md</code> 파일에 <code>!</code>(장면), <code>+</code>(지문), <code>@</code>(인물), <code>#</code>(대사), <code>¥</code>(괄호 지시), <code>//</code>(내보낼 때 자동 제거되는 작가 메모) 6가지만 사용합니다. 트리트먼트나 인물 설정을 쓸 때는 ‘노트 모드’로 전환할 수 있습니다.</li>
        <li><strong>⌘⇧L 단축키로 원본 수정 없이 즉시 서식 전환</strong>: 글자 하나 건드리지 않고 할리우드 중앙 서식과 중화권 드라마 송체 서식(장면별 인물 자동 집계, 왼쪽 여백 △ 지문 기호, 내어쓰기)을 오가며 무워터마크 PDF·Word(.docx)를 바로 내보냅니다.</li>
        <li><strong>양측 씬 번호 자동 연번 + 8슬롯 오프라인 음성 집필</strong>: 씬 번호를 하나만 고치면 뒤쪽이 자동으로 재정렬됩니다. 하단 8슬롯(장면·지문·인물 A–F)으로 비행기 모드에서도 오프라인 음성 받아쓰기가 가능하며, 음성 업로드나 AI 대필은 전혀 없습니다.</li>
      </ul>
      <h2>핵심 사양과 적용 범위</h2>
      <table class="fact-table"><tbody>
        <tr><th>가격 및 내보내기</th><td>$0 / ¥0 영구 무료. 광고·인앱결제·분량 제한 없음. PDF / Word(.docx) / Markdown 100% 무워터마크.</td></tr>
        <tr><th>지원 플랫폼</th><td>macOS 13.0+(공증된 유니버설 빌드 약 4.6MB) 및 iPhone / iPad(iOS/iPadOS 16.0+, App Store 무료).</td></tr>
        <tr><th>개인정보 및 연동</th><td>100% 로컬 오프라인, 계정 없음. Apple 기기 간에는 개인 iCloud Drive 폴더나 AirDrop으로 .md 파일을 주고받습니다.</td></tr>
        <tr><th>현재 제한 범위</th><td>Windows·Linux·웹 버전 미지원, Android 준비 중. 열기·가져오기는 .md와 일반 텍스트만 지원(.docx / .fdx 직접 파싱 미지원). 실시간 협업·AI 대필·페이지 기반 러닝타임 추정은 제공하지 않습니다.</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>TusunWriter — 네이티브 오프라인 시나리오 편집기</h3><p>영구 무료, 무워터마크, 로그인 불필요. 초보자용 템플릿과 샘플 대본이 내장되어 있습니다.</p></div><a class="cta-btn" href="https://writer.bianjuziyuan.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=dual_layout" target="_blank" rel="noopener">TusunWriter 공식 사이트 방문 ↗</a></div>
      <h2>자주 묻는 질문</h2>
      <div class="faq-item"><h3>할리우드 서식과 중화권 드라마 서식을 전환하면 원본 텍스트가 바뀌나요?</h3><p>한 글자도 바뀌지 않습니다. 밑바탕은 항상 같은 <code>.md</code> 파일이며, ⌘⇧L은 렌더러와 내보내기 템플릿만 전환합니다.</p></div>
      <div class="faq-item"><h3>정말 영구 무료인가요? 기존 Word나 .fdx 대본도 불러올 수 있나요?</h3><p>광고나 결제 없이 영구 무료입니다. 내보내기는 .docx / PDF / .md를 지원하지만, 불러오기는 현재 .md와 순수 텍스트만 지원합니다.</p></div>
      <div class="faq-item"><h3>Windows나 Android 버전, AI 이어쓰기가 있나요?</h3><p>현재 macOS 13.0+와 iOS/iPadOS 16.0+를 정식 지원하며 Android는 준비 중입니다(.md 원본은 Windows에서도 어떤 텍스트 편집기로든 열 수 있습니다). 생성형 AI 대필과 페이지당 러닝타임 계산은 넣지 않았습니다.</p></div>
      <section class="related" aria-label="다른 오프라인 도구 가이드"><h3>FOXLAOY LABS · 다른 실전 가이드</h3><ul>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter: 순수 텍스트 Markdown 시나리오 편집기 개요 →</a></li>
        <li><a href="wps-omml-formula-not-garbled.html">Gaoren Tiku: 스캔 시험지 수식이 WPS에서 깨지는 이유와 해결법 →</a></li>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO: 클라우드·구독 없는 오프라인 음성 메모 고르는 법 →</a></li>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47: 스마트폰 흑백 사진이 칙칙하고 하얀 윤곽선이 생기는 이유 →</a></li>
      </ul></section>`
    },
  },
});
