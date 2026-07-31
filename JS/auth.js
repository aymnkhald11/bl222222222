// ---------- صفحة إنشاء حساب ----------
function initSignupForm() {
  const form = document.getElementById("signup-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const errorBox = document.getElementById("error-box");
    const submitBtn = form.querySelector("button[type='submit']");

    errorBox.textContent = "";

    if (!name || !email || !password) {
      errorBox.textContent = "من فضلك املأ كل الحقول";
      return;
    }
    if (password.length < 6) {
      errorBox.textContent = "كلمة المرور لازم تكون 6 حروف على الأقل";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "جاري الإنشاء...";

    try {
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      await db.collection("customers").doc(cred.user.uid).set({
        name,
        email,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      localStorage.setItem("userName", name);
      window.location.href = "index.html";
    } catch (err) {
      errorBox.textContent = translateFirebaseError(err);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "إنشاء حساب";
    }
  });
}

// ---------- صفحة تسجيل الدخول ----------
function initLoginForm() {
  const form = document.getElementById("login-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const errorBox = document.getElementById("error-box");
    const submitBtn = form.querySelector("button[type='submit']");

    errorBox.textContent = "";

    if (!email || !password) {
      errorBox.textContent = "من فضلك املأ كل الحقول";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "جاري الدخول...";

    try {
      const cred = await auth.signInWithEmailAndPassword(email, password);
      const snap = await db.collection("customers").doc(cred.user.uid).get();
      const name = snap.exists ? snap.data().name : email;

      localStorage.setItem("userName", name);
      window.location.href = "index.html";
    } catch (err) {
      errorBox.textContent = translateFirebaseError(err);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "تسجيل دخول";
    }
  });
}

// ---------- ترجمة أخطاء Firebase لرسائل مفهومة ----------
function translateFirebaseError(err) {
  const map = {
    "auth/email-already-in-use": "الإيميل ده مسجل قبل كده",
    "auth/invalid-email": "الإيميل مش صحيح",
    "auth/weak-password": "كلمة المرور ضعيفة، اكتب 6 حروف على الأقل",
    "auth/user-not-found": "الإيميل أو الباسورد غلط",
    "auth/wrong-password": "الإيميل أو الباسورد غلط",
    "auth/invalid-credential": "الإيميل أو الباسورد غلط",
    "auth/too-many-requests": "محاولات كتير غلط، حاول تاني بعد شوية",
  };
  return map[err.code] || "حصل خطأ، حاول تاني";
}

document.addEventListener("DOMContentLoaded", () => {
  initSignupForm();
  initLoginForm();
});
