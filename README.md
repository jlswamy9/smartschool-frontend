# SmartSchool Lite

A mobile-first school administration frontend for student onboarding and fee collection. The current build is a standalone demo: it uses local sample data and browser storage, and is ready to connect to the SmartSchool Lite API when available.

## Run locally

```bash
npm install
npm start
```

The app opens at [http://localhost:3000](http://localhost:3000). Any non-empty email and password work in the demo sign-in form.

## Included workflows

- School dashboard with student, admissions, and fee collection summaries
- Searchable and filterable student directory, student profiles, admission status review, and CSV export
- Four-step student onboarding with a locally saved draft, duplicate warning, optional document upload, and compressed image previews
- Class fee structures, fee due generation, partial or full payment recording, and printable receipts
- Responsive navigation and browser-local persistence for demo changes

## Demo data and API integration

Student, fee, and payment changes are saved in `localStorage` on the current browser. Admission drafts are also saved locally so they can be resumed on the same device. File selection and image previews are local only; uploads are not sent to storage, and demo sign-in does not authenticate with a server. No API or background sync is configured yet.

Replace the demo state and sign-in handler in `src/App.tsx` with the API contracts from the SmartSchool Lite PRD before using this app with real school data.

## Validate

```bash
npm test -- --watchAll=false --runInBand
npm run build
```
