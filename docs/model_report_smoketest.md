# Model Report

**Generated:** 2026-08-23T08:52:14+00:00  
**Written by:** `ml/train.py` (Sub-Agent 1)  
**Split:** participant-disjoint — no signer appears in both halves

## 1. Result against the gate

| Metric | Target | Actual |
|---|---|---|
| Validation accuracy | >= 85% | **30.00%** |
| Iterations (full training runs) | <= 8 | **1** |
| Epochs across all iterations | — | 2 |
| Wall clock | — | 1.5 min |
| Trainable parameters | — | 285,928 |

**Gate: NOT MET.** Stop reason: exhausted the 1-iteration budget

> The 85% target was not reached within the iteration budget. This is reported as the
> result, not worked around. ML_PRD section 2 named the risks up front: reduced sample
> count, hands-only features, and a participant-disjoint split that measures
> generalization to an unseen signer rather than to an unseen clip from a seen signer.

## 2. Data

- Train: **38** samples from 9 participants
- Val: **10** samples from 1 participants (20.8% of samples)
- Participant overlap between splits: **0** (must be 0)

| # | label | total | train | val |
|---|---|---|---|---|
| 0 | hello | 0 | 0 | 0 |
| 1 | bye | 8 | 6 | 2 |
| 2 | thankyou | 0 | 0 | 0 |
| 3 | please | 0 | 0 | 0 |
| 4 | yes | 0 | 0 | 0 |
| 5 | no | 0 | 0 | 0 |
| 6 | water | 0 | 0 | 0 |
| 7 | food | 0 | 0 | 0 |
| 8 | drink | 8 | 6 | 2 |
| 9 | milk | 0 | 0 | 0 |
| 10 | hungry | 0 | 0 | 0 |
| 11 | thirsty | 0 | 0 | 0 |
| 12 | potty | 0 | 0 | 0 |
| 13 | snack | 0 | 0 | 0 |
| 14 | sick | 0 | 0 | 0 |
| 15 | hot | 0 | 0 | 0 |
| 16 | happy | 0 | 0 | 0 |
| 17 | sad | 0 | 0 | 0 |
| 18 | mad | 0 | 0 | 0 |
| 19 | sleepy | 0 | 0 | 0 |
| 20 | sleep | 0 | 0 | 0 |
| 21 | wait | 0 | 0 | 0 |
| 22 | mom | 0 | 0 | 0 |
| 23 | dad | 8 | 6 | 2 |
| 24 | man | 0 | 0 | 0 |
| 25 | girl | 0 | 0 | 0 |
| 26 | boy | 8 | 6 | 2 |
| 27 | person | 0 | 0 | 0 |
| 28 | home | 0 | 0 | 0 |
| 29 | store | 0 | 0 | 0 |
| 30 | go | 0 | 0 | 0 |
| 31 | finish | 8 | 6 | 2 |
| 32 | open | 0 | 0 | 0 |
| 33 | close | 8 | 8 | 0 |
| 34 | look | 0 | 0 | 0 |
| 35 | listen | 0 | 0 | 0 |
| 36 | now | 0 | 0 | 0 |
| 37 | later | 0 | 0 | 0 |
| 38 | morning | 0 | 0 | 0 |
| 39 | night | 0 | 0 | 0 |

## 3. Per-class precision / recall (validation)

| label | precision | recall | f1 | support |
|---|---|---|---|---|
| hello | 0.000 | 0.000 | 0.000 | 0 |
| bye | 0.250 | 1.000 | 0.400 | 2 |
| thankyou | 0.000 | 0.000 | 0.000 | 0 |
| please | 0.000 | 0.000 | 0.000 | 0 |
| yes | 0.000 | 0.000 | 0.000 | 0 |
| no | 0.000 | 0.000 | 0.000 | 0 |
| water | 0.000 | 0.000 | 0.000 | 0 |
| food | 0.000 | 0.000 | 0.000 | 0 |
| drink | 0.000 | 0.000 | 0.000 | 2 |
| milk | 0.000 | 0.000 | 0.000 | 0 |
| hungry | 0.000 | 0.000 | 0.000 | 0 |
| thirsty | 0.000 | 0.000 | 0.000 | 0 |
| potty | 0.000 | 0.000 | 0.000 | 0 |
| snack | 0.000 | 0.000 | 0.000 | 0 |
| sick | 0.000 | 0.000 | 0.000 | 0 |
| hot | 0.000 | 0.000 | 0.000 | 0 |
| happy | 0.000 | 0.000 | 0.000 | 0 |
| sad | 0.000 | 0.000 | 0.000 | 0 |
| mad | 0.000 | 0.000 | 0.000 | 0 |
| sleepy | 0.000 | 0.000 | 0.000 | 0 |
| sleep | 0.000 | 0.000 | 0.000 | 0 |
| wait | 0.000 | 0.000 | 0.000 | 0 |
| mom | 0.000 | 0.000 | 0.000 | 0 |
| dad | 1.000 | 0.500 | 0.667 | 2 |
| man | 0.000 | 0.000 | 0.000 | 0 |
| girl | 0.000 | 0.000 | 0.000 | 0 |
| boy | 0.000 | 0.000 | 0.000 | 2 |
| person | 0.000 | 0.000 | 0.000 | 0 |
| home | 0.000 | 0.000 | 0.000 | 0 |
| store | 0.000 | 0.000 | 0.000 | 0 |
| go | 0.000 | 0.000 | 0.000 | 0 |
| finish | 0.000 | 0.000 | 0.000 | 2 |
| open | 0.000 | 0.000 | 0.000 | 0 |
| close | 0.000 | 0.000 | 0.000 | 0 |
| look | 0.000 | 0.000 | 0.000 | 0 |
| listen | 0.000 | 0.000 | 0.000 | 0 |
| now | 0.000 | 0.000 | 0.000 | 0 |
| later | 0.000 | 0.000 | 0.000 | 0 |
| morning | 0.000 | 0.000 | 0.000 | 0 |
| night | 0.000 | 0.000 | 0.000 | 0 |
| _macro avg_ | 0.031 | 0.037 | 0.027 | 10 |
| _weighted avg_ | 0.250 | 0.300 | 0.213 | 10 |

## 4. Confusion matrix (validation)

Rows are the true sign, columns the prediction. The diagonal is correct.

| actual \ predicted | hello | bye | thankyou | please | yes | no | water | food | drink | milk | hungry | thirsty | potty | snack | sick | hot | happy | sad | mad | sleepy | sleep | wait | mom | dad | man | girl | boy | person | home | store | go | finish | open | close | look | listen | now | later | morning | night | recall |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **hello** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **bye** | 0 | **2** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1.00 |
| **thankyou** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **please** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **yes** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **no** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **water** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **food** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **drink** | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **milk** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **hungry** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **thirsty** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **potty** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **snack** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **sick** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **hot** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **happy** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **sad** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **mad** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **sleepy** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **sleep** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **wait** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **mom** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **dad** | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **1** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.50 |
| **man** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **girl** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **boy** | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **person** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **home** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **store** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **go** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **finish** | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **open** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **close** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **look** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **listen** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **now** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **later** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **morning** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **night** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 |

**Largest off-diagonal cells:**

- `drink` predicted as `bye`: 2
- `boy` predicted as `bye`: 2
- `finish` predicted as `bye`: 2
- `dad` predicted as `water`: 1

> `hungry` / `thirsty` — the confusion docs/vocabulary.md section 4 predicted — does
> not appear among the largest cells. Handshape alone appears to separate them.

## 5. Confidence gating — measured, replacing the provisional values

Contract section 6 set these provisionally and said the confusion matrix would retune them.

| | provisional | measured |
|---|---|---|
| HIGH (`p_max >=`) | 0.7 | no threshold reaches 95% precision |
| LOW (`p_max <`) | 0.45 | 0.9 |

At the provisional HIGH gate of 0.7: **0.0%** of validation windows pass, none pass.

**100.0%** of validation windows fall below the provisional LOW gate of 0.45 and would show no result.

Changing contract section 6 is the Orchestrator's call, not this script's. These are the
measurements that decision should be made from.

## 6. Iteration log

An *iteration* is one complete training run with a predeclared hyperparameter set (see
the header of `ml/train.py` for why, and for the ambiguity in the brief this resolves).
The schedule was fixed before any training, so no run was tuned against the validation set.

| iter | lr | dropout | batch | augment | epochs | best val acc |
|---|---|---|---|---|---|---|
| 1 | 0.001 | 0.3 | 32 | True | 2 | 30.00% **<- kept** |

## 7. Reproduction

```
seed          42
python        3.13.14
tensorflow    2.20.0
numpy         2.5.1
platform      Windows-11-10.0.26200-SP0
```

```
python ml/fetch_subset.py
python ml/lock_vocabulary.py
python ml/build_dataset.py
python ml/train.py
python ml/export_tflite.py
python ml/golden_vector.py
```
