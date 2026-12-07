# Security Policy

**Owner:** E. Karthickeyan — Sivasakthi Stores  
**Contact:** karthickeyan32@yahoo.co.in | +91 9841979392

## Sensitive Data Protection
- Databases, API keys, uploads, and build outputs in **Etsy & Amazon KDP Book Builder Studio** are blocked from git.
- All API keys, payment credentials, database passwords, and environment files (`.env`) are excluded via `.gitignore` and replaced with `.env.example` placeholders.
- Never commit live user databases, customer contacts, or production keystores.

## Reporting Vulnerabilities
Please report any security issues privately to **karthickeyan32@yahoo.co.in**.
