# SmartSchool Lite

A mobile-first school administration frontend for student onboarding and fee collection, integrated with the SmartSchool Lite API.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `REACT_APP_API_BASE_URL` to the backend origin (for example, `http://localhost:8080`).
3. Start the frontend:

   ```bash
   npm install
   npm start
   ```

The frontend calls the API under `/v1/api`. Sign in with an account configured in the backend. The backend must allow browser requests from the frontend origin (CORS).

## API workflows

- Login obtains a JWT, which is sent as a bearer token. “Remember this device” stores the token across browser restarts; otherwise it is limited to the current session.
- Students are loaded from the paginated student endpoint and searched/filtered through the API. Create and update admissions, verify/approve/reject status, upload files, inspect student details, and download documents use the collection’s student routes.
- School admins manage class masters through the class CRUD endpoints. Fee structures are linked to class masters by `class_id`; the admission form displays the selected class’s active mapped fee, and due generation asks the API to select the active class fee for the requested billing cycle.
- Fee structures are listed, created, and updated through the API. Fee dues are listed and generated for approved students one student at a time.
- Payments are recorded against a due, student payment history is loaded from the due payment endpoint, and the receipt PDF can be downloaded from the backend.
- The dashboard fee metrics use the fee summary endpoint; payment and due lists provide totals when the summary response does not include those values.

The backend base URL defaults to `http://localhost:8080`. Restart the development server after changing `.env.local`.

## Validate

```bash
npm test -- --watchAll=false --runInBand
npm run build
```
