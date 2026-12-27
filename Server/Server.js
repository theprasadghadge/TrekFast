import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, assertRuntimeConfig } from "./src/config.js";
import { ApiError } from "./src/utils/apiError.js";
import route from "./src/Routes/Route.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
  })
);

if (config.corsOrigins.length) {
  const allowedOrigins = new Set(config.corsOrigins);
  if (config.appUrl) allowedOrigins.add(config.appUrl);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new ApiError(403, "Origin not allowed by CORS"));
      },
      credentials: true,
    })
  );
} else if (!config.isProduction) {
  // Local development convenience; production is same-origin by default.
  app.use(cors());
}

app.use(
  express.json({
    limit: "1mb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(morgan(config.isProduction ? "combined" : "dev"));

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
  });
});

// ---------- API ----------
app.use(route);

// ---------- Static client ----------
if (fs.existsSync(config.clientDir)) {
  app.use(express.static(config.clientDir, { index: false, dotfiles: "deny" }));
  const htmlDir = path.join(config.clientDir, "HTML");
  if (fs.existsSync(htmlDir)) {
    app.use(express.static(htmlDir, { index: "index.html", dotfiles: "deny" }));
  }
}

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

// ---------- Central error handler ----------
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  let status = Number(err?.status) || 500;
  let message = err?.message || "Server error. Please try again later.";

  if (err?.name === "MulterError") {
    status = 400;
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Each file must be 5 MB or smaller."
        : err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT"
          ? "Too many files uploaded."
          : "File upload failed.";
  } else if (err?.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(" ") || "Invalid data.";
  } else if (err?.name === "CastError") {
    status = 400;
    message = "Invalid identifier.";
  } else if (err?.code === 11000) {
    status = 400;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || "record";
    message = `A record with this ${field} already exists.`;
  } else if (err?.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large.";
  } else if (err?.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body.";
  }

  if (status >= 500) console.error("Server error:", err);
  res.status(status).json({ message });
});

async function startServer() {
  assertRuntimeConfig();

  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    console.warn("Warning: Razorpay keys are not configured. Payments will fail until they are set.");
  }

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 });
  console.log("Database connection successful");

  return app.listen(config.port, () => {
    console.log(`TrekFast server running on http://localhost:${config.port}`);
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
}

export { app, startServer };
export default app;
