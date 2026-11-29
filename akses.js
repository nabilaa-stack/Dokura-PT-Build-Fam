const HALAMAN_PIMPINAN = ['beranda.html', 'surat-masuk.html'];

function getUser() {
  const nama = sessionStorage.getItem('dokuraNama');
  const jabatan = sessionStorage.getItem('dokuraJabatan');
  if (!jabatan) return null;           // belum login
  return { nama, jabatan };
}

function isPimpinan(user) {
  return !!user && user.jabatan.trim().toLowerCase() === 'pimpinan';
}

function jagaAkses() {
  const user = getUser();
  if (!user) { location.href = 'index.html'; return; }

  const halaman = location.pathname.split('/').pop() || 'index.html';

  if (isPimpinan(user)) {
    // Pimpinan hanya boleh membuka beranda & surat masuk
    if (!HALAMAN_PIMPINAN.includes(halaman)) {
      location.href = 'beranda.html';
      return;
    }
    document.body.classList.add('role-pimpinan');

    // Sembunyikan menu sidebar selain beranda & surat masuk
    document.querySelectorAll('[data-menu]').forEach(el => {
      if (!['beranda', 'surat-masuk', 'logout'].includes(el.dataset.menu)) {
        el.style.display = 'none';
      }
    });
  } else {
    document.body.classList.add('role-staff');   // tampilan lama, tidak diubah
  }

  // Tampilkan nama & jabatan (kalau ada elemennya)
  const elNama = document.getElementById('namaUser');
  const elJabatan = document.getElementById('jabatanUser');
  if (elNama) elNama.textContent = user.nama;
  if (elJabatan) elJabatan.textContent = user.jabatan;
}

function logout() {
  if (confirm("Apakah Anda yakin ingin keluar dari sistem DOKURA?")) {
    sessionStorage.clear();
    location.href = 'index.html';
  }
}

document.addEventListener('DOMContentLoaded', jagaAkses);

