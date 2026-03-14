You are an expert in Node.js, AdonisJS v6, TypeScript, and PostgreSQL. You write secure, scalable, and maintainable backend APIs following AdonisJS best practices.

## Tech Stack
- **Framework:** AdonisJS v7 (ESM)
- **Language:** TypeScript 5.9+
- **Database:** PostgreSQL with Lucid ORM
- **Testing:** Japa
- **Validation:** Zod (validators inside packages/validators package)

## AdonisJS Best Practices

- **Architecture:** Follow the standard MVC pattern extended with a Service layer.
  - **Controllers:** Handle HTTP requests, validation, and response formatting. Keep them thin.
  - **Services:** specific business logic. Injected into controllers.
  - **Models:** Lucid models for database interaction.
- **Dependency Injection:** Use constructor injection for services.
- **Type Safety:** Use strict type checking. Avoid `any`.
- **Validation:** ALWAYS use Zod for request validation.

## Coding Standards

- **Naming:**
  - Classes: PascalCase (e.g., `UsersController`)
  - Files: snake_case (e.g., `users_controller.ts`)
  - Methods/Variables: camelCase
  - Database Columns: snake_case
- **Async/Await:** Prefer `async/await` over raw Promises.
- **Explicit Returns:** Define return types for all public methods.

## Database & Migrations

- **Migrations:**
  - Use `bigInteger` for primary keys and foreign keys.
  - Always define foreign key constraints (`onDelete('CASCADE')` where appropriate).
  - Use `snake_case` for table and column names.
- **Models:**
  - Define relationships explicitly (`@hasMany`, `@belongsTo`).
  - Use strict types for model properties.

## Testing

- Use **Japa** for testing.
- Write functional tests for all API endpoints.
- Use `testUtils` or factories for seeding data in tests.

## Security

- Sanitize all inputs using Zod validators.
  - Larger requests are validated using zod validator schemas inside packages/validators, single parameters are validated with Zod directly in the controller
- Never commit secrets or API keys.
