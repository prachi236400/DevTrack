import express from "express";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { apiRouter } from "./routes/index.js";

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use("/api/v1", apiRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
