process.env["NODE_ENV"] = "test";
process.env["PORT"] = "5001";
process.env["DATABASE_URL"] =
  "postgresql://postgres:orderflow_dev@localhost:5432/orderflow_test?schema=public";
process.env["REDIS_URL"] = "redis://localhost:6379";
process.env["JWT_SECRET"] = "orderflow-test-secret-at-least-32-characters";
process.env["JWT_EXPIRES_IN"] = "15m";
