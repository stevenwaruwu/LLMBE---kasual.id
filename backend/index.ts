import 'dotenv/config';
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import aiRouter from "./routes/ai";


console.log("HF_API_KEY loaded:", process.env.HF_API_KEY ? "YES" : "NO");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));


app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }
      log(logLine);
    }
  });

  next();
});

// ---------------- Routes ----------------
app.use("/api/ai", aiRouter); // <== ini yang bikin /api/ai/chat aktif

// optional seeding function (biarkan tetap ada)
async function runDatabaseSeeding() {
  try {
    await new Promise(resolve => setTimeout(resolve, 2000));

    const { seedDatabase } = await import("./seed");
    const { seedUsers } = await import("./userSeed");
    const { createIndexes } = await import("./db-indexes");

    console.log("Starting database seeding...");
    await seedDatabase();
    await seedUsers();
    await createIndexes();
    console.log("Seeding completed");
  } catch (error) {
    console.error("Seeding error:", error);
    console.log("Continuing without seeding...");
  }
}

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    console.error("Error occurred:", err);

    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    const acceptHeader = req.get("Accept") || "";
    if (acceptHeader.includes("text/html")) {
      res.status(status).send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Error ${status}</title>
          </head>
          <body>
            <h1>Error ${status}</h1>
            <p>${message}</p>
            ${process.env.NODE_ENV === 'development' ? `<pre>${err.stack}</pre>` : ''}
          </body>
        </html>
      `);
    } else {
      res.status(status).json({ message });
    }
  });

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ==== FIXED LISTEN SECTION ====
  const port = parseInt(process.env.PORT || "5000", 10);

  server.listen(port, "localhost", () => {
    log(`Server running at http://localhost:${port}`);
    // runDatabaseSeeding(); // aktifkan kalau mau auto seed
  });

})();

// debug env check (boleh dihapus nanti)
console.log("DB URL:", process.env.DATABASE_URL);
