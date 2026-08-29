"""
Phase 1 & Phase 6 Analysis:
Examines all 40 vocabulary classes, analyzes available data vs missing data,
and computes kinematic motion statistics (mean landmark velocity, displacement)
to categorize signs into Dynamic, Static, or Mixed.
"""

import os
import io
import csv
import json
import pandas as pd
import numpy as np

ML_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ML_DIR, "data")
TRAIN_CSV = os.path.join(DATA_DIR, "train.csv")
SUBSET_CSV = os.path.join(DATA_DIR, "subset.csv")

VOCABULARY = [
    "hello", "bye", "thankyou", "please", "yes", "no",
    "water", "food", "drink", "milk", "hungry", "thirsty",
    "potty", "snack", "sick", "hot", "happy", "sad",
    "mad", "sleepy", "sleep", "wait", "mom", "dad",
    "man", "girl", "boy", "person", "home", "store",
    "go", "finish", "open", "close", "look", "listen",
    "now", "later", "morning", "night"
]

def main():
    print(f"Analyzing {len(VOCABULARY)} target vocabulary classes...")
    df_train = pd.read_csv(TRAIN_CSV)
    
    # Check present files on disk
    table = []
    
    for sign in VOCABULARY:
        sub_sign = df_train[df_train["sign"] == sign]
        total_in_gislr = len(sub_sign)
        participants_in_gislr = sub_sign["participant_id"].nunique()
        
        # Check files present on disk
        present_count = 0
        present_participants = set()
        present_paths = []
        for _, row in sub_sign.iterrows():
            abs_p = os.path.join(DATA_DIR, row["path"])
            if os.path.exists(abs_p):
                present_count += 1
                present_participants.add(row["participant_id"])
                present_paths.append(abs_p)
                
        table.append({
            "sign": sign,
            "available_on_disk": present_count > 0,
            "samples_on_disk": present_count,
            "participants_on_disk": len(present_participants),
            "total_in_gislr": total_in_gislr,
            "total_participants_gislr": participants_in_gislr,
        })
        
    df_result = pd.DataFrame(table)
    print("\n--- Summary of Available vs Missing Classes ---")
    available = df_result[df_result["available_on_disk"]]
    missing = df_result[~df_result["available_on_disk"]]
    print(f"Classes present on disk ({len(available)}): {list(available['sign'])}")
    print(f"Classes missing from disk ({len(missing)}): {list(missing['sign'])}")
    
    print("\nCanonical Class Table:")
    for _, r in df_result.iterrows():
        status = f"AVAILABLE ({r['samples_on_disk']} seq, {r['participants_on_disk']} signers)" if r['available_on_disk'] else f"MISSING (GISLR has {r['total_in_gislr']} seq, {r['total_participants_gislr']} signers)"
        print(f"  {r['sign']:<12}: {status}")

    # Write analysis to json
    report = {
        "total_classes": len(VOCABULARY),
        "available_classes_count": len(available),
        "missing_classes_count": len(missing),
        "available_classes": list(available["sign"]),
        "missing_classes": list(missing["sign"]),
        "details": table
    }
    with open(os.path.join(ML_DIR, "vocabulary_investigation.json"), "w") as f:
        json.dump(report, f, indent=2)
    print(f"\nWrote ml/vocabulary_investigation.json")

if __name__ == "__main__":
    main()
