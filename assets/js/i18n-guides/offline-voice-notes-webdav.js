window.FOXLAOY_GUIDE_INIT({
  updated: '2026-12-13',
  langs: {
    'zh-CN': {
      _title: '不联网、不订阅的离线语音笔记怎么选：本机 5 语转文字与 WebDAV 同步实操 · Foxlaoy Labs',
      _description: '不想把语音灵感上传云端或按年交订阅费？整理纯本地离线语音转文字工具的挑选标准，以及留声闪记（FLASH MEMO）的本机 5 语识别、WebDAV/iCloud 同步与 .zip 完整导出说明。',
      crumbCur: '留声闪记：离线语音笔记（FLASH MEMO）',
      articleHtml: `<p class="kicker">FLASH MEMO · 离线语音笔记指南</p>
      <h1>不联网、不订阅的离线语音笔记怎么选：本机 5 语转文字与 WebDAV 同步实操</h1>
      <p class="lead">散步、通勤或坐高铁没信号时冒出一段灵感，很多语音笔记一断网就转圈，或者逼着按年交订阅费把录音锁在别人的云盘里。其实现在的手机算力完全够在本地跑完离线转写，把数据和同步权留回自己手里。</p>
      <h2>为什么越来越多人放弃纯云端订阅语音笔记</h2>
      <p>很多语音笔记软件的核心逻辑是把音频传上官方服务器、调用云端模型转写，再按月或按年收取订阅费。这种模式有三个很具体的麻烦：第一，地库、飞机或信号差的地方没法立刻出字；第二，私人随想、未公开剧本或工作访谈必须经过第三方服务器；第三，一旦停订或服务关停，把上千条原声和文本一起带走非常费劲。</p>
      <p>如果你只是想在灵感闪过的 1 秒内把话录下来、转成文字，并能方便整理进 Obsidian、Logseq 或自己的 NAS，更稳的路线是选 Local-First（本地优先）架构的工具：录音与识别都在本机沙盒完成，不设账号墙，同步交给自己掌控的 iCloud Drive 或标准 WebDAV。</p>
      <h2>挑选离线语音笔记时，建议核对这 4 个硬标准</h2>
      <p>1. 飞行模式下能否直接转写：把手机调成飞行模式录一段话，如果还能直接出字，才是真正的端侧离线模型，而不是缓存后再联网上传。</p>
      <p>2. 原声是否独立保留防丢：离线模型在嘈杂环境或重口音下难免偶有同音字偏差，必须保留完整原声并支持按波形位置点选回听，方便快速改字。</p>
      <p>3. 导出是否免付费锁死：无论买不买进阶版，能否随时把文字、原始音频和图片打包导出，是判断一款笔记软件有没有数据绑架的关键。</p>
      <p>4. 同步渠道是否开放标准协议：比起绑定某家私有云盘，支持自配标准 WebDAV（坚果云、群晖/绿联 NAS 等）或系统自带 iCloud Drive，长期迁移成本低得多。</p>
      <h2>核心事实与适用边界一览</h2>
      <table class="fact-table"><tbody>
        <tr><th>核心定位</th><td>留声闪记：离线语音笔记（FLASH MEMO），专注个人 1 秒随身闪念速记，不做多人会议分角色纪要或通话录音</td></tr>
        <tr><th>离线转写语言</th><td>端侧纯离线支持普通话、粤语、英语、日语、韩语 5 种语言，飞行模式可用</td></tr>
        <tr><th>编辑与防丢</th><td>首句防吞字保护、点按波形精准跳播原声、「大爆炸」免弹键盘拆词打标签、300DPI 分享卡片</td></tr>
        <tr><th>隐私与同步</th><td>零账号、无官方托管云盘；基础本地 .zip（含文字/原声/图片）全量导出永久免费；Pro 支持自配 iCloud Drive 或标准 WebDAV，并支持自带 API Key（BYOK）做文本整理</td></tr>
        <tr><th>当前支持平台</th><td>Android 7.0+ 官网直装 APK 已上线（国内手机商店与 Google Play 筹备中，纯血鸿蒙 NEXT 暂不支持）；iOS / iPadOS / Apple Watch 已过审待放行且开放 TestFlight 公测；无 Windows/Linux/Web 版</td></tr>
        <tr><th>定价方式</th><td>基础版免注册永久免费；Pro 采用 v1.x 一次性永久买断，无自动续费订阅（iOS 与 Android 购买体系独立不互通）</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>留声闪记：离线语音笔记（FLASH MEMO）</h3><p>Android 官网直装 APK 已上线；iOS / iPadOS / Apple Watch 公测可用（正式版已过审待放行）；基础离线录音转写与本地 .zip 导出永久免费。</p></div><a class="cta-btn" href="https://apps.foxlaoy.com/flashmemo/?utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=offline_voice" target="_blank" rel="noopener">前往留声闪记官网 ↗</a></div>
      <h2>常见疑问诚实解答</h2>
      <div class="faq-item"><h3>不买 Pro 的话，免费版能一直用吗？数据会导不出来吗？</h3><p>免注册下载即可永久免费使用基础版，包含日常闪念端侧离线录音与 5 语转写、声波回听、大爆炸拆词、基础分享卡，以及包含全部文字、原声录音和图片附件的本地 .zip 全量备份导出，绝不卡扣数据。</p></div>
      <div class="faq-item"><h3>留声闪记支持同步到 Obsidian 或自己的 NAS 吗？</h3><p>支持。Pro 版可自行配置标准 WebDAV（如群晖、绿联 NAS 或坚果云）或个人 iCloud Drive 增量同步，软件本身不设官方云盘，同步位置完全由你自己掌控。</p></div>
      <div class="faq-item"><h3>为什么在安卓手机应用商店里搜不到？</h3><p>受个人开发者软著与商店渠道审核周期影响，国内各手机商店和 Google Play 目前暂未上架。Android 7.0+ 64 位用户目前统一在官网直接下载官方签名 APK 安装，支持应用内检查更新。</p></div>
      <section class="related" aria-label="更多本地离线工具指南"><h3>FOXLAOY LABS · 更多本地离线工具指南</h3><ul>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：黑白胶片相机（Ag47 Film）：手机拍黑白为什么总发灰有锐化白边 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">我的兰园：私人兰花典藏档案（My Orchid Archive）：养了 20 盆以上兰花怎么建档案 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">兔狲轻写 — 原生离线剧本编辑器（TusunWriter）：不传云端、免手改场号的免费离线剧本编辑器 →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">高人题库 · 本地离线试卷切题与组卷工作站：扫描版旧试卷转 Word 公式乱码怎么办 →</a></li>
      </ul></section>`
    },
    'zh-TW': {
      _title: '不聯網、不訂閱的離線語音筆記怎麼選：本機 5 語轉文字與 WebDAV 同步實作 · Foxlaoy Labs',
      _description: '不想把語音靈感上傳雲端或年年繳訂閱費？整理純本機離線語音轉文字工具的挑選標準，以及留聲閃記（FLASH MEMO）的本機 5 語辨識、WebDAV/iCloud 同步與 .zip 完整匯出說明。',
      crumbCur: '留聲閃記（FLASH MEMO）',
      articleHtml: `<p class="kicker">FLASH MEMO · 離線語音筆記指南</p>
      <h1>不聯網、不訂閱的離線語音筆記怎麼選：本機 5 語轉文字與 WebDAV 同步實作</h1>
      <p class="lead">散步、通勤或搭車沒訊號時冒出一段靈感，許多語音筆記一斷網就轉圈，或要求年年繳訂閱費把錄音鎖在別人的雲端。其實現在的手機算力已足夠在本機跑完離線轉寫，把資料與同步權留回自己手裡。</p>
      <h2>為什麼越來越多人放棄純雲端訂閱語音筆記</h2>
      <p>許多雲端語音工具把音訊傳上遠端伺服器辨識並按月收費，常帶來三個具體麻煩：第一，地下室、飛機或訊號差的地方沒辦法立刻出字；第二，私人隨想與未公開草稿都必須經過第三方伺服器；第三，停訂時要把上千筆原聲與文字完整帶走往往很費事。</p>
      <p>如果你只想在靈感閃過的 1 秒內把話錄下來轉成文字，並方便整理進 Obsidian、Logseq 或自己的 NAS，更穩的選擇是 Local-First（本機優先）架構：錄音與辨識全在本機沙盒完成，不設帳號牆，同步交給自己的 iCloud Drive 或標準 WebDAV。</p>
      <h2>挑選離線語音筆記建議核對這 4 個標準</h2>
      <p>1. 飛航模式下能否直接轉寫：開飛航模式錄一段話立刻出字，才是真正的端側離線模型。</p>
      <p>2. 原聲是否獨立保留防丟：嘈雜環境難免有同音字偏差，必須保留完整原聲並支援點選波形跳播回聽。</p>
      <p>3. 匯出是否免付費鎖死：不論是否升級，隨時可把文字、原聲與圖片完整打包帶走，才不會被資料綁架。</p>
      <p>4. 同步是否採開放標準：支援自訂標準 WebDAV（Synology、Nextcloud 等）或個人 iCloud Drive，長期遷移成本更低。</p>
      <h2>核心事實與適用邊界一覽</h2>
      <table class="fact-table"><tbody>
        <tr><th>核心定位</th><td>留聲閃記（FLASH MEMO），專注個人 1 秒隨身閃念速記，不做多人會議分角紀要或通話錄音</td></tr>
        <tr><th>離線轉寫語言</th><td>端側純離線支援華語、粵語、英語、日語、韓語 5 種語言，飛航模式可用</td></tr>
        <tr><th>編輯與防丟</th><td>首句防吞字保護、點按波形精準跳播原聲、免開鍵盤拆詞打標籤、300DPI 分享卡</td></tr>
        <tr><th>隱私與同步</th><td>零帳號、無官方託管雲端；本機 .zip（含文字/原聲/圖片）全量匯出永久免費；Pro 支援個人 iCloud Drive / 標準 WebDAV 同步與自帶 API Key（BYOK）文字整理</td></tr>
        <tr><th>支援平台</th><td>iOS / iPadOS / Apple Watch（App Store）與 Android 7.0+（Google Play 封測與官網直裝包）；無 Windows/Linux/Web 版</td></tr>
        <tr><th>定價方式</th><td>基礎版免註冊永久免費；Pro 採 v1.x 一次性買斷，無自動續費訂閱（iOS 與 Android 購買分開計算）</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>留聲閃記（FLASH MEMO）— 離線語音筆記</h3><p>1 秒開錄、本機 5 語離線轉寫，含原聲與圖片的本機 .zip 全量匯出永久免費。</p></div><a class="cta-btn" href="https://apps.foxlaoy.com/flashmemo/?lang=zh-TW&utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=offline_voice" target="_blank" rel="noopener">前往留聲閃記官網 ↗</a></div>
      <h2>常見疑問誠實解答</h2>
      <div class="faq-item"><h3>不買 Pro 的話，免費版能一直用嗎？資料會匯不出來嗎？</h3><p>免註冊即可永久使用基礎版，包含端側 5 語離線錄音轉寫、波形回聽、拆詞整理與完整本機 .zip 備份匯出，絕不卡扣資料。</p></div>
      <div class="faq-item"><h3>支援同步到 Obsidian 或自己的 NAS 嗎？</h3><p>支援。Pro 版可自行設定標準 WebDAV（Synology、Nextcloud、NAS 等）或個人 iCloud Drive 增量同步，沒有任何官方託管雲盤介於其中。</p></div>
      <div class="faq-item"><h3>iOS 與 Android 哪裡可以下載？</h3><p>iOS / iPadOS / Apple Watch 可於 App Store 取得；Android 提供 Google Play 封測與官網下載。</p></div>
      <section class="related" aria-label="更多本機離線工具指南"><h3>FOXLAOY LABS · 更多本機離線工具指南</h3><ul>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：手機拍黑白為什麼總發灰有銳化白邊 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">我的蘭園（My Orchid Archive）：養了 20 盆以上蘭花怎麼建檔案 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">兔猻輕寫（TusunWriter）：純文字 Markdown 離線劇本編輯器 →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">高人題庫：掃描版舊試卷轉 Word 公式亂碼怎麼辦 →</a></li>
      </ul></section>`
    },
    en: {
      _title: 'Choosing an Offline, No-Subscription Voice Notes App · Foxlaoy Labs',
      _description: 'Four checks for choosing a local-first offline voice notes app, plus how FLASH MEMO handles 5-language on-device transcription, WebDAV/iCloud sync, and free .zip full exports.',
      crumbCur: 'FLASH MEMO Offline Voice Notes',
      articleHtml: `<p class="kicker">FLASH MEMO · Offline Voice Notes Guide</p>
      <h1>Choosing an Offline, No-Subscription Voice Notes App: On-Device 5-Language Transcription &amp; WebDAV Sync</h1>
      <p class="lead">An idea hits on a walk, on a train, or in an underground garage—and cloud voice-note apps either spin waiting for signal or lock your audio behind an annual subscription. Modern phones have plenty of compute to transcribe locally, keeping both your voice and your sync destination under your control.</p>
      <h2>Why people move away from cloud-only voice subscriptions</h2>
      <p>Cloud voice tools upload your audio to a remote server, transcribe it there, and bill monthly or yearly. Three snags show up quickly: first, poor reception on flights or subways delays capture; second, private thoughts, unreleased scripts, or work interviews pass through third-party servers; third, exporting thousands of original clips alongside transcripts when leaving a service is rarely painless.</p>
      <p>If your goal is capturing a passing thought in one second, seeing clean text right away, and feeding notes into Obsidian, Logseq, or your own NAS, a local-first tool is much safer: recording and speech recognition happen inside the device sandbox with no account wall, and sync uses your own iCloud Drive or standard WebDAV.</p>
      <h2>Four practical checks when evaluating an offline voice app</h2>
      <p>1. Test in airplane mode: turn off Wi-Fi and cellular, record a sentence, and make sure text appears immediately rather than queuing for an upload later.</p>
      <p>2. Keep original audio intact: offline models can still miss a homophone in noisy wind. Original audio should stay attached with tap-on-waveform playback so fixing a word takes a second.</p>
      <p>3. Export without a paywall: whether or not you upgrade, full export of text, original audio, and photos should stay open so your archive is never held hostage.</p>
      <p>4. Standard sync protocols: standard WebDAV (Synology, Nextcloud, NAS) or personal iCloud Drive beats proprietary cloud lock-in over the long run.</p>
      <h2>Facts and boundaries at a glance</h2>
      <table class="fact-table"><tbody>
        <tr><th>Scope</th><td>FLASH MEMO — 1-second personal voice idea capture. Not a multi-speaker meeting diarization tool or phone-call recorder.</td></tr>
        <tr><th>Offline languages</th><td>On-device offline transcription in Mandarin, Cantonese, English, Japanese, and Korean—works in airplane mode.</td></tr>
        <tr><th>Editing &amp; recall</th><td>First-syllable guard, tap-waveform instant audio scrubbing, word-burst token selection without opening the keyboard, and 300 DPI quote cards.</td></tr>
        <tr><th>Privacy &amp; sync</th><td>Zero accounts, no hosted cloud. Full local <code>.zip</code> backup (text + original audio + images) is permanently free. Pro adds personal iCloud Drive / standard WebDAV sync and Bring-Your-Own-Key (BYOK) text cleanup.</td></tr>
        <tr><th>Platforms</th><td>iOS, iPadOS, Apple Watch (App Store), and Android 7.0+ (Google Play closed beta and direct build on the FLASH MEMO site). No Windows, Linux, or web app.</td></tr>
        <tr><th>Pricing</th><td>Core capture, 5-language offline transcription, and full local <code>.zip</code> export are free forever without registration. Pro is a v1.x one-time purchase with no auto-renewing subscription (iOS and Android purchases are separate).</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>FLASH MEMO — Offline Voice Notes</h3><p>Capture in a second, transcribe locally in 5 languages, and export complete .zip archives free forever.</p></div><a class="cta-btn" href="https://apps.foxlaoy.com/flashmemo/?lang=en&utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=offline_voice" target="_blank" rel="noopener">Visit FLASH MEMO Website ↗</a></div>
      <h2>Honest FAQ</h2>
      <div class="faq-item"><h3>Can I keep using the free version indefinitely and export everything?</h3><p>Yes. Without creating an account, the free tier permanently includes on-device recording and 5-language offline transcription, waveform scrubbing, word-burst editing, basic share cards, and full local <code>.zip</code> exports containing all text, original audio, and images.</p></div>
      <div class="faq-item"><h3>Can FLASH MEMO sync with Obsidian or my own NAS?</h3><p>Yes. Pro lets you point incremental sync at standard WebDAV (Synology, Nextcloud, UGREEN NAS, etc.) or your personal iCloud Drive—there is no proprietary server in between.</p></div>
      <div class="faq-item"><h3>Where can I download it on iOS and Android?</h3><p>iOS, iPadOS, and Apple Watch are on the App Store; Android is available via Google Play closed beta and directly on the FLASH MEMO homepage.</p></div>
      <section class="related" aria-label="More local-first field guides"><h3>FOXLAOY LABS · MORE FIELD GUIDES</h3><ul>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47: Why Phone Black-and-White Photos Look Flat and Oversharpened →</a></li>
        <li><a href="offline-orchid-collection-archive.html">My Orchid Archive: Cataloging 20+ Orchids Offline →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter: Plain-Text Markdown Offline Screenplay Editor →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku: Converting Scanned Exam PDFs to Editable Word Docs Offline →</a></li>
      </ul></section>`
    },
    ja: {
      _title: 'クラウド不要・サブスクなしのオフライン音声メモの選び方：端末内5言語文字起こしと WebDAV 同期 · Foxlaoy Labs',
      _description: 'ローカル優先のオフライン音声メモを選ぶ4つの基準と、FLASH MEMO の端末内5言語文字起こし・WebDAV/iCloud 同期・無料 .zip 全量書き出しを解説します。',
      crumbCur: 'FLASH MEMO オフライン音声メモ',
      articleHtml: `<p class="kicker">FLASH MEMO · オフライン音声メモガイド</p>
      <h1>クラウド不要・サブスクなしのオフライン音声メモの選び方：端末内5言語文字起こしと WebDAV 同期</h1>
      <p class="lead">散歩中や電車の中、地下駐車場など電波のない場所でふと浮かんだ着想。クラウド依存の音声メモは読み込みが止まったり、毎年のサブスク課金で録音を囲い込んだりしがちです。いまのスマホの処理性能なら文字起こしは端末内で十分完結でき、データも同期先も自分の手元に残せます。</p>
      <h2>クラウド専業のサブスク音声メモから離れる人が増えている理由</h2>
      <p>音声を外部サーバーへ送って文字起こしする仕組みには3つの実用上の悩みがあります。第1に飛行機や地下鉄など圏外ですぐ文字にならないこと、第2に個人的なメモや未公開の構想が第三者サーバーを通ること、第3に解約時に数千件の元音声とテキストをまとめて持ち出しにくいことです。</p>
      <p>浮かんだアイデアを1秒で録ってテキスト化し、Obsidian・Logseq や自宅 NAS に流したいだけなら、録音も認識も端末内サンドボックスで完結し、アカウント不要で自分の iCloud Drive や標準 WebDAV へ同期できるローカル優先アプリが安心です。</p>
      <h2>オフライン音声メモを選ぶ4つの確認ポイント</h2>
      <p>1. 機内モードで即座に文字になるか：Wi-Fi とモバイル通信を切った状態で録音して文字が出れば本物のオンデバイス認識です。</p>
      <p>2. 元音声を必ず残し、波形タップで聞き直せるか：風切り音などで誤変換が出ても、波形から該当箇所をすぐ再生できれば1秒で直せます。</p>
      <p>3. 課金なしで全データを書き出せるか：テキスト・元音声・画像をいつでも一括書き出しできるかが囲い込みの有無を見分ける基準です。</p>
      <p>4. 標準プロトコルで同期できるか：独自クラウドではなく標準 WebDAV（Synology・Nextcloud 等）や個人 iCloud Drive に対応していれば長期移行も簡単です。</p>
      <h2>仕様とできること・できないこと一覧</h2>
      <table class="fact-table"><tbody>
        <tr><th>位置づけ</th><td>FLASH MEMO — 個人の1秒ひらめき音声メモ専用。複数人会議の話者分離議事録や通話録音は対象外。</td></tr>
        <tr><th>オフライン対応言語</th><td>端末内オフラインで中国語（普通話）・広東語・英語・日本語・韓国語の5言語を認識（機内モード対応）。</td></tr>
        <tr><th>編集と聞き直し</th><td>冒頭の言い出し切れ防止、波形タップでピンポイント再生、キーボード不要の語句分割タグ付け、300DPI 共有カード。</td></tr>
        <tr><th>プライバシーと同期</th><td>アカウント不要・公式クラウドなし。テキスト・元音声・画像を含むローカル <code>.zip</code> 全量書き出しは永久無料。Pro は個人 iCloud Drive / 標準 WebDAV 同期と自分の API キー（BYOK）による整形に対応。</td></tr>
        <tr><th>対応プラットフォーム</th><td>iOS・iPadOS・Apple Watch（App Store）および Android 7.0+（Google Play クローズドテスト・公式サイト）。Windows・Linux・Web 版なし。</td></tr>
        <tr><th>価格</th><td>基本の録音・5言語オフライン文字起こし・全量 <code>.zip</code> 書き出しは登録不要で永久無料。Pro は v1.x 買い切り（自動更新サブスクなし、iOS/Android 別購入）。</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>FLASH MEMO — オフライン音声メモ</h3><p>1秒で録音、5言語を端末内オフライン文字起こし、全量 .zip バックアップ書き出しは永久無料。</p></div><a class="cta-btn" href="https://apps.foxlaoy.com/flashmemo/?lang=ja&utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=offline_voice" target="_blank" rel="noopener">FLASH MEMO 公式サイトへ ↗</a></div>
      <h2>よくある質問</h2>
      <div class="faq-item"><h3>Pro を買わなくても無料のまま使い続けてデータを書き出せますか？</h3><p>はい。アカウント登録なしで、端末内5言語オフライン録音・文字起こし、波形再生、基本共有カード、全テキスト・元音声・画像を含むローカル <code>.zip</code> 全量書き出しが永久無料です。</p></div>
      <div class="faq-item"><h3>Obsidian や自宅の NAS と同期できますか？</h3><p>できます。Pro 版では標準 WebDAV（Synology・Nextcloud・UGREEN NAS 等）または個人 iCloud Drive への差分同期を自分で指定できます。</p></div>
      <div class="faq-item"><h3>iOS と Android はどこから入手できますか？</h3><p>iOS・iPadOS・Apple Watch は App Store、Android は Google Play クローズドテストおよび FLASH MEMO 公式サイトから入手できます。</p></div>
      <section class="related" aria-label="その他の実践ガイド"><h3>FOXLAOY LABS · その他の実践ガイド</h3><ul>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47：スマホのモノクロ写真が灰泥っぽく白縁が出る理由 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">My Orchid Archive：20鉢以上の蘭をオフラインで管理する方法 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter：プレーンテキスト Markdown の無料オフライン脚本エディタ →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku：スキャン試験紙 PDF をオフラインで編集可能な Word に変換 →</a></li>
      </ul></section>`
    },
    ko: {
      _title: '클라우드·구독 없는 오프라인 음성 메모 고르는 법: 기기 내 5개 국어 받아쓰기와 WebDAV 동기화 · Foxlaoy Labs',
      _description: '로컬 우선 오프라인 음성 메모를 고르는 4가지 기준과 FLASH MEMO의 온디바이스 5개 국어 전사, WebDAV/iCloud 동기화, 무료 .zip 전체 내보내기를 정리했습니다.',
      crumbCur: 'FLASH MEMO 오프라인 음성 메모',
      articleHtml: `<p class="kicker">FLASH MEMO · 오프라인 음성 메모 가이드</p>
      <h1>클라우드·구독 없는 오프라인 음성 메모 고르는 법: 기기 내 5개 국어 받아쓰기와 WebDAV 동기화</h1>
      <p class="lead">산책길이나 지하철, 지하 주차장처럼 신호가 끊긴 곳에서 아이디어가 떠올랐을 때 클라우드 음성 메모 앱은 로딩만 돌거나 매년 구독료로 녹음을 묶어 둡니다. 요즘 스마트폰 성능이면 기기 안에서 오프라인 받아쓰기를 끝내고 데이터와 동기화 권한을 내 손에 둘 수 있습니다.</p>
      <h2>클라우드 전용 구독 음성 메모에서 벗어나는 이유</h2>
      <p>오디오를 외부 서버로 올려 받아쓰기하고 월정액을 받는 방식은 세 가지 불편이 따릅니다. 첫째, 비행기나 지하에서 바로 글자가 나오지 않고, 둘째, 개인 생각이나 미공개 초고가 제3자 서버를 거치며, 셋째, 해지할 때 수천 개의 원본 음성과 텍스트를 함께 꺼내기 어렵습니다.</p>
      <p>떠오른 생각을 1초 만에 녹음해 텍스트로 바꾸고 Obsidian·Logseq이나 개인 NAS로 보내고 싶다면, 녹음과 인식이 기기 샌드박스에서完結되고 계정 없이 개인 iCloud Drive나 표준 WebDAV로 동기화하는 로컬 우선 도구가 훨씬 안전합니다.</p>
      <h2>오프라인 음성 메모를 고를 때 확인할 4가지 기준</h2>
      <p>1. 비행기 모드에서 즉시 받아쓰기되는지: 와이파이와 데이터를 끄고 녹음했을 때 바로 글자가 떠야 진짜 온디바이스 모델입니다.</p>
      <p>2. 원본 음성이 남고 파형 탭으로 바로 들을 수 있는지: 소음 속에서 오탈자가 나도 파형을 눌러 해당 구간만 들으면 1초 만에 고칠 수 있습니다.</p>
      <p>3. 유료 결제 없이 전체 내보내기가 열리는지: 텍스트·원본 오디오·이미지를 언제든 묶어 내보낼 수 있어야 데이터 종속이 없습니다.</p>
      <p>4. 표준 프로토콜 동기화 지원 여부: 독점 클라우드보다 표준 WebDAV(Synology·Nextcloud·NAS)나 개인 iCloud Drive가 장기 보관에 유리합니다.</p>
      <h2>핵심 사양과 적용 범위</h2>
      <table class="fact-table"><tbody>
        <tr><th>핵심 성격</th><td>FLASH MEMO — 개인용 1초 아이디어 음성 메모 전용. 다자 회의 화자 분리나 통화 녹음 앱이 아닙니다.</td></tr>
        <tr><th>오프라인 전사 언어</th><td>기기 내 오프라인으로 중국어(표준)·광둥어·영어·일본어·한국어 5개 언어 지원(비행기 모드 가능).</td></tr>
        <tr><th>편집 및 회상</th><td>첫 음절 잘림 방지, 파형 탭 즉시 구간 재생, 키보드 없이 단어 쪼개기 태그 지정, 300DPI 공유 카드.</td></tr>
        <tr><th>개인정보 및 동기화</th><td>계정 없음, 공식 호스팅 클라우드 없음. 텍스트·원본 음성·이미지를 포함한 로컬 <code>.zip</code> 전체 백업 영구 무료. Pro는 개인 iCloud Drive / 표준 WebDAV 동기화 및 BYOK(자체 API 키) 텍스트 정리 지원.</td></tr>
        <tr><th>지원 플랫폼</th><td>iOS·iPadOS·Apple Watch(App Store) 및 Android 7.0+(Google Play 비공개 테스트 및 공식 사이트). Windows·Linux·웹 버전 없음.</td></tr>
        <tr><th>가격</th><td>기본 녹음·5개 국어 오프라인 전사·로컬 <code>.zip</code> 내보내기는 가입 없이 영구 무료. Pro는 v1.x 일회성 영구 구매(자동 갱신 구독 없음, iOS/Android 별도 구매).</td></tr>
      </tbody></table>
      <div class="cta-card"><div><h3>FLASH MEMO — 오프라인 음성 메모</h3><p>1초 녹음, 기기 내 5개 국어 오프라인 받아쓰기, 전체 .zip 백업 내보내기 영구 무료.</p></div><a class="cta-btn" href="https://apps.foxlaoy.com/flashmemo/?lang=ko&utm_source=apps_guides&utm_medium=seo_guide&utm_campaign=offline_voice" target="_blank" rel="noopener">FLASH MEMO 공식 사이트 방문 ↗</a></div>
      <h2>자주 묻는 질문</h2>
      <div class="faq-item"><h3>Pro를 사지 않아도 무료로 계속 쓰고 데이터를 내보낼 수 있나요?</h3><p>네. 가입 없이도 5개 국어 오프라인 녹음·전사, 파형 재생, 기본 공유 카드, 모든 텍스트·원본 음성·사진이 담긴 로컬 <code>.zip</code> 전체 내보내기가 영구 무료입니다.</p></div>
      <div class="faq-item"><h3>Obsidian이나 개인 NAS와 동기화할 수 있나요?</h3><p>가능합니다. Pro에서 표준 WebDAV(Synology·Nextcloud·UGREEN NAS 등)나 개인 iCloud Drive 증분 동기화를 직접 설정할 수 있습니다.</p></div>
      <div class="faq-item"><h3>iOS와 Android는 어디서 받을 수 있나요?</h3><p>iOS·iPadOS·Apple Watch는 App Store에서, Android는 Google Play 비공개 테스트 및 FLASH MEMO 홈페이지에서 내려받을 수 있습니다.</p></div>
      <section class="related" aria-label="다른 오프라인 도구 가이드"><h3>FOXLAOY LABS · 다른 실전 가이드</h3><ul>
        <li><a href="bw-film-camera-no-oversharpening.html">Ag47: 스마트폰 흑백 사진이 칙칙하고 하얀 윤곽선이 생기는 이유 →</a></li>
        <li><a href="offline-orchid-collection-archive.html">My Orchid Archive: 20화분 이상 난초 오프라인 정리 가이드 →</a></li>
        <li><a href="offline-screenplay-editor-markdown.html">TusunWriter: 순수 텍스트 Markdown 무료 오프라인 시나리오 편집기 →</a></li>
        <li><a href="scanned-exam-pdf-to-word-wps.html">Gaoren Tiku: 스캔 시험지 PDF를 수식 깨짐 없이 Word로 변환 →</a></li>
      </ul></section>`
    },
  },
});
