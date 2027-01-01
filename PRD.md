# Product Requirements Document (PRD): KitabSlide

- **Versi:** 1.0 (MVP — Stateless)
- **Target Pengguna:** Pengajar pondok pesantren (penggunaan pribadi harian, khususnya kelas santri mahasiswa)
- **Tujuan Utama:** Mengubah potongan PDF hasil scan kitab berbahasa Arab (5–8 halaman) menjadi file PowerPoint (`.pptx`) siap mengajar yang berisi **Teks Arab (RTL) + Terjemahan Tekstual + Slide Pembahasan Konteks Terkini**, dengan editor verifikasi (*human-in-the-loop*) sebelum ekspor.

---

## 1. Masalah & Solusi
- **Masalah:**
  - Kitab PDF berupa hasil scan (tanpa *text layer*), sehingga OCR/AI konvensional sering gagal membaca teks Arab klasik, rapat, gundul, atau berharakat.
  - Menyalin ulang teks Arab, menerjemahkan secara literal, dan menyusun slide pembahasan kontekstual setiap hari menyita banyak waktu.
- **Solusi:**
  - Merender halaman PDF menjadi gambar tajam (200–300 DPI) langsung di browser, lalu memprosesnya menggunakan **Gemini Vision API** untuk OCR dan draf terjemahan **literal/harfiah**.
  - Menyediakan **Editor Side-by-Side** agar pengajar dapat mencocokkan dan mengoreksi teks Arab maupun terjemahan dengan cepat sambil melihat scan asli.
  - Menyediakan generator **Slide Pembahasan Konteks Terkini** yang fleksibel dan kaya perspektif (relevansi santri mahasiswa, teori filsafat/pendidikan/psikologi, studi kasus, dan pertanyaan refleksi).
  - Menghasilkan file **`.pptx` asli** (rasio 16:9, layout Kanan–Kiri) yang siap dibuka di **Google Slides / Keynote** dengan dukungan penuh teks Arab kanan-ke-kiri (**RTL**, font **`Amiri`**).

---

## 2. Ruang Lingkup Kitab (MVP)
- Fokus pada **kitab satu kolom tanpa *hamisy*** (catatan pinggir), baik **gundul**, **berharakat**, maupun campuran keduanya.
- Di luar cakupan MVP (v1.0): pemisahan otomatis dua kolom *matan–hamisy*, akun pengguna/autentikasi, kolaborasi multi-pengajar, dan penyimpanan cloud/database.

---

## 3. Arsitektur Teknis (Stateless — Tanpa Database)
- **Framework:** Next.js (App Router), TypeScript, Tailwind CSS.
- **Rendering PDF ke Gambar:** `pdfjs-dist` di sisi klien (browser), dirender ke canvas → PNG/JPEG resolusi tinggi (skala `2.0`–`2.5`).
- **AI Engine:** Gemini API (dipilih karena menyediakan **Free Tier API permanen** melalui Google AI Studio dan performa Vision Arab yang kuat) via SDK resmi `@google/genai`. Dipanggil **hanya** dari server-side Next.js API Route (`/api/ocr` dan `/api/discussion`) melalui helper modular `lib/ai.ts` dengan arsitektur **dua jalur model + *fallback chain***:
  - `GEMINI_API_KEY`: API key server-side (tidak pernah diekspos ke browser).
  - `GEMINI_OCR_MODELS`: urutan fallback untuk OCR & terjemahan literal (prioritas cepat & hemat untuk Vision), mis. `gemini-3.5-flash,gemini-3.5-flash-lite`.
  - `GEMINI_DISCUSSION_MODELS`: urutan fallback untuk slide pembahasan kontekstual (prioritas penalaran lebih dalam untuk teks), mis. `gemini-3.5-pro,gemini-3.5-flash`.
  - Jika model utama terkena limit (`429`) atau sibuk (`503`), server otomatis mencoba model berikutnya dalam daftar. Struktur `lib/ai.ts` dibuat modular agar di masa depan mudah ditambah provider lain (mis. Groq/OpenRouter) bila diperlukan.
- **Penyimpanan Sementara (No Database):** `IndexedDB` di browser untuk auto-save sesi (gambar halaman, blok teks, slide pembahasan, metadata) agar data tidak hilang saat halaman di-*refresh*.
- **Arsip Manual:** Fitur **Simpan Proyek (`.json`)** dan **Muat Proyek (`.json`)** dengan opsi menyertakan gambar scan halaman.
- **Export PowerPoint:** `pptxgenjs` dijalankan langsung di browser untuk menghasilkan file `.pptx`.
- **Tipografi Arab:** Google Font **`Amiri`** (fallback `Noto Naskh Arabic`, `Arial`) dimuat baik di web editor maupun direferensikan di `.pptx` agar tampilan konsisten dengan Google Slides / Keynote.

---

## 4. Alur Kerja Pengguna (User Flow)
1. **Input Metadata & Upload PDF:** Pengguna mengisi metadata pertemuan (Nama Kitab, Bab/Halaman, Tanggal, Pengajar opsional), memilih opsi **Lengkapi Harakat (Tasykil)** bila perlu (default: nonaktif/persis asli), dan mengunggah potongan PDF (5–8 halaman).
2. **Konversi Halaman:** Browser merender setiap halaman PDF menjadi gambar tajam dan menampilkan daftar thumbnail.
3. **Proses OCR & Terjemahan Tekstual:** Pengguna menekan tombol proses; sistem mengirim gambar **satu per satu secara berurutan (*sequential*)** ke `POST /api/ocr` dengan progress bar dan tombol batal/ulang per halaman (aman dari *rate limit* dan *timeout*).
4. **Review & Edit Side-by-Side:** Pengguna memeriksa dan mengedit pasangan `[Teks Arab (RTL)]` dan `[Terjemahan Tekstual (LTR)]` sambil melihat gambar scan kitab asli di panel kiri.
5. **Buat Slide Pembahasan:** Pengguna masuk ke tab Pembahasan, memilih blok teks yang relevan (atau mengisi topik singkat), mencentang komponen pembahasan yang diinginkan, lalu memanggil `POST /api/discussion` untuk membuat slide pembahasan kontekstual (jumlah fleksibel, dapat diedit manual).
6. **Export `.pptx`:** Pengguna memilih tema (**Terang** / **Gelap**), meninjau ringkasan slide, lalu mengunduh file `.pptx`.

---

## 5. Spesifikasi Fitur & Kriteria Penerimaan

### F1. PDF Chunk Uploader & Renderer
- Menerima file `.pdf` (target 5–8 halaman; validasi batas ukuran ≤ 25 MB).
- Render tiap halaman via `pdfjs-dist` ke canvas → data URL/Blob gambar (skala `2.0`–`2.5`).
- Menampilkan thumbnail, nomor halaman, status OCR (`Menunggu`, `Memproses`, `Selesai`, `Gagal`), serta tombol hapus halaman atau proses ulang halaman tertentu.
- Menyediakan toggle opsional **"Lengkapi harakat (tasykil) dengan AI"** di area upload/kontrol OCR (default: **mati / persis gambar asli**).

### F2. Endpoint OCR & Terjemahan Tekstual (`POST /api/ocr`)
- **Input:** 1 gambar halaman (`base64` + `mimeType`), `page_number`, `complete_harakat` (`boolean`, default `false`).
- Memanggil Gemini Vision API dengan output JSON terstruktur (`responseMimeType: "application/json"`).
- **Aturan Wajib System Prompt:**
  1. Salin teks Arab utama secara persis sesuai gambar. Jangan meringkas, memperbaiki redaksi, atau menambah tafsir.
  2. **Perlakuan Harakat:**
     - Jika `complete_harakat === false` (default): salin harakat **hanya** yang tampak di gambar; jangan menambahkan harakat pada kata yang gundul.
     - Jika `complete_harakat === true`: pertahankan teks & huruf persis sesuai gambar, lalu lengkapi harakat (*tasykil*) yang akurat secara nahwu/sharf untuk memudahkan pembacaan.
  3. Abaikan nomor halaman, header/footer berulang, dan ornamen bingkai.
  4. Pecah teks satu kolom menjadi blok paragraf/kalimat logis untuk kebutuhan slide, dengan label `section_type`: `"heading"`, `"matan"`, `"quote"`, atau `"note"`.
  5. Terjemahkan setiap blok ke **bahasa Indonesia secara literal/harfiah** sesuai struktur dan makna asli kalimat, tetapi tetap jelas dan enak dibaca saat mengajar. Dilarang memasukkan interpretasi bebas atau konteks modern di kolom terjemahan.
- **Skema JSON Output:**
  ```json
  {
    "page_number": 1,
    "harakat_completed": false,
    "model_used": "gemini-3.5-flash",
    "blocks": [
      {
        "id": "uuid",
        "arabic_text": "تَنْبِيهٌ...",
        "literal_translation": "Peringatan...",
        "section_type": "matan"
      }
    ]
  }
  ```
- **Fallback & Ketahanan:** Menggunakan daftar `GEMINI_OCR_MODELS`. Bila model pertama gagal karena rate limit (`429`) atau server sibuk (`503`), server otomatis beralih ke model cadangan berikutnya dan mengembalikan `model_used` agar UI menampilkan badge model yang berhasil memproses halaman.

### F3. Editor Verifikasi Side-by-Side (Human-in-the-Loop)
- **Panel Kiri:** Penampil gambar scan halaman asli dengan kontrol navigasi halaman dan zoom (fit-width, zoom in/out).
- **Panel Kanan:** Daftar blok teks terstruktur untuk halaman aktif:
  - Input **Teks Arab (`dir="rtl"`, font `Amiri`)** dan input **Terjemahan Tekstual (`dir="ltr"`)**.
  - Dropdown `section_type` (`heading` / `matan` / `quote` / `note`).
  - Aksi blok: tambah blok baru, hapus blok, pindah urutan (naik/turun), gabung dengan blok berikutnya, atau pecah blok.
  - Penanda/badge halus pada blok jika dihasilkan dengan mode **`harakat_completed: true`** sebagai pengingat bagi pengajar untuk memverifikasi bacaan.
  - Filter cepat atau tombol "Proses ulang halaman ini".

### F4. Generator Slide Pembahasan Konteks Terkini (`POST /api/discussion`)
- **Input:**
  - Metadata kitab & bab/halaman.
  - Kumpulan blok teks terpilih (atau seluruh blok sesi) + catatan topik singkat opsional dari pengajar.
  - **Komponen yang dapat dicentang** oleh pengguna:
    1. Ringkasan inti teks
    2. Relevansi konteks modern santri (mahasiswa)
    3. Teori dari filsafat, pendidikan, psikologi, dsb.
    4. Studi kasus / cerita menarik yang relevan
    5. Pertanyaan pemantik diskusi dan refleksi
  - **Target jumlah slide:** Fleksibel — **tidak dibatasi 3 slide** (mode *Otomatis sesuai kedalaman materi*, atau pengguna dapat menentukan rentang jumlah slide yang diinginkan).
- **Aturan Wajib System Prompt:**
  1. Setiap poin harus berakar kuat pada teks kitab yang dikirim (sebutkan keterkaitannya secara jelas, jangan melenceng dari maksud teks).
  2. Gunakan bahasa Indonesia akademik-komunikatif yang cocok untuk kelas santri mahasiswa.
  3. Untuk teori filsafat/pendidikan/psikologi, wajib menyebutkan istilah/konsep teknis resmi dalam ilmu tersebut dan nama tokohnya, serta sumber/referensi (judul karya) bila diketahui secara pasti tanpa mengada-ada tahun atau halaman.
  4. Buat studi kasus/cerita yang dekat dengan realitas kampus, pesantren, dan kehidupan modern.
  5. Susun slide secara ringkas dan siap proyektor (poin terstruktur, bukan dinding teks panjang).
- **Skema JSON Output:**
  ```json
  {
    "model_used": "gemini-3.5-pro",
    "slides": [
      {
        "id": "uuid",
        "category": "summary | modern_context | theory | case_study | reflection",
        "title": "Judul Slide Pembahasan",
        "bullets": ["Poin 1", "Poin 2", "Poin 3"],
        "key_takeaway": "Intisari atau pertanyaan penutup singkat (opsional)",
        "source_block_ids": ["uuid-blok"]
      }
    ]
  }
  ```
- **Fallback & Kuota Terpisah:** Menggunakan daftar `GEMINI_DISCUSSION_MODELS` sehingga kuota pembahasan terpisah dari beban 5–8 halaman OCR. Bila model utama kena limit (`429`/`503`), server otomatis jatuh ke model cadangan berikutnya dan menampilkan `model_used` di UI.
- **Editor Slide Pembahasan:** Pengguna dapat mengedit judul, kategori, bullet points, key takeaway, menambah/menghapus slide, serta mengurutkan ulang slide pembahasan sebelum diekspor.

### F5. Export PowerPoint (`.pptx`)
- **Target Aplikasi:** Dioptimalkan untuk **Google Slides** dan **Keynote**.
- **Rasio Slide:** Widescreen **16:9** (`13.333 × 7.5` inci).
- **Tema Visual:** Pilihan **Terang** (latar krem/putih bersih, tinta gelap, aksen hijau zamrud/emas lembut) atau **Gelap** (latar arang/slate gelap, teks terang berkontras tinggi).
- **Struktur Deck:**
  1. **Slide Judul:** Nama Kitab, Bab/Halaman, Tanggal, dan catatan pengajar (opsional).
  2. **Slide Teks Kitab (Layout Kanan–Kiri):**
     - **Kolom Kanan:** Teks Arab **RTL**, font **`Amiri`**, rata kanan, jarak baris longgar agar harakat tidak saling menabrak.
     - **Kolom Kiri:** Terjemahan Tekstual **LTR**, font sans-serif bersih (mis. `Inter` / `Arial`), rata kiri.
     - **Garis pemisah halus** di tengah antara kolom Arab dan Terjemahan.
     - **Header tipis:** Nama Kitab & referensi halaman sumber.
  3. **Slide Pembatas (Opsional):** Judul bagian "Pembahasan & Refleksi".
  4. **Slide Pembahasan Konteks Terkini:** Judul, label kategori (mis. *Teori Terkait*, *Studi Kasus*, *Refleksi Diskusi*), bullet points yang lega, dan kotak sorotan `key_takeaway` / pertanyaan pemantik di bagian bawah.
- **Algoritma Auto-Split:**
  - Mengukur estimasi panjang teks (jumlah karakter/baris Arab & Terjemahan) per blok.
  - Menjaga pasangan Arab–Terjemahan tetap sinkron di kolom kanan dan kiri pada slide yang sama.
  - Jika satu halaman/kumpulan blok melebihi kapasitas visual satu slide, otomatis dibagi ke slide berikutnya di batas blok (atau di batas kalimat untuk blok tunggal yang sangat panjang) dengan indikator kelanjutan `(1/2)`, `(2/2)`.
- **Penamaan File:** `<nama-kitab>-<bab-atau-halaman>-<tanggal>.pptx` (disanitasi untuk nama file aman).

### F6. Auto-Save Lokal (`IndexedDB`) & Arsip Manual (`.json`)
- **Auto-save:** Setiap perubahan metadata, hasil OCR, editan blok, dan slide pembahasan disimpan otomatis ke `IndexedDB`. Saat halaman dimuat ulang, sesi terakhir dipulihkan otomatis.
- **Reset Sesi:** Tombol "Mulai Sesi Baru" (dengan konfirmasi agar data tidak terhapus tidak sengaja).
- **Simpan Proyek (`.json`):**
  - Modal/popover penyimpanan dengan checkbox opsional: **"Sertakan gambar scan halaman (ukuran file lebih besar)"**.
  - Tanpa gambar: ukuran file sangat ringan (puluhan KB).
  - Dengan gambar: menyimpan gambar scan terkompresi (JPEG kualitas sedang) dalam format data URL sehingga saat proyek dibuka ulang, panel kiri editor tetap menampilkan gambar scan asli.
- **Muat Proyek (`.json`):** Validasi struktur & versi skema (`schemaVersion`), lalu memulihkan seluruh sesi ke state & `IndexedDB`.

---

## 6. Model Data Ringkas (TypeScript)
```ts
export type SectionType = "heading" | "matan" | "quote" | "note";

export type DiscussionCategory =
  | "summary"
  | "modern_context"
  | "theory"
  | "case_study"
  | "reflection";

export interface SessionMetadata {
  bookTitle: string;
  chapterOrPages: string;
  date: string; // YYYY-MM-DD
  teacherName?: string;
}

export interface TextBlock {
  id: string;
  arabic_text: string;
  literal_translation: string;
  section_type: SectionType;
}

export interface KitabPage {
  pageNumber: number;
  imageDataUrl?: string; // ada di IndexedDB; opsional saat export JSON
  width?: number;
  height?: number;
  ocrStatus: "idle" | "processing" | "done" | "error";
  ocrError?: string;
  harakatCompleted: boolean;
  modelUsed?: string;
  blocks: TextBlock[];
}

export interface DiscussionSlide {
  id: string;
  category: DiscussionCategory;
  title: string;
  bullets: string[];
  key_takeaway?: string;
  source_block_ids: string[];
}

export interface KitabSlideProject {
  schemaVersion: 1;
  metadata: SessionMetadata;
  options: {
    completeHarakat: boolean;
    exportTheme: "light" | "dark";
  };
  pages: KitabPage[];
  discussionSlides: DiscussionSlide[];
  discussionModelUsed?: string;
  updatedAt: string;
}
```

---

## 7. Kebutuhan Non-Fungsional
- **Keamanan API Key:** `GEMINI_API_KEY` hanya disimpan di server (`.env.local` / environment deployment) dan tidak pernah diekspos ke client bundle.
- **Ketahanan OCR & Mitigasi Limit Free Tier:** Pemrosesan berurutan (*sequential*) satu halaman per request, *fallback chain* multi-model otomatis (`GEMINI_OCR_MODELS` & `GEMINI_DISCUSSION_MODELS`) saat terjadi error `429`/`503`, indikator badge model yang digunakan di UI, *retry* manual untuk halaman gagal, serta batas ukuran payload yang aman.
- **Keterbacaan & Kontras:** Font Arab `Amiri` dengan `line-height` longgar (≥ 1.8) di editor dan `.pptx` agar harakat tidak terpotong; kontras teks tinggi untuk keterbacaan proyektor.
- **Responsivitas Editor:** Nyaman digunakan di layar laptop/desktop standar (≥ 1024px) untuk kerja side-by-side; tetap rapi dan tidak *overflow* pada layar lebih kecil.

---

## 8. Kriteria Keberhasilan MVP
1. Pengajar dapat mengunggah PDF scan 5–8 halaman, menjalankan OCR berurutan, dan mendapatkan blok teks Arab + terjemahan literal tanpa error fatal.
2. Toggle harakat bekerja sesuai pilihan: default persis gambar asli, dan mode tasykil dilengkapi penanda verifikasi di editor.
3. Pengajar dapat mengedit blok teks Arab/terjemahan di editor side-by-side sambil mencocokkan langsung dengan gambar scan asli.
4. Pengajar dapat menghasilkan dan mengedit slide pembahasan kontekstual (lebih dari 3 slide bila diperlukan) dengan komponen yang dipilih.
5. File `.pptx` hasil ekspor terbuka rapi di Google Slides / Keynote dengan layout Kanan–Kiri, teks Arab RTL (`Amiri`), tidak ada teks terpotong, dan tema Terang/Gelap sesuai pilihan.
6. Refresh browser tidak menghilangkan progres (`IndexedDB`), dan Simpan/Muat `.json` bekerja baik dengan maupun tanpa menyertakan gambar scan.
