# R0.11 — ANC original-history qualification, Git side first

R0.10a #62 merged 7bc8b3c548c287121b53d77d28133dfe35f0c60b; both workflows green.
Artifact 15330931633 (run 46313208414), tested commit
7abd2cc3887650141ca7efe815cc3a64b1acd454 matches merged tree 42a17f99b1667bec5e31ac55d618facc78c5bf5f.
Exact 254-path tree verified, original unchanged. Original ANC fixed
pin 857d2000248b801a154a7ade44af4de70b38f173 has 141 reachable commits,
394 tree objects, 338 unique blobs, 13,641,808 unique blob bytes and
3,020,008 largest blob bytes. Original ancestry not imported.
R0.4 96-commit cap is exceeded. R0.7 capture also has 256 unique
blob and 1 MiB raw read caps. No universal limit increase.

New opt-in ANC-specific profile: 192 commits, 512 unique blobs,
512 paths/commit, 8 MiB/blob, 64 MiB cumulative blob bytes.
Git baseline requires exact pinned main SHA/tree and nonshallow source.
Existing defaults unchanged. Readback capture and comparison accept
explicit profile only through library calls, require pinned 141-row
baseline, validate imported commit coverage before capture and cap
snapshot paths/raw bytes. Labels are not authentication. Existing CLI
and evidence packet retain legacy limits. No actual Muse readbacks
executed with expanded profile; follow-up must wire bounded 32 MiB
baseline/readback receipt handling, diagnostics and packet integration
to manually approved workflow. Existing R0.10 manual snapshot trial
also needs a separately scoped larger blob-read cap for its largest
3 MB image; do not assume old R0.7 limits will pass it.

New CI clones the public repository without checkout, checks out
the pinned original main only inside disposable clone, removes origin,
then independently generates full original ancestry and every
historical path/raw-byte digest under the expanded profile. No Git
history rewriting, no installer, no source execution, no publication.
Reject octopus merges, require complete bounded baseline; no proof of
Muse fidelity or secret clearance. Baseline contains public path/hash
metadata, not raw file bytes. CI pending.

Next: actual baseline receipt review, complete manual readback harness,
review installer bytes and release pin, then separately approve a
no-push trial. No production sync or MPay action.
