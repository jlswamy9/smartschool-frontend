# SmartSchool Lite

A mobile-first school administration frontend for student onboarding and fee collection, integrated with the SmartSchool Lite API.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. The API defaults to the current hosting origin. Set `REACT_APP_API_BASE_URL` only when the backend is hosted on a different origin.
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
- Payments are recorded against a due and student payment history is loaded from the due payment endpoint. Receipt PDFs are rendered from the on-screen receipt, so downloaded and shared PDFs use the same layout; printing uses that same receipt view.
- Student administrators can bulk onboard up to 500 students using the CSV template and `/students/bulk` endpoint. The upload validates required column names and leaves row validation and batch atomicity to the API.
- Fee schedules support monthly, quarterly, annual, and term cycles. Student-specific fee structures are preferred over class schedules during due generation. An admin can adjust an existing receipt amount; the API recalculates the balance and the UI updates it from payment history.
- School administrators can update the school profile and upload a PNG/JPEG school logo and authorized signature at exactly 100 × 100 pixels. Tenant-authenticated logo and signature content endpoints supply the images for the workspace and receipts.
- Password changes use the tenant or platform endpoint for the authenticated user. School administrators can also queue WhatsApp announcements for all opted-in parents or a selected class and refresh delivery status.
- The dashboard fee metrics use the fee summary endpoint; payment and due lists provide totals when the summary response does not include those values.

The backend base URL defaults to the current hosting origin. Restart the development server after changing `.env.local`.

## Validate

```bash
npm test -- --watchAll=false --runInBand
npm run build
```
