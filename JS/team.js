// ---------- حماية الصفحة: لازم owner + الرقم السري بتاع الفريق ----------
let currentMember2 = null;
const teamPin = sessionStorage.getItem("teamPin");

function escapeHtml2(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

auth.onAuthStateChanged(async (user) => {
  if (!user || !teamPin) {
    window.location.href = "sys.html";
    return;
  }
  const memberDoc = await db.collection("teamMembers").doc(user.uid).get();
  if (!memberDoc.exists || memberDoc.data().role !== "owner") {
    window.location.href = "sys.html";
    return;
  }

  const settingsDoc = await db.collection("settings").doc("general").get();
  const realPin = settingsDoc.exists ? settingsDoc.data().teamPin : null;
  if (!realPin || teamPin !== realPin) {
    alert("الرقم السري غلط");
    window.location.href = "sys.html";
    return;
  }

  currentMember2 = { id: user.uid, ...memberDoc.data() };
  loadMembers();
});

// تطبيق فيربيز تاني منفصل، عشان نقدر نعمل حساب لعضو جديد من غير ما نطلع الأدمن من جلسته
function getSecondaryAuth() {
  let secondaryApp;
  try {
    secondaryApp = firebase.app("secondary");
  } catch (e) {
    secondaryApp = firebase.initializeApp(firebaseConfig, "secondary");
  }
  return secondaryApp.auth();
}

async function computeStats(memberId) {
  const snap = await db
    .collection("orders")
    .where("assignedTo", "==", memberId)
    .where("status", "==", "success")
    .get();
  let totalValue = 0;
  snap.forEach((doc) => (totalValue += doc.data().price || 0));
  return { successClients: snap.size, totalValue };
}

async function loadMembers() {
  const container = document.getElementById("members-container");
  container.innerHTML = "جاري التحميل...";

  try {
    const snap = await db.collection("teamMembers").orderBy("createdAt", "asc").get();
    const members = [];
    for (const doc of snap.docs) {
      const stats = await computeStats(doc.id);
      members.push({ id: doc.id, ...doc.data(), stats });
    }

    container.innerHTML = members
      .map(
        (m) => `
      <div class="div1 d" data-id="${m.id}">
        <div class="member-photo-dyn" style="${m.photoUrl ? `background-image:url(${m.photoUrl})` : ""}"></div>
        <p class="member-name-dyn">${escapeHtml2(m.name)}</p>
        <p class="member-username-dyn">username: ${escapeHtml2(m.username)}</p>
        <div class="stats-row">
          <div class="totalworks">
            <span class="num">${m.stats.successClients}</span>
            <span class="lbl">عميل ناجح</span>
          </div>
          <div class="dmoney">
            <span class="num">${m.stats.totalValue.toLocaleString()}</span>
            <span class="lbl">إجمالي (ج)</span>
          </div>
        </div>
        <p class="p111">رقم الكاش: ${escapeHtml2(m.cashNumber || "-")} </p>
        <div class="member-actions">
          <button class="edit-cash-btn">تعديل الكاش</button>
          ${m.role !== "owner" ? '<button class="danger delete-btn">إلغاء الصلاحية</button>' : ""}
        </div>
      </div>`
      )
      .join("");

    container.querySelectorAll(".div1").forEach((card) => {
      const id = card.dataset.id;

      const editCashBtn = card.querySelector(".edit-cash-btn");
      if (editCashBtn) {
        editCashBtn.addEventListener("click", async () => {
          const newCash = prompt("رقم الكاش الجديد:");
          if (newCash === null) return;
          await db.collection("teamMembers").doc(id).update({ cashNumber: newCash });
          loadMembers();
        });
      }

      const deleteBtn = card.querySelector(".delete-btn");
      if (deleteBtn) {
        deleteBtn.addEventListener("click", async () => {
          if (!confirm("هيتم إلغاء صلاحية دخول العضو ده للوحة التحكم فورًا، متأكد؟")) return;
          const memberSnap = await db.collection("teamMembers").doc(id).get();
          const username = memberSnap.data().username;
          await db.collection("teamMembers").doc(id).delete();
          if (username) await db.collection("teamUsernames").doc(username).delete();
          loadMembers();
        });
      }
    });
  } catch (err) {
    container.innerHTML = `<p style="color:#ff8080">حصل خطأ: ${err.message}</p>`;
  }
}

document.getElementById("add-member-btn").addEventListener("click", async () => {
  const name = document.getElementById("new-name").value.trim();
  const username = document.getElementById("new-username").value.trim().toLowerCase();
  const password = document.getElementById("new-password").value.trim();
  const cashNumber = document.getElementById("new-cash").value.trim();
  const photoUrl = document.getElementById("new-photo").value.trim();
  const errorBox = document.getElementById("add-member-error");
  const btn = document.getElementById("add-member-btn");

  errorBox.textContent = "";

  if (!name || !username || !password) {
    errorBox.textContent = "من فضلك املأ الاسم واليوزر والباسورد";
    return;
  }
  if (password.length < 6) {
    errorBox.textContent = "الباسورد لازم يكون 6 حروف على الأقل";
    return;
  }
  if (!/^[a-z0-9_.]+$/.test(username)) {
    errorBox.textContent = "اليوزر لازم يكون بالإنجليزي الصغير والأرقام بس (من غير مسافات)";
    return;
  }

  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = "جاري الإضافة...";

  try {
    const existing = await db.collection("teamUsernames").doc(username).get();
    if (existing.exists) throw new Error("اليوزر ده مستخدم قبل كده");

    const email = usernameToEmail(username);
    const secondaryAuth = getSecondaryAuth();
    const cred = await secondaryAuth.createUserWithEmailAndPassword(email, password);
    const newUid = cred.user.uid;
    await secondaryAuth.signOut(); // نقفل جلسة العضو الجديد من غير ما نأثر على جلسة الأدمن الحالية

    await db.collection("teamMembers").doc(newUid).set({
      name,
      username,
      role: "member",
      cashNumber,
      photoUrl,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    await db.collection("teamUsernames").doc(username).set({ email, uid: newUid });

    document.getElementById("new-name").value = "";
    document.getElementById("new-username").value = "";
    document.getElementById("new-password").value = "";
    document.getElementById("new-cash").value = "";
    document.getElementById("new-photo").value = "";

    loadMembers();
  } catch (err) {
    errorBox.textContent =
      err.code === "auth/email-already-in-use" ? "اليوزر ده مستخدم قبل كده" : err.message || "حصل خطأ";
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
});
