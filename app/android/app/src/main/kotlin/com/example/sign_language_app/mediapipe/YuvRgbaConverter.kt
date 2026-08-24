package com.example.sign_language_app.mediapipe

import java.nio.ByteBuffer

internal object YuvRgbaConverter {

    fun rotatedWidth(srcWidth: Int, srcHeight: Int, rotationDegrees: Int): Int =
        if (normalizeRotation(rotationDegrees) % 180 == 0) srcWidth else srcHeight

    fun rotatedHeight(srcWidth: Int, srcHeight: Int, rotationDegrees: Int): Int =
        if (normalizeRotation(rotationDegrees) % 180 == 0) srcHeight else srcWidth

    fun normalizeRotation(rotationDegrees: Int): Int {
        val wrapped = ((rotationDegrees % 360) + 360) % 360
        return (Math.round(wrapped / 90.0f) * 90) % 360
    }

    @Suppress("LongParameterList")
    fun convert(
        yPlane: ByteArray,
        uPlane: ByteArray,
        vPlane: ByteArray,
        yRowStride: Int,
        uvRowStride: Int,
        uvPixelStride: Int,
        srcWidth: Int,
        srcHeight: Int,
        rotationDegrees: Int,
        mirror: Boolean,
        scratch: ByteArray,
        dst: ByteBuffer,
    ) {
        val rotation = normalizeRotation(rotationDegrees)
        val dstWidth = rotatedWidth(srcWidth, srcHeight, rotation)
        val dstHeight = rotatedHeight(srcWidth, srcHeight, rotation)

        var out = 0
        for (dy in 0 until dstHeight) {
            for (dx in 0 until dstWidth) {

                val mx = if (mirror) dstWidth - 1 - dx else dx

                val sx: Int
                val sy: Int
                when (rotation) {
                    90 -> { sx = dy; sy = srcHeight - 1 - mx }
                    180 -> { sx = srcWidth - 1 - mx; sy = srcHeight - 1 - dy }
                    270 -> { sx = srcWidth - 1 - dy; sy = mx }
                    else -> { sx = mx; sy = dy }
                }

                val yIndex = sy * yRowStride + sx
                val uvIndex = (sy shr 1) * uvRowStride + (sx shr 1) * uvPixelStride

                val yv = (yPlane[yIndex].toInt() and 0xFF) - 16
                val uv = (uPlane[uvIndex].toInt() and 0xFF) - 128
                val vv = (vPlane[uvIndex].toInt() and 0xFF) - 128
                val y1192 = 1192 * if (yv < 0) 0 else yv

                var r = (y1192 + 1634 * vv) shr 10
                var g = (y1192 - 833 * vv - 400 * uv) shr 10
                var b = (y1192 + 2066 * uv) shr 10

                if (r < 0) r = 0 else if (r > 255) r = 255
                if (g < 0) g = 0 else if (g > 255) g = 255
                if (b < 0) b = 0 else if (b > 255) b = 255

                scratch[out] = r.toByte()
                scratch[out + 1] = g.toByte()
                scratch[out + 2] = b.toByte()
                scratch[out + 3] = 0xFF.toByte()
                out += 4
            }
        }

        dst.clear()
        dst.put(scratch, 0, dstWidth * dstHeight * 4)
        dst.rewind()
    }
}
