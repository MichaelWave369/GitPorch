# Muse R0.13 — Operation Coinherence

GitPorch is the migration vehicle for a curated fourteen-repository fleet.
No new bridge repository. R0.1–R0.12 history-fidelity experiments and their
limits remain unchanged. R0.13 uses the R0.10 tree-only packing strategy in
a separately bounded publication profile, not the original-history trial.

## Real operator precedent: ANC

On December 1, 2026 the operator reported a successful public ANC release:
source commit 3e39616c5b446a797ffe309811cec0cc3828af08; tree
90bbb2a3e6d96addad397739c9bda5c3d209e3cd; 341 files, 1,182,213 bytes;
review digest 04c1f7e8213c82519ec1ac4006575caad9718411cb5666af7181a9834424e0a2.
Fresh Git commit 616e8ef401f41bda3131a1aa52fcd19d668ef8be; Muse head
sha256:644ae16018220ec5d00edc5a636fa536286967fe212541acb5a9eb3271457bfb.
Operator reported 341/341 working-tree byte matches, zero Git drift, one
semantic-analysis success and a matching server-acknowledged push head.
[Public ANC preview](https://musehub.ai/michaelwave369/anc).
The old CLI was rejected for MSign v1; after upgrade repository creation
and push succeeded. Do not reuse the old installer/version as a requirement.
These are operator-reported observations, not a new independent remote
readback, licensing clearance or completed HARBOR comparison.

## Fleet scope

See config/muse-fleet-r013.json for observed main pins and proposed public
slugs. GitPorch first, Agentora second, PhiMadaPrime third. Agentora's
destination is the owner's official namespace; no access to or deletion of
another publisher's copy. The GitPorch pin is R0.12, intentionally preceding
this tooling. For an R0.13 release, explicitly select the reviewed merged
commit with plan GitPorch WORKSPACE --pin EXACT_MERGED_SHA. The override must
be reachable from cloned main and is bound into the review digest.
No moving main selection, full-history import or automatic updates.

## Operator commands (WSL)

Use the already upgraded and authenticated Muse CLI, Node 20+, Git.
Review the CLI version and identity locally; do not expose credentials.

    export PATH="$HOME/.local/bin:$PATH"
    node --version
    muse --version
    muse auth whoami --hub https://musehub.ai
    mkdir -p "$HOME/coinherence-launch"
    npm run muse:fleet -- list
    npm run muse:fleet -- plan GitPorch "$HOME/coinherence-launch"

Run from a trusted GitPorch R0.13 checkout. The plan clones only the named
GitHub repository's main (no checkout, tags or submodules) into a fresh
workspace subdirectory. It reads the exact configured commit, not latest
main, and creates review.json with file paths, modes, byte counts, Git
blob IDs, SHA-256 digests and limited review hints. No Muse invocation,
remote creation, push or source-code execution at planning time.

Review the whole pinned source and manifest: retained code/asset
redistribution rights, notices, private data, credentials, configuration,
copyright and licensing. The binary/path/private-key-pattern hints are
incomplete, not a secret scanner or license audit; lack of hints is NOT
clearance. Resolve all questionable material before proceeding. If a
source change is needed, select and qualify a new explicit pin rather
than dropping files silently. Review evidence stays outside the snapshot.

    cat "$HOME/coinherence-launch/gitporch/review.json"
    sha256sum "$HOME/coinherence-launch/gitporch/review.json"

Only after review, substitute the printed exact digest:

    npm run muse:fleet -- prepare GitPorch "$HOME/coinherence-launch" <DIGEST> --rights-reviewed
    npm run muse:fleet -- import GitPorch "$HOME/coinherence-launch" <DIGEST>

Prepare rechecks the whole manifest and source; packs only the selected
tree and blobs; creates one new, explicitly synthetic parentless Git
commit with deterministic snapshot attribution/date (not original author
identity); materializes raw bytes without checkout filters; and checks
tree, parentlessness, lack of remotes and the exact working tree. No
historical objects intended in the release. Import uses a new disposable
Muse code repository, local bridge import and checkout, checks one root
commit, exact Git metadata, zero Git drift, stored manifest path set,
and every working-tree byte; then invokes semantic analysis. It records
the actual CLI version and imported Muse head. It does not independently
cat-object every stored byte or verify Muse executable modes, original
attribution/signatures, semantic analysis quality, or any remote state.

Only after reviewing the imported receipt, explicitly authorize a public
repository and transfer for that exact head:

    npm run muse:fleet -- publish GitPorch "$HOME/coinherence-launch" <DIGEST> --publish-public <MUSE_HEAD>

This action rechecks the source and import, requires the authenticated
michaelwave369 identity, refuses an existing origin, sets the public
signing hub and connects, creates the intended fresh public repository,
adds only the exact origin, and pushes main without force. A publication
receipt is written only if the push summary and remote tracking head
match. Inspect the public repository separately for independent remote
readback. CLI output formats are intentionally strict, based on the
observed ANC operator session and existing R0.7 readback contracts. A
format change or failed command stops the stage. No secret/key export or
raw presigned URL logging by this utility. The user may inspect the
native CLI separately. A failed publish can leave a created remote or
even accepted push; check remote state before doing anything else. No
automatic retries, overwrites, force push or deletion. No bulk approval.
No remote actions in normal PR tests.

## Boundaries

This distinct fleet profile accepts at most 20,000 tracked regular blobs,
16 MiB per blob and 128 MiB aggregate source bytes, with a 12 MiB review
manifest. It rejects LFS pointers, symlinks, submodules, reserved Muse/Git
paths, unsupported modes and unsafe/case-colliding filenames. Large
repositories or assets may need a separately reviewed future profile.
No silent truncation. Source clone histories can be larger than the
snapshot profile; use adequate local disk. Git and Muse must be trusted
local executables. Workspaces must be operator-controlled, not shared
with untrusted concurrent processes. Failed local stages can leave
incomplete fresh directories; inspect or select a new workspace instead
of deleting existing data automatically. All publication is manual,
one explicit repository and approved digest/head at a time. CI fixtures
test local Git mechanics only. Real Muse import/publication for the
fourteen repositories has not been performed by this PR.

## R0.13a — resume after rc15 receipt format change

The first real GitPorch fleet import reported one commit, zero Git drift,
and matching Git metadata. Muse 0.2.4rc15 returned camelCase bridge status
fields where the original verifier expected snake_case. The observed
Git commit was 70064ee1ea96645b3bf88003f16d747e6a23c2a3; the Muse head was
sha256:2212a3e8228100a96d2050be5a7bd9fc96684aa4b7887a58053a2d2e563d82e5.
No publication or verified imported receipt was produced by that attempt.

The verifier now accepts both field spellings without accepting missing
or conflicting values. Stored commit and snapshot camelCase variants are
covered by synthetic fixtures, not yet observed live. Explicit null
parent fields, exact IDs, exact path set and working-tree byte checks
remain required. Unexpected schemas fail closed.

From the updated trusted GitPorch tool checkout, use:

    npm run muse:fleet -- resume GitPorch "$HOME/coinherence-launch" 6ea664091d537adca38fe0cd1e7f0fe1b25489571d71f0f0a28b9066ecae2c43 sha256:2212a3e8228100a96d2050be5a7bd9fc96684aa4b7887a58053a2d2e563d82e5

Resume does not initialize, checkout, reimport, delete, or push. It
requires the unchanged review and prepare receipts, a fresh imported
receipt location, existing Muse directory, no origin, and the explicit
expected head. It re-verifies the import, runs local semantic analysis,
and rechecks before writing imported.json. The original reviewed source
pin is intentionally unchanged; upgrading the migration tool does not
silently upgrade the publication payload. If any readback differs, stop
and inspect the native CLI output. No remote operations in resume.
