# SpecVerse

## Overview

- **Project name:** SpecVerse (computing device catalog & comparison platform)
- **AI assistant name:** Vera AI
- **Development mode:** Local-first (local PostgreSQL), designed for easy deployment later via environment variables.

## Folder Structure

- `frontend/` — React + TypeScript + Tailwind CSS (Vite)
- `backend/` — Node.js + Fastify + TypeScript + Sequelize + PostgreSQL
- `chatbot/` — Python + FastAPI + LangGraph + LangChain
- `scripts/` — Data import/sync scripts (e.g., BuildCores OpenDB JSON -> PostgreSQL)

## Architecture Rules

- **Single source of truth for DB:** Only `backend/` reads/writes PostgreSQL via Sequelize. `chatbot/` never connects directly to Postgres.
- **Auth:** Session-based authentication using `httpOnly` cookies stored in Postgres `sessions` table.
- **Vera AI flow:** Frontend -> `backend/` -> `chatbot/` -> `backend/` (saves prompt & reply in `chat_messages`).
- **Device schema:** Use a single `devices` table with `category`, `source`, `external_id` (unique constraint for upserts), and a `specs` JSONB column.
- **Config:** Always read DB URLs, secrets, and service URLs from `.env`—never hardcode localhost ports or credentials.
- **No Docker for now:** Run locally with existing local PostgreSQL.
