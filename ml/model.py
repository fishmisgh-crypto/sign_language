from __future__ import annotations

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

import config

def build_model(
    num_classes: int = config.NUM_CLASSES,
    timesteps: int = config.T,
    features: int = config.F,
    learning_rate: float = config.LEARNING_RATE,
    dropout: float = 0.3,
    name: str = "asl_isolated_word",
) -> keras.Model:

    model = keras.Sequential(
        [
            keras.Input(shape=(timesteps, features), dtype="float32", name="landmarks"),
            layers.Masking(mask_value=config.PAD_VALUE, name="mask_padding"),
            layers.Bidirectional(

                layers.GRU(128, return_sequences=True, unroll=True),
                name="bigru_128",
            ),
            layers.Dropout(dropout, name="dropout_1"),
            layers.GRU(64, unroll=True, name="gru_64"),
            layers.Dropout(dropout, name="dropout_2"),
            layers.Dense(64, activation="relu", name="dense_64"),
            layers.Dense(num_classes, activation="softmax", name="probabilities"),
        ],
        name=name,
    )

    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=learning_rate),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model

if __name__ == "__main__":
    m = build_model()
    m.summary()
    print("\ntrainable params:", int(sum(tf.size(w).numpy() for w in m.trainable_weights)))
    print("input :", m.input_shape)
    print("output:", m.output_shape)
