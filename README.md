# Mesin animasi cerita 3D (gaya balok, vertikal 1080x1920)

Isi: `engine.js` (dunia, tokoh, kamera, cahaya, caption), `build.mjs` (linimasa, musik, efek suara), `render.mjs` (video), `ep1-3.mjs` (contoh lengkap serial "Peronda Kelima", JANGAN diunggah ulang).

## Langkah per part
1. `npm i` lalu, di Linux, `npx playwright-core install --with-deps chromium` (atau pakai Chromium yang ada lewat env `CHROME=/path/chrome`).
2. Buat narasi (satu WAV) dengan Speko `audio_synthesize`; dialog tokoh lain jadi WAV terpisah. Simpan di `au/`.
3. `audio_transcribe` narasi itu dengan `word_timestamps: true`, `language: "id"`; simpan array `words` ke `au/<id>.words.json`.
4. Tulis `<id>.mjs` meniru `ep1.mjs`. `text` harus sama persis dengan naskah narasi. Caption, shot, efek, dan musik ditempel ke kata lewat `at`.
5. `node build.mjs <id>` (gagal bila isi di bawah 50 detik, frasa tidak ada, atau urutan shot salah).
6. `node render.mjs <id> cek` lalu LIHAT `out/<id>.jpg`: satu gambar per shot. Perbaiki wajah terpotong, layar kosong, tokoh tertutup, teks bertabrakan. Ulangi sampai bersih.
7. Render video TIDAK di mesin ini. Ubah suara jadi mp3 (`ffmpeg -i data/<id>.wav -b:a 192k data/<id>.mp3`), isi `antrean.txt` (baris 1 nama rilis, lalu 1-3 id episode; hanya huruf kecil, angka, strip), lalu commit `data/<id>.json`, `data/<id>.mp3`, `<id>.mjs`, `engine.js`, `antrean.txt` ke cabang `claude/<nama-rilis>` dan push. GitHub Actions (`.github/workflows/render.yml`) merender di banyak mesin.
8. Hasilnya `https://github.com/imammuttaqin5213-debug/cerita-3d/releases/download/<nama-rilis>/<id>.mp4`. Tunggu sampai `curl -sIL` memberi 200 (cek tiap 60 detik). Status: `https://api.github.com/repos/imammuttaqin5213-debug/cerita-3d/actions/runs?per_page=3`. Nama rilis dan id harus baru setiap kali.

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
- Latar baru (sekolah, kelas, hutan, pasar, pantai): tambah fungsi `setX()` di `engine.js` meniru `setRumah()`, daftarkan di `init` (`sets.x`), beri posisi x sendiri (mis. 400) dan sesuaikan `ox` serta `visible` di `render`. Selalu cek gambar per shot.
