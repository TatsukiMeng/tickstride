import io.github.tatsukimeng.tickstride.bridge.BatchCounter;
import io.github.tatsukimeng.tickstride.bridge.BatchCounter.Counter;
import java.util.Arrays;
import java.util.SplittableRandom;

public final class BatchCheck {
    private static volatile long sink;

    public static void main(String[] args) {
        Counter java = BatchCounter.select(null);
        Counter rust = BatchCounter.select(args[0]);
        var random = new SplittableRandom(42);
        for (int size : new int[] {0, 1, 2, 16, 511, 512, 513, 4096, 65536}) {
            long[] data = random.longs(size).toArray();
            if (size > 0) data[0] = Long.MIN_VALUE;
            if (size > 1) data[size - 1] = Long.MAX_VALUE;
            long[] original = data.clone();
            for (long threshold : new long[] {Long.MIN_VALUE, -1, 0, 50_000_000, Long.MAX_VALUE}) {
                long expected = Arrays.stream(data).filter(n -> n > threshold).count();
                if (java.countAbove(data, threshold) != expected || rust.countAbove(data, threshold) != expected) {
                    throw new AssertionError("计数不一致，批量 " + size + "，阈值 " + threshold);
                }
            }
            if (!Arrays.equals(data, original)) throw new AssertionError("输入被修改");
        }
        System.out.println("Java 与 JNI 的 45 组计数一致，输入未改变");
        if (args.length == 2) {
            System.out.println("每批纳秒中位数，包含 JNI 数组读取，使用已准备好的 long[]");
            System.out.println("批量\tJava\tRust + JNI");
            for (int size : new int[] {0, 1, 16, 256, 512, 4096, 65536}) {
                benchmark(java, rust, random.longs(size).toArray());
            }
        }
    }

    private static void benchmark(Counter java, Counter rust, long[] data) {
        int iterations = Math.max(100, 2_000_000 / Math.max(16, data.length));
        double[] j = new double[9];
        double[] r = new double[9];
        for (int round = -5; round < j.length; round++) {
            boolean javaFirst = round % 2 == 0;
            double first = time(javaFirst ? java : rust, data, iterations);
            double second = time(javaFirst ? rust : java, data, iterations);
            if (round >= 0) {
                j[round] = javaFirst ? first : second;
                r[round] = javaFirst ? second : first;
            }
        }
        Arrays.sort(j);
        Arrays.sort(r);
        System.out.printf("%d\t%.1f\t%.1f%n", data.length, j[4], r[4]);
    }

    private static double time(Counter counter, long[] data, int iterations) {
        long total = 0;
        long start = System.nanoTime();
        for (int i = 0; i < iterations; i++) {
            total += counter.countAbove(data, (long) i << 46);
        }
        long elapsed = System.nanoTime() - start;
        sink = total;
        return (double) elapsed / iterations;
    }
}
