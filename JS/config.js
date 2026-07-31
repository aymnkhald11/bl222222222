// ============================================================
// إعدادات Firebase - انسخ القيم دي من Firebase Console:
// Project settings (رمز الترس) > عام > Your apps > SDK setup and configuration
// ============================================================
const firebaseConfig = {
  apiKey: "PASTE_API_KEY_HERE",
  authDomain: "PASTE_AUTH_DOMAIN_HERE",
  projectId: "PASTE_PROJECT_ID_HERE",
  storageBucket: "PASTE_STORAGE_BUCKET_HERE",
  messagingSenderId: "PASTE_SENDER_ID_HERE",
  appId: "PASTE_APP_ID_HERE",
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// عضو الفريق بيسجل دخول بيوزر وباسورد، بس Firebase محتاج إيميل،
// فبنحول اليوزر لإيميل وهمي بالشكل ده تلقائي (مش محتاج تعمل حاجة يدوي)
const TEAM_EMAIL_DOMAIN = "blackhorse-team.app";
function usernameToEmail(username) {
  return `${username.trim().toLowerCase()}@${TEAM_EMAIL_DOMAIN}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}
