# GoaTrail

An integrated cybercrime intelligence, complaint intake, and multi-agency investigation command platform connecting victims, police investigators, banking nodal desks, and system administrators to trace fraud trails and accelerate fund recovery.

---

## Key Capabilities

- **Public Landing & Live Complaint Tracker**: Immediate fraud reporting modal, real-time complaint lookup (`CS-2026-00142` etc.), platform telemetry, and interactive portal entry cards.
- **Victim Portal**: Track case timelines, inspect reported vs. frozen vs. recovered balances, submit supplementary statements, and seal uploaded evidence files with client-side **SHA-256** cryptographic hashing.
- **Police Investigator Portal**: Triage active cyber cell queues, filter by priority, trace linked UPI handles and multi-hop mule bank accounts on an interactive **SVG Fraud Network Graph**, and dispatch freeze directives to banking nodal desks.
- **Bank Officer Portal**: Acknowledge incoming police freeze requests, record partial/full holds or court-authorized recovery releases, attach SHA-256 verified bank compliance documents, and inspect the compliance audit trail.
- **Super Administrator Portal**: Govern connected cyber cells and partner bank nodal desks, inspect cross-portal case metrics, filter searchable compliance audit logs, and export filtered logs to CSV (`goatrail-audit-logs.csv`).
- **Mobile-First Responsive Shell & Dual Theme**: Unified React Bits `<JellyRadio />` spring-animated portal task bar on desktop (`TopTaskBar`) and touch-first mobile bottom bar (`MobilePortalBar`), Light and Dark mode toggle with inverted monochrome WebGL animations (dark waves on white in Light Mode, glowing waves on dark in Dark Mode), frosted-glass Track Complaint card, mobile-adapted case tap cards, bottom-sheet modals, and WebGL2 `<SpecularButton />` interactive glass actions.

---

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS (`@import "tailwindcss";`) with semantic `:root` / `.dark` theme tokens
- **Motion & Shaders**: Motion (`motion/react`) with reduced-motion support, React Bits `<JellyRadio />` spring task bar, WebGL2 `GradientWaves` (landing page background), WebGL2 `SilkShaderCanvas` (portal backgrounds), and React Bits `<SpecularButton />` (`src/components/SpecularButton.tsx`)
- **Persistence**: Local state hydrated with Goa regional baseline case records and persisted in browser `localStorage`

---

## Project Structure

```text
src/
├── App.tsx                             # Root portal router, persistent task bars, modal state, and localStorage sync
├── index.css                           # Light/Dark CSS tokens, Tailwind config, and WebGL/JellyRadio component styles
├── context/
│   └── ThemeContext.tsx                # Light/Dark mode state, localStorage persistence, and SpecularButton palette helper
├── components/
│   ├── BrandLogo.tsx                   # Theme-adaptive Goa Coastal Trail logo mark
│   ├── JellyRadio.tsx                  # React Bits spring-animated radio chip group for desktop & mobile task bars
│   ├── TopTaskBar.tsx                  # Persistent desktop navigation header with theme toggle & JellyRadio
│   ├── GradientWaves.tsx               # WebGL2 3D gradient waves background for LandingView
│   ├── SpecularButton.tsx              # WebGL2 edge-lit glass button component (React Bits)
│   ├── SilkShaderCanvas.tsx            # Interactive monochrome silk WebGL background shader (portals)
│   ├── LandingView.tsx                 # Public landing, frosted-glass live tracker, and portal directory
│   ├── VictimPortalView.tsx            # Victim complaint tracking and SHA-256 evidence vault
│   ├── InvestigatorPortalView.tsx      # Case triage, fraud network graph, and bank directives
│   ├── BankOfficerPortalView.tsx       # Nodal freeze coordination and compliance log
│   ├── AdminPortalView.tsx             # Super administrator command, institutions, and CSV logs
│   ├── MobilePortalBar.tsx             # Mobile bottom JellyRadio task bar
│   └── Modals.tsx                      # Portal switcher, fraud intake, supplementary info, history
├── data/
│   └── initialData.ts                  # Baseline complaint records, network clusters, and logs
├── types/
│   └── cybershield.ts                  # Shared TypeScript interfaces and portal types
└── utils/
    ├── crypto.ts                       # Browser SHA-256 digest & INR formatting utilities
    └── motion.ts                       # Shared compositor-only motion presets
```

---

## Local Development

Install dependencies and launch the development server:

```bash
npm install
npm run dev
```

Verify types and production build:

```bash
npm run lint
npm run build
```

---

## Deploying to Vercel

This project includes a preconfigured `vercel.json` for Vite static builds (`dist/`) and SPA routing:

1. Connect the repository in the Vercel dashboard (or run `npx vercel` from the project root).
2. Vercel automatically picks up `npm run build` and `dist` from `vercel.json`.
3. Static assets in `public/assets/` (including the Goa Coastal Trail logo and favicon) are served from `/assets/*`.

