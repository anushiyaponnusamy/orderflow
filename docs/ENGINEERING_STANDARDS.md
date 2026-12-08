# OrderFlow - Engineering Standards

## 1. Architecture

We follow a modular monolith architecture.

Each business module should follow:

Controller -> Service -> Repository -> Database

Responsibilities:

- Controller: Handles HTTP requests and responses.
- Service: Contains business logic and rules.
- Repository: Handles database access through Prisma.
- Routes: Maps HTTP endpoints to controllers.

Use classes and constructor dependency injection.
Avoid unnecessary inheritance and global mutable state.

## 2. TypeScript Standards

- Enable strict TypeScript checking.
- Never use `any`; prefer unknown and proper types.
- Use type imports when importing types only.
- Use .js extensions in relative imports for NodeNext ESM.
- Avoid non-null assertions unless justified.
- Keep functions focused and small.

## 3. API Standards

- Use RESTful resource naming.
- Validate external inputs with Zod.
- Use consistent API response structures.
- Use centralized error handling.
- Include request IDs in logs and error responses.
- Never expose stack traces or internal errors to clients.

## 4. Database Standards

- PostgreSQL is the source of truth.
- Use Prisma migrations for schema changes.
- Never use prisma db push as the normal migration workflow.
- Use transactions for operations requiring atomicity.
- Store monetary values as integer paise.
- Add appropriate unique constraints and indexes.
- Never trust prices or inventory values supplied by the frontend.

## 5. Security Standards

- Hash passwords using a secure password-hashing algorithm.
- Validate JWT signatures and expiration.
- Enforce role-based authorization.
- Never store plaintext passwords or API secrets.
- Never commit .env files.
- Validate and sanitize external input.
- Avoid logging passwords, tokens, or sensitive information.

## 6. Testing Standards

Use Vitest for unit and integration tests.

Test:

- Successful business operations.
- Invalid inputs.
- Missing resources.
- Database failures.
- Duplicate requests.
- Inventory concurrency.
- Payment failure and inventory release.
- Background job retries.

Target at least 80% coverage for critical business logic as the project matures.

## 7. Logging Standards

Use Pino for structured logging.

Every request should include a request ID.

Log:

- Important business events.
- Unexpected errors.
- Background job failures.
- Payment and order status transitions.

Never log secrets or sensitive customer data.

## 8. Git Standards

Use Conventional Commits.

Examples:

- feat(products): add product listing
- feat(orders): implement order creation
- fix(inventory): prevent overselling
- test(orders): add idempotency tests
- refactor(common): improve error handling
- chore(ci): configure automated checks
- docs(api): document endpoints

## 9. Code Quality Checks

Before pushing code, run:

npm run check
npm run build

Every pull request must pass automated CI checks.

## 10. Business-Critical Rules

- Never allow inventory to become negative.
- Never create duplicate orders for the same idempotency key.
- Never charge a customer twice for the same order.
- Never expose another customer's order information.
- Failed payments must release reserved inventory.
- Background jobs must support retries safely.
- Order status transitions must follow valid business rules.
