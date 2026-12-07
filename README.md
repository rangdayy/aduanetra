# aduan_netra

Prototipe landing page pengaduan inklusif untuk konsep Lontara+. Pengguna dapat mencoba percakapan membuat aduan, melengkapi lokasi, mengonfirmasi pengiriman simulasi, dan mengecek progres tiket simulasi melalui teks atau fitur suara browser.

## Teknologi

- Nuxt **3.21.11**, dipilih sesuai permintaan Nuxt 3.
- Vue 3 dan TypeScript.
- Tailwind CSS 3 melalui `@nuxtjs/tailwindcss` **6.14.0**.
- Lucide untuk ikon antarmuka dan Schibsted Grotesk untuk tipografi.
- GSAP untuk animasi hero dan masuknya pesan, mengikuti pengaturan **Kurangi gerakan**.
- shadcn-vue versi Radix untuk Tailwind CSS 3. Button, Card, Badge, Separator, dan Textarea menyusun antarmuka utama. Sheet, Tabs, Accordion, dan Switch menangani navigasi, riwayat, mode chat, FAQ, dan preferensi. Tambahkan komponen dari registry yang sama dengan `npx shadcn-vue@radix add <nama-komponen> --path components/ui`.
- Taste Skill (`design-taste-frontend`), dipasang melalui:

```bash
npx --yes skills add Leonxlnx/taste-skill --agent codex --yes
```

## Menjalankan di Windows

Folder tujuan yang diminta:

```text
E:\dispora\APP\Ai Chatbot Lontara
```

Prasyarat: Node.js **22.12 atau lebih baru**, npm, dan koneksi internet untuk memasang dependensi. Pastikan perintah `node --version` dan `npm --version` dapat dijalankan dari terminal baru.

Jika menggunakan paket lengkap, ekstrak ZIP terlebih dahulu lalu jalankan `pasang.cmd`. Skrip memeriksa prasyarat, menyalin folder `project` ke lokasi di atas, memasang dependensi, dan menjalankan server pengembangan. Skrip berhenti jika folder tujuan sudah berisi file; tidak ada file lama yang ditimpa.

Untuk menjalankan secara manual setelah isi proyek ditempatkan di folder tujuan, buka **Command Prompt**:

```bat
cd /d "E:\dispora\APP\Ai Chatbot Lontara"
npm ci
npm run dev -- --host 127.0.0.1
```

Buka URL yang ditampilkan terminal, biasanya `http://localhost:3000`. Hentikan server dengan `Ctrl+C`.

Jika pemasangan dependensi terputus, jalankan kembali `npm ci` dari folder proyek. Tidak perlu menjalankan skrip penyalinan lagi.

Untuk melanjutkan pengembangan di **Antigravity**, buka folder tujuan tersebut sebagai workspace dan gunakan perintah npm di bawah melalui terminalnya. Proyek ini tidak memerlukan ekstensi atau konfigurasi khusus untuk dijalankan. Pembuatan prototipe dalam sesi ini belum dijalankan melalui platform Antigravity.

## Perintah proyek

```bash
npm run dev
npm run typecheck
npm run build
```

- `dev`: menjalankan Nuxt untuk pengembangan.
- `typecheck`: memeriksa tipe TypeScript dan komponen Vue.
- `build`: menjalankan `nuxt generate`. Hasil situs statis berada di `.output/public`.

Hasil build perlu disajikan melalui server HTTP. Membuka `index.html` langsung dengan `file://` bukan cara menjalankan aplikasi ini.

## Mencoba demo

1. Buka bagian demo dan pilih **Buat aduan**.
2. Gunakan contoh drainase atau tulis masalah Anda.
3. Lengkapi lokasi yang diminta, lalu periksa ringkasannya.
4. Pilih **Simpan aduan** untuk mencatat tiket dalam sesi ini.
5. Buka **Cek progres** dan cari aduan dengan deskripsi atau nomor tiket.

Seluruh tiket, pengampu, dan progres dalam prototipe merupakan **data simulasi**. Pengiriman tidak diteruskan ke SKPD. Data percakapan disimpan dalam memori halaman dan akan kembali ke keadaan awal setelah halaman dimuat ulang.

### Mencari tiket dan mengoreksi pesan

- Coba “Bagaimana laporan got mampet yang saya kirim kemarin?” atau “Cek aduan drainase saya”. Jika ada beberapa aduan, pilih hasil atau balas dengan nama jalan atau tanggal pelaporan. Waktu ditampilkan dalam WITA.
- Pilih **Bacakan progres** untuk mendengar pembaruan. Jawab “Ya, bacakan riwayatnya” untuk mendengar tindak lanjut yang tercatat. Pada tiket berstatus selesai, **Masalah belum selesai** mencatat tanggapan di sesi simulasi.
- Gunakan “Ulangi”, “Ubah alamat”, atau “Saya akan mengeja” selama percakapan. Lokasi perangkat bersifat pilihan dan baru dipakai setelah dikonfirmasi. Ketik “Bantuan petugas” untuk memperoleh rujukan ke Lontara+ resmi.

Sebelum membuka chat, pilih **Ya, gunakan mode suara** atau **Tidak, lanjutkan dengan teks**. Ikon suara di pojok kanan atas chat mengaktifkan atau mematikan pembacaan otomatis. Selama suara aktif, asisten membacakan balasan untuk pesan yang diucapkan maupun diketik. Jika mikrofon otomatis dijeda, balasan tetap dibacakan. Gunakan **Mulai bicara** untuk membuka mikrofon kembali. Pilihan suara berlaku selama halaman ini terbuka.

Integrasi produksi membutuhkan kontrak API dari pengelola Lontara+ yang mencakup login dengan dukungan teknologi bantu, otorisasi tiket per akun, pemetaan SKPD per kategori dan wilayah, serta konfirmasi pengiriman dan pencegahan tiket ganda di server. TalkBack, VoiceOver, dan pengenalan suara perlu diuji pada perangkat pengguna sebelum rilis produksi.

### Chat dan suara

Chat teks selalu tersedia. Pengenalan suara menggunakan kemampuan `SpeechRecognition` browser apabila didukung, dengan bahasa Indonesia. Izin mikrofon diminta setelah pengguna mengaktifkan kontrol suara; jika izin ditolak atau browser tidak mendukung, gunakan input teks.

Pembacaan jawaban menggunakan `speechSynthesis` browser dan diputar atas tindakan pengguna. Ketersediaan suara berbahasa Indonesia bergantung pada browser serta sistem operasi. Fitur suara dapat memerlukan layanan jaringan dari penyedia browser.

## Batas integrasi

Prototipe ini berfokus pada antarmuka dan alur interaksi. Gemini API, Google Cloud Speech-to-Text/Text-to-Speech, autentikasi resmi, dan API pengaduan Lontara+ belum terhubung. Tidak diperlukan API key untuk menjalankan demo.

Integrasi berikutnya dapat mengganti logika simulasi pada composable dengan backend yang memvalidasi akun, mengklasifikasikan aduan, menetapkan pengampu sesuai aturan resmi, serta membuat dan membaca tiket melalui API Lontara+.

## Struktur utama

```text
app.vue                         Halaman utama dan navigasi
components/AduanDemo.vue         Antarmuka percakapan demo
composables/useAduanDemo.ts       Alur aduan, pencarian, dan kontrol suara
assets/css/main.css             Sistem visual halaman
assets/css/tailwind.css         Lapisan Tailwind
public/                         Aset statis
nuxt.config.ts                  Konfigurasi Nuxt dan metadata
tailwind.config.ts              Tema Tailwind
skills-lock.json                Catatan pemasangan skill
.agents/skills/                  Skill desain yang dipasang
```

Jangan memasukkan kredensial atau data aduan warga ke dalam source code prototipe.

## Pemeriksaan hasil

- `npm run typecheck`: lulus.
- `npm run build`: lulus; empat rute berhasil diprerender.
- Alur simulasi telah diperiksa pada tingkat logika: melengkapi lokasi, mengoreksi ringkasan, mengonfirmasi, membuat tiket, dan mencari tiket.
- Pemeriksaan visual desktop/ponsel dan penggunaan mikrofon langsung belum dapat diselesaikan karena halaman pratinjau diblokir oleh lingkungan browser sesi pembuatan. Periksa kembali tampilan dan suara di browser lokal setelah proyek dijalankan.
- Skrip Windows disediakan dan ditinjau, tetapi belum dieksekusi pada komputer Windows pengguna.
