# AGENTS.md — 04-teslo-shop

Backend de tienda: productos, autenticación JWT con roles, archivos y WebSockets.

## Stack

- NestJS 11.0.1
- TypeScript 5.7.3
- RxJS 7.8.1
- TypeORM 0.3.25
- PostgreSQL (pg) 8.16.3
- Socket.IO 4.8.1
- Jest 29.7.0

## Comandos

Gestor de paquetes: `pnpm`.

| Comando | Ejecuta |
|---|---|
| `pnpm run build` | `nest build` |
| `pnpm run format` | `prettier --write "src/**/*.ts" "test/**/*.ts"` |
| `pnpm start` | `nest start` |
| `pnpm run start:dev` | `nest start --watch` |
| `pnpm run start:debug` | `nest start --debug --watch` |
| `pnpm run start:prod` | `node dist/main` |
| `pnpm run lint` | `eslint "{src,apps,libs,test}/**/*.ts" --fix` |
| `pnpm test` | `jest` |
| `pnpm run test:watch` | `jest --watch` |
| `pnpm run test:cov` | `jest --coverage` |
| `pnpm run test:debug` | `node --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand` |
| `pnpm run test:e2e` | `jest --config ./jest-e2e.json` |
| `pnpm run test:e2e:watch` | `jest --config ./jest-e2e.json --watch` |
| `pnpm run test:e2e:cov` | `jest --config ./jest-e2e.json --coverage` |

## Estructura

| Ruta | Contenido |
|---|---|
| `src/auth/` | Registro/login, JWT strategy, guards, decoradores `@Auth`, `@GetUser` |
| `src/products/` | Productos e imágenes (TypeORM) |
| `src/files/` | Subida y entrega de archivos |
| `src/messages-ws/` | Gateway Socket.IO |
| `src/seed/` | Datos iniciales |
| `test/e2e/` | Pruebas end-to-end |

## Arquitectura

- Prefijo `api`, CORS habilitado, Swagger configurado en `main.ts`.
- TypeORM + PostgreSQL con `autoLoadEntities`.

## Convenciones

- Un módulo por dominio: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`, `entities/`.
- Validación con `class-validator` y `ValidationPipe` global (`whitelist`).
- Recurso nuevo: `nest g res <nombre>` y registrar en `app.module.ts`.
- Proteger rutas con `@Auth(ValidRoles.x)`.

## Precauciones

- `synchronize: true`: no usar así en producción.
- Seed: `GET /api/seed`.
- Consumido por `Angular/09-teslo-shop` y clientes React/Flutter.
- Variables de entorno: `DB_PASSWORD`, `DB_NAME`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `PORT`, `HOST_API`, `JWT_SECRET`. No versionar valores reales.

Más detalle en [README.md](./README.md).
