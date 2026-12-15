import { startServer } from "./server.js";

const { server, config } = startServer();
server.on("listening", () => {
  const { port } = server.address();
  console.log(`UMKM OS backend berjalan di http://localhost:${port}`);
  console.log(`Database: ${config.dbPath}`);
  console.log(`Frontend dilayani dari: ${config.serveFrontend && config.frontendDir ? config.frontendDir : "(terpisah)"}`);
});
server.on("error", (err) => {
  console.error("Server gagal berjalan:", err.message);
  process.exit(1);
});
process.on("SIGINT", () => server.close(() => process.exit(0)));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
