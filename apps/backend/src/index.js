import { startServer } from "./server.js";

const { server } = startServer();
server.on("listening", () => {
  const { port } = server.address();
  console.log(`UMKM OS server berjalan di http://localhost:${port}`);
});
server.on("error", (err) => {
  console.error("Server gagal berjalan:", err.message);
  process.exit(1);
});
process.on("SIGINT", () => server.close(() => process.exit(0)));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
