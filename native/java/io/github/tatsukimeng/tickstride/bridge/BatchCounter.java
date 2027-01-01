package io.github.tatsukimeng.tickstride.bridge;

import java.nio.file.Path;

/** 用同一批输入验证 Java 和 JNI 的计数语义。调用期间数组由调用方独占。 */
public final class BatchCounter {
    private BatchCounter() {}

    @FunctionalInterface
    public interface Counter {
        int countAbove(long[] values, long threshold);
    }

    public static Counter select(String libraryDir) {
        if (libraryDir == null) return BatchCounter::javaCount;
        System.load(Path.of(libraryDir, System.mapLibraryName("tickstride_jni"))
                .toAbsolutePath()
                .toString());
        return BatchCounter::countAboveV1;
    }

    private static int javaCount(long[] values, long threshold) {
        int count = 0;
        for (long value : values) {
            if (value > threshold) count++;
        }
        return count;
    }

    private static native int countAboveV1(long[] values, long threshold);
}
