# 墨日 InkDay

給單人、單一 WordPress 站使用的繁中圖文工作室。可用 Google Gemini 發想關鍵字、搜尋資料、撰寫文章與生成圖片。可編輯標題、段落、表格、FAQ、網址代稱和 Yoast SEO 欄位。送到 WordPress 時只建立或更新草稿，最後由你在後台發布。

## 在電腦使用

1. 安裝 [Node.js 24 LTS](https://nodejs.org/)，解壓縮後，在有 package.json 的資料夾開啟終端機。
2. 執行 `npm start`，不需要安裝其他套件。Windows 若遇到 PowerShell 原則限制，請在命令提示字元執行 `npm.cmd start`。
3. 用瀏覽器開啟 http://127.0.0.1:3000 。使用期間保持終端機開啟，按 Ctrl+C 可停止。
4. 點「串接設定」，輸入 Google Gemini API 金鑰，確認你的專案有權使用畫面上的文字與圖片模型，必要時改用專案支援的模型 ID。生成及搜尋可能收費。
5. 在 WordPress 後台選「使用者 → 個人資料 → 應用程式密碼」，建立 InkDay 專用的密碼。回到工作室的 WordPress 分頁，填入 HTTPS 首頁網址、登入帳號、24 碼應用程式密碼，再按「測試連線並儲存」。專用帳號需具備編輯文章、上傳媒體權限，不需發布權限。請勿使用一般登入密碼。

資料預設只存於這台電腦，不會從其他版本搬移文章或登入資料。首次啟動會建立 data/studio.sqlite 和 data/vault.key。金鑰與應用程式密碼以 AES-GCM 加密，文章和圖片存於 SQLite。請在停止服務後備份整個 data 資料夾並妥善保護。取得這兩個檔案的人可解密憑證。請勿將 data、金鑰或帳密提交至 GitHub。若要停止授權，請到原服務撤銷相應憑證。

## Yoast SEO 與草稿

1. 在 WordPress 啟用 Yoast SEO。另將 wordpress/inkday-yoast 整個資料夾壓縮為 ZIP，或直接使用隨附的 InkDay-Yoast.zip。在「外掛 → 安裝外掛 → 上傳外掛」安裝並啟用 InkDay Yoast。這個小外掛只處理有編輯權限的文章草稿之 SEO 欄位。Yoast 官方 [REST API](https://developer.yoast.com/customization/apis/rest-api/) 只提供讀取。
2. 生成文章後，展開「網址與 Yoast SEO」。可修改 AI 建議的代稱、搜尋標題與描述。貼上完整網址時只會取最後一段。正式網址會受到 WordPress 永久連結設定和重名調整影響。留白會用主題、文章標題或摘要補入。
3. 「存入文章庫」只儲存在工作室。「存到 WordPress 草稿」會將文字、網址代稱、可用圖片及 SEO 欄位傳到該網站。草稿尚未公開，但媒體庫的圖片可能可透過網址存取。請先確認內容適合上傳。
4. 完成後按「開啟 WordPress 草稿」。檢查內容、引用、圖片、SEO 標題與描述後，在 WordPress 手動發布。若沒有啟用橋接外掛，草稿仍可儲存。請依畫面提示手動補上欄位，或啟用外掛後更新原草稿。
5. 再次傳送會沿用原草稿編號。若已發布，或工作室偵測到 WordPress 修改時間有變動，請在 WordPress 繼續編輯。避免兩邊同時編輯。若網路逾時，先檢查後台是否已有相同草稿。WordPress 可能因權限過濾 JSON-LD，請在後台確認網站的結構化資料，避免與其他 SEO 外掛重複。

## 上傳到自己的 GitHub

GitHub 存放程式碼。這個程式需要 Node.js 伺服器和持久化儲存空間，GitHub Pages 無法獨立執行。使用本機版不需要 GitHub 或 ChatGPT。

若還沒有同名儲存庫，安裝 [Git](https://git-scm.com/) 與 [GitHub CLI](https://cli.github.com/) 後，在剛解壓縮的原始碼目錄執行以下兩行。登入時請確認選擇自己的 GitHub.com 帳號。

    gh auth login
    npm run github

第二行會在目前登入帳號下建立私人 inkday-studio，確認為私人後，只上傳指定的程式、測試、範例和文件。若同名儲存庫已存在會停止，不會改動它。這是首次上傳工具，後續請使用正常 Git 流程。

## 在自己的主機運行

- 本機模式預設只監聽 127.0.0.1。適合私人電腦，使用同一台電腦的其他人也可連線。共用電腦建議設定環境變數 INKDAY_PASSWORD，帳號固定為 inkday。
- 若用自己的伺服器，可透過 SSH 連接埠轉送使用，或以 HTTPS 反向代理連到本機連接埠。使用 HTTPS 反向代理時必須設定 PUBLIC_ORIGIN（例如 https://studio.example.com）和至少 16 碼的 INKDAY_PASSWORD。保留原始 Host、Origin 和 Authorization 標頭，設定登入限流，代理逾時建議至少 180 秒。請勿將 data 對外提供下載。
- PORT 預設為 3000。INKDAY_DATA_DIR 可指定獨立的永久資料目錄。伺服器以單一程序運作，所有登入者共用同一份工作室。
- 使用 npm test 可執行模擬 Gemini、WordPress、畫面操作及本機伺服器的測試。測試不需真實帳密，不會呼叫正式的外部 API。

## Railway 預設網址

從私人儲存庫部署，選用單一副本。使用服務的 Generate Domain 建立平台預設網址，連接埠使用 PORT。掛載一個 Volume 至 /data，並在 Railway 私密變數中設定至少 16 碼的隨機 INKDAY_PASSWORD。帳號為 inkday。完成設定後重新部署。服務會讀取 Railway 提供的網域和掛載路徑，不需要購買網域或設定 DNS。

服務在 Railway 缺少預設網域、掛載路徑或合格密碼時會停止啟動。可用 /healthz 檢查服務狀態，該端點只回傳 ok。其他頁面、文章與圖片皆需登入。新部署首次使用需重新串接 Gemini 與 WordPress。
