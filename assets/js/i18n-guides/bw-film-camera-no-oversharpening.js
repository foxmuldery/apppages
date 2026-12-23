window.FOXLAOY_GUIDE_INIT({
  updated: '2026-12-13',
  langs: {
    'zh-CN': {
      _title: '手机拍黑白为什么总发灰有锐化白边：绕开计算摄影涂抹的离线黑白相机思路 · Foxlaoy Labs',
      _description: '为什么手机自带黑白滤镜拍出来像水泥灰？拆解多帧 HDR 过度锐化与局部色调映射的原理，以及离线买断制黑白银盐相机 Ag47（Ag47 Film）的 81 波段连续光谱与本地暗房方案。',
      crumbCur: 'Ag47：黑白胶片相机（Ag47 Film）',
      articleHtml: `<p class="kicker">Ag47 Film · 银盐黑白摄影指南</p>
      <h1>手机拍黑白为什么总发灰有锐化白边：绕开计算摄影涂抹的离线黑白相机思路</h1>
      <p class="lead">很多人觉得手机拍不好黑白照片，其实是把“黑白”和“彩色直接去饱和度”混成了一件事。现代手机默认的多帧 HDR 合成习惯强行提亮暗部、压平高光，再在边缘描一圈锐化白边，彩色照片有色彩盖着还不明显，一旦去色，整张画面的光影阶调就会塌成一片水泥灰。</p>
      <h2>先给两个用手机自带相机也能立刻改善的习惯</h2>
      <p>就算暂时不换任何第三方 App，平时拍黑白也可以先做两件事：第一，遇到明暗反差大的街角或逆光，先把曝光补偿往下拉 0.5 到 0.7 档，保住高光细节而不是让系统把暗部提亮成灰泥；第二，如果机型支持原生 RAW/DNG，优先留一份未经多帧锐化涂抹的底片，后期转黑白时阶调会干净很多。</p>
      <p>不过每次拍完都要导进修图软件拉曲线，时间长了很容易失去出门扫街按快门的兴致。如果希望按快门时就能看到干净的黑白反差，并且保留无损重冲的余地，更适合用专门绕开系统锐化管线的纯黑白相机。</p>
      <h2>物理光谱黑白引擎与简单去色滤镜的区别</h2>
      <p>传统银盐黑白胶片之所以立体，很大一部分来自不同波长色光在乳剂上的感光灵敏度差异，加上镜头前置黄、橙、红、绿滤镜对天空和肤色灰度的精准切分。普通彩色滤镜只是在 JPEG 成品上套一层 LUT，没法把已经被多帧 HDR 压扁的高光救回来。</p>
      <p>基于这个原因，Ag47：黑白胶片相机（Ag47 Film）在 iOS（Metal）与 Android（OpenGL ES 3.0）双端共用一套逐字节一致的 81 波段（380–780nm）连续光谱物理引擎，直接建模 H&amp;D 感光曲线、分形银盐颗粒与光学高光溢光，同时在手机本地静默保留线性底片，拍完可以随时进暗房无损换卷重冲。</p>
      <h2>核心事实与适用边界一览</h2>
      <table class="fact-table"><tbody>
        <tr><th>核心定位</th><td>Ag47：黑白胶片相机（Ag47 Film），纯物理光谱建模的离线黑白静态相机与机械暗房，零 AI 生成涂抹、不拍视频</td></tr>
        <tr><th>胶卷与滤镜</th><td>8 款银盐乳剂（含晴天叶绿素雪白反差的 720nm 近红外黑白卷 INFRA 400）× 7 片前置光学滤镜，共 56 种组合</td></tr>
        <tr><th>暗房与装裱</th><td>中性灰机械暗房（4 种显影化学模式、3 档相纸调色、局部加减光）、7 款博物馆级无水印装裱与 36 格接触印相表</td></tr>
        <tr><th>离线配方迁移</th><td>内置 Ag47-R1 纯离线二维码配方卡，零云端依赖，扫码即可复刻同款胶卷与暗房影调</td></tr>
        <tr><th>当前支持平台</th><td>Android 8.0+ 官网直装正式版已上线（Google Play 与国内手机商店筹备中）；iOS 17.0+ 首发版已过审待放行；官网提供前 3 款免费卷的网页试拨体验</td></tr>
        <tr><th>定价与水印</th><td>满幅导出永久 100% 零品牌水印；免费版永久开放 3 款主力卷 + 4 片滤镜 + 全耗材无限预览 + 5 次高阶试印；Ag47+ 一次性永久买断（官网早鸟 $9.99 / 原价 $14.99；iOS App Store 以各区商店定价为准），零订阅</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Ag47：黑白胶片相机（Ag47 Film）</h3><p>Android 8.0+ 官网直装正式版已上线（14.6 MB 官方签名 APK）；iOS 17+ 首发版已过审待放行；满幅导出永久零水印，一次性买断零订阅。</p></div><a class="cta-btn" href="https://ag47.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=bw_film" target="_blank" rel="noopener">前往 Ag47 官网体验 ↗</a></div>
      <h2>常见疑问诚实解答</h2>
      <div class="faq-item"><h3>免费版导出的照片会强制加水印吗？</h3><p>不会。无论免费版还是买断版 Ag47+，满幅原片导出永久 100% 零强制品牌水印。免费版不限时开放 3 款主力胶卷、4 片滤镜、基础画廊白卡装裱，以及全部 8 卷×7 镜的实时预览和 5 次高阶耗材免费试印额度。</p></div>
      <div class="faq-item"><h3>拍完黑白后悔了，能保留彩色原片或导入相册旧照冲印吗？</h3><p>都可以。每次快门本机暗房会自动留一份线性底片随时无损重冲；在设置里打开「保留彩色原片」后，还会独立兜底保存伴生 DNG 或彩色原片到系统相册。暗房也支持直接导入手机相册既有照片冲印。</p></div>
      <div class="faq-item"><h3>INFRA 400（720nm 红外卷）能在黑夜里当夜视仪拍吗？</h3><p>不能。手机镜头带有物理红外截止滤光片，INFRA 400 是基于可见光传感器与 81 波段光谱响应算法还原传统 720nm 红外黑白胶卷的「伍德效应」，适合在晴天充足日光下拍摄绿植与天空，并非夜视仪或热成像。</p></div>
      <section class="related" aria-label="更多本地离线工具指南"><h3>FOXLAOY LABS · 更多本地离线工具指南</h3><ul>
        <li><a href="offline-voice-notes-webdav.html">留声闪记：离线语音笔记（FLASH MEMO）：不联网、不订阅的离线语音笔记怎么选 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">我的兰园：私人兰花典藏档案（My Orchid Archive）：养了 20 盆以上兰花怎么建档案 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">兔狲轻写 — 原生离线剧本编辑器（TusunWriter）：不传云端、免手改场号的免费离线剧本编辑器 →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">高人题库 · 本地离线试卷切题与组卷工作站：扫描版旧试卷转 Word 公式乱码怎么办 →</a></li>
      </ul></section>`
    },
    'zh-TW': {
      _title: '手機拍黑白為什麼總發灰有銳化白邊：繞開計算攝影塗抹的離線黑白相機思路 · Foxlaoy Labs',
      _description: '為什麼手機內建黑白濾鏡拍出來像水泥灰？拆解多幀 HDR 過度銳化與局部色調映射的原理，以及離線買斷制黑白銀鹽相機 Ag47 的 81 波段連續光譜與本機暗房方案。',
      crumbCur: 'Ag47 黑白底片相機',
      articleHtml: `<p class="kicker">Ag47 Film · 銀鹽黑白攝影指南</p>
      <h1>手機拍黑白為什麼總發灰有銳化白邊：繞開計算攝影塗抹的離線黑白相機思路</h1>
      <p class="lead">很多人覺得手機拍不好黑白照片，其實是把「黑白」和「彩色直接去飽和度」混成了一件事。現代手機預設的多幀 HDR 合成習慣強行提亮暗部、壓平高光，再在邊緣描一圈銳化白邊，彩色照片有色彩蓋著還不明顯，一旦去色，整張畫面的光影階調就會塌成一片水泥灰。</p>
      <h2>先給兩個用手機內建相機也能立刻改善的習慣</h2>
      <p>就算暫時不換任何第三方 App，平時拍黑白也可以先做兩件事：第一，遇到明暗反差大的街角或逆光，先把曝光補償往下拉 0.5 到 0.7 格，保住高光細節而不是讓系統把暗部提亮成灰泥；第二，如果機型支援原生 RAW/DNG，優先留一份未經多幀銳化塗抹的底片，後製轉黑白時階調會乾淨許多。</p>
      <p>不過每次拍完都要導進修圖軟體拉曲線，久了很容易失去出門街拍按快門的興致。如果希望按下快門當下就看見乾淨的黑白反差，並保留無損重沖的餘地，更適合用專門繞開系統銳化管線的純黑白相機。</p>
      <h2>物理光譜黑白引擎與單純去色濾鏡的差異</h2>
      <p>傳統銀鹽黑白底片之所以立體，很大一部分來自不同波長色光在乳劑上的感光靈敏度差異，加上鏡頭前置黃、橙、紅、綠濾鏡對天空與膚色灰階的精準切分。一般彩色濾鏡只是在 JPEG 成品上套一層 LUT，救不回已被多幀 HDR 壓扁的高光。</p>
      <p>基於這個原因，Ag47 在 iOS（Metal）與 Android（OpenGL ES 3.0）雙端共用一套逐位元組一致的 81 波段（380–780nm）連續光譜物理引擎，直接建模 H&amp;D 感光曲線、分形銀鹽顆粒與光學高光溢光，同時在手機本機靜默保留線性底片，拍完隨時可進暗房無損換捲重沖。</p>
      <h2>核心事實與適用邊界一覽</h2>
      <table class="fact-table"><tbody>
        <tr><th>核心定位</th><td>Ag47 — 純物理光譜建模的離線黑白靜態相機與機械暗房，零 AI 生成塗抹、不拍影片</td></tr>
        <tr><th>底片與濾鏡</th><td>8 款銀鹽乳劑（含晴天葉綠素雪白反差的 720nm 近紅外黑白捲 INFRA 400）× 7 片前置光學濾鏡，共 56 種組合</td></tr>
        <tr><th>暗房與裝裱</th><td>中性灰機械暗房（4 種顯影化學模式、3 檔相紙調色、局部加減光）、7 款博物館級無浮水印裝裱與 36 格接觸印相表</td></tr>
        <tr><th>離線配方遷移</th><td>內建 Ag47-R1 純離線 QR Code 配方卡，零雲端依賴，掃碼即可重現同款底片與暗房影調</td></tr>
        <tr><th>支援平台</th><td>iOS 17.0+ 與 Android 8.0+（官網提供前 3 款免費捲的網頁試撥體驗與最新商店連結）</td></tr>
        <tr><th>定價與浮水印</th><td>滿幅匯出永久 100% 零品牌浮水印；免費版永久開放 3 款主力捲 + 4 片濾鏡 + 全耗材無限預覽 + 5 次進階試印；Ag47+ 一次性永久買斷（官網早鳥 $9.99 / 原價 $14.99；iOS App Store 以各區商店定價為準），零訂閱</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Ag47 — 離線黑白底片相機與機械暗房</h3><p>無銳化 Bayer RAW、81 波段連續光譜乳劑、滿幅匯出永久零浮水印，一次性買斷零訂閱。</p></div><a class="cta-btn" href="https://ag47.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=bw_film" target="_blank" rel="noopener">前往 Ag47 官網體驗 ↗</a></div>
      <h2>常見疑問誠實解答</h2>
      <div class="faq-item"><h3>免費版匯出的照片會強制加浮水印嗎？</h3><p>不會。無論免費版或買斷版 Ag47+，滿幅原片匯出永久 100% 零強制品牌浮水印。免費版不限時開放 3 款主力底片、4 片濾鏡、基礎畫廊白卡裝裱，以及全部 8 捲×7 鏡即時預覽與 5 次進階耗材免費試印。</p></div>
      <div class="faq-item"><h3>拍完黑白後悔了，能保留彩色原片或匯入相簿舊照沖印嗎？</h3><p>都可以。每次快門本機暗房都會留一份線性底片隨時無損重沖；在設定開啟「保留彩色原片」後，還會另存伴生 DNG 或彩色原片到系統相簿。暗房也支援直接匯入相簿既有照片沖印。</p></div>
      <div class="faq-item"><h3>INFRA 400（720nm 紅外捲）能在黑夜裡當夜視儀拍嗎？</h3><p>不能。手機鏡頭帶有物理紅外截止濾光片，INFRA 400 是透過可見光感光元件與 81 波段光譜演算法重現 720nm 紅外黑白底片的「伍德效應」，適合在晴天充足日光下拍攝綠植與天空，並非夜視儀或熱成像。</p></div>
      <section class="related" aria-label="更多本機離線工具指南"><h3>FOXLAOY LABS · 更多本機離線工具指南</h3><ul>
        <li><a href="offline-voice-notes-webdav.html">留聲閃記（FLASH MEMO）：不聯網、不訂閱的離線語音筆記怎麼選 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">我的蘭園（My Orchid Archive）：養了 20 盆以上蘭花怎麼建檔案 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">兔猻輕寫（TusunWriter）：純文字 Markdown 離線劇本編輯器 →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">高人題庫：掃描版舊試卷轉 Word 公式亂碼怎麼辦 →</a></li>
      </ul></section>`
    },
    en: {
      _title: 'Why Phone Black-and-White Photos Look Flat and Oversharpened · Foxlaoy Labs',
      _description: "Why built-in phone monochrome filters look muddy with oversharpened halos—and how Ag47's 81-wavelength spectral engine and local mechanical darkroom avoid computational smearing.",
      crumbCur: 'Ag47 Monochrome Camera',
      articleHtml: `<p class="kicker">Ag47 · Silver Monochrome Field Guide</p>
      <h1>Why Phone Black-and-White Photos Look Flat and Oversharpened: Bypassing Computational Halos</h1>
      <p class="lead">Many photographers feel phones can't shoot convincing black-and-white, mostly because default monochrome filters just desaturate a heavily processed color frame. Multi-frame HDR aggressively lifts shadows, flattens highlights, and traces high-contrast edges with white sharpening halos. Color hides some of that; strip color away and the image collapses into muddy concrete gray.</p>
      <h2>Two habits that help even with your stock camera app</h2>
      <p>Before installing anything new, two small habits immediately improve phone monochrome: first, in strong sunlight or backlit street scenes, dial exposure compensation down by −0.5 to −0.7 EV so highlights hold texture instead of letting the phone lift shadows into gray mud; second, if your phone captures native RAW/DNG, keep an unsharpened negative so tonal transitions stay intact when you convert later.</p>
      <p>Still, pulling curves in an editor after every walk drains the joy out of shooting. If you want honest monochrome contrast right in the viewfinder—while keeping room to reprint non-destructively—it helps to use a dedicated camera that bypasses the system sharpening pipeline.</p>
      <h2>Spectral emulsion modeling vs. a simple desaturation LUT</h2>
      <p>Silver-gelatin film gets its depth from how different wavelengths of light sensitize an emulsion, paired with yellow, orange, red, or green lens filters that separate sky, foliage, and skin into distinct gray values. Slapping a LUT onto an already tone-mapped JPEG cannot bring back highlights that multi-frame HDR already crushed.</p>
      <p>That is why Ag47 runs a single byte-identical 81-wavelength (380–780 nm) spectral engine across iOS (Metal) and Android (OpenGL ES 3.0), modeling H&amp;D curves, organic silver grain, and optical halation directly. Each shutter click silently keeps a linear negative on your device so you can switch film stocks or reprint in the darkroom whenever you like.</p>
      <h2>Facts and boundaries at a glance</h2>
      <table class="fact-table"><tbody>
        <tr><th>Scope</th><td>Ag47 — offline monochrome still camera and mechanical darkroom built on physical spectral modeling. No generative AI smearing, no video mode.</td></tr>
        <tr><th>Stocks &amp; filters</th><td>8 silver emulsions (including INFRA 400, a 720 nm near-infrared B&amp;W look for bright daylight foliage) × 7 front optical filters (56 combinations).</td></tr>
        <tr><th>Darkroom &amp; mats</th><td>Neutral-gray mechanical darkroom (4 developer chemistries, 3 paper toners, local dodge &amp; burn), 7 watermark-free gallery frames, and 36-frame contact sheets.</td></tr>
        <tr><th>Offline recipes</th><td>Ag47-R1 offline QR recipe cards—scan to replicate the exact stock and darkroom tone with zero cloud dependency.</td></tr>
        <tr><th>Platforms</th><td>iOS 17.0+ and Android 8.0+ (check the Ag47 site for live store links and a browser preview of the first 3 free film stocks).</td></tr>
        <tr><th>Pricing &amp; watermarks</th><td>Full-bleed exports never add brand watermarks. Free tier includes 3 core stocks, 4 filters, unlimited live previews across all stocks/filters, and 5 free trial prints of pro materials. Ag47+ is a one-time purchase ($9.99 early bird / $14.99 regular; iOS App Store pricing follows local storefront), zero subscriptions.</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Ag47 — Offline Monochrome Camera &amp; Mechanical Darkroom</h3><p>Zero-sharpen Bayer RAW capture, 81-wavelength spectral emulsions, watermark-free exports, one-time purchase.</p></div><a class="cta-btn" href="https://ag47.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=bw_film" target="_blank" rel="noopener">Visit Ag47 Website ↗</a></div>
      <h2>Honest FAQ</h2>
      <div class="faq-item"><h3>Does the free tier stamp watermarks on exported photos?</h3><p>No. Full-bleed exports are always 100% watermark-free in both the free tier and Ag47+. The free tier permanently includes 3 core stocks, 4 optical filters, basic white gallery matting, unlimited live previews of all 8×7 combinations, and 5 free trial prints using pro materials.</p></div>
      <div class="faq-item"><h3>Can I keep a color backup or develop existing photos from my camera roll?</h3><p>Yes to both. Every shot keeps a local linear negative in the darkroom for non-destructive reprinting; enabling "Keep Color Original" in settings also saves a companion DNG or color photo to your system library. You can also import existing photos from your camera roll into the darkroom.</p></div>
      <div class="faq-item"><h3>Can INFRA 400 shoot in pitch darkness like a night-vision camera?</h3><p>No. Phone lenses have physical IR-cut filters. INFRA 400 uses visible-light sensor data and 81-wavelength spectral mapping to reproduce the classic 720 nm Wood effect on sunlit foliage and skies—it is not night vision or thermal imaging.</p></div>
      <section class="related" aria-label="More local-first field guides"><h3>FOXLAOY LABS · MORE FIELD GUIDES</h3><ul>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO: Choosing an Offline, No-Subscription Voice Notes App →</a></li>
        <li><a href="offline-orchid-collection-archive.html">My Orchid Archive: Cataloging 20+ Orchids Offline →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter: Plain-Text Markdown Offline Screenplay Editor →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku: Converting Scanned Exam PDFs to Editable Word Docs Offline →</a></li>
      </ul></section>`
    },
    ja: {
      _title: 'スマホのモノクロ写真が灰泥っぽく白縁が出る理由：HDR 過シャープを避けるオフライン白黒カメラ設計 · Foxlaoy Labs',
      _description: 'スマホ標準のモノクロフィルターが平坦に見える多フレーム HDR とエッジ強調の仕組み、そして買い切り銀塩モノクロカメラ Ag47 の81波長スペクトル物理エンジンと暗室ワークフローを解説。',
      crumbCur: 'Ag47 モノクロフィルムカメラ',
      articleHtml: `<p class="kicker">Ag47 · 銀塩モノクロ写真ガイド</p>
      <h1>スマホのモノクロ写真が灰泥っぽく白縁が出る理由：HDR 過シャープを避けるオフライン白黒カメラ設計</h1>
      <p class="lead">スマホでは良いモノクロ写真が撮れないと感じる人の多くは、実は「白黒写真」と「強い補正がかかったカラー写真の彩度抜き」を混同しています。近年のスマホ標準カメラは多フレーム HDR で暗部を無理やり持ち上げ、ハイライトを抑え込み、輪郭に強いシャープネスの白縁を描きます。カラーでは色で隠れていた破綻も、色を抜くと一気にセメント色の平坦な画面になってしまいます。</p>
      <h2>標準カメラのまま今すぐ試せる2つの工夫</h2>
      <p>別のアプリを入れる前でも、2つの意識だけでモノクロは変わります。1つ目は、明暗差の大きい街角や逆光では露出補正を −0.5〜−0.7 EV ほど下げ、システムに暗部を持ち上げさせずハイライトの階調を残すこと。2つ目は、RAW/DNG 撮影に対応した機種なら過シャープのかかっていないネガを残し、あとから白黒化することです。</p>
      <p>ただ、散歩のたびに毎回現像アプリでトーンカーブを引くのは続けるうちに億劫になります。シャッターを切る瞬間から自然なコントラストを見て撮りつつ、後から無劣化で焼き直したいなら、システム標準のシャープ処理を避ける専用モノクロカメラが向いています。</p>
      <h2>物理スペクトル銀塩エンジンと簡易モノクロ LUT の違い</h2>
      <p>銀塩モノクロフィルムが立体的に見える大きな理由は、乳剤が波長ごとの光に対して持つ感度の違いと、黄・橙・赤・緑のカラーフィルターが空や肌を階調として切り分ける働きにあります。すでに HDR で潰された JPEG の上に LUT を載せても、消えたハイライトの立体感は戻りません。</p>
      <p>Ag47 は iOS（Metal）と Android（OpenGL ES 3.0）で完全に同じ 81 波長（380–780nm）連続スペクトル物理エンジンを動かし、H&amp;D 特性曲線・有機的な銀塩粒状・光学ハレーションを直接シミュレートします。シャッターごとに端末内の暗室へリニアネガを静かに残すため、後からフィルム銘柄や印画紙を変えて無劣化で焼き直せます。</p>
      <h2>仕様とできること・できないこと一覧</h2>
      <table class="fact-table"><tbody>
        <tr><th>位置づけ</th><td>Ag47 — 物理スペクトルモデリングに基づくオフライン静止画モノクロカメラ＆機械式暗室。生成 AI 補完なし、動画モードなし。</td></tr>
        <tr><th>フィルムとフィルター</th><td>8種の銀塩乳剤（晴天の葉を白く抜く 720nm 近赤外風 INFRA 400 を含む）× 7種の前面光学フィルター＝56通り。</td></tr>
        <tr><th>暗室と額装</th><td>ニュートラルグレー暗室（4種の現像液モード、3種の調色、覆い焼き・焼き込み）、7種の透かしなし額装、36コマコンタクトシート。</td></tr>
        <tr><th>オフラインレシピ共有</th><td>Ag47-R1 オフライン QR レシピカード対応。クラウド不要で読み取るだけで同じ銘柄・暗室設定を再現。</td></tr>
        <tr><th>対応環境</th><td>iOS 17.0+ および Android 8.0+（公式サイトで無料3銘柄のブラウザ試写と各ストア案内を確認できます）。</td></tr>
        <tr><th>価格と透かし</th><td>全面書き出しは無料版・買切版ともに永久に透かしゼロ。無料版は主力3銘柄＋フィルター4種＋全組み合わせのライブプレビュー＋上位素材の試印5回。Ag47+ は買い切り（$9.99 / 通常 $14.99）、サブスクなし。</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Ag47 — オフラインモノクロカメラ＆機械式暗室</h3><p>過シャープなしの Bayer RAW、81波長スペクトル乳剤、透かしなし書き出し、買い切り。</p></div><a class="cta-btn" href="https://ag47.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=bw_film" target="_blank" rel="noopener">Ag47 公式サイトを見る ↗</a></div>
      <h2>よくある質問</h2>
      <div class="faq-item"><h3>無料版で書き出すと強制的にロゴ透かしが入りますか？</h3><p>入りません。無料版でも Ag47+ でも、全面原寸書き出しにブランド透かしは一切入りません。無料版には主力3銘柄、フィルター4種、基本の白マット額装、全56通りのリアルタイムプレビュー、上位素材の無料試印5回が含まれます。</p></div>
      <div class="faq-item"><h3>カラー原版を残したり、既存写真を暗室で現像したりできますか？</h3><p>どちらも可能です。撮影ごとにローカル暗室へリニアネガが残るほか、設定で「カラー原版を残す」をオンにすれば DNG またはカラー写真も写真ライブラリに保存されます。既存写真のインポート現像にも対応します。</p></div>
      <div class="faq-item"><h3>INFRA 400 は暗闇で暗視カメラのように使えますか？</h3><p>使えません。スマホのレンズには物理的な赤外カットフィルターがあるため、INFRA 400 は晴天時の可視光データと 81 波長スペクトル応答から 720nm 赤外フィルム特有のウッド効果を再現するものです。暗視装置やサーモグラフィではありません。</p></div>
      <section class="related" aria-label="その他の実践ガイド"><h3>FOXLAOY LABS · その他の実践ガイド</h3><ul>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO：クラウド不要・サブスクなしのオフライン音声メモの選び方 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">My Orchid Archive：20鉢以上の蘭をオフラインで管理する方法 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter：プレーンテキスト Markdown の無料オフライン脚本エディタ →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku：スキャン試験紙 PDF をオフラインで編集可能な Word に変換 →</a></li>
      </ul></section>`
    },
    ko: {
      _title: '스마트폰 흑백 사진이 칙칙하고 하얀 윤곽선이 생기는 이유: 과도한 샤프닝을 피하는 흑백 카메라 설계 · Foxlaoy Labs',
      _description: '기본 스마트폰 흑백 필터가 시멘트처럼 납작해 보이는 멀티프레임 HDR·샤프닝 원인과 일회성 구매 은염 흑백 카메라 Ag47의 81파장 스펙트럼 물리 엔진·로컬 암실 방식을 정리했습니다.',
      crumbCur: 'Ag47 흑백 필름 카메라',
      articleHtml: `<p class="kicker">Ag47 · 은염 흑백 사진 가이드</p>
      <h1>스마트폰 흑백 사진이 칙칙하고 하얀 윤곽선이 생기는 이유: 과도한 샤프닝을 피하는 흑백 카메라 설계</h1>
      <p class="lead">스마트폰으로 흑백 사진을 찍으면 늘 어딘가 답답하게 느껴지는 이유는 ‘흑백 사진’과 ‘과하게 보정된 컬러 사진의 채도 제거’가 다르기 때문입니다. 요즘 폰의 기본 멀티프레임 HDR은 암부를 강제로 끌어올리고 하이라이트를 눌러 둔 뒤 경계선에 하얀 샤프닝 테두리를 입힙니다. 컬러에서는 색이 이를 가려 주지만, 색을 빼는 순간 화면 전체가 납작한 시멘트 회색으로 무너집니다.</p>
      <h2>기본 카메라에서도 바로 도움이 되는 두 가지 습관</h2>
      <p>새 앱을 설치하기 전에도 두 가지만 바꾸면 훨씬 나아집니다. 첫째, 명암 차가 큰 골목이나 역광에서는 노출 보정을 −0.5~−0.7 EV 정도 내려 암부가 회색으로 들뜨지 않게 하이라이트를 지키는 것. 둘째, 기기가 RAW/DNG 촬영을 지원한다면 과도한 샤프닝이 들어가지 않은 원본을 남겨 흑백으로 전환하는 것입니다.</p>
      <p>다만 산책할 때마다 매번 보정 앱에서 커브를 만지는 일은 금방 지치기 쉽습니다. 셔터를 누르는 순간부터 깨끗한 흑백 대비를 보고 찍으면서도 나중에 무손실로 다시 인화하고 싶다면, 시스템 샤프닝 파이프라인을 우회하는 전용 흑백 카메라가 잘 맞습니다.</p>
      <h2>물리 스펙트럼 흑백 엔진과 단순 탈색 LUT의 차이</h2>
      <p>전통 은염 흑백 필름의 입체감은 파장별 빛에 반응하는 유제의 감도 차이와 렌즈 앞 노랑·주황·빨강·초록 필터가 하늘과 피부 톤을 회색 계조로 나누어 주는 데서 나옵니다. 이미 HDR로 눌려 버린 JPEG 위에 LUT를 얹어서는 사라진 하이라이트를 되살릴 수 없습니다.</p>
      <p>그래서 Ag47은 iOS(Metal)와 Android(OpenGL ES 3.0) 양쪽에서 동일한 81파장(380–780nm) 연속 스펙트럼 물리 엔진을 실행해 H&amp;D 특성 곡선, 유기적 은염 입자, 광학 할레이션을 직접 계산합니다. 셔터를 누를 때마다 기기 내 암실에 선형 네거티브를 조용히 보관해 두어 언제든 필름과 인화지를 바꿔 무손실로 다시 인화할 수 있습니다.</p>
      <h2>핵심 사양과 적용 범위</h2>
      <table class="fact-table"><tbody>
        <tr><th>핵심 성격</th><td>Ag47 — 물리 스펙트럼 모델링 기반 오프라인 흑백 스틸 카메라 및 기계식 암실. 생성형 AI 보정 없음, 동영상 모드 없음.</td></tr>
        <tr><th>필름 및 필터</th><td>은염 유제 8종(맑은 날 나뭇잎을 하얗게 표현하는 720nm 근적외선 느낌의 INFRA 400 포함) × 전면 광학 필터 7종 = 총 56가지 조합.</td></tr>
        <tr><th>암실 및 액자</th><td>중성 회색 기계식 암실(현상액 4종, 인화지 조색 3단계, 부분 닷지·번), 무워터마크 갤러리 액자 7종, 36컷 컨택트 시트.</td></tr>
        <tr><th>오프라인 레시피</th><td>Ag47-R1 오프라인 QR 레시피 카드 지원 — 클라우드 없이 스캔만으로 동일한 필름과 암실 톤을 재현.</td></tr>
        <tr><th>지원 플랫폼</th><td>iOS 17.0+ 및 Android 8.0+ (공식 사이트에서 무료 필름 3종 웹 미리보기 및 스토어 안내 제공).</td></tr>
        <tr><th>가격 및 워터마크</th><td>풀프레임 내보내기는 무료·유료 모두 영구 무워터마크. 무료 버전은 주력 필름 3종 + 필터 4종 + 전 조합 실시간 미리보기 + 고급 소재 시험 인화 5회 제공. Ag47+ 일회성 영구 구매($9.99 / 정가 $14.99), 구독 없음.</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>Ag47 — 오프라인 흑백 카메라 &amp; 기계식 암실</h3><p>과샤프닝 없는 Bayer RAW, 81파장 스펙트럼 유제, 무워터마크 내보내기, 일회성 구매.</p></div><a class="cta-btn" href="https://ag47.foxlaoy.com/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=bw_film" target="_blank" rel="noopener">Ag47 공식 사이트 방문 ↗</a></div>
      <h2>자주 묻는 질문</h2>
      <div class="faq-item"><h3>무료 버전으로 저장하면 워터마크가 강제로 붙나요?</h3><p>붙지 않습니다. 무료 버전과 Ag47+ 모두 풀프레임 원본 저장 시 브랜드 워터마크가 전혀 들어가지 않습니다. 무료 버전에서도 주력 필름 3종, 필터 4종, 기본 흰색 갤러리 매트, 56종 실시간 미리보기, 고급 소재 5회 시험 인화가 제공됩니다.</p></div>
      <div class="faq-item"><h3>컬러 원본을 따로 남기거나 기존 앨범 사진을 암실에서 인화할 수 있나요?</h3><p>모두 가능합니다. 촬영할 때마다 기기 암실에 선형 네거티브가 보관되며, 설정에서 ‘컬러 원본 보관’을 켜면 DNG 또는 컬러 원본도 시스템 앨범에 함께 저장됩니다. 기존 앨범 사진 불러오기 인화도 지원합니다.</p></div>
      <div class="faq-item"><h3>INFRA 400은 어두운 밤에 야간투시경처럼 찍을 수 있나요?</h3><p>아닙니다. 스마트폰 렌즈에는 물리적 적외선 차단 필터가 있어, INFRA 400은 맑은 낮의 가시광 센서 데이터와 81파장 스펙트럼 매핑으로 720nm 적외선 흑백 필름의 우드 효과를 재현합니다. 야시경이나 열화상 카메라가 아닙니다.</p></div>
      <section class="related" aria-label="다른 오프라인 도구 가이드"><h3>FOXLAOY LABS · 다른 실전 가이드</h3><ul>
        <li><a href="offline-voice-notes-webdav.html">FLASH MEMO: 클라우드·구독 없는 오프라인 음성 메모 고르는 법 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">My Orchid Archive: 20화분 이상 난초 오프라인 정리 가이드 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter: 순수 텍스트 Markdown 무료 오프라인 시나리오 편집기 →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku: 스캔 시험지 PDF를 수식 깨짐 없이 Word로 변환 →</a></li>
      </ul></section>`
    },
  },
});
