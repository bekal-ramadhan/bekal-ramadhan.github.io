# Mengaktifkan login Google / Enabling Google sign-in

Waktu: sekitar 15 menit. Gratis. Alamat situs: https://bekal-ramadhan.github.io/

> Client ID **bukan rahasia** dan aman ditaruh di repo publik. Jangan pernah membuat atau menyimpan *client secret* di repo ini; aplikasi tidak membutuhkannya.

## 1. Buat project

1. Buka [console.cloud.google.com](https://console.cloud.google.com) dan masuk.
2. Klik pemilih project di atas → **New project** → beri nama `bekal-ramadhan` → **Create**.

## 2. Aktifkan Google Drive API

**APIs & Services → Library** → cari **Google Drive API** → **Enable**.

## 3. Atur layar persetujuan (OAuth consent screen)

Buka **Google Auth Platform** (atau **APIs & Services → OAuth consent screen**), lalu **Get started**:

- **App name:** Bekal Ramadhan
- **User support email:** emailmu
- **Audience:** External
- **Contact information:** emailmu

Lalu di menu **Branding**, isi:

- **Application home page:** `https://bekal-ramadhan.github.io/`
- **Application privacy policy link:** `https://bekal-ramadhan.github.io/privacy.html`
- **Authorized domains:** `bekal-ramadhan.github.io`

Sebaiknya **jangan unggah logo dulu**: mengunggah logo memicu proses verifikasi merek oleh Google.

## 4. Tambahkan izin (scopes)

Menu **Data access → Add or remove scopes**, centang:

- `.../auth/drive.appdata`
- `openid`
- `.../auth/userinfo.email`
- `.../auth/userinfo.profile`

Semuanya termasuk kategori non-sensitif, sehingga tidak perlu verifikasi khusus.

## 5. Buat Client ID

Menu **Clients → Create client**:

- **Application type:** Web application
- **Name:** Bekal Ramadhan web
- **Authorized JavaScript origins:**
  - `https://bekal-ramadhan.github.io` (tanpa garis miring di akhir)
  - `http://localhost:8000` (opsional, untuk menguji di komputer)
- **Authorized redirect URIs:** kosongkan

Klik **Create** lalu salin **Client ID** (berakhiran `.apps.googleusercontent.com`).

## 6. Terbitkan aplikasi

Menu **Audience** → **Publish app** → status menjadi **In production**.

Selama masih berstatus **Testing**, hanya akun yang ditambahkan sebagai *test users* yang bisa masuk.

## 7. Isi config.js

Di GitHub, edit `config.js`:

```js
window.BEKAL_CONFIG = {
  googleClientId: "1234567890-abc...apps.googleusercontent.com",
  repoUrl: "https://github.com/bekal-ramadhan/bekal-ramadhan.github.io"
};
```

Commit, tunggu sekitar satu menit, lalu buka situsnya dan coba **Masuk dengan Google**.

## Masalah umum

| Pesan | Penyebab |
|---|---|
| `Error 400: origin_mismatch` / `redirect_uri_mismatch` | Origin di langkah 5 tidak persis `https://bekal-ramadhan.github.io` |
| `Access blocked: app has not completed verification` atau hanya akun tertentu yang bisa masuk | Aplikasi masih **Testing**; ulangi langkah 6 |
| Layar Google memperingatkan "Google hasn't verified this app" | Biasanya karena ada logo atau scope di luar daftar langkah 4 |
| Data tidak tersimpan setelah masuk | Kotak izin Google Drive tidak dicentang saat masuk; keluar lalu masuk lagi |

---

## English summary

1. Create a Google Cloud project and enable the **Google Drive API**.
2. Configure the OAuth consent screen as **External**, with your GitHub Pages URL as home page, `privacy.html` as the privacy policy, and `bekal-ramadhan.github.io` as an authorized domain. Skip the logo to avoid brand verification.
3. Add the scopes `drive.appdata`, `openid`, `userinfo.email` and `userinfo.profile` (all non-sensitive).
4. Create a **Web application** client with the authorized JavaScript origin `https://bekal-ramadhan.github.io`.
5. **Publish** the app to production.
6. Paste the client ID into `config.js` and commit.
