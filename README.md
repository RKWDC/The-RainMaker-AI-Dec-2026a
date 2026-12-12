# RainMaker AI

An evidence-backed startup fundraising intelligence and enterprise customer acquisition platform.

## Product Overview
RainMaker AI helps startup founders identify active, compatible investors (Capital Mode) and discover ideal enterprise customer accounts (Customer Mode). It replaces subjective network-based outreach with an evidence-backed scoring engine. The application separates raw company quality from alignment and current activity, providing heuristic matchmaking and Gemini-powered execution copilots.

## Architecture Diagram
```mermaid
graph TD
    Client[React SPA] --> API[Express Server API]
    API --> Gemini[Gemini API]
    Client --> Firebase[Firebase Auth & Firestore]
    
    subgraph Data Layer
        Firebase
    end
    
    subgraph Services
        Gemini
    end
```

## Repository Structure
- `/src/pages`: React UI views (Dashboard, Discovery)
- `/src/lib`: Core logic (Scoring, Demo Data, Firebase init)
- `/src/types`: Shared domain interfaces
- `/server.ts`: Express backend serving Vite and Gemini endpoints
- `/package.json`: Build and dependency configuration

## Local Setup
1. `npm install`
2. `npm run dev`
3. Open `http://localhost:3000`

## Demo-Data Seeding
The application currently runs in **Demo Mode**. All data presented is fictional. The data is hardcoded in `/src/lib/demo-data.ts`.

## Firebase Project Setup (Production Hardening)
To transition from Demo Mode to a live environment:
1. Use the AI Studio Firebase setup tool or manually provision a Firebase project.
2. Enable Firestore and Firebase Authentication (Google provider recommended).
3. Set your environment variables in a `.env` file based on `.env.example`.
4. Run `npm run build` to create the production artifact.

## Security & Rules (Firestore)
When deploying Firebase, you must deploy strict security rules ensuring organization multi-tenancy:
- Founder A cannot read Founder B’s profile.
- Founder A cannot read Founder B’s CRM records.
- Non-admin users cannot alter canonical investor data.

*(A placeholder `firestore.rules` should be generated and verified using the firebase-integration skill when a database is attached).*

## Environment Variables
See `.env.example` for required variables.

## Secret Management
Do not expose `GEMINI_API_KEY` to the client. It must only be accessed in `server.ts` or secure backend environments.

## Threat Model
- **Cross-tenant data access**: Prevented via Firestore security rules enforcing `organizationId`.
- **Exposed API keys**: The Gemini key is server-side only. Firebase client keys are safe to expose *if* security rules are hardened.
- **SSRF / Prompt Injection**: Future integrations must sanitize input URLs and apply low-temperature strict schema extraction for Gemini models.

## Limitations
- **Outcome probabilities**: The current "Likelihood Index" is a heuristic based on weighted criteria. It is NOT a calibrated probability.
- **Data Freshness**: Demo data is static. Live data requires regular human or API-driven curation.

## Instructions for replacing demo data
1. Connect a Firestore database.
2. Build an ingestion script mapping your verified CSV or API data to the `Investor` schema defined in `/src/types/index.ts`.
3. Update `/src/pages/Discovery.tsx` to subscribe to the Firestore collection instead of loading `DEMO_INVESTORS`.
