# Focus

Plan your days around your goals and track the time you actually focus.

Focus is a personal planner with a weekly board, a big focus timer and a weekly review, in a calm dark-blue design. It runs on your own computer: there are no accounts, and your data stays in a local SQLite file.

The idea and the look are inspired by the [Quest](https://web.quest.app/) app. Focus is an independent personal project, not affiliated with Quest, and all of its code is its own. If you want a complete, finished product, check out Quest itself.

![Home: today's tasks, split into tasks for your goals and other tasks](docs/screenshots/home.png)

## Features

- **Home**: today at a glance. Type a task, press Enter and pick its goal. The header shows your hours today and this week.
- **Plan**: one column per day. Scroll sideways through the weeks and drag tasks between days. Unfinished tasks move to today on their own.
- **Repeating tasks**: daily, on weekdays, weekly, monthly, or your own rule (every N days, weeks, months or years), until a date or for a number of times.
- **Focus**: a big timer for the task you're working on (`25:00`, then `1:05:00` after an hour). While it runs, a small timer shows in the menu on every page.
- **Goals**: what your time is for, each with a color, an icon, a weekly target and an 8-week trend line.
- **Review**: your week in numbers: one ring per weekly target, time per day and per goal, recent weeks and your longest tasks.

| Plan | Focus |
| --- | --- |
| ![Plan: one column per day, tasks you can drag between days](docs/screenshots/plan.png) | ![Focus: the big timer](docs/screenshots/focus.png) |
| **Goals** | **Task details** |
| ![Goals with icons, weekly hours and trend lines](docs/screenshots/goals.png) | ![Task panel with day, goal, repeat, time spent and notes](docs/screenshots/task.png) |

![Weekly review: targets as rings, time per day and goal, recent weeks](docs/screenshots/review.png)

## Getting started

You need [Node.js](https://nodejs.org) 22.22 or newer: the server uses Node's built-in SQLite, and React Router needs at least that version. It's developed with Node 26.

Clone or download this repository, then run in its folder:

```bash
npm install   # installs what the server and the client need
npm run dev   # starts the API and the app
```

Open <http://localhost:5173>. The first start creates the database file `server/focus.db`.

## Use it on your phone

While the app runs on your computer, your phone can use it too, as long as both are on the same Wi-Fi.

1. Start the app with `npm run dev:phone` instead of `npm run dev`.
2. The terminal shows a line like `Network: http://192.168.1.23:5173/`. Open that address in your phone's browser. You can add it to the home screen like an app.

If the page doesn't load:

- Your computer's firewall must let Node.js accept connections. Windows asks the first time; you can change it later under *Windows Security → Firewall & network protection → Allow an app through firewall*.
- A VPN can hide your computer from the local network. In NordVPN, for example, that's the "Invisibility on LAN" setting.

<img src="docs/screenshots/phone.png" alt="The app on a phone: today's tasks with the tab bar at the bottom" width="300">

There's no login, so while `dev:phone` runs, anyone on the same Wi-Fi can open the app. Use it at home, not on public Wi-Fi (see [Security](#security)). Dragging tasks needs a mouse; on the phone, open a task and change its date instead.

## How to use

1. **Create a goal** on the Goals page: a name, an icon, a color and, if you like, a weekly target in hours.
2. **Add tasks** on Home. Type a title and press Enter (or tap the arrow): your goals open below the field. Pick one with ↑ ↓ and Enter, or tap it. You can also pick the goal first with the goal button, or type `#` and part of a goal's name. Tasks without a goal go under "Other tasks". The arrow-to-line button decides whether new tasks go first or last in the day.
3. **Plan ahead** on the Plan page: add tasks to any day and drag them around. "Recurring tasks" lists everything that repeats.
4. **Click a task** to open its panel: day, goal, how it repeats, time spent and notes.
5. **Focus**: press ▶ on a task on Home, or pick one on the Focus page. Pause, resume, complete.
6. **Review** your week, and step back through earlier weeks with the arrows.

The funnel button filters tasks by goal and can hide completed ones. The eye button hides tasks without a goal.

## Project structure

```text
package.json         The scripts below. client and server are npm workspaces:
                     one install, one node_modules folder, one package-lock.json
client/              The app: React + Vite
  src/pages/         Home, Plan, Focus, Goals, Review
  src/components/    Task cards, panels, charts, …
server/              The API: Express + SQLite
  src/routes/        goals, tasks, recurrences, focus, stats
  src/security.ts    Keeps other websites away from the API
  requests.http      An example request for every endpoint
docs/screenshots/    The pictures in this README
```

## Scripts

Run these in the project folder:

| Command | What it does |
| --- | --- |
| `npm install` | Installs everything, for the server and the client |
| `npm run dev` | Starts the API on 127.0.0.1:3001 and the app on localhost:5173 |
| `npm run dev:phone` | The same, but your phone can open the app too (same Wi-Fi) |
| `npm run typecheck` | Checks the TypeScript of the server and the client |
| `npm run lint` | Lints the client with oxlint |
| `npm run build` | Builds the client for production (into `client/dist`) |

## Configuration

Everything works without settings. These environment variables change the defaults:

| Variable | Default | What it does |
| --- | --- | --- |
| `PORT` | `3001` | The port of the API |
| `HOST` | `127.0.0.1` | The address the API listens on. Keep it: there's no login (see [Security](#security)) |
| `FOCUS_DB` | `server/focus.db` | The database file, for example a copy to try things out |
| `API_URL` | `http://127.0.0.1:3001` | Where the app sends its `/api` requests. Set it together with `PORT` |

For example, to run the API on port 4000:

```bash
PORT=4000 API_URL=http://127.0.0.1:4000 npm run dev                      # macOS, Linux, Git Bash
$env:PORT=4000; $env:API_URL="http://127.0.0.1:4000"; npm run dev        # Windows PowerShell
```

## Your data

Everything is saved in `server/focus.db` on your computer, and the app sends nothing anywhere else. To back it up, copy that file while the app is stopped. To start over, stop the app and delete it.

The database file is in `.gitignore`, so your tasks never end up in the repository.

## Security

Focus is made for one person on their own computer, so it has no login. Instead, it keeps other websites in your browser away from your data:

- The API only listens on `127.0.0.1`, so other devices can't reach it.
- It only answers requests addressed to `localhost` or an IP address. A website can't point its own domain at your computer to get in (called "DNS rebinding").
- Requests that change data have to be JSON. A website can only send JSON to another address with that address's permission (CORS), and neither the API nor the app's dev server ever gives it.

What this doesn't protect against:

- While `npm run dev:phone` runs, every device on your Wi-Fi can open the app and change your data.
- Setting `HOST` to another address (like `0.0.0.0`) opens the API itself to your network.
- Programs on your computer can use the API just like the app does.
- The database file isn't encrypted.

## Built with

React 19, React Router, TypeScript, Vite, Express 5 and Node's built-in SQLite (`node:sqlite`).

Icons: [Lucide](https://lucide.dev) (ISC license). Font: [Inter](https://rsms.me/inter/) by Rasmus Andersson (SIL Open Font License 1.1). Both come in as npm packages, together with their licenses.

## License

[MIT](LICENSE)
