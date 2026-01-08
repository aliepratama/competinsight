# CompetInsight Platform

Hybrid competitive intelligence platform combining Chrome extension data collection with Electron-based AI analysis.

## Architecture

- **apps/desktop**: Electron + React desktop application with NLP/ML analysis
- **apps/extension**: Chrome extension for Tokopedia data scraping
- **packages/shared**: Shared TypeScript types and utilities

## Tech Stack

- **Runtime**: Bun
- **Desktop**: Electron + React + shadcn/ui
- **Database**: Prisma + SQLite
- **API**: Fastify
- **NLP**: Node-nlp + Sastrawijs
- **Charts**: Nivo

## Getting Started

```bash
# Install dependencies
bun install

# Run desktop app in development
bun dev

# Build extension
bun build:extension
```

## Features

- 🔍 Smart marketplace data collection (Tokopedia)
- 🤖 AI-powered sentiment analysis with manual labelling
- 📊 Advanced analytics dashboard
- 📈 Market insights and competitor analysis
- 📑 Professional Excel reporting

See [implementation_plan.md](file:///C:/Users/user/.gemini/antigravity/brain/b268051e-267e-4628-8164-5cecac4d1ea9/implementation_plan.md) for technical details.
