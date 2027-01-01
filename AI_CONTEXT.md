# AI_CONTEXT.md：AI 新知資料庫 多 AI 協作速查卡

網頁放在 GitHub Pages，資料放在 Supabase。流程：收集新知 → 複製給任何 AI 整理或分析 → 把 AI 的回覆貼回來存檔。網站本身不連接任何 AI，所以不需要 AI 金鑰，也不必給 AI 資料庫權限。

## 1. 不可違反的鐵則

1. **個資與收集來的內容不進程式庫**：完整規則見 `AGENTS.md` 最上方。
2. **舊資料完全相容**：不可改名或刪除既有資料表、欄位、選項文字。加欄位只能新增，而且程式在欄位不存在時不能壞。
3. **純前端、零編譯、同層部署**：所有 `.html`、`.js` 放在根目錄，不用 npm 或打包工具。第三方程式庫放在本站的 `lib-*.js`，不從外部網站載入。唯一會連的外部服務是 YouTube 的影片名稱查詢，只送出影片網址。
4. **金鑰只放 `config.js`**：只能放專案網址和 `sb_publishable_` 公開金鑰。`sb_secret_`、`service_role`、資料庫密碼絕對不可出現在任何檔案。
5. **每張資料表都要開保護**：新表一律加進 `資料庫建置.sql` 第 4 節的清單（開 RLS、只給登入者、只放行 `is_app_admin()`）。**絕對不可 `disable row level security`、`grant … to anon`，或把截圖空間改成公開。**
6. **不用共用密碼**：每個人用自己的帳號登入，不可在程式裡寫通行碼。
7. **每頁都要登入檢查**：新頁面用 `<html class="locked">`，依序載入 `config.js`、`lib-supabase.js`、`auth.js`，等 `DB.ready` 之後才讀資料。`登入.html` 是唯一例外。
8. **安全政策（CSP）**：每頁開頭都有一行 `Content-Security-Policy`，禁止行內程式，所以 JS 要寫在 `.js` 檔，不可用 `onclick="…"`。
9. **顯示文字要跳脫**：新知來自網路，一律用 `DB.esc()` 或 `textContent`；網址要先過 `Store.parseUrl()`，只接受 http 和 https。
10. **不編造資料**：不確定就問使用者。

## 2. 檔案

| 檔案 | 用途 |
|---|---|
| `index.html`、`home.js` | 首頁：筆數、主題變化 |
| `新知資料庫.html`、`items.js` | 新增、搜尋、修改新知；接收手機分享 |
| `機器人.html`、`items.js` | 機器人專區（親子學機器人）。**沒有另外的資料表**：主題有「機器人」或階段名稱的新知就會出現在這裡。六個階段寫在 `store.js` 的 `STAGES`，`tag` 已存進資料，不可改字。表單和 `新知資料庫.html` 是兩份，改欄位要兩頁一起改。「實作紀錄」「零件器材」是新知的類型 |
| `手機存素材.html` | 使用者用 Android，這頁是安裝說明。手機分享會打開 `新知資料庫.html?text=…`，由 `items.js` 的 `quick()` 自動存檔 |
| `分析與運用.html`、`analysis.js` | 挑新知、複製給 AI；管理分析結果 |
| `匯入與備份.html`、`backup.js` | 貼上 AI 回覆、備份、還原 |
| `store.js` | 雲端讀寫、選項清單 `OPT`、重複網址判斷、給 AI 的指令文字 `ASK`、匯入規則。加欄位要同時改 `ITEM` 或 `ANA`、頁面和 SQL |
| `auth.js`、`登入.html`、`login.js` | 登入檢查 |
| `phone.js`、`手機顯示設定.html`、`phone-setting.js` | 手機精簡檢視：只在手機作用，擋下寫入、收起修改按鈕、只顯示勾選的頁面；分享進來的素材轉到素材收藏。設定存登入帳號的 `user_metadata.phone_view`，不用資料表。新頁面要在 `config.js` 後面載入 `phone.js`，並補進 `PAGES` |
| `AI交接紀錄.html`、`handoff.js` | 開工指令，讀改版指南顯示紀錄 |
| `tab-ai.svg`、`tab-robot.svg` | 瀏覽器分頁圖示：`機器人.html` 用機器人臉，其他頁用黑底螢光綠的「AI」。使用者靠圖示分辨資料庫，不可改成藍色系 |
| `materials-pick.js`、`cloud-login.js` | 新知和機器人頁上方的「待用素材」：讀素材收藏（design-db 的 Supabase，另外登入一次）裡用途含「AI新知」或「機器人」的素材，加入後變成一筆新知，圖片複製一份到 `ai-images`，並在素材的 `used` 記錄。素材格式看 design-db 的 `materials.js` `clean()`；`cloud-login.js` 和 `triz-idea-lab`、全人相同，要同步改。手機不顯示 |
| `manifest.json`、`logo-*.png` | 手機安裝；安裝後 Android 的「分享」選單可以直接存進來 |
| `資料庫建置.sql`、`加入使用者.sql` | 在 Supabase 的 SQL Editor 執行。第二個檔案裡的 email 只在 Supabase 裡填，不可存回來 |
| `check-privacy.mjs` | 自動個資檢查 |

## 3. 資料表

- `ai_items`：新知。`url_key` 是整理過的網址，同一個連結只能存一次；`has_personal` 打勾的不會放進給 AI 的內容。
- `ai_analyses`：分析結果。`ai_analysis_item`：分析根據哪些新知。
- `app_admins`：可用名單，只能在 Supabase 後台改。
- 截圖在不公開的 `ai-images`，用 6 小時有效的網址顯示。

`app_admins`、`is_app_admin()`、`touch_row()` 和道具服資料庫的寫法相同，兩邊要一起改時才改。

## 4. AI 回覆的格式

```
{"items":[{"id":"編號","title":"","url":"","source_name":"","published_on":"YYYY-MM-DD","content":"","summary":"","points":"","topics":[],"uses":[],"trust":"","trust_note":""}],
 "analyses":[{"kind":"","title":"","content":"","next_step":"","made_by":"","item_ids":["編號"]}]}
```

兩個部分可以只給一個。新的新知不寫 `id`。匯入時只補空白欄位，不蓋掉已有內容（標題只有在等於網址時才會換），也不接受 AI 代寫「我的想法」。`kind`、`uses`、`trust` 只能用 `store.js` 裡 `OPT` 的文字。

## 5. 收工前檢查

1. `node check-privacy.mjs`
2. 每個改過的 `.js` 跑 `node --check 檔名.js`
3. 實際打開改過的頁面看一次，電腦和手機寬度都要看
4. 改版指南補一列

## 6. 免費版要注意

- Supabase 免費專案一週沒人使用會暫停，擁有者到後台按「Restore project（恢復專案）」。
- 免費版沒有自動備份，大量修改前後請使用者到「匯入與備份」下載一份。
- 後台的「Allow new users to sign up（允許新使用者註冊）」要保持關閉。
