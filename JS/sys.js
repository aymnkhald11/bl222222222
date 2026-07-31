// ================= إعدادات عامة =================
let currentMember = null;
let currentUid = null;

const statusLabels = {
  pending: "قيد الانتظار",
  in_progress: "جاري التنفيذ",
  success: "نجح",
  cancelled: "ملغي",
  new: "جديدة",
  read: "متابعة",
  replied: "تم الرد",
};

function startOfCurrentMonth() {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return firebase.firestore.Timestamp.fromDate(d);
}

// ================= الحماية + تحميل بيانات العضو =================
auth.onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "Adminlogin.html";
    return;
  }
  try {
    const memberDoc = await db.collection("teamMembers").doc(user.uid).get();
    if (!memberDoc.exists) {
      await auth.signOut();
      window.location.href = "Adminlogin.html";
      return;
    }
    currentUid = user.uid;
    currentMember = { id: user.uid, ...memberDoc.data() };
    renderMemberHeader();
    initNav();
  } catch (err) {
    console.error(err);
    document.getElementById("main-content").innerHTML =
      `<p class="loading-msg">حصل خطأ في تحميل بياناتك: ${err.message}</p>`;
  }
});

async function renderMemberHeader() {
  document.getElementById("member-name").textContent = currentMember.name;

  const photoBox = document.getElementById("member-photo");
  if (currentMember.photoUrl) {
    photoBox.style.backgroundImage = `url(${currentMember.photoUrl})`;
  }

  const successSnap = await db
    .collection("orders")
    .where("assignedTo", "==", currentUid)
    .where("status", "==", "success")
    .get();
  document.getElementById("member-success-count").textContent = successSnap.size;

  if (currentMember.role !== "owner") {
    document.getElementById("team-menu-item").style.display = "none";
    document.getElementById("ledger-menu-item").style.display = "none";
  }
}

// ================= قسم العملاء =================
async function renderClientsSection() {
  const main = document.getElementById("main-content");
  main.innerHTML = `<h1 class="section-title">العملاء</h1>
    <div class="tabs">
      <button class="tab-btn active" data-tab="orders">الطلبات</button>
      <button class="tab-btn" data-tab="messages">رسائل التواصل</button>
    </div>
    <div id="clients-body">جاري التحميل...</div>`;

  try {
    const [ordersSnap, messagesSnap] = await Promise.all([
      db.collection("orders").orderBy("createdAt", "desc").get(),
      db.collection("messages").orderBy("createdAt", "desc").get(),
    ]);

    const orders = ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const messages = messagesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    // نجيب أسماء الأعضاء المسؤولين عن كل طلب (تحميل مرة واحدة لكل الأعضاء)
    const membersSnap = await db.collection("teamMembers").get();
    const memberNames = {};
    membersSnap.forEach((d) => (memberNames[d.id] = d.data().name));

    main.querySelectorAll(".tab-btn")[0].textContent = `الطلبات (${orders.length})`;
    main.querySelectorAll(".tab-btn")[1].textContent = `رسائل التواصل (${messages.length})`;

    function renderOrders() {
      const body = document.getElementById("clients-body");
      if (!orders.length) {
        body.innerHTML = `<p class="loading-msg">مفيش طلبات لسه</p>`;
        return;
      }
      body.innerHTML = orders
        .map(
          (o) => `
        <div class="data-card" data-order-id="${o.id}">
          <div class="row">
            <span class="value"><b>${escapeHtml(o.customerName)}</b> - ${escapeHtml(o.package)}</span>
            <span class="badge ${o.status}">${statusLabels[o.status] || o.status}</span>
          </div>
          <div class="row"><span class="label">الموبايل</span><span class="value">${escapeHtml(o.phone)}</span></div>
          <div class="row"><span class="label">السعر / الدفعة</span><span class="value">${o.price} ج / مقدم ${o.deposit} ج</span></div>
          <div class="row"><span class="label">طريقة الدفع</span><span class="value">${escapeHtml(o.paymentMethod)}</span></div>
          <div class="row"><span class="label">مسؤول عنه</span><span class="value">${o.assignedTo ? escapeHtml(memberNames[o.assignedTo] || "-") : "لسه محدش"}</span></div>
          <div class="card-actions">
            <select class="status-select">
              <option value="pending" ${o.status === "pending" ? "selected" : ""}>قيد الانتظار</option>
              <option value="in_progress" ${o.status === "in_progress" ? "selected" : ""}>جاري التنفيذ</option>
              <option value="success" ${o.status === "success" ? "selected" : ""}>نجح</option>
              <option value="cancelled" ${o.status === "cancelled" ? "selected" : ""}>ملغي</option>
            </select>
            <button class="assign-me-btn">تعيين لنفسي</button>
          </div>
        </div>`
        )
        .join("");

      body.querySelectorAll(".data-card").forEach((card) => {
        const orderId = card.dataset.orderId;
        card.querySelector(".status-select").addEventListener("change", async (e) => {
          await db.collection("orders").doc(orderId).update({ status: e.target.value });
          renderClientsSection();
        });
        card.querySelector(".assign-me-btn").addEventListener("click", async () => {
          await db.collection("orders").doc(orderId).update({ assignedTo: currentUid });
          renderClientsSection();
        });
      });
    }

    function renderMessages() {
      const body = document.getElementById("clients-body");
      if (!messages.length) {
        body.innerHTML = `<p class="loading-msg">مفيش رسائل لسه</p>`;
        return;
      }
      body.innerHTML = messages
        .map(
          (m) => `
        <div class="data-card">
          <div class="row">
            <span class="value"><b>${escapeHtml(m.name)}</b></span>
            <span class="badge ${m.status}">${statusLabels[m.status] || m.status}</span>
          </div>
          <div class="row"><span class="label">الايميل</span><span class="value">${escapeHtml(m.email)}</span></div>
          <div class="row"><span class="label">التفاصيل</span><span class="value">${escapeHtml(m.details)}</span></div>
        </div>`
        )
        .join("");
    }

    renderOrders();

    main.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        main.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        if (btn.dataset.tab === "orders") renderOrders();
        else renderMessages();
      });
    });
  } catch (err) {
    document.getElementById("clients-body").innerHTML = `<p class="loading-msg">حصل خطأ: ${err.message}</p>`;
  }
}

// ================= الليدر بورد =================
async function fetchLeaderboardHtml() {
  try {
    const membersSnap = await db.collection("teamMembers").get();
    const monthStart = startOfCurrentMonth();

    const rows = await Promise.all(
      membersSnap.docs.map(async (m) => {
        const takenSnap = await db
          .collection("tasks")
          .where("takenBy", "==", m.id)
          .where("takenAt", ">=", monthStart)
          .get();
        const dealsCount = takenSnap.docs.filter((d) => d.data().status === "won").length;
        return {
          id: m.id,
          name: m.data().name,
          taken: takenSnap.size,
          deals: dealsCount,
          score: takenSnap.size,
        };
      })
    );

    rows.sort((a, b) => b.score - a.score);

    const medals = ["🥇", "🥈", "🥉"];
    const rowsHtml = rows
      .map((row, i) => {
        const isMe = row.id === currentUid;
        return `
        <div class="leaderboard-row ${isMe ? "me" : ""}">
          <span class="leaderboard-rank">${medals[i] || i + 1}</span>
          <span class="leaderboard-name">${escapeHtml(row.name)}${isMe ? " (أنت)" : ""}
            <small>${row.taken} تاسك اتاخد · ${row.deals} صفقة نجحت</small>
          </span>
          <span class="leaderboard-score">${row.score}</span>
        </div>`;
      })
      .join("");

    return `<div class="leaderboard-box">
      <h3>🏆 ليدر بورد الشهر</h3>
      ${rowsHtml || '<p class="loading-msg">لسه مفيش نشاط الشهر ده</p>'}
    </div>`;
  } catch (err) {
    console.error(err);
    return "";
  }
}

// ================= قسم التاسكات (المكان المشترك + تاسكاتي) =================
async function renderTasksSection() {
  const main = document.getElementById("main-content");
  const leaderboardHtml = await fetchLeaderboardHtml();

  main.innerHTML = `<h1 class="section-title">التاسكات</h1>
    ${leaderboardHtml}
    <div class="tabs">
      <button class="tab-btn active" data-tab="pool">المكان المشترك</button>
      <button class="tab-btn" data-tab="mine">تاسكاتي</button>
    </div>
    <div class="add-form">
      <input type="text" id="new-task-phone" placeholder="رقم العميل">
      <input type="text" id="new-task-name" placeholder="اسم العميل (اختياري)">
      <button id="new-task-btn">إضافة كارت للمكان المشترك</button>
    </div>
    <div id="tasks-body">جاري التحميل...</div>`;

  document.getElementById("new-task-btn").addEventListener("click", async () => {
    const clientPhone = document.getElementById("new-task-phone").value.trim();
    const clientName = document.getElementById("new-task-name").value.trim();
    if (!clientPhone) return alert("اكتب رقم العميل الأول");

    await db.collection("tasks").add({
      clientPhone,
      clientName,
      package: "",
      source: "manual",
      status: "available",
      takenBy: null,
      takenAt: null,
      notes: [],
      createdBy: currentUid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    renderTasksSection();
  });

  const sourceLabels = { order: "طلب خدمة", message: "رسالة تواصل", manual: "يدوي" };
  const statusLabels2 = { available: "متاح", taken: "متاخد", won: "نجحت", lost: "فشلت" };

  function renderTaskCard(id, t, mode) {
    const noteInputs = `
      <div class="add-note-row">
        <input type="text" placeholder="أضف بيانات..." class="note-input">
        <button class="add-note-btn">+</button>
      </div>`;

    const notesHtml = (t.notes || [])
      .map((n) => `<div class="row"><span class="value">- ${escapeHtml(n.text)}</span></div>`)
      .join("");

    let actionsHtml = "";
    if (mode === "pool") {
      actionsHtml = `<button class="pool-btn take" data-action="take">خد التاسك ده</button>`;
    } else {
      actionsHtml = `
        <button class="pool-btn release" data-action="release">سيبه يرجع للمشترك</button>
        <button class="pool-btn won" data-action="won">✔ اتقفلت (نجحت)</button>
        <button class="pool-btn lost" data-action="lost">✕ اتقفلت (فشلت)</button>`;
    }

    return `
      <div class="data-card" data-task-id="${id}">
        <div class="row">
          <span class="value"><b>${escapeHtml(t.clientName || "بدون اسم")}</b></span>
          <span class="badge ${t.status}">${statusLabels2[t.status] || t.status}</span>
        </div>
        <div class="row"><span class="label">الموبايل</span><span class="value">${escapeHtml(t.clientPhone)}</span></div>
        ${t.package ? `<div class="row"><span class="label">الخدمة</span><span class="value">${escapeHtml(t.package)}</span></div>` : ""}
        <div class="row"><span class="source-tag">${sourceLabels[t.source] || t.source}</span></div>
        ${notesHtml}
        <div class="card-actions">${actionsHtml}</div>
        ${mode === "mine" ? noteInputs : ""}
      </div>`;
  }

  async function loadPool() {
    const body = document.getElementById("tasks-body");
    body.innerHTML = "جاري التحميل...";
    try {
      const snap = await db.collection("tasks").where("status", "==", "available").get();
      const docs = snap.docs;
      if (!docs.length) {
        body.innerHTML = `<p class="loading-msg">مفيش تاسكات متاحة دلوقتي، مبروك 🎉</p>`;
        return;
      }
      body.innerHTML = docs.map((d) => renderTaskCard(d.id, d.data(), "pool")).join("");

      body.querySelectorAll(".data-card").forEach((card) => {
        const id = card.dataset.taskId;
        card.querySelector('[data-action="take"]').addEventListener("click", async () => {
          try {
            await db.runTransaction(async (t) => {
              const ref = db.collection("tasks").doc(id);
              const doc = await t.get(ref);
              if (!doc.exists || doc.data().status !== "available") {
                throw new Error("التاسك ده اتاخد بالفعل أو مش موجود");
              }
              t.update(ref, {
                status: "taken",
                takenBy: currentUid,
                takenAt: firebase.firestore.Timestamp.now(),
              });
            });
            loadPool();
          } catch (err) {
            alert(err.message);
          }
        });
      });
    } catch (err) {
      body.innerHTML = `<p class="loading-msg">حصل خطأ: ${err.message}</p>`;
    }
  }

  async function loadMine() {
    const body = document.getElementById("tasks-body");
    body.innerHTML = "جاري التحميل...";
    try {
      const snap = await db
        .collection("tasks")
        .where("takenBy", "==", currentUid)
        .where("status", "in", ["taken", "won", "lost"])
        .get();
      const docs = snap.docs;

      if (!docs.length) {
        body.innerHTML = `<p class="loading-msg">لسه معندكش تاسكات، روح "المكان المشترك" وخد واحد</p>`;
        return;
      }
      body.innerHTML = docs.map((d) => renderTaskCard(d.id, d.data(), "mine")).join("");

      body.querySelectorAll(".data-card").forEach((card) => {
        const id = card.dataset.taskId;

        const releaseBtn = card.querySelector('[data-action="release"]');
        if (releaseBtn) {
          releaseBtn.addEventListener("click", async () => {
            if (!confirm("متأكد إنك عايز تسيبه يرجع للمشترك؟")) return;
            await db.collection("tasks").doc(id).update({
              status: "available",
              takenBy: null,
              takenAt: null,
            });
            loadMine();
          });
        }

        ["won", "lost"].forEach((result) => {
          const btn = card.querySelector(`[data-action="${result}"]`);
          if (btn) {
            btn.addEventListener("click", async () => {
              await db.collection("tasks").doc(id).update({ status: result });
              loadMine();
            });
          }
        });

        const input = card.querySelector(".note-input");
        const noteBtn = card.querySelector(".add-note-btn");
        if (input && noteBtn) {
          async function addNote() {
            const text = input.value.trim();
            if (!text) return;
            await db
              .collection("tasks")
              .doc(id)
              .update({
                notes: firebase.firestore.FieldValue.arrayUnion({
                  text,
                  at: firebase.firestore.Timestamp.now(),
                }),
              });
            loadMine();
          }
          noteBtn.addEventListener("click", addNote);
          input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") addNote();
          });
        }
      });
    } catch (err) {
      body.innerHTML = `<p class="loading-msg">حصل خطأ: ${err.message}</p>`;
    }
  }

  loadPool();

  main.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      main.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (btn.dataset.tab === "pool") loadPool();
      else loadMine();
    });
  });
}

// ================= قسم كشف الحساب (أدمن الشركة بس) =================
async function renderLedgerSection() {
  const main = document.getElementById("main-content");
  main.innerHTML = `<h1 class="section-title">كشف حساب</h1>
    <div class="ledger-balance" id="ledger-balance">...</div>
    <div class="add-form">
      <input type="text" id="new-entry-desc" placeholder="البيان (مثال: دفعة مقدمة من عميل)">
      <input type="number" id="new-entry-amount" placeholder="المبلغ">
      <select id="new-entry-type">
        <option value="income">دخل (+)</option>
        <option value="expense">مصروف (-)</option>
      </select>
      <button id="new-entry-btn">إضافة بند</button>
    </div>
    <div id="ledger-body">جاري التحميل...</div>`;

  document.getElementById("new-entry-btn").addEventListener("click", async () => {
    const description = document.getElementById("new-entry-desc").value.trim();
    const amount = parseFloat(document.getElementById("new-entry-amount").value);
    const type = document.getElementById("new-entry-type").value;

    if (!description || !amount) return alert("املأ البيانات صح");

    await db.collection("ledgerEntries").add({
      description,
      amount,
      type,
      createdBy: currentUid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    renderLedgerSection();
  });

  try {
    const snap = await db.collection("ledgerEntries").orderBy("createdAt", "desc").get();
    const entries = snap.docs.map((d) => d.data());
    const balance = entries.reduce((sum, e) => sum + (e.type === "income" ? e.amount : -e.amount), 0);

    document.getElementById("ledger-balance").textContent = `الرصيد الحالي: ${balance.toLocaleString()} جنيه`;

    const body = document.getElementById("ledger-body");
    if (!entries.length) {
      body.innerHTML = `<p class="loading-msg">مفيش بنود لسه</p>`;
      return;
    }
    body.innerHTML = entries
      .map(
        (e) => `
      <div class="ledger-row">
        <span>${escapeHtml(e.description)}</span>
        <span class="amount ${e.type}">${e.type === "income" ? "+" : "-"}${e.amount.toLocaleString()} ج</span>
      </div>`
      )
      .join("");
  } catch (err) {
    document.getElementById("ledger-body").innerHTML = `<p class="loading-msg">حصل خطأ: ${err.message}</p>`;
  }
}

// ================= قسم التارجت (كروت حرة) =================
async function renderTargetSection() {
  const main = document.getElementById("main-content");
  main.innerHTML = `<h1 class="section-title">التارجت</h1>
    <button class="add-form-btn" id="add-target-btn">+ إضافة كارت جديد</button>
    <div id="target-body" class="target-grid">جاري التحميل...</div>`;

  document.getElementById("add-target-btn").addEventListener("click", async () => {
    await db.collection("targets").add({
      title: "كارت جديد",
      content: "",
      createdBy: currentUid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    renderTargetSection();
  });

  try {
    const snap = await db.collection("targets").orderBy("createdAt", "asc").get();
    const body = document.getElementById("target-body");

    if (snap.empty) {
      body.innerHTML = `<p class="loading-msg">مفيش كروت لسه، دوس "إضافة كارت جديد"</p>`;
      return;
    }

    body.innerHTML = snap.docs
      .map((doc) => {
        const t = doc.data();
        return `
      <div class="target-card" data-id="${doc.id}">
        <input class="target-title-input" value="${escapeHtml(t.title)}" placeholder="عنوان الكارت">
        <textarea class="target-content-input" placeholder="اكتب هنا...">${escapeHtml(t.content)}</textarea>
        <div class="card-actions">
          <button class="primary target-save-btn">حفظ</button>
          <button class="danger target-delete-btn">حذف</button>
        </div>
        <span class="target-saved-msg"></span>
      </div>`;
      })
      .join("");

    body.querySelectorAll(".target-card").forEach((card) => {
      const id = card.dataset.id;
      const titleInput = card.querySelector(".target-title-input");
      const contentInput = card.querySelector(".target-content-input");
      const savedMsg = card.querySelector(".target-saved-msg");

      card.querySelector(".target-save-btn").addEventListener("click", async () => {
        await db.collection("targets").doc(id).update({
          title: titleInput.value,
          content: contentInput.value,
        });
        savedMsg.textContent = "✔ اتحفظ";
        setTimeout(() => (savedMsg.textContent = ""), 1500);
      });

      card.querySelector(".target-delete-btn").addEventListener("click", async () => {
        if (!confirm("متأكد إنك عايز تحذف الكارت ده؟")) return;
        await db.collection("targets").doc(id).delete();
        renderTargetSection();
      });
    });
  } catch (err) {
    document.getElementById("target-body").innerHTML = `<p class="loading-msg">حصل خطأ: ${err.message}</p>`;
  }
}

// ================= التنقل + تسجيل الخروج =================
function initNav() {
  document.getElementById("change-pass-btn").addEventListener("click", async () => {
    const current = prompt("اكتب باسوردك الحالي (للتأكيد):");
    if (!current) return;
    const newPass = prompt("اكتب الباسورد الجديد (6 حروف على الأقل):");
    if (!newPass || newPass.length < 6) {
      alert("الباسورد لازم يكون 6 حروف على الأقل");
      return;
    }

    try {
      const cred = firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, current);
      await auth.currentUser.reauthenticateWithCredential(cred);
      await auth.currentUser.updatePassword(newPass);
      alert("تم تغيير الباسورد بنجاح");
    } catch (err) {
      alert("الباسورد الحالي غلط أو حصلت مشكلة، حاول تاني");
    }
  });

  document.querySelectorAll(".list11 a").forEach((link) => {
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      document.querySelectorAll(".list11 a").forEach((l) => l.classList.remove("active"));
      link.classList.add("active");

      const section = link.dataset.section;

      if (section === "team") {
        const pin = prompt("اكتب الرقم السري لفتح أوبشن الفريق:");
        if (!pin) return;
        try {
          const settingsDoc = await db.collection("settings").doc("general").get();
          const realPin = settingsDoc.exists ? settingsDoc.data().teamPin : null;
          if (!realPin || pin !== realPin) {
            alert("الرقم السري غلط");
            return;
          }
          sessionStorage.setItem("teamPin", pin);
          window.location.href = "team.html";
        } catch (err) {
          alert("حصل خطأ: " + err.message);
        }
        return;
      }

      if (section === "clients") return renderClientsSection();
      if (section === "tasks") return renderTasksSection();
      if (section === "ledger") return renderLedgerSection();
      if (section === "target") return renderTargetSection();
    });
  });

  document.getElementById("logout-btn").addEventListener("click", async () => {
    await auth.signOut();
    window.location.href = "Adminlogin.html";
  });
}
