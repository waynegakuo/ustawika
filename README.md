# Ustawika Health — Prior Authorization Portal

**Ustawika Health** is a multi-persona Utilization Management (UM) web application built with **Angular 22** (standalone components, Signals, lazy-loaded feature routes, and Vitest) that streamlines how healthcare prior authorization requests are submitted, triaged, decided, and audited.

Designed around strict **HIPAA privacy boundaries**, **feature-module isolation**, and **WCAG 2.1 AA accessibility**, the portal enforces clinical and operational guardrails at both the UI and simulated asynchronous service layers while persisting state across reloads via `localStorage`.

---

## Core Workflows & Personas

Use the **Persona Switcher** in the persistent top header to hot-swap between seeded user identities across all four roles without external SSO:

| Role (`RoleKey`) | Seeded Personas | Capabilities & Guardrails |
| :--- | :--- | :--- |
| **Provider Office** (`PROVIDER_OFFICE`) | **Dr. Kamau's Clinic** (`America/New_York`, EST)<br>**Maui Orthopedics** (`Pacific/Honolulu`, HST) | Clinic-scoped patient selection with inline coverage dates; multi-procedure intake (ICD-10 + dynamic CPT/HCPCS rows); clinic-IANA-timezone date bounds (`today` through `today + 365 days`); active coverage validation on the Planned Date of Service; hard validation for `<= 0` units and a soft confirmation modal for `> 30` units; field- and row-level rejection feedback. |
| **Clinical Reviewer** (`REVIEWER`) | **Nurse Reviewer Sarah** (RN)<br>**Dr. Omondi** (Reviewer & Treating Physician for Patient Amina)<br>**Dr. Patel** (MD) | Triage queue showing unassigned requests and own claimed cases; exclusive claiming lock; **Treating-Physician Conflict Guardrail** (UI conflict badge + disabled claim button + service-layer `403 Conflict`); independent per-procedure Approve/Deny with mandatory clinical denial reasons; atomic immutable decision submission (`APPROVED`, `DENIED`, `PARTIALLY_APPROVED`). |
| **Member (Patient)** (`MEMBER`) | **Patient Amina** | Patient-friendly authorization tracker showing Planned Date of Service, requesting clinic, and per-procedure statuses (`Pending`, `Approved`, `Denied`). Enforces **strict PHI & internal note redaction** at the data-projection layer (`MemberRequestDTO`) so `clinicalNote`, `denialReason`, reviewer names, and `auditLog` are omitted from component state and DOM. |
| **Operations Admin** (`OPS_ADMIN`) | **Ops Admin** | Global cross-clinic request oversight with status filters (`Unassigned`, `Claimed`, `Decided`), live **Reviewer Workload Summary**, conflict-safe reassignment of active `CLAIMED` requests, and a chronological **Immutable Compliance Audit Timeline** (`SUBMITTED`, `CLAIMED`, `REASSIGNED`, `DECIDED`). |

> **Phase 2 Extensibility (`AUDITOR`):** Navigation, route guards, default landing routes, and role capabilities are driven centrally by `ROLE_REGISTRY` (`src/app/core/config/role-registry.ts`). Adding a read-only Compliance Auditor role requires only registering it in `ROLE_REGISTRY`, seeding an Auditor persona, and adding a new lazy-loaded feature route module—without modifying existing role components.

---

## Architecture & Best Practices

The codebase follows Angular best practices and DRY principles with **zero cross-imports between role feature workspaces**:

```text
src/
├── styles/                          # Clinical design tokens (_tokens.scss) & responsive mixins (_mixins.scss)
├── styles.scss                      # Shared utility classes, accessible focus styles, cards, tables & forms
└── app/
    ├── core/                        # App-wide singletons & shell
    │   ├── config/role-registry.ts  # Central ROLE_REGISTRY (nav, landing routes, capability flags)
    │   ├── errors/                  # HIPAA-conscious global ErrorHandler (zero PHI logging)
    │   ├── guards/                  # Functional roleGuard & default role redirect
    │   ├── layout/app-shell/        # Sidebar + topbar shell, Persona Switcher, Reset Demo Data
    │   └── seed/                    # Synthetic seed clinics, personas, patients & PA requests
    ├── shared/                      # All reusable code (DRY)
    │   ├── models/                  # Domain models, API error types & MemberRequestDTO
    │   ├── pipes/                   # DisplayDatePipe (drift-free YYYY-MM-DD) & LocalTimestampPipe
    │   ├── services/                # StorageService (SSR-safe), PersonaService & PriorAuthApiService
    │   ├── ui/                      # Shared components (StatusBadge, AuditTimeline, ProcedureTable, AlertBanner, ConfirmDialog, EmptyState, PageHeader)
    │   └── utils/                   # Pure timezone, coverage, conflict, projection, validation & UUID helpers
    └── features/                    # Strictly isolated lazy-loaded role workspaces
        ├── provider/                # Clinic dashboard, multi-procedure intake, request detail
        ├── reviewer/                # Triage queue, line-item clinical review & decision workspace
        ├── member/                  # Strictly redacted member authorization tracker
        └── ops-admin/               # Global oversight, workload summary, reassignment & audit trail
```

### Compliance & Accessibility Highlights
- **HIPAA-Conscious Routing & Telemetry:** Detail views use opaque UUIDs (e.g. `/reviewer/requests/7c9e6679-7425-40de-944b-e07fc1f90ae7`) with no patient names, MRNs, or ICD-10 codes in paths or query strings, and zero PHI printed to `console.log`.
- **WCAG 2.1 AA:** Validation summaries use `role="alert"` / `aria-live="polite"`, field and procedure-row errors link via `aria-describedby` and `aria-invalid`, and all status badges pair color with clear icons and text labels.
- **Persistent State & Demo Reset:** Mutations persist in `localStorage` behind an async simulated API layer. Use **Reset Demo Data** in the top header at any time to restore the initial seed state.

---

## Quick Scenarios to Try

1. **Coverage Expiration Guardrail:** As **Dr. Kamau's Clinic**, open **New Authorization**, select **Marcus Vance** (coverage ends `Dec 31, 2026`), and enter a Planned Date of Service in `2027` to see field-level rejection feedback.
2. **High-Unit Soft Confirmation (`> 30` units):** Enter `45` units for CPT `97110` on the intake form to trigger the explicit confirmation dialog before submission completes.
3. **Treating-Physician Conflict Guardrail:** Switch to **Dr. Omondi** (`REVIEWER`). Patient Amina's unassigned request is flagged with `"Conflict of Interest: Treating Provider"` and cannot be claimed.
4. **Atomic Partial Approval:** Switch to **Nurse Reviewer Sarah**, open her claimed request (`PA-2026-1042`), mark CPT #1 **Approved** and CPT #2 **Denied**—notice **Submit Decision** remains disabled until a clinical denial reason is entered.
5. **Strict Member Redaction:** Switch to **Patient Amina** (`MEMBER`) to verify statuses are visible while clinical notes, denial reasons, reviewer names, and audit logs are completely omitted.
6. **Conflict-Safe Reassignment & Audit Trail:** Switch to **Ops Admin**, inspect a `CLAIMED` case, observe treating-physician conflict blocking in the reassignment dropdown, reassign to an eligible reviewer, and inspect the updated audit timeline.

---

## Development & Scripts

### Prerequisites
- Node.js 22+ and npm 11+

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm start
```
Open [http://localhost:4200/](http://localhost:4200/).

### Run Production Build
```bash
npm run build
```

### Run Unit & Component Tests (Vitest)
```bash
npm test
```
For a single non-watch CI test run:
```bash
npx ng test --watch=false
```
