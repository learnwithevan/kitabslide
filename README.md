# KitabSlide

Aplikasi web untuk mengubah potongan PDF hasil scan kitab berbahasa Arab (5 sampai 8 halaman) menjadi file PowerPoint (`.pptx`) siap mengajar: berisi **Teks Arab (RTL)**, **Terjemahan Tekstual**, dan **Slide Pembahasan Konteks Terkini**, lengkap dengan editor verifikasi sebelum ekspor.

**Aplikasi Live:** [kitabtoslide.vercel.app](https://kitabtoslide.vercel.app)

---

## Fitur Utama

1. **Upload & Render PDF di Browser (`pdfjs-dist`)**
   - Menerima potongan PDF hasil scan hingga 25 MB (disarankan 5 sampai 8 halaman per sesi).
   - Fokus pada kitab satu kolom tanpa *hamisy*, baik gundul, berharakat, maupun campuran.
   - Menyediakan toggle opsional **Lengkapi harakat (tasykil) dengan AI** (default: nonaktif / persis gambar asli).

2. **OCR & Terjemahan Tekstual (`POST /api/ocr`)**
   - Halaman diproses satu per satu secara berurutan agar aman dari *rate limit* dan *timeout*.
   - Terjemahan berfokus pada bahasa Indonesia literal/harfiah yang jelas dan enak dibaca saat mengajar.
   - Output JSON terstruktur dengan label jenis blok (`heading`, `matan`, `quote`, `note`) dan indikator model yang berhasil memproses tiap halaman.

3. **Editor Verifikasi Side-by-Side**
   - Panel kiri menampilkan gambar scan asli lengkap dengan navigasi halaman dan zoom.
   - Panel kanan menyediakan editor blok teks Arab (**RTL**, font `Amiri`) dan terjemahan (**LTR**), termasuk aksi tambah, hapus, urutkan, dan gabung blok.
   - Menampilkan pengingat verifikasi bila halaman diproses dengan mode lengkapi harakat AI.

4. **Slide Pembahasan Konteks Terkini (`POST /api/discussion`)**
   - Jumlah slide fleksibel (otomatis menyesuaikan kedalaman materi atau dapat ditentukan manual).
   - Komponen yang dapat dipilih:
     - Ringkasan inti teks
     - Relevansi konteks modern santri mahasiswa
     - **Teori terkait** (filsafat, pendidikan, psikologi, sosiologi) dengan kewajiban mencantumkan istilah resmi, tokoh, dan referensi karya bila diketahui secara pasti
     - Studi kasus / cerita menarik yang relevan
     - Pertanyaan pemantik diskusi dan refleksi
   - Semua slide pembahasan dapat diedit, diurutkan ulang, ditambah, atau dihapus secara manual.

5. **Ekspor PowerPoint Asli (`.pptx`)**
   - Dibangun langsung di browser menggunakan `pptxgenjs`.
   - Rasio layar lebar **16:9**, dioptimalkan untuk **Google Slides** dan **Keynote**.
   - Layout slide teks kitab **Kanan-Kiri**: teks Arab RTL (font `Amiri`) di kolom kanan dan terjemahan LTR di kolom kiri, dengan pemisahan otomatis lintas slide bila blok teks panjang.
   - Pilihan tema **Terang** (krem & zamrud) dan **Gelap** (arang & mint).

6. **Stateless Tanpa Database**
   - Auto-save otomatis ke `IndexedDB` di browser agar progres tidak hilang saat halaman dimuat ulang.
   - Arsip manual **Simpan Proyek (`.json`)** dan **Muat Proyek (`.json`)**, lengkap dengan opsi menyertakan gambar scan halaman (terkompresi).

---

## Arsitektur AI (Dua Jalur Model + Fallback Chain)

KitabSlide menggunakan **Google Gemini API** melalui SDK resmi `@google/genai` (dipanggil hanya dari server-side Next.js API Route) dengan pemisahan kuota dan urutan *fallback* otomatis saat terjadi error limit (`429`) atau server sibuk (`503`):

- **`GEMINI_OCR_MODELS`** (default: `gemini-3.5-flash,gemini-3.5-flash-lite`)  
  Dioptimalkan untuk pembacaan gambar scan Arab (Vision) yang cepat dan patuh instruksi literal.
- **`GEMINI_DISCUSSION_MODELS`** (default: `gemini-3.5-pro,gemini-3.5-flash`)  
  Dioptimalkan untuk penalaran lintas disiplin saat menyusun slide pembahasan kontekstual berbasis teks.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS 4, `Plus Jakarta Sans` & `Amiri` (`next/font/google`)
- **PDF Rendering:** `pdfjs-dist` (client-side)
- **AI Engine:** `@google/genai` (server-side API routes)
- **PPTX Export:** `pptxgenjs` (client-side)
- **Penyimpanan Lokal:** `IndexedDB` + export/import `.json`

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js 20+
- API key gratis dari [Google AI Studio](https://aistudio.google.com/)

### Langkah Instalasi

1. Clone repository ini:
   ```bash
   git clone https://github.com/learnwithevan/kitabslide.git
   cd kitabslide
   ```

2. Pasang dependensi:
   ```bash
   npm install
   ```

3. Salin `.env.example` menjadi `.env.local`, lalu isi `GEMINI_API_KEY`:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_api_key
   GEMINI_OCR_MODELS=gemini-3.5-flash,gemini-3.5-flash-lite
   GEMINI_DISCUSSION_MODELS=gemini-3.5-pro,gemini-3.5-flash
   ```

4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

5. Buka `http://localhost:3000` di browser.

---

## Deploy ke Vercel

1. Impor repository ini ke [Vercel](https://vercel.com/new).
2. Tambahkan tiga Environment Variables yang sama pada pengaturan proyek Vercel:
   - `GEMINI_API_KEY`
   - `GEMINI_OCR_MODELS`
   - `GEMINI_DISCUSSION_MODELS`
3. Deploy. Setiap push ke branch `main` akan otomatis memicu build dan deployment baru.

---

## Struktur Direktori

```text
src/
├── app/
│   ├── api/
│   │   ├── ocr/route.ts          # Endpoint OCR & terjemahan literal
│   │   └── discussion/route.ts   # Endpoint slide pembahasan kontekstual
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── KitabSlideApp.tsx         # Orkestrasi tab, state, IndexedDB, JSON
│   ├── UploadTab.tsx             # Metadata, toggle harakat, upload & antrean OCR
│   ├── EditorTab.tsx             # Editor side-by-side scan & blok teks
│   ├── DiscussionTab.tsx         # Generator & editor slide pembahasan
│   ├── ExportTab.tsx             # Pilihan tema, pratinjau 16:9, ekspor .pptx
│   └── SaveProjectModal.tsx      # Modal simpan .json (opsional sertakan gambar)
├── lib/
│   ├── ai.ts                     # Helper Gemini + fallback chain multi-model
│   ├── pdf.ts                    # Render PDF ke gambar & kompresi ekspor
│   ├── pptx.ts                   # Pembuatan deck .pptx & auto-split
│   ├── storage.ts                # IndexedDB & validasi arsip .json
│   └── utils.ts                  # Utilitas umum
└── types/
    └── project.ts                # Definisi tipe TypeScript proyek
```

---

## Dokumentasi

Spesifikasi produk lengkap tersedia di [PRD.md](./PRD.md).
