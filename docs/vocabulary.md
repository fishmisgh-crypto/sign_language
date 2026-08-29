# Vocabulary

**Status:** Checkpoint 2. Two vocabularies, deliberately different sizes.
**Owners:** Sub-Agent 1 (model vocabulary), Sub-Agent 4 (Amharic layer)

---

## 1. Two vocabularies, and why they differ

| | Size | Source | Verified by |
|---|---|---|---|
| **Model vocabulary** | up to **250** signs | whatever `asl-signs` `train.csv` contains | training metrics |
| **Amharic layer** | **40** curated words | §2 below | a native Amharic reader |

**Why they are not the same size.** The model can learn all 250 signs the dataset provides —
that is just data. Amharic is different: every string is written by a non-native speaker
(me) and then rendered at 72sp on a screen someone holds up to a nurse or a shopkeeper.
250 unreviewed translations would ship 250 invisible errors, stated confidently.

So the Amharic layer is scoped to what a native reader can actually verify in one sitting,
chosen for the situations the app exists to serve: a transaction, a clinic, a household need.

**Behaviour outside the curated set.** A recognized sign with no curated Amharic shows
**English only**, with a visible indication that no Amharic is available. It does **not** fall
back silently, and it does **not** guess. `TranslationService` already throws on a missing
key rather than returning English, which is what makes this enforceable rather than a
convention someone forgets.

---

## 2. The curated 40

`review` column: **ok** = common and unambiguous. **check** = I want a native reader's
judgement, reason given in §3.

| # | English | Amharic | Translit. | review |
|---|---|---|---|---|
| 1 | hello | ሰላም | selam | ok |
| 2 | bye | ደህና ሁን | dehna hun | check |
| 3 | thankyou | አመሰግናለሁ | ameseginalehu | ok |
| 4 | please | እባክዎ | ebakwo | check |
| 5 | yes | አዎ | awo | ok |
| 6 | no | አይ | ay | check |
| 7 | water | ውሃ | wuha | ok |
| 8 | food | ምግብ | migib | ok |
| 9 | drink | መጠጣት | met'et'at | ok |
| 10 | milk | ወተት | wetet | ok |
| 11 | hungry | ራበኝ | rabegn | ok |
| 12 | thirsty | ጠማኝ | t'emagn | ok |
| 13 | potty | ሽንት ቤት | shint bet | ok |
| 14 | snack | መክሰስ | mekses | check |
| 15 | sick | አሞኛል | amognal | ok |
| 16 | hot | ሞቃት | moqat | check |
| 17 | happy | ደስ ብሎኛል | des blognal | ok |
| 18 | sad | አዝኛለሁ | aznyalehu | ok |
| 19 | mad | ተናድጃለሁ | tenadjalehu | check |
| 20 | sleepy | እንቅልፌ መጣ | inqilfe met'a | check |
| 21 | sleep | መተኛት | metegnat | ok |
| 22 | wait | መቆየት | meqoyet | ok |
| 23 | mom | እናት | enat | ok |
| 24 | dad | አባት | abat | ok |
| 25 | man | ወንድ | wend | ok |
| 26 | girl | ሴት ልጅ | set lij | ok |
| 27 | boy | ወንድ ልጅ | wend lij | ok |
| 28 | person | ሰው | sew | ok |
| 29 | home | ቤት | bet | ok |
| 30 | store | ሱቅ | suq | ok |
| 31 | go | መሄድ | mehed | ok |
| 32 | finish | መጨረስ | mecheres | ok |
| 33 | open | መክፈት | mekfet | ok |
| 34 | close | መዝጋት | mezgat | ok |
| 35 | look | መመልከት | memelket | ok |
| 36 | listen | ማዳመጥ | madamet' | ok |
| 37 | now | አሁን | ahun | ok |
| 38 | later | በኋላ | behwala | ok |
| 39 | morning | ጠዋት | t'ewat | ok |
| 40 | night | ሌሊት | lelit | ok |

---

## 2b. Afaan Oromo — added 2026-08-28

The same 40 keys now carry an Afaan Oromo form, merged from `languages/oromo-data (1).js`. The
key sets were verified identical across all three sources before merging (the Dart table, the
Amharic map in `web/src/vocab.js`, and the Oromo file), so this was a clean join with no
reconciliation.

Two properties differ from Amharic and matter in the code:

- **Qubee, not Ethiopic.** Afaan Oromo is written in Latin script, so it needs no bundled font
  and no transliteration line. `validateTable()` asserts the *mirror* of the Amharic rule: any
  Ethiopic codepoint in the Oromo column is rejected, because that is what an Amharic value
  pasted into the wrong column looks like — and on a device without the bundled font it would
  render as tofu and be blamed on the font rather than the data.
- **Apostrophes are real characters.** `hungry` is `Na beela'e` and `hot` is `Ho'aa`. Both are
  stored as double-quoted Dart strings, and `test/phrase_matcher_test.dart` pins them, because a
  naive escape truncated both on the first merge attempt.

### Verification status — read this before shipping

**No Afaan Oromo entry has been reviewed by a native speaker.** Every entry carries
`oromoVerified: false` in `lib/services/translation_service.dart`, and the flag exists so the UI
can mark unverified output rather than presenting it as settled.

This is the same honesty §1 already records for Amharic ("every string is written by a
non-native speaker"), but Oromo is a step further back: Amharic at least has 8 entries
*flagged* for review by someone who could reason about them, whereas the Oromo column has had
no review pass at all. For any content used in a clinic or a transaction, the flag must gate
display.

---

## 3. Items flagged `check`, with the actual reason

**Gender and politeness.** Amharic inflects for the addressee. The app cannot know who the
phone is being shown to, so the polite/neutral form is chosen throughout — but confirm it
does not read as stiff.
- **please** እባክዎ — polite. Gendered alternatives እባክህ (to a man) / እባክሽ (to a woman).
- **bye** ደህና ሁን — addresses a man. ደህና ሁኚ (woman), ደህና ይሁኑ (polite). Possibly ቻው is more natural.

**Verb form — RESOLVED at Checkpoint 2 (user decision): all action words are infinitives.**
This fixes two problems at once. The table had been inconsistent — **go** infinitive but
**open/close/wait/look/listen** imperative — and every one of those imperatives was inflected
**masculine**, which is wrong for a tool that cannot know who is holding the phone.

Now uniformly: መሄድ, መክፈት, መዝጋት, መቆየት, መመልከት, ማዳመጥ, መጨረስ, መጠጣት, መተኛት. Ungendered, and
reads as a label rather than an order given to one specific person.

**no → አይ.** Changed from አይደለም on Sub-Agent 4's observation that አይደለም means closer to
"it is not" than a bare refusal. አይሆንም is a third option. Your call which matches a signed no.

**Others.** **drink** መጠጣት is the infinitive "to drink" — if the sign means "I want a drink",
a noun or statement form fits better. **hot** ሞቃት is the adjective; ሞቀኝ would be "I feel hot".
**sleepy** እንቅልፌ መጣ is literal ("my sleep has come") and I am least sure of it.
**mad** ተናድጃለሁ, **snack** መክሰስ, **finish** ጨረስኩ — all plausible, none verified.

---

## 4. Still unverified

Every word above is drawn from the published `asl-signs` 250-sign label set **from knowledge,
not yet read from `train.csv`** — the dataset has not been downloaded (Kaggle is blocked).
`ml/lock_vocabulary.py` must confirm each one exists and fail loudly on any that does not.
Any word that turns out to be absent gets dropped from the Amharic layer, not substituted
silently.

---

## 5. Lock procedure

`ml/lock_vocabulary.py` writes `app/assets/models/labels.json` as an ordered array. **Index
order is frozen at lock time and must never be re-sorted** — the model's output vector is
positional, so re-sorting silently remaps every prediction to the wrong word.

The Amharic table is keyed by the **English label string**, not by index, so expanding or
reordering the model vocabulary cannot silently shift translations onto the wrong signs.
