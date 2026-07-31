document.addEventListener("DOMContentLoaded", () => {
  const packageName = localStorage.getItem("checkout_package");
  const packagePrice = parseInt(localStorage.getItem("checkout_price"), 10);

  if (!packageName || !packagePrice) {
    window.location.href = "index.html";
    return;
  }

  const deposit = Math.round(packagePrice * 0.3);

  document.getElementById("summary-package").textContent = packageName;
  document.getElementById("summary-price").textContent = `${packagePrice.toLocaleString()} جنيه (تقريبي)`;
  document.getElementById("summary-deposit").textContent = `${deposit.toLocaleString()} جنيه`;
  document.getElementById("summary-total").textContent = `${deposit.toLocaleString()} جنيه`;

  // ---------- اختيار طريقة الدفع ----------
  let selectedMethod = null;
  const options = document.querySelectorAll(".payment-option");
  const detailsBoxes = document.querySelectorAll(".payment-details");

  options.forEach((opt) => {
    opt.addEventListener("click", () => {
      if (opt.classList.contains("disabled")) return;

      options.forEach((o) => o.classList.remove("selected"));
      detailsBoxes.forEach((d) => d.classList.remove("active"));

      opt.classList.add("selected");
      selectedMethod = opt.dataset.method;

      const detailsBox = document.getElementById(`details-${selectedMethod}`);
      if (detailsBox) detailsBox.classList.add("active");
    });
  });

  // ---------- تأكيد الطلب ----------
  const confirmBtn = document.getElementById("confirm-btn");
  const errorBox = document.getElementById("error-box");

  confirmBtn.addEventListener("click", async () => {
    const name = document.getElementById("cname").value.trim();
    const phone = document.getElementById("cphone").value.trim();
    const email = document.getElementById("cemail").value.trim();
    const notes = document.getElementById("cnotes").value.trim();

    errorBox.textContent = "";

    if (!name || !phone) {
      errorBox.textContent = "من فضلك اكتب اسمك ورقم موبايلك";
      return;
    }
    if (!selectedMethod) {
      errorBox.textContent = "من فضلك اختار طريقة الدفع";
      return;
    }

    confirmBtn.disabled = true;
    confirmBtn.textContent = "جاري تأكيد الطلب...";

    try {
      const orderData = {
        package: packageName,
        price: packagePrice,
        deposit,
        customerName: name,
        phone,
        email,
        notes,
        paymentMethod: selectedMethod,
        status: "pending",
        assignedTo: null,
        user: auth.currentUser ? auth.currentUser.uid : null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };

      const orderRef = await db.collection("orders").add(orderData);

      // الطلب بيتحول تلقائي لتاسك جديد في المكان المشترك عشان أي حد في الفريق ياخده
      await db.collection("tasks").add({
        clientPhone: phone,
        clientName: name,
        package: packageName,
        source: "order",
        status: "available",
        takenBy: null,
        takenAt: null,
        notes: [],
        createdBy: null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      document.getElementById("order-form-section").style.display = "none";
      document.getElementById("success-box").style.display = "block";
      document.getElementById("order-id").textContent = `رقم الطلب: ${orderRef.id}`;

      localStorage.removeItem("checkout_package");
      localStorage.removeItem("checkout_price");
    } catch (err) {
      errorBox.textContent = "حصل خطأ، حاول تاني";
      confirmBtn.disabled = false;
      confirmBtn.textContent = "تأكيد الطلب";
    }
  });
});
