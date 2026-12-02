# Ustawika

## About Ustawika Health — Prior Authorization Portal

Before a patient can undergo certain medical procedures, their healthcare provider must obtain clinical approval from the patient's health plan—a process known as **Prior Authorization**.

**Ustawika Health** is a multi-persona Utilization Management (UM) web application that streamlines how prior authorization requests are submitted, triaged, decided, and audited. Designed around strict HIPAA privacy boundaries and role isolation, the portal coordinates four distinct clinical and administrative workflows in one unified system:

- **Provider Offices** submit multi-procedure authorization requests for their linked patients, validating active plan coverage on the planned date of service, timezone-accurate scheduling windows, and procedure unit thresholds in real time.
- **Clinical Reviewers** claim incoming requests from a shared triage queue, enforce treating-physician conflict-of-interest guardrails, and issue atomic, line-item approval or denial decisions with mandatory clinical justification.
- **Members (Patients)** track the real-time status of their requested procedures through a strictly redacted view that strips out internal clinical notes and reviewer deliberations.
- **Operations Admins** monitor reviewer workloads across clinics, reassign active cases, and inspect an immutable, actor-attributed audit trail for regulatory compliance.

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
