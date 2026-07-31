// تقنية "Scaling" عشان الموقع يتجاوب مع كل المقاسات
// من غير ما نغير تصميم الـ CSS الأصلي خالص
(function () {
  const BASE_WIDTH = 1600; // العرض اللي التصميم متبني عليه أصلاً

  function scaleSite() {
    const wrapper = document.getElementById("site-wrapper");
    if (!wrapper) return;

    const scale = Math.min(1, window.innerWidth / BASE_WIDTH);

    wrapper.style.transform = `scale(${scale})`;
    wrapper.style.transformOrigin = "top left";
    wrapper.style.width = BASE_WIDTH + "px";

    // نضبط ارتفاع الـ body عشان مايفضلش فراغ فاضي تحت
    document.body.style.height = wrapper.scrollHeight * scale + "px";
    document.body.style.overflowX = "hidden";
  }

  window.addEventListener("load", scaleSite);
  window.addEventListener("resize", scaleSite);
  // بعض الصور بتتحمل متأخر فبتغير ارتفاع الصفحة، فنعيد الحساب كمان بعد ثانية
  window.addEventListener("load", () => setTimeout(scaleSite, 800));
})();
