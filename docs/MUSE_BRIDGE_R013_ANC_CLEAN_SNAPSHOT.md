# Muse bridge R0.13 — clean ANC snapshot qualification

ANC #78 merged 29ee06c974c1fa5e4a683d2c26134b6b3f06de47,
tree 56fa0e634f6be3de5687aeeb3485f3325332d89d; 59/59 green workflows.
Current source census: 321 regular Git blobs, 1105529 path-counted
bytes. Benchmark pin 9a074bf23a3edd7df1584c4c1d07ff3d43b5216e,
tree 90a5384b1f123e2a8b2de91288137a929d3c4eb2; all 113 benchmark
members match Git blob IDs and modes in the distribution tree.
These are distinct identities: the full distribution includes
harness, documentation, license and workflows; not all files are
benchmark input.

R0.13 reuses the exact-tree parentless snapshot constructor with
new explicit pins. It verifies regular UTF-8 blobs, safe ASCII paths,
blob IDs, SHA-256 per file, active-scope terminology, exact historical
notice and root license blob IDs, the benchmark membership, full
manifest equality, single synthetic commit/no remote/no extra refs,
stored versus reachable object IDs, strict fsck, unchanged source
refs/status and deterministic repeat construction. No cap expansion.
Old history is not exported. No source code is executed.

This is a Git-only review candidate, not a rights clearance,
credential audit or actual Muse import. The historical notice
remains by design; documents contain historical references and
benchmark runners require original Git objects that are intentionally
absent in the snapshot. Do not promise all historical tests reproduce
from a one-commit Muse clone. GitHub remains source of record.
Do not use old R0.10/R0.12 workflows to publish the clean revision:
their pins and purpose differ. No installer, Muse execution, account
connection or publication in this CI. Report only, no source pack
uploaded. Next: separate explicit no-push Muse trial on this exact
snapshot with reviewed installer/release and full byte readbacks;
then separate operator approval of destination/visibility and rights.
