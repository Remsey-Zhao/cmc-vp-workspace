# CMC VP Search Intelligence — encrypted static share

This repository hosts an encrypted static build of the CMC VP executive search workspace.

- The host stores UI code and `seed.enc.json` (AES-256-GCM ciphertext).
- `js/data.js` and the access key are deliberately not included.
- Enter the access key on the landing page to decrypt the dataset in the browser.

## Dataset version

`2026.12-real-v1` — updated 2026-12-13.

- **84 candidates**: 60 public-source candidates (current role confirmed by a public source; career/team/comp still require verification), 24 public-source hypotheses from the China mapping, **0 synthetic demo candidates**.
- **73 companies**: 24 China antibody/ADC/CDMO companies, global pharma/CDMO, and real companies added from the public-source candidate pool.
- **119 evidence records**: each real candidate has a source URL and access date; evidence status is `partial` unless a second independent source exists.

## Important

Public names and titles can change. Current role confirmation is not a full background check. Verify employment, reporting line, team size, B2B/BLA ownership and peptide project scope before outreach. This is not a production search system.

If you need access, contact the project owner. Do not commit the key or paste it into an issue.
