# R0.12 — original ANC history real Muse trial (manual only)

R0.11 #63 merged de177afe3a94ec931d9ceaaa0b96afefdfb21131, three PR workflows passed.
Run 46313700856 artifact 15330987051, tested commit
cf880a6b0efb3f0aae0d5808fc05b3d91a26b158 and tree e929cfbb7537d0cc0db79980d5acd85b47f31299
match merged tree. 141 original commits, 67 merge commits, 16,422 historical
path rows, max 254 per commit. Baseline 3,115,031 bytes SHA-256
90cfb89ded0de876d7de1b45a6b234733ab9d4c5bea807c7d204e1f65721de91. Verified downloaded bytes. Report SHA-256
57c2dd50e16126bcbb73433f2daa20e99a689a7da4bd22dd039c444f9be05e36.

The manual original-history workflow rebuilds that exact baseline before
installing Muse, using the same fixed original ANC pin 857d2000248b801a154a7ade44af4de70b38f173.
No synthetic commits in source; no shallow history, no rewriting original
repository. Only the disposable clone's main moves to the reviewed ancestor;
origin removed. Rebuild and compare the baseline again after Muse.
Use code domain, merge-preserving import, scoped R0.11 raw read limits,
independent stored parent/path/blob hashes, no-push export into separate
Git mirror, final snapshot and status audit and existing packet with
opt-in ANC history profile. Legacy packet default remains unchanged.
Bound baseline and output to 32 MiB, import log to legacy 1 MiB.
No per-object diagnostic stdout files in expanded capture; structured
readbacks, digest-only blob evidence and failure stderr retained. If
capture fails before report creation, lack of evidence is not a Muse defect.

## Run after review and merge

GitPorch Actions: Muse × ANC R0.12 Original History Pilot (manual only).
Inputs: RUN_DISPOSABLE_ANC_FULL_HISTORY_TEST, exact original ANC pin,
independently inspected current installer SHA-256. Script hash pins only
installer bytes, not release artifacts/dependencies; review actual installer
and installed version. No credentials supplied, isolated runner HOME;
third-party installer not sandboxed. No live run dispatched by this PR.
CI tests guards only and existing Git-only preflight. No remote creation,
account registration, signing, push or payment. R0.10 snapshot trial
remains separate and its legacy 1 MiB raw blob limit remains a blocker.
Do not present original-history readback success as verification of
original Git signatures, authorship, executable metadata inside Muse,
or full export ancestry. Final Git export checks snapshot only.
No history secret/license audit or publication approval from a green run.
