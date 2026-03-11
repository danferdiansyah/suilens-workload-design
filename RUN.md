Cara Menjalankan

  Cukup satu perintah karena semuanya sudah di-Docker Compose:

  docker compose up --build

  Ini akan:
  1. Spin up 4 PostgreSQL databases
  2. Spin up RabbitMQ
  3. Build & run semua service (auto migrate via drizzle-kit push + seed data)
  4. Build & run frontend

  Setelah jalan, akses:
  - Frontend: http://localhost:5173
  - Catalog API: http://localhost:3001
  - Order API: http://localhost:3002
  - Inventory API: http://localhost:3003
  - RabbitMQ Management: http://localhost:15672 (guest/guest)