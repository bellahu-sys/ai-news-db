// 連線設定：全站只有這個檔案放連線資料。
// 這裡只能放「專案網址」和「公開金鑰」（sb_publishable_ 開頭），這兩個本來就會公開，資料由登入和 RLS 保護。
// 絕對不可放 sb_secret_、service_role、資料庫密碼，也不可放任何人的 email 或姓名。
// 兩個都空白時，登入頁會顯示「資料庫還沒連接」。
const SUPABASE_URL = 'https://egcewjkpsufsewshsfpi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_uskHRYABIhsxn2mdPkwJrA_DKrB73FC';
