// =========================================
// DOKURA - BERANDA.JS
// =========================================

// Tahun otomatis pada footer
const elTahun = document.getElementById("tahun");
if (elTahun) elTahun.textContent = new Date().getFullYear();