# Bekal Ramadhan

**https://bekal-ramadhan.github.io/**

Teman bersiap menyambut Ramadhan sejak Rajab dan Sya'ban, dan menemani selama Ramadhan. Semua amalan disertai sumber dalilnya, berpegang pada sunnah. Tersedia dalam Bahasa Indonesia dan English.

*A companion for preparing for Ramadan from Rajab and Sha'ban, and for Ramadan itself. Every practice cites its source, grounded in the sunnah. Available in Indonesian and English. [English below.](#english)*

## Fitur

- **Beranda:** jadwal sholat dengan hitung mundur imsak dan berbuka (metode Kemenag, pilih kota atau pakai lokasi), progres dan rangkaian hari beruntun, aksi cepat, dan doa harian yang bisa digeser maju-mundur.
- **Hari ini:** checklist amalan harian yang menyesuaikan bulan (Rajab, Sya'ban, Ramadhan, 10 malam terakhir), doa hari ini, dan pengingat Al-Kahfi setiap Jumat.
- **Atur amalan:** sembunyikan amalan bawaan dan tambahkan amalan sendiri (setiap hari, sebelum Ramadhan, saat Ramadhan, atau hari tertentu).
- **Tarawih:** catat tiap malam Ramadhan (11 atau 23 rakaat atau jumlah lain, di masjid atau rumah, bersama imam sampai selesai), dengan rekap 30 malam.
- **Riwayat & laporan pekanan:** kalender amalan per bulan (ketuk tanggal untuk membuka checklist hari itu) dan laporan mingguan berisi hari aktif, amalan, puasa, sedekah, tilawah, dzikir, dan jurnal, dengan pesan apresiasi.
- **Jurnal:** pilih suasana hati dengan emoji, jawab satu pertanyaan refleksi per hari (khusus Ramadhan saat Ramadhan), lalu tekan Simpan. Riwayat bisa dicari dan disalin.
- **Puasa:** kalender Rajab sampai Ramadhan yang menandai Senin/Kamis dan Ayyamul Bidh, isi jadwal otomatis (Senin-Kamis, Ayyamul Bidh, Daud), peringatan puasa Jumat sendirian dan mendahului Ramadhan, serta penghitung utang qadha.
- **Dzikir pagi & petang:** teks Arab, latin, arti, sumber, dan tombol penghitung.
- **Sedekah subuh:** catat sekali ketuk, total, hari berturut-turut, grafik 30 hari.
- **Al-Qur'an:** target khatam dan jumlah halaman per hari.
- **Panduan:** amalan per bulan dengan dalil, ditambah daftar hal yang perlu diwaspadai (dalil lemah atau tanpa tuntunan).
- **Penyimpanan:** tanpa akun (di browser) atau masuk dengan Google (di folder khusus aplikasi di Google Drive milik pengguna sendiri). Tidak ada server, iklan, atau pelacak.
- **Bisa dipasang di HP** (PWA) dan tetap jalan saat offline.

## Struktur

```
index.html            tampilan dan gaya
config.js             Google Client ID dan tautan repo (diisi sendiri)
js/content.js         SEMUA teks: terjemahan, checklist, dzikir, doa, panduan
js/app.js             logika aplikasi dan sinkronisasi Google Drive
privacy.html          kebijakan privasi (dibutuhkan Google)
sw.js, manifest.webmanifest, icons/   untuk dipasang di HP / offline
docs/SETUP-GOOGLE.md  panduan mengaktifkan login Google
```

## Memasang di GitHub Pages

1. Buat repo publik baru di GitHub, lalu unggah semua isi folder ini (tombol **Add file → Upload files**).
2. Buka **Settings → Pages**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
3. Sekitar satu menit kemudian situsnya aktif di `https://USERNAME.github.io/NAMA-REPO/` (versi resmi: https://bekal-ramadhan.github.io/).
4. Untuk mengaktifkan login Google, ikuti [docs/SETUP-GOOGLE.md](docs/SETUP-GOOGLE.md). Tanpa langkah ini aplikasi tetap jalan dalam mode tamu.

## Memperbarui aplikasi

Edit file langsung di GitHub (ikon pensil), lalu **Commit changes**. GitHub Pages memperbarui situs dalam sekitar satu menit, dan pengguna mendapat versi baru saat membuka aplikasi lagi. Data pengguna tidak hilang.

Agar data pengguna lama tetap terbaca:
- Jangan ganti nama kunci penyimpanan (`bekalRamadhan.v1`) atau nama file Drive (`bekal-ramadhan.json`).
- Jangan ganti `id` item yang sudah ada di `js/content.js`. Mengubah teksnya boleh.
- Jika menambah atau menghapus file, perbarui daftar `ASSETS` dan naikkan nomor `CACHE` di `sw.js`.

## Kontribusi

Koreksi teks, terjemahan, atau dalil sangat diterima. Lihat [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

[MIT](LICENSE). Aplikasi ini alat bantu, bukan fatwa. Jika ragu, tanyakan kepada ustadz yang terpercaya.

---

## English

**Features:** a daily checklist that adapts to the month and can be customized with your own deeds, a taraweeh log for every Ramadan night, a daily du'a, a Friday Al-Kahf reminder, a daily journal with Ramadan reflection prompts, a sunnah fasting planner with make-up (qadha) tracking, morning and evening dhikr with counters, a morning charity log, a Qur'an completion planner, and a guide with sources. Data is stored in the browser, or in the user's own Google Drive app folder after signing in with Google. There is no server, no ads and no tracking. It can be installed as a PWA and works offline.

**Deploy:** upload this folder to a public GitHub repo, then go to Settings → Pages → Deploy from a branch → `main` / root. To enable Google sign-in, follow [docs/SETUP-GOOGLE.md](docs/SETUP-GOOGLE.md).

**Update:** edit and commit on GitHub; the site redeploys in about a minute and users get the new version on their next visit. Keep the storage key, the Drive file name and existing item `id`s unchanged so saved data keeps loading.

**Contribute:** corrections to texts, translations and references are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under [MIT](LICENSE). This app is a helper, not a fatwa.
