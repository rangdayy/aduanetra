# Pemeriksaan desain aduan_netra

`GATE: OPEN 4 (rounds used up)`

## Pembaruan alur progres dan aksesibilitas

- Gate di atas berasal dari rombakan layout sebelumnya. Pembaruan ini memakai layout dan tema yang sama serta menambahkan hasil pencarian, card status dan waktu WITA, riwayat, serta konfirmasi lokasi dalam chat.
- TypeScript dan build statis lulus. Uji logika mencakup padanan istilah, tanggal WITA, klarifikasi hasil ganda, koreksi dan ejaan, tindak lanjut, serta konfirmasi simulasi berulang tanpa tiket ganda.
- Di Chrome 390 × 844, pemilihan hasil, progres, tindak lanjut, pembuatan tiket, riwayat, FAQ, dan preferensi berhasil. Keluaran pembacaan progres dan konfirmasi lokasi diuji dengan layanan browser tiruan. Pada lebar 320 px, halaman tidak meluap secara horizontal.
- Penyampaian status memakai log dan pesan status yang bisa diumumkan teknologi bantu. Pembacaan otomatis ganda dikurangi dengan menonaktifkan pengumuman log selama audio pilihan pengguna berjalan. Uji perangkat dengan mikrofon, TalkBack, dan VoiceOver masih belum dilakukan. [Panduan pesan status W3C](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)
- API dan login Lontara+ belum tersedia dalam proyek. Data pencarian, pengampu, pengiriman, dan tanggapan tindak lanjut adalah simulasi lokal. Otorisasi per akun dan disposisi resmi memerlukan kontrak dan akses dari pengelola.

## Temuan terbuka

- Pada 1440 × 900, bagian Alur pengaduan setinggi 911 px, 11 px di atas target satu layar. Pemeriksa juga menandai posisi awal bagian Aksesibilitas dan footer akibat selisih yang sama.
- Pada 390 × 844, cuplikan pemeriksa untuk Alur pengaduan memperlihatkan 77 px bagian Aksesibilitas.
- Waiver `container-edges` berlaku pada root hidrasi Nuxt. Header, main, dan footer adalah anak langsung root tersebut.

## Desain

- Landing page perangkat lunak untuk simulasi pengaduan warga Kota Makassar. Aksi utamanya **Coba buat aduan**. Palet hijau hutan dan lime, tipografi Schibsted Grotesk, dan mesh gradient dipertahankan sebagai identitas aplikasi.
- Hero menggunakan susunan terpusat dengan contoh percakapan. Demo memakai bingkai ponsel 9:19,5 dan antarmuka hidup. Kartu alur, pengaturan, dan panel menggunakan komponen shadcn-vue. Sheet menangani menu seluler dan riwayat tiket, Tabs menangani mode percakapan, Accordion menangani FAQ, dan Switch menangani preferensi.
- GSAP menggerakkan pembuka dan pesan baru. `letters-assemble` dari kit tampil di bagian penutup pada layar lebar. Preferensi pengurangan gerak dihormati. Halaman memakai UI asli dan CSS gradient tanpa stok foto atau WebGL.
- Gaya bahasa langsung dan berbahasa Indonesia, dengan instruksi singkat untuk warga. Peringatan `copy-rhythm` dipertahankan karena panjang kalimat mengikuti bentuk instruksi. Gate juga melaporkan peringatan nonblokir untuk navigasi, cakupan visual, dan klasifikasi beberapa judul atau tombol.
- Data aduan dan tiket adalah simulasi. Aset berbagi menggunakan tangkapan layar hero lokal. Domain kanonis produksi belum ditentukan.

## Verifikasi

- `npm run typecheck` dan `npm run build` lulus.
- Uji Chrome 390 × 844 lulus untuk menu dan Escape, tab lewat keyboard, input aduan, konfirmasi tiket, riwayat, FAQ, dan ketiga pengaturan aksesibilitas. Pada lebar 320 px, halaman tidak bergulir horizontal saat opsi teks besar aktif.
- Tangkapan responsif diambil pada 390, 768, 820, 1024, dan 1440 px. Tangkapan build terakhir tersedia di `shots/aduan-mobile.png` dan `shots/aduan-desktop.png`.
- `perf.mjs` lulus tanpa peringatan pada 390 dan 1440 px. Transfer lokal sekitar 221 KiB pada kedua ukuran dan tidak ada permintaan aset yang gagal.
- Pengenalan suara dengan mikrofon perangkat belum diuji langsung.
