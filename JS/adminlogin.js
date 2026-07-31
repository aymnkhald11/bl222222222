document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector(".diiv900");
  const inputs = form.querySelectorAll("input");
  const usernameInput = inputs[0];
  const passwordInput = inputs[1];
  const loginBtn = form.querySelector(".btn120");

  const errorBox = document.createElement("p");
  errorBox.style.color = "#ff8080";
  errorBox.style.fontSize = "14px";
  errorBox.style.textAlign = "center";
  errorBox.style.minHeight = "18px";
  form.insertBefore(errorBox, loginBtn);

  // لو عضو الفريق مسجل دخول بالفعل، ودّيه على sys.html على طول
  auth.onAuthStateChanged(async (user) => {
    if (!user) return;
    const memberDoc = await db.collection("teamMembers").doc(user.uid).get();
    if (memberDoc.exists) window.location.href = "sys.html";
  });

  async function doLogin() {
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    errorBox.textContent = "";

    if (!username || !password) {
      errorBox.textContent = "من فضلك ادخل اليوزر والباسورد";
      return;
    }

    loginBtn.disabled = true;
    const originalText = loginBtn.textContent;
    loginBtn.textContent = "جاري الدخول...";

    try {
      // 1) ندور على الإيميل المرتبط باليوزرنيم ده
      const usernameDoc = await db.collection("teamUsernames").doc(username.toLowerCase()).get();
      if (!usernameDoc.exists) throw new Error("اليوزر أو الباسورد غلط");

      const email = usernameDoc.data().email;

      // 2) نسجل دخول فعلي بـ Firebase Auth (هو اللي بيتحقق من الباسورد فعليًا)
      const cred = await auth.signInWithEmailAndPassword(email, password);

      // 3) نتأكد إن الحساب ده فعلاً عضو فريق (مش عميل عادي بالغلط)
      const memberDoc = await db.collection("teamMembers").doc(cred.user.uid).get();
      if (!memberDoc.exists) {
        await auth.signOut();
        throw new Error("الحساب ده مش عضو في الفريق");
      }

      window.location.href = "sys.html";
    } catch (err) {
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential" || err.code === "auth/user-not-found") {
        errorBox.textContent = "اليوزر أو الباسورد غلط";
      } else {
        errorBox.textContent = err.message || "حصل خطأ في الاتصال";
      }
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = originalText;
    }
  }

  loginBtn.addEventListener("click", doLogin);
  passwordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doLogin();
  });
});
