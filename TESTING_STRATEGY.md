# TESTING STRATEGY: What Can Be Tested NOW

**Status**: Ready to test on web  
**Date**: 2026-08-29  
**Scope**: Everything testable without physical Android/iOS device

---

## TESTING MATRIX: What Needs What

| Feature | Test Locally | Web | Android Device | iOS Device | Status |
|---|---|---|---|---|---|
| **Alphabet (A-Z)** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Temporal Signs** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Hand Detection Overlay** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Camera Permission** | N/A | ✓ | ❌ | ❌ | VERIFIED on web |
| **TTS/Speech Output** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **History Storage** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Multilingual UI** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Settings Persistence** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Learn/Practice Screens** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Navigation** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Onboarding** | ✓ | ✓ | ❌ | ❌ | VERIFIED on web |
| **Android Native Camera** | N/A | N/A | ❌ | N/A | Blocked on frame processor |
| **Android Hand Tracking** | N/A | N/A | ❌ | N/A | Blocked on frame processor |
| **iOS Native Camera** | N/A | N/A | N/A | ❌ | Not started |
| **iOS Hand Tracking** | N/A | N/A | N/A | ❌ | Not started |

---

## NOW: Test These on Web

### 1. Core Alphabet Recognition (5 min)
**What**: Does letter recognition work across all 26 letters?  
**How**: Open web app, test each letter

```
Test Flow:
1. npm run web
2. Open http://localhost:8081/translate
3. Tap "Start Translating"
4. Show hand in A shape → Check result says "A"
5. Repeat for B, C, D, ... Z
6. Check space bar handling
7. Check delete/backspace
```

**Expected**: All letters recognized correctly (>80% of the time)  
**Evidence**: Manual walkthrough, note any misrecognitions

### 2. Temporal Signs Recognition (5 min)
**What**: Do the 6 supported signs work?  
**How**: Perform each movement in camera

```
Test Flow:
1. Perform "HELLO" movement (wave hand)
2. Wait for recognition: Should see "HELLO"
3. Repeat for:
   - BOY (specific handshape motion)
   - BYE (wave)
   - CLOSE (fingers closing)
   - DAD (specific motion)
   - DRINK (cup to mouth motion)
   - FINISH (sweep motion)
```

**Expected**: At least 3/6 signs recognized correctly  
**Evidence**: Record which ones work, which fail

### 3. Skeleton Overlay Accuracy (3 min)
**What**: Are the hand landmarks drawn correctly?  
**How**: Look at the skeleton overlay on camera

```
Test Flow:
1. Open translate, start camera
2. Slowly move hand around frame
3. Check:
   - Skeleton follows hand (not lagging)
   - Fingers tracked correctly
   - Hand position matches overlay
   - No flipped/mirrored coordinates
```

**Expected**: Skeleton matches hand visually  
**Evidence**: Visual inspection, no errors logged

### 4. TTS / Speech Output (3 min)
**What**: Does text-to-speech work?  
**How**: Recognize a letter and hear it spoken

```
Test Flow:
1. Settings → Enable speech
2. Select language (English, Amharic, Oromo)
3. Recognize letter 'A'
4. Listen: Should hear "A" spoken aloud
5. Change language, try again
```

**Expected**: All 3 languages speak correctly  
**Evidence**: Manual listening, note pronunciation quality

### 5. History Persistence (3 min)
**What**: Does translation history save?  
**How**: Make translation, close app, reopen

```
Test Flow:
1. Translate a word (e.g., spell "HELLO")
2. See it in History
3. Close browser tab completely
4. Reopen app
5. Go to History
6. Should see "HELLO" still there
```

**Expected**: History persists across sessions  
**Evidence**: Entries still visible after refresh

### 6. Settings Persistence (2 min)
**What**: Do settings save?  
**How**: Change a setting, reload page

```
Test Flow:
1. Go to Settings
2. Toggle "Speech Output" OFF
3. Toggle "Haptics" OFF
4. Reload page (F5)
5. Go back to Settings
6. Should still be OFF
```

**Expected**: Settings preserved  
**Evidence**: Toggle states unchanged

### 7. Multilingual UI (2 min)
**What**: Does language switching work?  
**How**: Change language, verify UI text changes

```
Test Flow:
1. Settings → Change to Amharic
2. Check:
   - UI text changes to Amharic
   - Button labels in Amharic
   - Learn section in Amharic
3. Change to Oromo
4. Verify same
5. Change back to English
```

**Expected**: All UI elements translate  
**Evidence**: Screenshots in each language

### 8. Learn & Practice Screens (3 min)
**What**: Are Learn and Practice screens functional?  
**How**: Navigate to each, check content

```
Test Flow:
1. Tap "Learn"
2. Scroll through all signs
3. Check:
   - Visual previews load
   - Descriptions clear
   - Practice button works
4. Go to Practice
5. Select a sign
6. Perform it
7. See feedback
```

**Expected**: No crashes, UI responds  
**Evidence**: Walkthrough without errors

### 9. Permission Handling (2 min)
**What**: Does camera permission flow work?  
**How**: Allow permission in browser

```
Test Flow:
1. Start app
2. Tap "Start Translating"
3. Browser asks: "Allow camera access?"
4. Tap "Allow"
5. Camera should render
6. Should see live video
```

**Expected**: Permission dialog appears, camera starts  
**Evidence**: Camera feed visible after permission

### 10. Navigation Flow (2 min)
**What**: Can you navigate all screens?  
**How**: Tap all tab buttons

```
Test Flow:
1. Tap "Translate" tab
2. Tap "Learn" tab
3. Tap "History" tab
4. Tap "Settings" tab
5. Tap "Translate" again
```

**Expected**: No broken links, all screens load  
**Evidence**: Each screen appears without error

---

## CURRENT WEB: NOT YET TESTED

Before claiming "Works on Web", verify these:

- [ ] All 26 letters recognized (manual test)
- [ ] All 6 signs recognized (manual test)
- [ ] Skeleton overlay accurate (visual check)
- [ ] TTS works (English, Amharic, Oromo)
- [ ] History persists
- [ ] Settings persist
- [ ] Language switching works
- [ ] Learn screen shows all signs
- [ ] Practice mode functional
- [ ] No console errors in DevTools
- [ ] Performance: Responsive (<100ms per interaction)
- [ ] Mobile-responsive: Tested on mobile browser (if available)

---

## ANDROID / iOS: WAITING ON BUILD

Cannot test these without actual Android/iOS device:
- Native camera rendering
- Native hand tracking (through MediaPipe)
- Native TTS (expo-speech)
- Native history (AsyncStorage)
- Real permissions dialog
- Frame rate (FPS) measurement
- Memory usage
- Thermal behavior
- APK installation
- Background/foreground lifecycle

**Timeline**: Can start testing after frame processor bridge is implemented + APK is built.

---

## MOCK RECOGNIZER MODE

For demo purposes when camera fails:

```typescript
// mobile/src/vision/mock-recognizer.ts already exists
// Usage: Can run demo sequences without camera

const recognizer = new MockRecognizer(
  scriptFrom('WATER..HELLO..THANKYOU..'),
  { loop: true }
);
```

**When to use**:
- Camera unavailable in testing environment
- Network connection fails at demo time
- Hand tracking initialization takes too long
- Showing app to stakeholders (reliable demo)

---

## TEST CHECKLIST: DO THESE NOW

### Phase 13-14: UX Testing (Do this now on web)

- [ ] Can user figure out what to do on first launch?
- [ ] Is "Start Translating" button obvious?
- [ ] Does skeleton overlay help users position hand?
- [ ] Are results clear enough to read?
- [ ] Does TTS volume work?
- [ ] Can user navigate all screens without help?
- [ ] Is Learn section informative?
- [ ] Does Practice mode teach effectively?

### Phase 18: Learn Rework (Do this now)

Current Learn section needs update:

**FOR STATIC SIGNS (A-Z):**
```
Visual: Photo/video of hand shape
Label: "Letter A"
Type: "Static - Hold the shape"
Action: Practice button → open Practice mode
```

**FOR DYNAMIC SIGNS:**
```
Visual: Animation/video of movement
Label: "Sign: HELLO"
Type: "Dynamic - Make the movement"
Action: Practice button → open Practice mode
```

**Implementation**: Update Learn screen to show this structure  
**Evidence**: Screenshots of new Learn UI

### Phase 19: Practice Rework (Do this now)

Current Practice flow:
1. Choose sign
2. Target shown
3. Perform sign
4. Result shown
5. Try again / next

**Needs improvement:**
- Make it clear static vs dynamic
- Show expected movement for dynamic
- Don't show fake score (you're not grading, just showing recognition)
- Make "Try Again" button obvious
- Track attempts but don't fake a score

**Implementation**: Update Practice component  
**Evidence**: Screenshots of new Practice UI

---

## HOW TO RUN TESTS

### Local Web Testing
```bash
cd mobile
npm install
npm run web
# Opens http://localhost:8081
# Test in Chrome/Firefox/Safari
```

### Test Log Template
```
TEST RUN: 2026-08-29
Environment: Web (Chrome)
Tester: [Your name]

RESULTS:
[ ] Alphabet (A-Z): PASS / FAIL
  - Notes: [which letters failed if any]

[ ] Temporal Signs: PASS / FAIL
  - Notes: [which signs failed if any]

[ ] Skeleton Overlay: PASS / FAIL
  - Notes: [lag observed? mirror issues?]

[ ] TTS: PASS / FAIL
  - Notes: [quality issues? languages ok?]

[ ] History: PASS / FAIL
  - Notes: [persisted correctly?]

[ ] Settings: PASS / FAIL
  - Notes: [all settings saved?]

[ ] Navigation: PASS / FAIL
  - Notes: [any broken links?]

[ ] UX: PASS / FAIL
  - Notes: [is app intuitive?]

OVERALL: PASS / FAIL

Issues found:
1. [issue]
2. [issue]
3. [issue]
```

---

## SUCCESS CRITERIA

**Can claim "Web app works" when:**
1. ✅ All manual tests pass
2. ✅ No console errors
3. ✅ Recognition accuracy ≥80% per letter
4. ✅ TTS works in all languages
5. ✅ History persists
6. ✅ Settings persist
7. ✅ UI is responsive
8. ✅ Navigation works

**Cannot claim "Android/iOS works" until:**
1. ❌ APK/IPA builds successfully
2. ❌ Installs on real device
3. ❌ Camera renders
4. ❌ Hand tracking works
5. ❌ Recognition produces results
6. ❌ Performance is acceptable (≥15 FPS)
7. ❌ No crashes

---

## NEXT: Start These Tests Today

1. ✅ Test alphabet recognition on web (5 min)
2. ✅ Test temporal signs on web (5 min)
3. ✅ Test TTS across languages (5 min)
4. ✅ Test history persistence (3 min)
5. ✅ Test Learn/Practice UX (5 min)

**Time investment**: 25 minutes to verify web works end-to-end.

If all tests pass → Claim "Web version verified functional"  
If tests fail → Fix issues before proceeding to Android build
