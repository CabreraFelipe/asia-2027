# Synthetic V10.6 backup fixtures (no real data)
Regenerate: `node metele/tools/backup-fixtures/make.mjs` (uses the real V10.6 `make844` to build + encrypt and `read844` to re-validate). Test: `node --test 'metele/tools/backup-fixtures/*.test.mjs'`.
`out/manifest.json` has each passphrase plus expected counts (and `inspectLegacy88`'s own inventory). The content is deterministic. Salt, IV and `created` change on every run.
- `empty`: minimal diary `{body,diet,work}`, PRO modules at revision 0 (exported as `empty84()`/`seedGym()`), all prefs and coach keys null.
- `small`: 30 days of weights, diet days with foods, 9 original-slot workouts, 2 progress photos (JPEG).
- `full`: 120 days, Xiaomi composition + perimeters, 2 custom routines (`routines826`, slots 4–5), PRO gym (30 sessions, custom routine, warmups, watch link, plan), recipes, favorites, journal, goals/profile/nutrition103, schedule829, programmes102, coach + presentation keys, preferences module.
- `photos-heavy`: 6 progress photos + 2 Xiaomi captures of ~200 KB each (envelope ~2.2 MB, above the 1.4 MB cloud limit, under the local limits).
- `edge`: weight-only day, `photo:null`/PNG photos, empty-string diet fields, null kg/reps sets, `kg:0` bodyweight set, empty set list, workout without `durationSec`, unicode/emoji notes.
- `corrupt`: valid `small` envelope with one ciphertext byte flipped: decrypt must fail.
