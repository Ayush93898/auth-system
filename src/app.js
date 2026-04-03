import express from "express";
import morgan from "morgan";
import authRouter from "../routes/auth.routes.js";
import cookieParser from 'cookie-parser'

const app = express();

// middlewares
app.use(express.json());
app.use(morgan("dev"));
app.use(cookieParser())
/**
 * Morgan is a debugging and monitoring tool.
 * t's not required, but in an auth backend it gives you visibility into who's hitting your routes and whether they're succeeding or failing.
 */

// Routes
app.use("/api/auth", authRouter);

export default app;
