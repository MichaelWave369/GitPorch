# Muse bridge R0.10 — ANC HARBOR publication pilot

**No-push, manual-only, exact-tree snapshot qualification.** Gabriel's
instructions establish source distribution as separate from MPay. Reuse
GitPorch R0.4/R0.7 history and raw-blob readbacks, snapshot/status audits
and evidence packet rather than create a new bridge.

ANC HARBOR M1 #59 merged; 40/40 workflows passed. Its reviewed inventory
artifact 15327964945 covers original Git commit 857d2000248b801a154a7ade44af4de70b38f173, tree
e14b0baaee979c3f48c3a560666720aeb140956a, 254 files, 13,307,972 bytes, inventory digest
61d1e01612b0d95c7ac2f0e98847895b46b48fca33a6050b3df3eda94cf86ceb.
Seven review flags (five PNGs, DOCX, out/.gitkeep); no credential-pattern
flags. Not comprehensive secret/license/history review. M1 itself and
later commits are deliberately not in this fixed baseline.

Existing historical verifier caps 96 commits, 512 paths per commit,
2048 unique blobs, 8 MiB per blob, 64 MiB total. No cap increases.
For first qualification, pack only approved tree and blobs into a
fresh no-remote Git repository and create a clearly labeled parentless
snapshot commit. Exact Git tree equality required. Original commit and
reachable history count recorded, but original commits, signatures and
authorship are NOT imported. Never publish this as the original history.
Full-history qualification is a distinct later task; do not shallow-clone
and pretend ancestry is complete. R0.9 Vibe remains separate.

After merge, manually dispatch workflow **Muse × ANC R0.10 Exact Tree
Snapshot Pilot (manual only)** with:
- disposable_approval: RUN_DISPOSABLE_ANC_MUSE_TEST
- anc_main_sha: 857d2000248b801a154a7ade44af4de70b38f173
- installer_sha256: separately inspected current Muse installer SHA-256.

Inspect https://musehub.ai/install.sh before computing its digest; never
reuse stale hashes. The script hash does not pin downloaded dependencies.
Workflow verifies approval/pins before checkout or install, uses public
Git clone in ephemeral runner, isolated HOME, no stored credentials,
explicit code domain, --preserve-merge-commits and --no-push. It reads
back the single synthetic commit and every stored raw blob, exports
to a separate Git mirror, runs existing audits and saves evidence on
success/failure. No source code is executed and no push/hub connect.
The installer is executable third-party code, not sandboxed; only
execute after review. Ordinary PR CI only tests local Git mechanics.
No Muse trial yet. No remote repository creation or publication.

Next: review actual import/export results, any unsupported files,
and whether the current CLI preserves the full ANC history within
a separately approved expanded budget. Then review exact remote
target/visibility, authorization and signing with operator-owned
identity. Publication is a separate explicit decision.

## R0.10a — public Git-only preflight

GitPorch #60 and #61 merged at d7e3c26414bfa9965c7b8ddd561775db3fff99a8; main regression and Pages
runs 46312881261 and 46312881004 succeeded. New CI independently
clones the fixed public ANC source without checkout, calls the existing
snapshot constructor and verifies exact tree, 254 paths, isolated
parentless commit, and unchanged source refs/worktree status. It also
counts original reachable commits and unique Git objects, sums
uncompressed unique blob sizes, and compares metadata against the
existing R0.4 limits without expanding them. Per-commit path limits,
historical file contents, author signatures and Muse behavior are
not validated by this metadata census. No Muse install or execution,
credentials, remote push, or publication. The snapshot test uses
a public GitHub clone; no ANC code runs.

Current official Muse getting-started docs (reviewed 2026-11-29)
describe MUSE_VERSION and MUSE_SHA256 release controls in addition
to the installer-script hash. The docs show a 0.2.4rc11 example,
not necessarily the active version. Exact installer bytes could not
be retrieved in this review. Manual trial remains held until the
operator reviews the actual installer and supplies its SHA-256.
