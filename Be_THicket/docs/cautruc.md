backend/
├── prisma/
│ ├── migrations/
│ ├── schema.prisma
│ └── seed.ts
│
├── src/
│ ├── common/
│ │ ├── constants/
│ │ ├── decorators/
│ │ ├── dtos/
│ │ ├── enums/
│ │ ├── exceptions/
│ │ ├── filters/
│ │ ├── guards/
│ │ ├── interceptors/
│ │ ├── interfaces/
│ │ ├── middleware/
│ │ ├── pipes/
│ │ ├── types/
│ │ └── utils/
│ │
│ - config/
│ │
│ │
│ ├── database/
│ │ ├── prisma.module.ts
│ │ └── prisma.service.ts
│ │
│ ├
│ │
│ ├── modules/
│ │ ├── auth/
│ │ ├── users/
│ │ ├── roles/
│ │ ├── teams/
│ │ ├── competitions/
│ │ ├── seasons/
│ │ ├── stadiums/
│ │ ├── stands/
│ │ ├── sections/
│ │ ├── seats/
│ │ ├── matches/
│ │ ├── match-seats/
│ │ ├── seat-holds/
│ │ ├── orders/
│ │ ├── payments/
│ │ ├── tickets/
│ │ ├── check-ins/
│ │ ├── promotions/
│ │ ├── refunds/
│ │ ├── staff-assignments/
│ │ ├── notifications/
│ │ ├── support/
│ │ ├── news/
│ │ ├── reports/
│ │ ├── settings/
│ │ └── audit-logs/
│ │
│ ├── app.controller.ts
│ ├── app.service.ts
│ ├── app.module.ts
│ └── main.ts
│
├── test/
│ ├── integration/
│ ├── e2e/
│ ├── performance/
│ ├── fixtures/
│ └── helpers/
│
├── dist/
├── node_modules/
├── .env
├── .env.example
├── .gitignore
├── .dockerignore
├── .prettierrc
├── eslint.config.mjs
├── Dockerfile
├── nest-cli.json
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.build.json
└── README.md
Thư mục Chức năng
prisma/ Quản lý schema, migrations và dữ liệu khởi tạo
src/ Toàn bộ mã nguồn Backend
common/ Các thành phần kỹ thuật dùng chung
config/ Quản lý cấu hình và biến môi trường
database/ Kết nối và quản lý Prisma Client
infrastructure/ Tích hợp Redis, BullMQ, email, storage
modules/ Các module nghiệp vụ của hệ thống
test/ Kiểm thử tích hợp, E2E và hiệu năng
dist/ Mã JavaScript sau khi build TypeScript
node_modules/ Các thư viện đã cài đặt
