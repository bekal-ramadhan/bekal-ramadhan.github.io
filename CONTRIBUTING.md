# Berkontribusi / Contributing

Jazakumullahu khairan atas niat membantu.

## Koreksi dalil dan teks

Semua teks ada di `js/content.js`:

- `I.id` / `I.en`: teks antarmuka.
- `CHK`, `CHK_RAM`: item checklist harian.
- `DZ`: dzikir pagi dan petang (`m`: `p` pagi, `s` petang, `b` keduanya; `n`: jumlah).
- `DUA`: doa harian yang bergiliran.
- `G`: panduan per bulan (`do` dianjurkan, `no` perlu diwaspadai).
- `DOA`: doa khusus (hilal, berbuka, Lailatul Qadr).

Saat mengusulkan perubahan dalil, sertakan **nama kitab dan nomor hadits** serta derajatnya menurut ulama yang menilainya (misalnya: "HR. Abu Dawud 5088, dishahihkan Al-Albani"). Usulan tanpa sumber yang jelas belum bisa diterima. Perbedaan pendapat ulama yang mu'tabar ditulis apa adanya, tanpa merendahkan pendapat lain.

Jangan mengganti nilai `id` yang sudah ada, karena data pengguna tersimpan berdasarkan `id` tersebut.

## Kode

- Tanpa build step dan tanpa framework: cukup HTML, CSS, dan JavaScript biasa.
- Uji secara lokal dengan `python3 -m http.server 8000` lalu buka `http://localhost:8000`. Tambahkan origin ini di Google Cloud jika ingin menguji login.
- Untuk perubahan tampilan, periksa lebar layar HP (360px) dan mode gelap.

---

**English:** all texts live in `js/content.js`. When proposing a change to a reference, include the book, the hadith number and its grading. Never change an existing `id`. There is no build step; serve the folder with any static server to test.
