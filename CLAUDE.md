# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Desktop Pomodoro timer + daily task list app built with Electron. UI language is Chinese (zh-CN).

## Commands

```bash
cd pomodoro-app
npm start          # launches the Electron app (equivalent to: npx electron .)
npm install        # install dependencies
```

There is no test runner, linter, or build step configured. The app runs directly from source.

## Architecture

Single-window Electron app with context-isolated renderer:

- `main.js` — Main process. Creates the BrowserWindow, handles IPC for data persistence (JSON file at `%APPDATA%/pomodoro-timer/data.json`) and system notifications.
- `preload.js` — Exposes `electronAPI` (loadData, saveData, showNotification) to the renderer via contextBridge.
- `renderer/app.js` — All UI logic: timer state machine, todo list CRUD, audio feedback (Web Audio API), keyboard shortcuts (Space = start/pause, R = reset).
- `renderer/index.html` — Two-panel layout: left = timer circle + controls, right = task list.
- `renderer/style.css` — CSS variables define the color theme (warm light palette).

Data flow: renderer calls `window.electronAPI.*` → IPC invoke → main process reads/writes JSON file.

## Notes

- Electron downgraded from v33 to v28.3.3 to fix binary download issue with npmmirror.
- When reinstalling, set `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/` to ensure binary downloads correctly.
- GPU cache warnings on startup (`cache_util_win.cc`) are non-fatal and can be ignored.
