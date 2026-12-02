import type { NextFunction, Request, Response } from "express";
import { isIP } from "node:net";

// The API has no login (Focus is a personal app), so these two checks keep web pages from
// other sites away from it. Devices that can reach the API, like a phone while
// `npm run dev:phone` runs, can still use all of it: see "Security" in the README.

// 1. Only answer requests addressed to "localhost" or to an IP address. Otherwise a web page
//    could point its own domain at 127.0.0.1 ("DNS rebinding") and then read and change
//    everything, just like the app does.
function isAllowedHost(hostname: string | undefined): boolean {
    if (!hostname) return false;
    const name = hostname.replace(/^\[(.*)\]$/, "$1");     // "[::1]" → "::1"
    return name.toLowerCase() === "localhost" || isIP(name) !== 0;
}

export function checkHost(req: Request, res: Response, next: NextFunction) {
    if (isAllowedHost(req.hostname)) {
        next();
        return;
    }
    res.status(403).json({ error: "Requests must be addressed to localhost or an IP address" });
}

// 2. Requests that send data must send JSON. A page on another site can make the browser post
//    a form or plain text to any address without asking. Sending JSON needs the API's
//    permission first (a CORS preflight), and the API never gives it.
const SENDS_DATA = new Set(["POST", "PUT", "PATCH"]);

export function requireJson(req: Request, res: Response, next: NextFunction) {
    const type = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
    if (!SENDS_DATA.has(req.method) || type === "application/json") {
        next();
        return;
    }
    res.status(415).json({ error: "Send the request body as JSON (Content-Type: application/json)" });
}
