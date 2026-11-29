(function () {
  "use strict";

  const tombol = document.getElementById("navToggle");
  const menu = document.getElementById("menuUtama");
  if (!tombol || !menu) return;

  function atur(buka) {
    menu.classList.toggle("open", buka);
    tombol.setAttribute("aria-expanded", String(buka));
    tombol.setAttribute("aria-label", buka ? "Tutup menu" : "Buka menu");
  }

  tombol.addEventListener("click", () => {
    atur(!menu.classList.contains("open"));
  });

  // Tutup saat salah satu menu diklik
  menu.addEventListener("click", e => {
    if (e.target.closest("a")) atur(false);
  });

  // Tutup saat klik di luar menu
  document.addEventListener("click", e => {
    if (!menu.contains(e.target) && !tombol.contains(e.target)) atur(false);
  });

  // Tutup dengan tombol Escape
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") atur(false);
  });

  // Reset saat layar kembali lebar
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) atur(false);
  });
})();