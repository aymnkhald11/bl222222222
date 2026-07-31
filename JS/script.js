// ---------- أزرار إنشاء الحساب / تسجيل الدخول ----------
alert("welcome in our page")
document.addEventListener("DOMContentLoaded", () => {
  const signupBtn = document.querySelector(".btn1");
  const loginBtn = document.querySelector(".btn2");
  const adminBtn = document.querySelector(".btnm");

  if (signupBtn) {
    signupBtn.addEventListener("click", () => {
      window.location.href = "signup.html";
    });
  }

  if (loginBtn) {
    loginBtn.addEventListener("click", () => {
      window.location.href = "login.html";
    });
  }

  if (adminBtn) {
    adminBtn.addEventListener("click", () => {
      window.location.href = "Adminlogin.html";
    });
  }

  // لو المستخدم مسجل دخول، نغير زرار "انشاء حساب" و"تسجيل دخول" لاسمه
  auth.onAuthStateChanged((user) => {
    const userName = localStorage.getItem("userName");
    if (user && userName && signupBtn && loginBtn) {
      signupBtn.textContent = `أهلاً، ${userName}`;
      signupBtn.onclick = null;
      loginBtn.textContent = "تسجيل خروج";
      loginBtn.onclick = null;
      loginBtn.addEventListener("click", async () => {
        await auth.signOut();
        localStorage.removeItem("userName");
        window.location.reload();
      });
    }
  });

  // ---------- أزرار شراء الخدمة ----------
  document.querySelectorAll(".btnbuy1").forEach((btn) => {
    btn.addEventListener("click", () => {
      const packageName = btn.dataset.package || "خدمة";
      const packagePrice = btn.dataset.price || "0";

      localStorage.setItem("checkout_package", packageName);
      localStorage.setItem("checkout_price", packagePrice);

      window.location.href = "checkout.html";
    });
  });

  // ---------- فورم التواصل ----------
  const contactForm = document.querySelector(".contact .div1");
  if (contactForm) {
    const sendBtn = contactForm.querySelector(".btnn");
    const nameInput = contactForm.querySelectorAll("input")[0];
    const emailInput = contactForm.querySelectorAll("input")[1];
    const detailsInput = contactForm.querySelector("textarea");

    sendBtn.addEventListener("click", async (e) => {
      e.preventDefault();

      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      const details = detailsInput.value.trim();

      if (!name || !email || !details) {
        alert("من فضلك املأ كل الحقول");
        return;
      }

      sendBtn.disabled = true;
      const originalText = sendBtn.textContent;
      sendBtn.textContent = "جاري الإرسال...";

      try {
        await db.collection("messages").add({
          name,
          email,
          details,
          status: "new",
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        // الرسالة كمان بتدخل المكان المشترك كتاسك (بنحط الإيميل مكان رقم الموبايل هنا)
        await db.collection("tasks").add({
          clientPhone: email,
          clientName: name,
          package: "رسالة تواصل",
          source: "message",
          status: "available",
          takenBy: null,
          takenAt: null,
          notes: [],
          createdBy: null,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        alert("تم إرسال طلبك بنجاح");
        nameInput.value = "";
        emailInput.value = "";
        detailsInput.value = "";
      } catch (err) {
        alert("حصل خطأ، حاول تاني");
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = originalText;
      }
    });
  }
});
