# LevelUp

Aplikasi produktivitas *local-first* berbasis desktop (React, Vite, dan Tauri v2) yang memantau proses aplikasi/game target secara *real-time*, mengelola sesi dengan *hard-stop* dan *task-gating*, serta memunculkan *lock overlay* dan alarm saat sesi berakhir atau batas tercapai.

## Fitur Utama

- **Pemantauan Proses Target (`sysinfo`)**: Mendeteksi proses aktif di sistem secara berkala berdasarkan *keyword* target agar status sesi berjalan akurat.
- **Manajemen Sesi & Kuota**: *Countdown timer*, pencatatan durasi sesi, pengurangan kuota harian, sistem XP, serta alarm audio saat sesi selesai.
- **Hard-Stop, Task-Gating & Lock Overlay**: Memicu *overlay* dan mengarahkan jendela aplikasi ke *foreground* (`show`, `unminimize`, `setAlwaysOnTop`, `setFocus`) melalui `tauriOsBridge` ketika kondisi pemicu terpenuhi atau sesi berakhir.
- **Integrasi System Tray & Penyimpanan Lokal**: Mendukung operasional *background*/*tray* dan penyimpanan data lokal tanpa bergantung pada *cloud* eksternal.

## Struktur Monorepo

`levelup-app/
├── apps/
│   └── desktop/               # Aplikasi desktop Tauri v2 (@levelup/desktop)
│       └── src-tauri/
│           ├── capabilities/  # Izin Tauri v2 (termasuk core:window:allow-*)
│           └── tauri.conf.json
├── packages/
│   └── ui/                    # Frontend React + Vite (@levelup/ui)
│       └── dist/              # Hasil build aset web (diacu oleh frontendDist)
└── .gitignore`

Prasyarat
Node.js & npm

Rust (rustc dan cargo) beserta dependensi Tauri v2 untuk platform target (Windows/Linux/macOS)

Menjalankan Aplikasi
1. Mode Development
Jalankan dari folder apps/desktop (atau sesuaikan dengan script di package.json):

`cd apps/desktop
npm run tauri dev`

2. Build Produksi
Pastikan aset UI di packages/ui/dist sudah di-build sebelum menjalankan tauri build (frontendDist diarahkan ke ../../../packages/ui/dist dari apps/desktop/src-tauri):

Bash
# 1. Build UI package
`npm run build --workspace=@levelup/ui`

# 2. Build aplikasi desktop Tauri
`cd apps/desktop
npm run tauri build`
