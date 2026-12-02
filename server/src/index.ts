import express, { type NextFunction, type Request, type Response } from "express";
import { checkHost, requireJson } from "./security.js";
import { goalsRouter } from "./routes/goals.js";
import { tasksRouter } from "./routes/tasks.js";
import { focusRouter } from "./routes/focus.js";
import { statsRouter } from "./routes/stats.js";
import { recurrencesRouter } from "./routes/recurrences.js";

const app = express();
app.disable("x-powered-by");    // no need to tell anyone which framework answers

// Keep other websites out: the API has no login (see security.ts)
app.use(checkHost);
app.use(requireJson);

app.use(express.json());
// A request without a JSON body gets an empty object, so the routes can always read req.body
app.use((req, _res, next) => {
    req.body ??= {};
    next();
});

// req = request, everything the browser sends (URL, query parameters + JSON body)
// res = response, object to send something back (res.json(), res.status(404))
// Each HTTP change is one req and res.
app.get("/api/health", (req, res) => {
    res.json({ ok: true });
});

app.use("/api/goals", goalsRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/focus", focusRouter);
app.use("/api/stats", statsRouter);
app.use("/api/recurrences", recurrencesRouter);

// Any other address under /api
app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
});

// express.json() rejects a bad body (broken JSON, more than 100 kB, …) with an error like this
interface ClientError extends Error {
    status: number;
    expose?: boolean;           // true when the message is safe to send back
}

function isClientError(err: unknown): err is ClientError {
    return err instanceof Error && "status" in err && typeof err.status === "number"
        && err.status >= 400 && err.status < 500;
}

// Any error thrown in a route ends up here. A bad request gets its own 4xx answer; anything
// else is a bug: log it, and keep the details on the server.
// (Express knows it's an error handler because it takes 4 arguments.)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (isClientError(err)) {
        res.status(err.status).json({ error: err.expose ? err.message : "Bad request" });
        return;
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the server" });
});

// Two ports, two separate programs.
// 127.0.0.1 = only this computer can reach the API. There is no login, so keep it that way.
const HOST = process.env.HOST ?? "127.0.0.1";
const PORT = Number(process.env.PORT ?? 3001);
app.listen(PORT, HOST, () => {
    console.log(`API running on http://${HOST}:${PORT}`);
});
