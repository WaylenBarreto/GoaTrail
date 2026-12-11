# GoaTrail

An integrated cybercrime intelligence, complaint intake, and multi-agency investigation command platform connecting victims, police investigators, banking nodal desks, and system administrators to trace fraud trails and accelerate fund recovery.

---

## Key Capabilities

- **Public Landing & Live Complaint Tracker**: Immediate fraud reporting modal, real-time complaint lookup (`CS-2026-00142` etc.), platform telemetry, and interactive portal entry cards.
- **Victim Portal**: Track case timelines, inspect reported vs. frozen vs. recovered balances, submit supplementary statements, and seal uploaded evidence files with client-side **SHA-256** cryptographic hashing.
- **Police Investigator Portal**: Triage active cyber cell queues, filter by priority, trace linked UPI handles and multi-hop mule bank accounts on an interactive **SVG Fraud Network Graph**, and dispatch freeze directives to banking nodal desks.
- **Bank Officer Portal**: Acknowledge incoming police freeze requests, record partial/full holds or court-authorized recovery releases, attach SHA-256 verified bank compliance documents, and inspect the compliance audit trail.
- **Super Administrator Portal**: Govern connected cyber cells and partner bank nodal desks, inspect cross-portal case metrics, filter searchable compliance audit logs, and export filtered logs to CSV (`goatrail-audit-logs.csv`).
- **Mobile-First Responsive Shell**: Fixed bottom mobile portal switcher (`Home`, `Victim`, `Investigate`, `Bank`, `Admin`), mobile-adapted case tap cards, bottom-sheet modals, and WebGL2 `<SpecularButton />` interactive glass actions.

---

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS (`@import "tailwindcss";`)
- **Motion & Shaders**: Motion (`motion/react`) with reduced-motion support, WebGL2 `SilkShaderCanvas`, and React Bits `<SpecularButton />` (`src/components/SpecularButton.tsx`)
- **Persistence**: Local state hydrated with Goa regional baseline case records and persisted in browser `localStorage`

---

## Project Structure

```text
src/
├── App.tsx                             # Root portal router, modal state, and localStorage sync
├── index.css                           # Theme tokens, Tailwind config, and .specular-button styles
├── components/
│   ├── SpecularButton.tsx              # WebGL2 edge-lit glass button component (React Bits)
│   ├── SilkShaderCanvas.tsx            # Interactive monochrome silk WebGL background shader
│   ├── LandingView.tsx                 # Public landing, live tracker, and portal directory
│   ├── VictimPortalView.tsx            # Victim complaint tracking and SHA-256 evidence vault
│   ├── InvestigatorPortalView.tsx      # Case triage, fraud network graph, and bank directives
│   ├── BankOfficerPortalView.tsx       # Nodal freeze coordination and compliance log
│   ├── AdminPortalView.tsx             # Super administrator command, institutions, and CSV logs
│   ├── MobilePortalBar.tsx             # Mobile bottom tab navigation bar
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
