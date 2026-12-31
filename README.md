# Mesin animasi cerita 3D (gaya balok, vertikal 1080x1920)

Isi: `engine.js` (dunia, tokoh, kamera, cahaya, caption), `skin.js` (skin tokoh), `JADWAL.md` (tema per tanggal), `build.mjs` (linimasa, musik, efek suara), `render.mjs` (video), `ep1-3.mjs` (contoh lengkap serial "Peronda Kelima", JANGAN diunggah ulang).

## Langkah per part
1. `npm i` lalu, di Linux, `npx playwright-core install --with-deps chromium` (atau pakai Chromium yang ada lewat env `CHROME=/path/chrome`).
2. Buat narasi (satu WAV) dengan Speko `audio_synthesize`; dialog tokoh lain jadi WAV terpisah. Simpan di `au/`.
3. `audio_transcribe` narasi itu dengan `word_timestamps: true`, `language: "id"`; simpan array `words` ke `au/<id>.words.json`.
4. Tulis `<id>.mjs` meniru `ep1.mjs`. `text` harus sama persis dengan naskah narasi. Caption, shot, efek, dan musik ditempel ke kata lewat `at`.
5. `node build.mjs <id>` (gagal bila isi di bawah 50 detik, frasa tidak ada, atau urutan shot salah).
6. `node render.mjs <id> cek` lalu LIHAT `out/<id>.jpg`: satu gambar per shot. Perbaiki wajah terpotong, layar kosong, tokoh tertutup, teks bertabrakan. Ulangi sampai bersih.
7. Render video TIDAK di mesin ini. Ubah suara jadi mp3 (`ffmpeg -i data/<id>.wav -b:a 192k data/<id>.mp3`), isi `antrean.txt` (baris 1 nama rilis, lalu 1-3 id episode; hanya huruf kecil, angka, strip), lalu commit `data/<id>.json`, `data/<id>.mp3`, `<id>.mjs`, `engine.js`, `skin.js`, `antrean.txt` ke cabang `claude/<nama-rilis>` dan push. GitHub Actions (`.github/workflows/render.yml`) merender di banyak mesin.
8. Hasilnya `https://github.com/imammuttaqin5213-debug/cerita-3d/releases/download/<nama-rilis>/<id>.mp4`. Tunggu sampai `curl -sIL` memberi 200 (cek tiap 60 detik). Status: `https://api.github.com/repos/imammuttaqin5213-debug/cerita-3d/actions/runs?per_page=3`. Nama rilis dan id harus baru setiap kali.

## Hook dan retensi (wajib)
- `hook: 'BARIS SATU|BARIS DUA'` = teks besar 3 detik pertama, terlihat sejak frame 0. Maksimal 2 baris, 2-4 kata per baris: pertanyaan, larangan, atau hal mustahil. Jangan ulangi kalimat narasi.
- Kalimat narasi pertama maksimal 10 kata dan langsung ke kejadian paling aneh/tegang. Tanpa salam, tanpa perkenalan. Shot pertama = wajah dekat atau kejadian mustahil, dengan gerak kamera.
- Ganti shot tiap 1,5-3,5 detik; selalu ada yang bergerak. Ada kejutan baru tiap 8-12 detik. Selingi tegang dengan lucu. Part 1 dan 2 berakhir tepat sebelum jawaban.

## Gaya (ganti tiap seri, boleh berubah di tengah cerita)
- `bahan` (per episode, sama untuk 3 part): `biasa`, `komik` (toon + garis tepi), `mainan` (plastik mengilap), `tanahliat` (stop motion).
- `gaya` (episode atau per shot): `malam`, `siang`, `senja`, `neon`, `merah` (bahaya), `mimpi` (pastel).
- `olah` (episode atau per shot): `komik`, `vhs`, `film`, `bw` (kilas balik), `mimpi`, `miniatur`. Jangan gabung `merah` dengan `bw`.
- `set` (episode atau per shot): `kampung`, `rumah`, `kelas` (`papan: 'TEKS|BARIS 2'`), `hutan`, `kota`. Semua memakai koordinat lokal; di kelas tokoh berdiri di z -3..0, di hutan dan kota sepanjang x 0, di kampung jalan ada di x 7.
- `masuk` (per shot, transisi): `zum`, `putar`, `cambuk`, `glitch`, `kilat`. Pakai di momen penting, bukan tiap shot.
- `fx` tambahan: `garis: 1` (garis kecepatan), `ledak: 1` atau warna, `petir: 1`. Pose tambahan: `tinju angkat jatuh joget`. Kamera `sudut2` = mengitari tokoh.
- Aura membuat warna tokoh pucat di gaya terang; pakai sebentar.
- Tambahan seri "Tangan Magnet": `set: 'sekolah'` (lapangan, gedung, tiang bendera di z -5; `tiang: [derajat awal, akhir]` memiringkan tiang ke +z). `fx.tarik: ['nama', jumlah, [x,y,z] asal, sebaran]` + `tarikCepat` = benda besi terbang menempel ke tangan kanan tokoh. `act.bawa`: batu kaleng kompas teh obeng (di tangan), `act.kepala: 'gelas'`. `batu: { p, to, s, lin }` = batu meteor bercahaya di dunia. `kompas: [sudut awal, akhir]` dan `diagram: 'tarik'|'tolak'` = grafik edukasi 2D. `fx.geser` menggeser mobil di kota. Opsi tokoh: `kuncir`, `kacamata`, `gesper`.
- **Bentuk tokoh (wajib, semua seri)**: tokoh balok: badan kotak, lengan dan kaki balok penuh, kepala silinder bertepi bulat. Jangan mengubah proporsinya. Utamakan `bahan: 'biasa'` (cahaya dan kilau paling bagus). Jangan memakai logo, nama, atau aset gim apa pun.
- **Skin** ada di `skin.js`. Pasang di `cast`; warna (`baju`, `rambut`, `kulit`, dll.) boleh ditimpa supaya tiap tokoh berbeda:
  - `elemen`: api air es petir angin tanah daun cahaya bayangan. Tubuh berpola menyala, rambut, dan zirah sendiri. `act.jurus: 1` = energi di kedua tangan; `act.jurus: [x,y,z]` = semburan ke titik itu (pose `tunjuk`, hadapkan `r` ke sana); `act.wujud: 1` = WUJUD BANGKIT (sulur besar di punggung + kobaran dari tanah). Simpan `wujud` untuk puncak cerita dan hook. Kamera untuk `wujud`: jarak 7-8, `l` y 1.75.
  - `zombie`: bocah penyeberang koki guru raja (atau `1` untuk polos), pose `zombie`. Tanpa darah. Untuk sembuh, buat tokoh manusia dengan baju sama lalu ganti di shot berikutnya dengan `masuk: 'kilat'`.
  - `skin`: pahlawan ninja detektif penjelajah ilmuwan astronot robot hantu lentera ayam putri jaket.
  - `lebat: 1` = rambut runcing tebal untuk tokoh biasa; `topeng: '#1f3fa8'`; `mata: '#22b8ff'` = warna iris.
  - Skin baru: tambah satu baris di `SKIN` dan satu `if` di `skinTema()`. Benda menyala pakai `nyala(warna)`, api atau angin pakai `energi([tepi, tengah, inti], 0|1|2, 1)`.
- Pendar cahaya, langit bergradasi, dan pantulan sudah otomatis. Elemen cahaya dan angin bagus di gaya malam; bayangan bagus di merah atau senja.
- Kamera `muka` dengan pose `tunjuk` sering tertutup lengan; geser `sudut` 30-60. Di kota kamera harus di x -6..6 (gedung mulai x 6.2).

## Data episode
- `at`: 1-3 kata berurutan dari naskah (huruf kecil, tanpa tanda baca; `tiba-tiba` ditulis `tibatiba`), `0` untuk awal, atau `'@1'` untuk dialog sisipan ke-1. Urutan harus maju.
- `dialog`: `{ wav, siapa, teks, setelah: 'dua kata' }`; tanpa `setelah` berarti di akhir. Tokoh `siapa` otomatis menggerakkan mulut.
- `cam` otomatis: `{ muka: 'bimo', jarak: 3.6, jarak2: 2.8, sudut: 10 }`. Utamakan ini untuk close-up. Manual: `{ p, p2, l, l2, fov, fov2, roll, rim }`.
- `act`: `{ nama: { p:[x,y,z], to, r (derajat, 0 = menghadap +z, 90 = +x), r2, pose, f } }`.
  - pose: diam jalan duduk tidur gemetar tunjuk hitung pukul kertas senter pegang tertawa sorak kaget jongkok terbang (naikkan y di `p`); `cepat: 1` untuk lari
  - f (ekspresi): netral senang haru sedih takut kaget serius tidur
- `cast` di data episode menambah tokoh baru: `{ sari: { id: 7, kulit, rambut, poni, panjang, baju, garis, celana, peci, kumis, ... } }` (lihat `CAST`). Buat tokoh baru untuk tiap serial.
- `fx`: gelap kabut kilat guncang terus kedip kentongan api asap nangis:'nama' pudar jendelaApi, `aura: ['nama', '#5fd0ff']` (kekuatan super menyala).
- `angka: ['3', '#ff3b30']`, `kertas: { judul, baris, n, masuk }`, `set: 'rumah'` untuk interior (default kampung; interior z +4.4 = pintu).
- musik: misteri tegang lucu haru. sfx: tok tok3 titir jreng naik brak kriet kresek ayam dug api klik wus ngorok boing lonceng.
- Latar baru (pasar, pantai, luar angkasa, bawah laut): tambah fungsi `setX()` di `engine.js` meniru `setHutan()`, lalu daftarkan di `LATAR` dengan posisi x sendiri (mis. 1000). Gaya cahaya baru: tambah baris di `GAYA`. Selalu cek gambar per shot.
- Tambahan seri "Zombie Penyeberang": `zebra: 1` (episode) memasang zebra cross (z 0.5..3.5), gerbang "SD PELITA" (x -6) dan lampu lalu lintas (3.75, 4.4) di `kota`; `lampu: 'merah'|'kuning'|'hijau'|'kedip'|'mati'` per shot. `melaju: [x, z awal, z akhir, lin]` = mobil biru melaju (tanpa `lin` = mengerem). `lencana: { p, r }` + `lencana: 'TEKS'` di episode = papan nama di aspal. `foto: 'TEKS'` = tulisan foto di `rumah`. `act.bawa`: stop piring jaring panci. Pose `lambai telepon`. sfx `klakson`. Kartu akhir boleh 4 baris. Hal yang dibawa build ke data: tambahkan di baris `writeFileSync` build.mjs.
- Tambahan seri "Elemen Abu": `set: 'sawah'` (desa di kaki gunung, x 1200): Batu Elemen di (0, 0, -1.5), alun-alun z -1..6, pematang sepanjang x 0 ke -z, petak padi di x ±2.8 ±7.8 ±12.8 dan z -7.5..-37.5, rumah Mbah di (-9.5, 0, 4), gubuk (8.5, 0, -2.5), gunung berapi di cakrawala. Per shot: `sawah: 0..1` (0 layu kuning, 1 hijau subur) atau `[awal, akhir]`, `ombak: [x, z]` = gelombang tumbuh dari titik itu, `tertutup: 0..1` atau `[awal, akhir]` = sawah tertutup abu, `tugu: '#warna'` = ukiran batu menyala, `letus: 1` = asap gunung pekat. `fx.abu: 1` hujan abu, `fx.abu: 2` + `fx.abuP: [x,y,z]` = badai abu berputar. Elemen baru `abu` di skin.js. Pose baru: `tabur hentak garuk baring` (baring = sudah terbaring, tanpa animasi jatuh). Duduk di tanah: pakai `jongkok`, bukan `duduk`.
