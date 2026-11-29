       "use strict";

    function getUser() {
      const nama = sessionStorage.getItem("dokuraNama");
      const jabatan = sessionStorage.getItem("dokuraJabatan");
      if (!jabatan) return null;
      return { nama, jabatan };
    }

    function adalahPimpinan() {
      if (typeof isPimpinan === "function") {
        return isPimpinan(getUser());
      }
      const user = getUser();
      return !!user && (user.jabatan || "").trim().toLowerCase() === "pimpinan";
    }

    function penggunaAktif() {
      return getUser() || { nama: "Staff", jabatan: "Staff" };
    }

    const STORAGE_SURAT = "dokura_surat_masuk_v1";
    const $ = (id) => document.getElementById(id);
    const STATUS_MENUNGGU = "Menunggu disposisi pimpinan";
    const STATUS_TANPA = "Tanpa disposisi";
    const STATUS_ACC = "Disetujui pimpinan";
    // Ganti dengan nomor WA pimpinan, format internasional tanpa + atau 0 di depan
    const NOMOR_WA_PIMPINAN = "6281958375343";

    let filterMenunggu = false;

    let surat = loadData(STORAGE_SURAT, []);
    let pencarian = "";
    let berkasTerpilih = null;
    let nomorProses = 0;

    function loadData(key, fallback) {
      try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
      } catch (error) {
        return fallback;
      }
    }

    function saveData() {
      try {
        localStorage.setItem(STORAGE_SURAT, JSON.stringify(surat));
        return true;
      } catch (error) {
        alert("Penyimpanan browser penuh atau tidak tersedia.");
        return false;
      }
    }

    function escapeHTML(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]);
    }

    function buatId() {
      return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 8);
    }

    function cariSurat(id) {
      return surat.find(item => item.id === id);
    }

    function formatTanggal(value) {
      if (!value) return "-";

      const parts = value.split("-");
      if (parts.length !== 3) return value;

      return new Date(
        Number(parts[0]),
        Number(parts[1]) - 1,
        Number(parts[2])
      ).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    }

    function tanggalHariIni() {
      const sekarang = new Date();
      return [
        sekarang.getFullYear(),
        String(sekarang.getMonth() + 1).padStart(2, "0"),
        String(sekarang.getDate()).padStart(2, "0")
      ].join("-");
    }

        function statusClass(status) {
      if (status === STATUS_ACC || status === "Selesai" || status === "Disetujui pimpinan") {
        return "sm-status sm-status-done";
      }
      if (status === STATUS_TANPA) {
        return "sm-status sm-status-none";
      }
      return "sm-status sm-status-pending";
    }

    function cocokPencarian(item) {
      if (filterMenunggu &&
          (item.statusDisposisi || STATUS_MENUNGGU) !== STATUS_MENUNGGU) {
        return false;
      }

      const kata = pencarian.toLowerCase();

      return [
        item.nomorSurat,
        item.pengirim,
        item.perihal,
        item.isiRingkas,
        item.kodeKlasifikasi
      ].some(nilai =>
        String(nilai || "").toLowerCase().includes(kata)
      );
    }

    /* ---------- NAVIGASI TAB ---------- */
    function bukaTab(nama) {
      document.querySelectorAll(".sm-tab").forEach(button => {
        button.classList.toggle("active", button.dataset.tab === nama);
      });

      document.querySelectorAll(".sm-panel").forEach(panel => {
        panel.classList.toggle("sm-hidden", panel.id !== "panel-" + nama);
      });

      $("searchArea").classList.toggle("sm-hidden", nama !== "agenda");

      if (nama === "agenda") renderAgenda();
      if (nama === "klasifikasi") renderKlasifikasi();
    }

    document.querySelectorAll(".sm-tab").forEach(button => {
      button.addEventListener("click", () => {
        if (button.dataset.tab === "input" && !$("suratId").value) {
          resetForm();
        }
        bukaTab(button.dataset.tab);
      });
    });

    $("btnBatal").addEventListener("click", () => {
      resetForm();
      bukaTab("agenda");
    });

    $("btnKosongkan").addEventListener("click", resetForm);

    $("searchInput").addEventListener("input", event => {
      pencarian = event.target.value.trim();
      renderAgenda();
    });

    /* ---------- TABEL AGENDA ---------- */
    function renderAgenda() {
      const hasil = surat
        .filter(cocokPencarian)
        .slice()
        .sort((a, b) =>
          (Number(a.nomorAgenda) || 0) - (Number(b.nomorAgenda) || 0)
        );

      if (!hasil.length) {
        $("agendaBody").innerHTML = `
          <tr>
            <td colspan="10" class="sm-empty">
              ${pencarian
                ? "Tidak ada surat yang cocok dengan pencarian."
                : "Belum ada surat masuk. Klik tab Input Surat Masuk untuk menambahkan data."}
            </td>
          </tr>`;
        return;
      }

      $("agendaBody").innerHTML = hasil.map(item => {
        const k = cariKlasifikasi(item.kodeArsip || item.kodeKlasifikasi);

        const berkas = (item.adaBerkas || item.adaBerkasAcc)
      ? `<button type="button" class="sm-file-btn"
          data-berkas="${escapeHTML(item.id)}">Buka berkas</button>`
      : escapeHTML(item.fileName || "-");
                  const status = item.statusDisposisi || STATUS_MENUNGGU;
        const pimpinan = adalahPimpinan();

                let statusText = status;
        let badgeClass = statusClass(status);
        if (status === STATUS_ACC || status === "Selesai" || status === "Disetujui pimpinan") {
          statusText = "✓ Disetujui pimpinan";
        } else if (status === STATUS_TANPA) {
          statusText = "Tanpa disposisi";
        } else {
          statusText = "⏳ Belum didisposisi";
        }

        const disposisi = `
          <span class="${badgeClass}">${escapeHTML(statusText)}</span>
          ${item.disposisiOleh ? `
            <div class="sm-dispo-meta" style="margin-top:4px; font-size:11px; color:#756f69;">
              Disetujui oleh: <strong>${escapeHTML(item.disposisiOleh)}</strong>
              ${item.disposisiTanggal ? ` (${escapeHTML(formatTanggal(item.disposisiTanggal))})` : ""}
            </div>` : ""}
          ${item.tujuanDisposisi ? `
            <div style="margin-top:6px;">
              <strong>Tujuan:</strong> ${escapeHTML(item.tujuanDisposisi)}
            </div>` : ""}
          ${item.catatanDisposisi ? `
            <div style="margin-top:4px;">
              <strong>Catatan:</strong> ${escapeHTML(item.catatanDisposisi)}
            </div>` : ""}
        `;

        return `
          <tr>
            <td class="sm-center">${escapeHTML(item.nomorAgenda || "-")}</td>
            <td>${escapeHTML(formatTanggal(item.tanggalTerima))}</td>
            <td>${escapeHTML(formatTanggal(item.tanggalSurat))}</td>
            <td>${escapeHTML(item.nomorSurat || "-")}</td>
            <td>${escapeHTML(item.pengirim)}</td>
            <td>${escapeHTML(item.perihal)}</td>
            <td>${escapeHTML(item.isiRingkas || "-")}</td>
            <td>${k
              ? escapeHTML(k.kode + " · " + k.nama.toUpperCase())
              : escapeHTML(item.kodeKlasifikasi || "-")}</td>
            <td>${berkas}</td>
            <td>
              ${disposisi}
              <div class="sm-actions" style="margin-top:8px;">
                ${pimpinan && status !== STATUS_TANPA && status !== STATUS_ACC ? `
                <button class="sm-btn sm-btn-primary sm-btn-small"
                  type="button" data-acc="${escapeHTML(item.id)}">
                  ACC
                </button>` : ""}

                <button class="sm-btn sm-btn-outline sm-btn-small"
                  type="button" data-detail="${escapeHTML(item.id)}">
                  Detail
                </button>

                ${!pimpinan ? `
                <button class="sm-btn sm-btn-outline sm-btn-small"
                  type="button" data-edit="${escapeHTML(item.id)}">
                  Edit
                </button>
                <button class="sm-btn sm-btn-danger sm-btn-small"
                  type="button" data-delete="${escapeHTML(item.id)}">
                  Hapus
                </button>` : ""}
              </div>
            </td>
          </tr>
        `;
      }).join("");
    }

    /* ---------- FORMULIR ---------- */
    function resetForm() {
      $("suratForm").reset();
      $("suratId").value = "";
      $("formTitle").textContent = "Input Surat Masuk";
      $("fileSaatIni").textContent = "";
      $("tanggalTerima").value = tanggalHariIni();
      $("tanggalSurat").value = tanggalHariIni();
      $("nomorAgenda").value = nextNomorAgenda();

      berkasTerpilih = null;
      nomorProses++;
      $("namaBerkasDipilih").textContent =
        "Klik atau seret berkas surat ke sini";

      setInfo("", "");
      tampilkanNamaKlasifikasi();
    }

    function isiForm(item) {
      $("suratId").value = item.id;

     [
  "tanggalTerima",
  "tanggalSurat",
  "nomorSurat",
  "pengirim",
  "perihal",
  "isiRingkas",
  "kodeKlasifikasi"
].forEach(id => {
        $(id).value = item[id] || "";
      });

      $("nomorAgenda").value = item.nomorAgenda || "";
      $("kodeArsip").value = item.kodeArsip || "";
      $("prioritas").value = item.prioritas || "B";
      $("tanggalPenyelesaian").value = item.tanggalPenyelesaian || "";
      $("tanpaDisposisi").checked = item.statusDisposisi === STATUS_TANPA;
      

      tampilkanNamaKlasifikasi();

      berkasTerpilih = null;
      nomorProses++;
      setInfo("", "");
      $("namaBerkasDipilih").textContent =
        "Klik atau seret berkas surat ke sini";

      $("formTitle").textContent = "Edit Surat Masuk";

      $("fileSaatIni").textContent = item.fileName
        ? "Berkas saat ini: " + item.fileName +
          ". Pilih berkas baru jika ingin menggantinya."
        : "Belum ada berkas terlampir.";
    }

    $("suratForm").addEventListener("submit", async event => {
      event.preventDefault();

      const id = $("suratId").value;
      const lama = id ? cariSurat(id) : null;
      const idBaru = id || buatId();

      let fileName = lama ? (lama.fileName || "") : "";
      let adaBerkas = lama ? !!lama.adaBerkas : false;

      if (berkasTerpilih) {
        try {
          await simpanBerkas(idBaru, berkasTerpilih);
        } catch (error) {
          alert("Berkas gagal disimpan di browser: " + error.message);
          return;
        }

        fileName = berkasTerpilih.name;
        adaBerkas = true;
      }
      let statusBaru = lama?.statusDisposisi || STATUS_MENUNGGU;
      if ($("tanpaDisposisi").checked) {
        statusBaru = STATUS_TANPA;
      } else if (statusBaru === STATUS_TANPA) {
        statusBaru = STATUS_MENUNGGU;
      }
            let tujuanBaru = lama?.tujuanDisposisi || "";
      let catatanBaru = lama?.catatanDisposisi || "";

      if (statusBaru === STATUS_TANPA) {
        tujuanBaru = "";
        catatanBaru = "";
      } else if (statusBaru !== STATUS_ACC) {
        const auto = buatDisposisiOtomatis(
          $("kodeKlasifikasi").value.trim(),
          $("perihal").value.trim()
        );
        tujuanBaru = auto.tujuan;
        catatanBaru = auto.catatan;
      }
      const itemBaru = {
        ...(lama || {}),
        id: idBaru,
        nomorAgenda: Number($("nomorAgenda").value) || nextNomorAgenda(),
        tanggalTerima: $("tanggalTerima").value,
        tanggalSurat: $("tanggalSurat").value,
        nomorSurat: $("nomorSurat").value.trim(),
        kodeKlasifikasi: $("kodeKlasifikasi").value.trim(),
        kodeArsip: $("kodeArsip").value,
        pengirim: $("pengirim").value.trim(),
        perihal: $("perihal").value.trim(),
        isiRingkas: $("isiRingkas").value.trim(),
        prioritas: $("prioritas").value || "B",
        tanggalPenyelesaian: $("tanggalPenyelesaian").value,
        statusDisposisi: statusBaru,
        tujuanDisposisi: tujuanBaru,
        catatanDisposisi: catatanBaru,
        fileName: fileName,
        adaBerkas: adaBerkas
      };

      const sebelumnya = surat.map(item => ({ ...item }));

      if (id) {
        surat = surat.map(item => item.id === id ? itemBaru : item);
      } else {
        surat.push(itemBaru);
      }

      if (!saveData()) {
        surat = sebelumnya;
        return;
      }

            resetForm();
      renderSemua();
      bukaTab("agenda");

      alert(id
        ? "Perubahan surat berhasil disimpan."
        : "Surat masuk berhasil ditambahkan.");

      // Surat baru yang perlu disposisi: tawarkan notifikasi WA
      if (!id && statusBaru === STATUS_MENUNGGU) {
        tawarkanNotifWA(itemBaru);
      }
    });

    /* ---------- DETAIL SURAT ---------- */
        function tampilkanDetail(item) {
      const prioritas = item.prioritas || "B";
      const namaPrioritas =
        { P: "Penting", B: "Biasa", R: "Rahasia" }[prioritas] || "Biasa";

      // Kotak yang dipilih berisi tanda centang
      const kotak = ["P", "B", "R"].map(kode =>
        `<span class="dp-box">${prioritas === kode ? "&#10003;" : kode}</span>`
      ).join("");

      const status = item.statusDisposisi || STATUS_MENUNGGU;
      let teksStatus;

      if (status === STATUS_ACC || status === "Selesai") {
        teksStatus = "✓ Disetujui pimpinan";
      } else if (status === STATUS_TANPA) {
        teksStatus = "Tanpa disposisi";
      } else {
        teksStatus = adalahPimpinan()
          ? "⏳ Menunggu ACC Anda"
          : "⏳ Menunggu persetujuan pimpinan";
      }

      const oleh = item.disposisiOleh
        ? "Disetujui oleh: <strong>" + escapeHTML(item.disposisiOleh) +
          "</strong>" +
          (item.disposisiTanggal
            ? " (" + escapeHTML(formatTanggal(item.disposisiTanggal)) + ")"
            : "")
        : "";

      const tujuan = String(item.tujuanDisposisi || "")
        .split(/\n|;/)
        .map(t => t.trim())
        .filter(Boolean);

      const daftarTujuan = tujuan.length
        ? "<ol>" + tujuan.map(t => "<li>" + escapeHTML(t) + "</li>").join("") + "</ol>"
        : "<div>-</div>";

      const tanggalSelesai = item.tanggalPenyelesaian
        ? formatTanggal(item.tanggalPenyelesaian)
        : "-";
            // Kolom tanda tangan pimpinan
      const sudahAcc = status === STATUS_ACC || status === "Selesai";
      let ttd;

            if (sudahAcc) {
        const gambarTtd = item.ttdJenis === "gambar" && item.ttdGambar
          ? `<img class="dp-sign-draw" src="${escapeHTML(item.ttdGambar)}"
               alt="Tanda tangan pimpinan">`
          : `<img class="dp-sign-img" src="images/barcodepimpinan.png"
               alt="Tanda tangan digital pimpinan"
               onerror="this.style.display='none'">`;

        ttd = `
          ${gambarTtd}
          <div class="dp-sign-note">&#10003; Disetujui secara digital</div>
          <div class="dp-sign-name">${escapeHTML(item.disposisiOleh || "Pimpinan")}</div>
          <div class="dp-sign-date">${escapeHTML(
            item.disposisiTanggal ? formatTanggal(item.disposisiTanggal) : ""
          )}</div>`;
      } else {
        ttd = `
          <div class="dp-sign-space"></div>
          <div class="dp-sign-name">( ...................... )</div>`;
      }

      $("detailContent").innerHTML = `
        <div class="dp-status">
          <span class="${statusClass(status)}">${escapeHTML(teksStatus)}</span>
          <span>${oleh}</span>
        </div>

        <div class="dp-sheet">
          <div class="dp-title">LEMBAR DISPOSISI</div>

          <div class="dp-prio-row">
            <div class="dp-prio" role="img"
              aria-label="Prioritas: ${namaPrioritas}">${kotak}</div>
          </div>

          <div class="dp-cols">
            <div class="dp-cell">
              <strong>Perihal:</strong><br>${escapeHTML(item.perihal || "-")}
            </div>
            <div class="dp-cell">
              <strong>Tanggal Penyelesaian:</strong><br>${escapeHTML(tanggalSelesai)}
            </div>
          </div>

          <div class="dp-data">
            <div class="dp-line">
              <span>Tanggal Surat</span><span>:</span>
              <span>${escapeHTML(formatTanggal(item.tanggalSurat))}</span>
            </div>
            <div class="dp-line">
              <span>Nomor Surat</span><span>:</span>
              <span>${escapeHTML(item.nomorSurat || "-")}</span>
            </div>
            <div class="dp-line">
              <span>Asal Surat</span><span>:</span>
              <span>${escapeHTML(item.pengirim || "-")}</span>
            </div>
            <div class="dp-line">
              <span>Lampiran</span><span>:</span>
              <span>${escapeHTML(item.fileName || "-")}</span>
            </div>
          </div>

          <div class="dp-block">
            <strong>Instruksi:</strong><br>
            ${escapeHTML(item.catatanDisposisi || "-")}
          </div>

                    <div class="dp-block dp-split">
            <div class="dp-forward">
              Diteruskan:
              ${daftarTujuan}
            </div>
            <div class="dp-sign">
              <div class="dp-sign-title">Pimpinan</div>
              ${ttd}
            </div>
          </div>

          <div class="dp-legend">
            P = Penting, &nbsp; B = Biasa, &nbsp; R = Rahasia
          </div>
        </div>
      `;
      // Panel tanda tangan dan tombol ACC: hanya untuk pimpinan,
      // hanya pada surat yang masih menunggu ACC
      const bisaAcc = adalahPimpinan() && status !== STATUS_TANPA && !sudahAcc;
      $("signPanel").classList.toggle("sm-hidden", !bisaAcc);
      $("btnAccDisposisi").classList.toggle("sm-hidden", !bisaAcc);
      siapkanPanelTtd();

      // Disimpan agar tombol ACC dan Cetak (Tahap 5) tahu surat yang dibuka
      $("detailModal").dataset.id = item.id;

      $("detailModal").classList.remove("sm-hidden");
    }

    function tutupDetail() {
      $("detailModal").classList.add("sm-hidden");
    }

    $("tutupDetail").addEventListener("click", tutupDetail);
    $("btnTutupDetail").addEventListener("click", tutupDetail);

    $("detailModal").addEventListener("click", event => {
      if (event.target === $("detailModal")) tutupDetail();
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") tutupDetail();
    });

    /* ---------- AKSI TABEL: DETAIL, EDIT, HAPUS ---------- */
    $("agendaBody").addEventListener("click", event => {
      const detailButton = event.target.closest("[data-detail]");
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");

      if (detailButton) {
        const item = cariSurat(detailButton.dataset.detail);
        if (item) tampilkanDetail(item);
        return;
      }

      if (editButton) {
        const item = cariSurat(editButton.dataset.edit);
        if (item) {
          isiForm(item);
          bukaTab("input");
        }
        return;
      }

      if (deleteButton) {
        const item = cariSurat(deleteButton.dataset.delete);
        if (!item) return;

        if (!confirm("Hapus surat " + (item.nomorSurat || item.perihal) + "?")) {
          return;
        }

        const sebelumnya = surat;
        surat = surat.filter(data => data.id !== item.id);

        if (!saveData()) {
          surat = sebelumnya;
          return;
        }

        renderSemua();
      }
    });

    /* =========================================================
       KODE KLASIFIKASI
       t: true = kode tambahan di luar daftar awal
    ========================================================= */
    const KLASIFIKASI = [
      { kode: "100", nama: "Bisnis", grup: true },
      { kode: "110", nama: "Perkenalan" },
      { kode: "120", nama: "Permintaan Penawaran" },
      { kode: "130", nama: "Penawaran" },
      { kode: "140", nama: "Pesanan Barang" },
      { kode: "150", nama: "Pengiriman Pesanan" },
      { kode: "150.1", nama: "Surat Penghantar Barang", sub: true },
      { kode: "150.2", nama: "Faktur", sub: true },
      { kode: "150.3", nama: "Daftar Rincian Barang", sub: true },
      { kode: "160", nama: "Tagihan" },
      { kode: "170", nama: "Klaim" },
      { kode: "170.1", nama: "Tanggapan Klaim", sub: true },
      { kode: "180", nama: "Konfirmasi Pembayaran", t: true },
      { kode: "190", nama: "Surat Bisnis Lainnya", t: true },

      { kode: "200", nama: "Kepegawaian", grup: true },
      { kode: "210", nama: "Surat Penerimaan Karyawan" },
      { kode: "220", nama: "Surat Cuti" },
      { kode: "220.1", nama: "Cuti Sakit", sub: true },
      { kode: "220.2", nama: "Cuti Melahirkan", sub: true },
      { kode: "220.3", nama: "Cuti Menikah", sub: true },
      { kode: "230", nama: "Surat Keputusan" },
      { kode: "240", nama: "Surat Perjanjian Kerja" },
      { kode: "250", nama: "Surat Penetapan" },
      { kode: "260", nama: "Surat Perintah Tugas" },
      { kode: "270", nama: "Surat Undangan Rapat" },
      { kode: "280", nama: "Surat Penghantar" },
      { kode: "290", nama: "Surat Panggilan Wawancara" },

      { kode: "300", nama: "Keuangan", grup: true },
      { kode: "310", nama: "Anggaran / RAB", t: true },
      { kode: "320", nama: "Pembayaran Gaji dan Tunjangan", t: true },
      { kode: "330", nama: "Penerimaan / Pemasukan", t: true },
      { kode: "340", nama: "Biaya Operasional", t: true },
      { kode: "350", nama: "Pajak", t: true },
      { kode: "360", nama: "Laporan Keuangan", t: true },
      { kode: "370", nama: "Pinjaman / Kredit Bank", t: true },
      { kode: "380", nama: "Asuransi", t: true }
    ];

    // Dipakai bila nomor surat tidak memuat kode klasifikasi.
    // Urutan penting: yang lebih spesifik di atas.
    const KATA_KUNCI = [
      ["cuti sakit", "220.1"], ["cuti melahirkan", "220.2"],
      ["cuti menikah", "220.3"], ["cuti", "220"],
      ["permintaan penawaran", "120"], ["penawaran", "130"],
      ["perkenalan", "110"], ["pesanan", "140"],
      ["penghantar barang", "150.1"], ["pengantar barang", "150.1"],
      ["faktur", "150.2"], ["rincian barang", "150.3"],
      ["pengiriman", "150"], ["tagihan", "160"], ["invoice", "160"],
      ["tanggapan klaim", "170.1"], ["klaim", "170"],
      ["konfirmasi pembayaran", "180"],
      ["penerimaan karyawan", "210"], ["keputusan", "230"],
      ["perjanjian kerja", "240"], ["penetapan", "250"],
      ["perintah tugas", "260"], ["undangan", "270"],
      ["panggilan wawancara", "290"], ["penghantar", "280"],
      ["pengantar", "280"], ["anggaran", "310"], ["gaji", "320"],
      ["pajak", "350"], ["laporan keuangan", "360"],
      ["pinjaman", "370"], ["kredit", "370"], ["asuransi", "380"]
    ];

    function cariKlasifikasi(kode) {
      const cari = String(kode || "").trim();
      if (!cari) return null;
      return KLASIFIKASI.find(k => !k.grup && k.kode === cari) || null;
    }

    function siapkanKlasifikasi() {
      $("kodeArsip").innerHTML =
        '<option value="">Pilih kode arsip</option>' +
        KLASIFIKASI.filter(k => !k.grup).map(k =>
          `<option value="${k.kode}">${escapeHTML(k.nama.toUpperCase())}</option>`
        ).join("");
    }

       let kataCariKode = "";

    function renderKlasifikasi() {
      const kata = kataCariKode.toLowerCase();
      let html = "";
      let grup = null;
      let grupSudahTampil = false;

      const barisGrup = g => `
        <tr class="sm-group-row">
          <td>${escapeHTML(g.kode)}</td>
          <td>${escapeHTML(g.nama.toUpperCase())}</td>
        </tr>`;

      KLASIFIKASI.forEach(k => {
        if (k.grup) {
          grup = k;
          grupSudahTampil = false;

          if (!kata) {
            html += barisGrup(k);
            grupSudahTampil = true;
          }
          return;
        }

        const cocok = !kata ||
          k.kode.toLowerCase().includes(kata) ||
          k.nama.toLowerCase().includes(kata) ||
          (grup && grup.nama.toLowerCase().includes(kata));

        if (!cocok) return;

        // Saat mencari, tampilkan judul kelompok sekali di atas hasilnya
        if (!grupSudahTampil && grup) {
          html += barisGrup(grup);
          grupSudahTampil = true;
        }

        html += `
          <tr class="${k.sub ? "sm-sub" : ""}">
            <td>${escapeHTML(k.kode)}</td>
            <td>${escapeHTML(k.nama)}</td>
          </tr>`;
      });

      $("klasifikasiBody").innerHTML = html ||
        `<tr><td colspan="2" class="sm-empty">
           Kode klasifikasi tidak ditemukan.
         </td></tr>`;
    }

    $("cariKodeInput").addEventListener("input", event => {
      kataCariKode = event.target.value.trim();
      renderKlasifikasi();
    });

    function tampilkanNamaKlasifikasi() {
      const kode = $("kodeKlasifikasi").value.trim();
      const k = cariKlasifikasi(kode);

      $("namaKlasifikasi").textContent = !kode
        ? "Terisi otomatis dari nomor surat. Ubah bila kurang tepat."
        : k
          ? "Nama klasifikasi: " + k.nama.toUpperCase() +
            " · terisi otomatis dari nomor surat. Ubah bila kurang tepat."
          : "Kode tidak ada dalam daftar. Lihat tab Kode Klasifikasi.";
    }

    $("kodeKlasifikasi").addEventListener("input", () => {
      const k = cariKlasifikasi($("kodeKlasifikasi").value);
      $("kodeArsip").value = k ? k.kode : "";
      tampilkanNamaKlasifikasi();
    });

    $("kodeArsip").addEventListener("change", () => {
      if ($("kodeArsip").value) {
        $("kodeKlasifikasi").value = $("kodeArsip").value;
      }
      tampilkanNamaKlasifikasi();
    });
    /* ---------- DISPOSISI OTOMATIS ---------- */
    // SESUAIKAN nama bagian dengan struktur perusahaan kamu
    const TUJUAN_PER_KELOMPOK = {
      "1": "Bagian Operasional & Pemasaran",
      "2": "Bagian HRD / Kepegawaian",
      "3": "Bagian Keuangan"
    };

    const CATATAN_PER_KODE = {
      "110": "Untuk diketahui dan diarsipkan.",
      "120": "Mohon disiapkan penawaran.",
      "130": "Mohon dipelajari dan dibuat tanggapan.",
      "140": "Mohon diproses pesanan.",
      "160": "Mohon diperiksa dan diproses pembayaran.",
      "220": "Mohon diproses sesuai aturan cuti.",
      "270": "Mohon dijadwalkan dan dihadiri."
    };

    function buatDisposisiOtomatis(kode, perihal) {
      const k = String(kode || "");
      const dasar = k.split(".")[0];
      return {
        tujuan: TUJUAN_PER_KELOMPOK[k.charAt(0)] || "Sekretaris",
        catatan: CATATAN_PER_KODE[dasar] ||
          "Mohon ditindaklanjuti sesuai perihal: " + (perihal || "-") + "."
      };
    }

    /* ---------- NOMOR AGENDA OTOMATIS ---------- */
    function nextNomorAgenda() {
      return surat.reduce(
        (max, s) => Math.max(max, Number(s.nomorAgenda) || 0), 0
      ) + 1;
    }

    // Beri nomor agenda pada data lama yang belum punya
    function migrasiData() {
      const belum = surat.filter(s => !s.nomorAgenda);
      if (!belum.length) return;

      let no = surat.reduce(
        (max, s) => Math.max(max, Number(s.nomorAgenda) || 0), 0
      );

      belum
        .sort((a, b) =>
          (a.tanggalTerima || "").localeCompare(b.tanggalTerima || ""))
        .forEach(s => { s.nomorAgenda = ++no; });

      saveData();
    }

    /* ---------- PENYIMPANAN BERKAS (IndexedDB, hingga 10 MB) ---------- */
    const DB_NAMA = "dokura_berkas_v1";
    const DB_STORE = "berkas";
    const BATAS_BERKAS = 10 * 1024 * 1024;
    let dbPromise = null;

    function bukaDB() {
      if (dbPromise) return dbPromise;

      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAMA, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { dbPromise = null; reject(req.error); };
      });

      return dbPromise;
    }

    async function simpanBerkas(id, file) {
      const db = await bukaDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(file, id);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    }

    async function ambilBerkas(id) {
      const db = await bukaDB();
      return new Promise((resolve, reject) => {
        const req = db.transaction(DB_STORE, "readonly")
          .objectStore(DB_STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    }

    // Hapus berkas milik surat yang sudah dihapus
    async function bersihkanBerkasYatim() {
      try {
        const db = await bukaDB();
        const store = db.transaction(DB_STORE, "readwrite")
          .objectStore(DB_STORE);
        const req = store.getAllKeys();

        req.onsuccess = () => {
          req.result.forEach(key => {
            if (!surat.some(s => s.id === key)) store.delete(key);
          });
        };
      } catch (error) { /* abaikan */ }
    }

    // Tombol "Buka berkas" di tabel
    $("agendaBody").addEventListener("click", async event => {
      const tombol = event.target.closest("[data-berkas]");
      if (!tombol) return;

      const jendela = window.open("", "_blank");

      try {
        const berkas = await ambilBerkas(tombol.dataset.berkas);

        if (!berkas) {
          if (jendela) jendela.close();
          alert("Berkas tidak ditemukan di browser ini.");
          return;
        }

        const url = URL.createObjectURL(berkas);

        if (jendela) {
          jendela.location.href = url;
        } else {
          const link = document.createElement("a");
          link.href = url;
          link.download = berkas.name || "berkas-surat";
          document.body.appendChild(link);
          link.click();
          link.remove();
        }

        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (error) {
        if (jendela) jendela.close();
        alert("Berkas gagal dibuka.");
      }
    });

    /* ---------- MEMBACA ISI BERKAS ---------- */
    const LIB = {
      pdf: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
      pdfWorker: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
      ocr: "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"
    };

    const pustakaDimuat = {};

    function muatScript(src) {
      if (pustakaDimuat[src]) return pustakaDimuat[src];

      pustakaDimuat[src] = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = resolve;
        s.onerror = () => {
          delete pustakaDimuat[src];
          reject(new Error("pustaka pembaca berkas gagal dimuat, periksa koneksi internet"));
        };
        document.head.appendChild(s);
      });

      return pustakaDimuat[src];
    }

    // Susun teks PDF per baris sesuai posisi di halaman
    function gabungBaris(items) {
      const baris = [];

      items.forEach(it => {
        if (!it.str || !it.str.trim()) return;

        const x = it.transform[4];
        const y = it.transform[5];
        let b = baris.find(r => Math.abs(r.y - y) < 3);

        if (!b) {
          b = { y: y, bagian: [] };
          baris.push(b);
        }

        b.bagian.push({ x: x, w: it.width || 0, s: it.str });
      });

      baris.sort((a, b) => b.y - a.y);

      return baris.map(b => {
        b.bagian.sort((p, q) => p.x - q.x);

        let teks = "";
        let akhir = null;

        b.bagian.forEach(p => {
          if (teks && akhir !== null && p.x - akhir > 1 &&
              !teks.endsWith(" ") && !p.s.startsWith(" ")) {
            teks += " ";
          }
          teks += p.s;
          akhir = p.x + p.w;
        });

        return teks.replace(/\s+/g, " ").trim();
      }).join("\n");
    }

    async function ocrGambar(sumber, ubahStatus) {
      if (!window.Tesseract) await muatScript(LIB.ocr);

      const hasil = await Tesseract.recognize(sumber, "ind", {
        logger: m => {
          if (m.status === "recognizing text") {
            ubahStatus("Membaca teks surat dengan OCR... " +
              Math.round(m.progress * 100) + "%");
          } else {
            ubahStatus("Menyiapkan OCR (pertama kali agak lama)...");
          }
        }
      });

      return hasil.data.text;
    }

    async function ekstrakPDF(file, ubahStatus) {
      if (!window.pdfjsLib) await muatScript(LIB.pdf);
      pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfWorker;

      const data = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: data }).promise;
      const jumlah = Math.min(pdf.numPages, 2);

      let teks = "";

      for (let i = 1; i <= jumlah; i++) {
        const halaman = await pdf.getPage(i);
        const isi = await halaman.getTextContent();
        teks += gabungBaris(isi.items) + "\n";
      }

      // Tidak ada teks = PDF hasil pindaian, gunakan OCR halaman pertama
      if (teks.replace(/\s/g, "").length < 40) {
        ubahStatus("Surat berupa hasil pindaian, membaca dengan OCR...");

        const halaman = await pdf.getPage(1);
        const viewport = halaman.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await halaman.render({
          canvasContext: canvas.getContext("2d"),
          viewport: viewport
        }).promise;

        teks = await ocrGambar(canvas, ubahStatus);
      }

      return teks;
    }

    /* ---------- MENGANALISIS ISI SURAT ---------- */
    const BULAN = {
      jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7,
      agu: 8, agt: 8, sep: 9, okt: 10, nov: 11, nop: 11, des: 12
    };

    function buatTanggalISO(tahun, bulan, hari) {
      const t = Number(tahun), b = Number(bulan), h = Number(hari);
      if (!t || b < 1 || b > 12 || h < 1 || h > 31) return "";
      return t + "-" + String(b).padStart(2, "0") + "-" +
        String(h).padStart(2, "0");
    }

    function ambilTanggal(teks) {
      const pola = /\b(\d{1,2})\s+([A-Za-z]{3,10})\.?\s+(\d{4})\b/g;
      let m;

      while ((m = pola.exec(teks)) !== null) {
        const bulan = BULAN[m[2].slice(0, 3).toLowerCase()];
        const hasil = bulan ? buatTanggalISO(m[3], bulan, m[1]) : "";
        if (hasil) return hasil;
      }

      const n = teks.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/);
      return n ? buatTanggalISO(n[3], n[2], n[1]) : "";
    }

    function ambilNomor(teks) {
      const berlabel = teks.match(
        /\b(?:nom[oe]r|no)\b\.?\s*[:：]?\s*([A-Za-z0-9.\-]+(?:\s*\/\s*[A-Za-z0-9.\-]+)+)/i
      );

      const tanpaLabel = teks.match(
        /\b\d{1,4}\s*\/\s*[A-Za-z0-9.\-]+(?:\s*\/\s*[A-Za-z0-9.\-]+){2,}/
      );

      const hasil = berlabel ? berlabel[1] : tanpaLabel ? tanpaLabel[0] : "";
      return hasil.replace(/\s*\/\s*/g, "/").replace(/[.\-]+$/, "").trim();
    }

    function ambilPerihal(baris) {
      for (let i = 0; i < Math.min(baris.length, 30); i++) {
        const m = baris[i].match(/^(?:perihal|hal)\b\s*[:：\-–]?\s*(.*)$/i);
        if (!m) continue;

        let nilai = m[1].trim();
        let indeks = i;

        if (!nilai && baris[i + 1]) {
          nilai = baris[i + 1].trim();
          indeks = i + 1;
        }

        nilai = nilai.replace(/^[:：\-–\s]+/, "");
        if (nilai) return { nilai: nilai, indeks: indeks };
      }

      return { nilai: "", indeks: -1 };
    }

    function ambilPengirim(baris, idxYth) {
      // 1. Ada tulisan "Dari : ..."
      for (const b of baris.slice(0, 30)) {
        const m = b.match(/^dari\b\s*[:：]\s*(.+)$/i);
        if (m) return m[1].trim();
      }

      // 2. Kop surat (nama perusahaan/instansi di bagian atas)
      const batas = Math.min(idxYth > 0 ? idxYth : baris.length, 12);

      const polaLembaga = /(^|\s)(PT|CV|UD|PD)[.\s]|\b(Yayasan|Dinas|Kementerian|Universitas|Politeknik|Sekolah|Bank|Koperasi|Group|Grup|Administration|Corporation|Company|Ltd|Inc|Kantor|Badan|Pemerintah|Lembaga|Institut|Akademi)\b/i;

      const bukanKop = /build\s*fam|^(nomor|no\b|lampiran|perihal|hal\b)|\b(jl|jalan|telp|tel|hp|email|e-mail|www|http)\b|@/i;

      for (let i = 0; i < batas; i++) {
        if (baris[i].length <= 90 &&
            polaLembaga.test(baris[i]) &&
            !bukanKop.test(baris[i])) {
          return baris[i];
        }
      }

      // 3. Nama penanda tangan di bawah "Hormat kami"
      const idxTtd = baris.findIndex(b =>
        /hormat\s+(kami|saya)|salam\s+(hormat|hangat)|wassalam/i.test(b)
      );

      if (idxTtd >= 0) {
        for (const b of baris.slice(idxTtd + 1, idxTtd + 7)) {
          const jumlahKata = b.split(" ").length;

          if (/^[A-Za-zÀ-ÿ.,'\- ]{3,50}$/.test(b) &&
              jumlahKata >= 2 && jumlahKata <= 5 &&
              !/^(hormat|salam|dengan|tertanda|ttd)/i.test(b)) {
            return b.replace(/[,.]+$/, "");
          }
        }
      }

      return "";
    }

    function ambilIsiRingkas(baris, idxPerihal, idxYth) {
      let mulai = idxPerihal >= 0
        ? idxPerihal + 1
        : idxYth >= 0 ? idxYth + 3 : 0;

      for (let i = 0; i < Math.min(baris.length, 35); i++) {
        if (/^(di\s+)?tempat\.?$/i.test(baris[i])) {
          mulai = Math.max(mulai, i + 1);
        } else if (/^dengan\s+hormat/i.test(baris[i])) {
          mulai = Math.max(mulai, i);
        }
      }

      let akhir = baris.length;

      for (let i = mulai; i < baris.length; i++) {
        if (/^(demikian|atas\s+(perhatian|kerja\s*sama|kesediaan)|terima\s+kasih|hormat\s+(kami|saya)|salam\s+(hormat|hangat)|wassalam)/i.test(baris[i])) {
          akhir = i;
          break;
        }
      }

      if (akhir - mulai > 12) akhir = mulai + 12;

      let teks = baris.slice(mulai, akhir).join(" ")
        .replace(/^dengan\s+hormat[,.\s]*/i, "")
        .replace(/\s+/g, " ")
        .trim();

      if (teks.length > 300) {
        const potong = teks.slice(0, 300);
        const titik = potong.lastIndexOf(".");
        teks = titik > 120 ? potong.slice(0, titik + 1) : potong.trim() + "...";
      }

      return teks;
    }

    function tebakKlasifikasi(nomorSurat, perihal) {
      const bagian = String(nomorSurat || "").split("/");

      for (let i = 1; i < bagian.length; i++) {
        const b = bagian[i].trim();
        if (/^\d{3}(\.\d+)?$/.test(b) && cariKlasifikasi(b)) return b;
      }

      const p = String(perihal || "").toLowerCase();
      const cocok = KATA_KUNCI.find(([kata]) => p.includes(kata));
      return cocok ? cocok[1] : "";
    }

    function analisisSurat(teks) {
      const baris = teks.split(/\r?\n/)
        .map(b => b.replace(/\s+/g, " ").trim())
        .filter(Boolean);

      const idxYth = baris.findIndex(b =>
        /^(yth|yang\s+terhormat|kepada)\b/i.test(b)
      );

      const kepala = baris.slice(0, 30).join("\n");
      const wilayahTanggal = (idxYth > 0
        ? baris.slice(0, idxYth)
        : baris.slice(0, 15)).join("\n");

      const nomorSurat = ambilNomor(kepala);
      const tanggalSurat = ambilTanggal(wilayahTanggal) || ambilTanggal(kepala);
      const perihal = ambilPerihal(baris);

      return {
        nomorSurat: nomorSurat,
        tanggalSurat: tanggalSurat,
        perihal: perihal.nilai,
        pengirim: ambilPengirim(baris, idxYth),
        isiRingkas: ambilIsiRingkas(baris, perihal.indeks, idxYth),
        kodeKlasifikasi: tebakKlasifikasi(nomorSurat, perihal.nilai)
      };
    }

    /* ---------- MENGISI FORM DARI HASIL BACAAN ---------- */
    function setInfo(teks, jenis) {
      const el = $("autofillInfo");
      el.textContent = teks;
      el.className = "sm-info" + (jenis ? " " + jenis : "");
      el.classList.toggle("sm-hidden", !teks);
    }

    function terapkanHasil(hasil) {
      const terisi = [];
      const kosong = [];

      [
        ["tanggalSurat", "Tanggal surat"],
        ["nomorSurat", "Nomor surat"],
        ["pengirim", "Dari"],
        ["perihal", "Perihal"],
        ["isiRingkas", "Isi ringkas"]
      ].forEach(([id, label]) => {
        if (hasil[id]) {
          $(id).value = hasil[id];
          terisi.push(label);
        } else {
          kosong.push(label);
        }
      });

      if (hasil.kodeKlasifikasi) {
        $("kodeKlasifikasi").value = hasil.kodeKlasifikasi;
        $("kodeArsip").value = hasil.kodeKlasifikasi;
        terisi.push("Kode klasifikasi, Kode arsip");
      } else {
        kosong.push("Kode klasifikasi, Kode arsip");
      }

      tampilkanNamaKlasifikasi();

      if (!terisi.length) {
        setInfo("Berkas terlampir, tetapi isi surat tidak dikenali. Isi kolom secara manual.", "warn");
        return;
      }

      setInfo(
        "Terisi otomatis dari isi surat: " + terisi.join(", ") +
        ". Periksa kembali sebelum disimpan" +
        (kosong.length
          ? ", dan lengkapi kolom yang belum terisi (" + kosong.join("; ") + ")."
          : "."),
        kosong.length ? "warn" : "ok"
      );
    }

    /* ---------- UPLOAD BERKAS ---------- */
    async function prosesBerkas(file) {
      const nama = file.name.toLowerCase();

      if (!/\.(pdf|png|jpe?g)$/.test(nama)) {
        alert("Format berkas harus PDF, JPG, atau PNG.");
        $("fileSurat").value = "";
        return;
      }

      if (file.size > BATAS_BERKAS) {
        alert("Ukuran berkas maksimal 10 MB.");
        $("fileSurat").value = "";
        return;
      }

      berkasTerpilih = file;
      $("namaBerkasDipilih").textContent = file.name;

      const ke = ++nomorProses;
      const ubah = teks => { if (ke === nomorProses) setInfo(teks, "loading"); };

      setInfo("Membaca isi surat...", "loading");

      try {
        const teks = /\.pdf$/.test(nama)
          ? await ekstrakPDF(file, ubah)
          : await ocrGambar(file, ubah);

        if (ke !== nomorProses) return;

        if (!teks || teks.replace(/\s/g, "").length < 10) {
          setInfo("Berkas terlampir, tetapi isi surat tidak dapat dibaca. Isi kolom secara manual.", "warn");
          return;
        }

        terapkanHasil(analisisSurat(teks));
      } catch (error) {
        if (ke !== nomorProses) return;
        console.error(error);
        setInfo("Berkas terlampir, tetapi isi surat tidak dapat dibaca otomatis (" +
          error.message + "). Isi kolom secara manual.", "warn");
      }
    }

    $("fileSurat").addEventListener("change", event => {
      const file = event.target.files[0];
      if (file) prosesBerkas(file);
    });

    const zonaUnggah = $("dropzone");

    ["dragenter", "dragover"].forEach(nama => {
      zonaUnggah.addEventListener(nama, event => {
        event.preventDefault();
        zonaUnggah.classList.add("drag");
      });
    });

    ["dragleave", "drop"].forEach(nama => {
      zonaUnggah.addEventListener(nama, event => {
        event.preventDefault();
        zonaUnggah.classList.remove("drag");
      });
    });

    zonaUnggah.addEventListener("drop", event => {
      const file = event.dataTransfer.files[0];
      if (!file) return;

      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        $("fileSurat").files = dt.files;
      } catch (error) { /* tidak masalah */ }

      prosesBerkas(file);
    });

    /* BAHASA */
    
/* BAHASA INDONESIA DAN INGGRIS */
let bahasaAktif = "id";

const kamusBahasa = {
  "Beranda": "Home",
  "Surat Masuk": "Incoming Mail",
  "Surat Keluar": "Outgoing Mail",
  "Pengguna": "Users",
    "Keluar": "Logout",
    "Logout": "Logout",

  "Administrasi Perusahaan": "Company Administration",
  "Pengelolaan Surat Masuk": "Incoming Mail Management",
  "Kelola pencatatan, arsip, disposisi, dan rekap surat masuk PT. Build Fam.":
    "Manage incoming mail records, archives, dispositions, and reports for PT. Build Fam.",
  "Kelola pencatatan, arsip, disposisi, dan rekap surat masuk":
    "Manage incoming mail records, archives, dispositions, and reports",

  "Buku Agenda": "Mail Register",
  "Input Surat Masuk": "Add Incoming Mail",
  "Disposisi": "Disposition",
  "Rekap": "Reports",
  "Buku Agenda Surat Masuk": "Incoming Mail Register",
  "Klik baris surat untuk melihat detail. Gunakan tombol aksi untuk mengedit atau menghapus data.":
    "Click a mail row to view details. Use the action buttons to edit or delete records.",
  "+ Input surat masuk": "+ Add Incoming Mail",
  "Data disimpan pada browser yang sedang digunakan. Ekspor rekap tersedia pada menu Rekap.":
    "Data is saved in the current browser. Export reports from the Reports menu.",

  "NO. URUT": "NO.",
  "TANGGAL TERIMA": "DATE RECEIVED",
  "TANGGAL SURAT": "LETTER DATE",
  "NOMOR SURAT": "LETTER NUMBER",
  "DARI / PENGIRIM": "SENDER",
  "PERIHAL": "SUBJECT",
  "ISI RINGKAS": "SUMMARY",
  "BERKAS": "ATTACHMENT",
  "STATUS": "STATUS",
  "AKSI": "ACTIONS",

  "Input surat masuk": "Add Incoming Mail",
  "Cari nomor surat, pengirim, perihal, atau isi ringkas...":
    "Search letter number, sender, subject, or summary...",
  "Cari surat masuk": "Search incoming mail",
  "Tanggal Terima *": "Date Received *",
  "Tanggal Surat *": "Letter Date *",
  "Nomor Surat *": "Letter Number *",
  "Dari / Pengirim *": "From / Sender *",
  "Perihal *": "Subject *",
  "Isi Ringkas *": "Summary *",
  "Status Disposisi": "Disposition Status",
  "Belum diproses": "Not Processed",
  "Sedang diproses": "In Progress",
  "Selesai": "Completed",
  "Berkas Surat": "Mail Attachment",
  "Maksimal 1 MB per berkas.": "Maximum 1 MB per file.",
  "Tujuan Disposisi": "Disposition Recipient",
  "Catatan / Instruksi Disposisi": "Disposition Notes / Instructions",
  "Batal": "Cancel",
  "Simpan surat": "Save Mail",
  "Simpan disposisi": "Save Disposition",
  "Simpan": "Save",
  "Ekspor CSV": "Export CSV",
  "Detail": "Details",
  "Edit": "Edit",
  "Hapus": "Delete",
  "Buka berkas": "Open Attachment",
  "Tutup": "Close",

  "Disposisi Surat": "Mail Disposition",
  "Pantau dan perbarui status tindak lanjut setiap surat masuk.":
    "Track and update the follow-up status of each incoming letter.",
  "Pilih Surat Masuk": "Select Incoming Mail",
  "Pilih surat": "Select a letter",
  "Catatan / Instruksi": "Notes / Instructions",
  "Catatan tindak lanjut surat...": "Mail follow-up notes...",
  "Belum ada surat masuk.": "No incoming mail yet.",
  "Belum ditentukan": "Not specified",
  "Kelola disposisi": "Manage Disposition",

  "Rekap Surat Masuk": "Incoming Mail Report",
  "Ringkasan surat masuk berdasarkan bulan dan status disposisi.":
    "Incoming mail summary by month and disposition status.",
  "Total surat masuk": "Total Incoming Mail",
  "Belum selesai": "Not Completed",
  "Disposisi selesai": "Completed Dispositions",
  "BULAN": "MONTH",
  "JUMLAH SURAT": "NUMBER OF LETTERS",
  "BELUM DIPROSES": "NOT PROCESSED",
  "SEDANG DIPROSES": "IN PROGRESS",
  "SELESAI": "COMPLETED",
  "Tanpa tanggal": "No Date",
  "Belum ada data rekap.": "No report data available.",

  "Detail Surat Masuk": "Incoming Mail Details",
  "Tanggal terima": "Date Received",
  "Tanggal surat": "Letter Date",
  "Nomor surat": "Letter Number",
  "Pengirim": "Sender",
  "Perihal": "Subject",
  "Isi ringkas": "Summary",
  "Status disposisi": "Disposition Status",
  "Tujuan disposisi": "Disposition Recipient",
  "Catatan disposisi": "Disposition Notes",
  "Berkas": "Attachment",
  "Tidak ada berkas": "No attachment",

  "Kontak Perusahaan": "Company Contact",
  "Nomor HP:": "Phone:",
  "Email:": "Email:",
  "Profil Perusahaan PT. Build Fam": "PT. Build Fam Company Profile",
  "Makassar, Sulawesi Selatan": "Makassar, South Sulawesi",
  "Seluruh hak cipta dilindungi.": "All rights reserved.",

  "Tidak ada surat yang cocok dengan pencarian.":
    "No letters match your search.",
  "Belum ada surat masuk. Klik Input surat masuk untuk menambahkan data.":
    "No incoming mail yet. Click Add Incoming Mail to add a record.",
  "Perubahan surat berhasil disimpan.": "Mail changes saved successfully.",
  "Surat masuk berhasil ditambahkan.": "Incoming mail added successfully.",
  "Pilih surat terlebih dahulu.": "Please select a letter first.",
  "Disposisi berhasil disimpan.": "Disposition saved successfully.",
  "Ukuran berkas maksimal 1 MB.": "Maximum file size is 1 MB.",
  "Berkas gagal dibaca.": "Unable to read the file.",
  "Penyimpanan browser penuh atau tidak tersedia. Coba hapus beberapa berkas atau gunakan file yang lebih kecil.":
    "Browser storage is full or unavailable. Delete some attachments or use smaller files.",
  "Edit Surat Masuk": "Edit Incoming Mail"  
};
function terjemahkanTeksTambahan() {
    const terjemahan = {
        "Klik baris surat untuk melihat detail. Gunakan tombol aksi untuk mengedit atau menghapus data.":
            "Click a mail row to view details. Use the action buttons to edit or delete records.",

        "Data disimpan pada browser yang sedang digunakan. Ekspor rekap tersedia pada menu Rekap.":
            "Data is saved in the current browser. Export reports from the Reports menu."
    };
    if (bahasaAktif !== "en") return;

    document.querySelectorAll("body *").forEach(function (elemen) {
        if (elemen.children.length !== 0) return;

        const teks = elemen.textContent.trim();

        if (terjemahan[teks]) {
            elemen.textContent = terjemahan[teks];
        }
    });
}

function terjemahkan(teks) {
  const asli = teks.trim();
  return kamusBahasa[asli] || teks;
}

function terapkanBahasa() {
  // Terjemahkan teks pada halaman tanpa mengubah isi data surat.
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT
  );

  const daftarNode = [];
  while (walker.nextNode()) {
    daftarNode.push(walker.currentNode);
  }

  daftarNode.forEach(node => {
    // Simpan teks asli supaya bisa kembali ke bahasa Indonesia.
    if (!node.__teksAsli) {
      node.__teksAsli = node.nodeValue;
    }

    const teksAsli = node.__teksAsli;
    node.nodeValue = bahasaAktif === "en"
      ? terjemahkan(teksAsli)
      : teksAsli;
  });

  // Terjemahkan placeholder dan label aksesibilitas.
  document.querySelectorAll(
    "input[placeholder], textarea[placeholder], input[aria-label]"
  ).forEach(el => {
    ["placeholder", "aria-label"].forEach(attr => {
      if (!el.hasAttribute(attr)) return;

      const key = "data-original-" + attr;
      if (!el.hasAttribute(key)) {
        el.setAttribute(key, el.getAttribute(attr));
      }

      const asli = el.getAttribute(key);
      el.setAttribute(
        attr,
        bahasaAktif === "en" ? terjemahkan(asli) : asli
      );
    });
  });

  // Perbarui atribut bahasa dokumen.
  document.documentElement.lang = bahasaAktif;

  // Tandai tombol bahasa yang sedang aktif.
  $("btnID").classList.toggle("active", bahasaAktif === "id");
  $("btnEN").classList.toggle("active", bahasaAktif === "en");
}

function changeLanguage(language) {
  bahasaAktif = language === "en" ? "en" : "id";

  // Render ulang teks dinamis, lalu terapkan terjemahan.
  renderSemua();
  terapkanBahasa();
}

function setLanguage(language) {
  // Alias untuk kompatibilitas dengan kode lama.
  changeLanguage(language);
}
    /* ---------- ACC PIMPINAN ---------- */
    $("agendaBody").addEventListener("click", event => {
      const tombol = event.target.closest("[data-acc]");
      if (!tombol) return;

      if (!adalahPimpinan()) {
        alert("Hanya pimpinan yang dapat melakukan ACC.");
        return;
      }

      const item = cariSurat(tombol.dataset.acc);
      if (!item) return;

      tampilkanDetail(item);
    });

        /* ---------- TANDA TANGAN PIMPINAN & ACC DARI LEMBAR ---------- */
    const kanvasTtd = $("ttdCanvas");
    const ctxTtd = kanvasTtd.getContext("2d");
    let sedangMelukis = false;
    let adaCoretan = false;

    function kosongkanKanvas() {
      ctxTtd.clearRect(0, 0, kanvasTtd.width, kanvasTtd.height);
      adaCoretan = false;
    }

    // Ubah posisi kursor/jari menjadi koordinat kanvas (kanvas tampil diskalakan)
    function posisiKanvas(event) {
      const kotak = kanvasTtd.getBoundingClientRect();
      return {
        x: (event.clientX - kotak.left) * (kanvasTtd.width / kotak.width),
        y: (event.clientY - kotak.top) * (kanvasTtd.height / kotak.height)
      };
    }

    kanvasTtd.addEventListener("pointerdown", event => {
      event.preventDefault();
      sedangMelukis = true;
      kanvasTtd.setPointerCapture(event.pointerId);

      const p = posisiKanvas(event);
      ctxTtd.lineWidth = 3;
      ctxTtd.lineCap = "round";
      ctxTtd.lineJoin = "round";
      ctxTtd.strokeStyle = "#1a1a1a";
      ctxTtd.beginPath();
      ctxTtd.moveTo(p.x, p.y);
      ctxTtd.lineTo(p.x + 0.1, p.y + 0.1);
      ctxTtd.stroke();
      adaCoretan = true;
    });

    kanvasTtd.addEventListener("pointermove", event => {
      if (!sedangMelukis) return;
      const p = posisiKanvas(event);
      ctxTtd.lineTo(p.x, p.y);
      ctxTtd.stroke();
    });

    ["pointerup", "pointercancel"].forEach(nama => {
      kanvasTtd.addEventListener(nama, () => { sedangMelukis = false; });
    });

    $("btnHapusTtd").addEventListener("click", kosongkanKanvas);

    // Pilihan barcode atau lukis
    function aturPilihanTtd() {
      const lukis =
        document.querySelector('input[name="jenisTtd"]:checked').value === "gambar";
      $("barcodePreview").classList.toggle("sm-hidden", lukis);
      $("canvasWrap").classList.toggle("sm-hidden", !lukis);
    }

    document.querySelectorAll('input[name="jenisTtd"]').forEach(radio => {
      radio.addEventListener("change", aturPilihanTtd);
    });

    // Dipanggil setiap lembar dibuka: kembali ke pilihan awal (barcode)
    function siapkanPanelTtd() {
      document.querySelector('input[name="jenisTtd"][value="barcode"]').checked = true;
      aturPilihanTtd();
      kosongkanKanvas();
    }

    // Tombol "ACC & Simpan" di dalam lembar
        $("btnAccDisposisi").addEventListener("click", async () => {
      if (!adalahPimpinan()) {
        alert("Hanya pimpinan yang dapat melakukan ACC.");
        return;
      }

      const item = cariSurat($("detailModal").dataset.id);
      if (!item) return;

      const jenis =
        document.querySelector('input[name="jenisTtd"]:checked').value;

      if (jenis === "gambar" && !adaCoretan) {
        alert("Lukis tanda tangan terlebih dahulu, atau pilih barcode pimpinan.");
        return;
      }

      if (!confirm("ACC disposisi untuk surat " +
          (item.nomorSurat || item.perihal) + "?")) return;

      const sebelumnya = surat.map(s => ({ ...s }));

      item.statusDisposisi = STATUS_ACC;
      item.disposisiOleh = (penggunaAktif() || {}).nama || "";
      item.disposisiTanggal = tanggalHariIni();
      item.ttdJenis = jenis;
      item.ttdGambar = jenis === "gambar"
        ? kanvasTtd.toDataURL("image/png")
        : "";

      if (!saveData()) {
        surat = sebelumnya;
        return;
      }

      // Tampilkan lembar yang sudah bertanda tangan, lalu gabungkan ke PDF
      renderSemua();
      tampilkanDetail(item);

      try {
        const pdfGabungan = await gabungkanLampiran(item);
        await simpanBerkas(item.id + ":acc", pdfGabungan);
        item.adaBerkasAcc = true;
        saveData();
        renderSemua();
        alert("ACC tersimpan. Lembar disposisi sudah digabung ke berkas surat.");
      } catch (error) {
        console.error(error);
        alert("ACC tersimpan, tetapi lembar disposisi gagal digabung ke PDF: " +
          error.message);
      }
    });

    // Tombol Cetak: hanya lembar disposisi yang tercetak
    $("btnCetakDisposisi").addEventListener("click", () => {
      document.body.classList.add("cetak-disposisi");
      window.print();
    });

    window.addEventListener("afterprint", () => {
      document.body.classList.remove("cetak-disposisi");
    });

    // Pimpinan tidak menginput surat
    if (adalahPimpinan()) {
      document.querySelector('[data-tab="input"]').classList.add("sm-hidden");
    }

    /* ---------- GABUNGKAN BERKAS + LEMBAR DISPOSISI ---------- */
const A4 = [595.28, 841.89];

function tungguGambarSiap(wadah) {
  const daftar = Array.from(wadah.querySelectorAll("img"));
  return Promise.all(daftar.map(img =>
    img.complete ? Promise.resolve() :
      new Promise(r => { img.onload = r; img.onerror = r; })
  ));
}

async function gabungkanLampiran(item) {
  const { PDFDocument } = PDFLib;
  const hasil = await PDFDocument.create();

  // 1. Masukkan berkas asli (kalau ada)
  const berkas = item.adaBerkas ? await ambilBerkas(item.id) : null;

  if (berkas) {
    const bytes = await berkas.arrayBuffer();
    const nama = (berkas.name || item.fileName || "").toLowerCase();

    if (berkas.type === "application/pdf" || nama.endsWith(".pdf")) {
      const asal = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const halaman = await hasil.copyPages(asal, asal.getPageIndices());
      halaman.forEach(h => hasil.addPage(h));
    } else {
      const gambar = (berkas.type === "image/png" || nama.endsWith(".png"))
        ? await hasil.embedPng(bytes)
        : await hasil.embedJpg(bytes);

      const page = hasil.addPage(A4);
      const skala = Math.min(
        (A4[0] - 40) / gambar.width,
        (A4[1] - 40) / gambar.height
      );
      const w = gambar.width * skala;
      const h = gambar.height * skala;
      page.drawImage(gambar, {
        x: (A4[0] - w) / 2, y: (A4[1] - h) / 2, width: w, height: h
      });
    }
  }

  // 2. Tambahkan lembar disposisi sebagai halaman terakhir
  const lembar = document.querySelector("#detailContent .dp-sheet");
  await tungguGambarSiap(lembar);

  const canvas = await html2canvas(lembar, {
    scale: 3,
    backgroundColor: "#ffffff",
    useCORS: true
  });

  const png = await hasil.embedPng(canvas.toDataURL("image/png"));
  const lebar = 495;
  const tinggi = lebar * (png.height / png.width);
  const halamanDisposisi = hasil.addPage(A4);

  halamanDisposisi.drawImage(png, {
    x: (A4[0] - lebar) / 2,
    y: A4[1] - 50 - tinggi,
    width: lebar,
    height: tinggi
  });

  const bytesAkhir = await hasil.save();
  return new Blob([bytesAkhir], { type: "application/pdf" });
}
    /* ---------- NOTIFIKASI ---------- */
function jumlahMenunggu() {
  return surat.filter(s =>
    (s.statusDisposisi || STATUS_MENUNGGU) === STATUS_MENUNGGU
  ).length;
}

// Banner untuk pimpinan
function renderNotifPimpinan() {
  const el = $("notifPimpinan");
  const jumlah = jumlahMenunggu();

  if (!adalahPimpinan() || jumlah === 0) {
    el.classList.add("sm-hidden");
    return;
  }

  el.innerHTML = `
    <span class="sm-notif-icon" aria-hidden="true">🔔</span>
    <div class="sm-notif-text">
      Ada <strong>${jumlah} surat</strong> yang perlu Anda disposisi.
    </div>
    <button type="button" class="sm-btn sm-btn-primary sm-btn-small"
      id="btnFilterMenunggu">
      ${filterMenunggu ? "Tampilkan semua" : "Lihat surat"}
    </button>`;

  el.classList.remove("sm-hidden");

  $("btnFilterMenunggu").addEventListener("click", () => {
    filterMenunggu = !filterMenunggu;
    bukaTab("agenda");
    renderNotifPimpinan();
  });
}

// Pesan WA untuk pimpinan
function kirimNotifWA(item) {
  const pesan =
    "*DOKURA - Surat Masuk Perlu Disposisi*\n\n" +
    "Yth. Bapak/Ibu Pimpinan,\n" +
    "Ada surat masuk baru yang menunggu disposisi:\n\n" +
    "No. Agenda : " + (item.nomorAgenda || "-") + "\n" +
    "No. Surat  : " + (item.nomorSurat || "-") + "\n" +
    "Dari       : " + (item.pengirim || "-") + "\n" +
    "Perihal    : " + (item.perihal || "-") + "\n\n" +
    "Mohon dicek dan di-ACC melalui web DOKURA. Terima kasih.";

  window.open(
    "https://wa.me/" + NOMOR_WA_PIMPINAN + "?text=" + encodeURIComponent(pesan),
    "_blank",
    "noopener"
  );
}

// Toast dengan tombol (klik baru = tidak diblokir popup blocker)
function tawarkanNotifWA(item) {
  const lama = document.getElementById("toastWA");
  if (lama) lama.remove();

  const toast = document.createElement("div");
  toast.id = "toastWA";
  toast.className = "sm-toast";
  toast.innerHTML = `
    <div>Surat ini perlu disposisi pimpinan.</div>
    <div class="sm-toast-actions">
      <button type="button" class="sm-btn sm-btn-primary sm-btn-small"
        id="toastKirim">Kirim notifikasi WA ke pimpinan</button>
      <button type="button" class="sm-btn sm-btn-outline sm-btn-small"
        id="toastNanti">Nanti</button>
    </div>`;
  document.body.appendChild(toast);

  $("toastKirim").addEventListener("click", () => {
    kirimNotifWA(item);
    toast.remove();
  });
  $("toastNanti").addEventListener("click", () => toast.remove());
}

        /* RENDER SELURUH HALAMAN */
    function renderSemua() {
      renderAgenda();
      renderKlasifikasi();
      renderNotifPimpinan();
      bersihkanBerkasYatim();
      $("tahun").textContent = new Date().getFullYear();
    }

    siapkanKlasifikasi();
    migrasiData();
    resetForm();
    renderSemua();
    
  