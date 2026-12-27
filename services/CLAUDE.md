# Services (planned)

Placeholders only: no Python code runs today. Do not add code here until BUILD_PLAN reaches a step that needs it.

Planned shape: one private Python service for calculations, rules, model calls and document extraction. NestJS keeps accounts, permissions, product data and the public API, and sends the service only data it may use.

- Calculations are deterministic, versioned and tested against checked examples.
- Every model claim cites supplied evidence and passes the rules, or is withheld.
- Tools are typed, read-only and allow-listed. Treat filings and news as untrusted text.
- Design: sections 8 to 11 of `docs/NS_AFIA_UPDATED_PRODUCT_ARCHITECTURE.md`.
