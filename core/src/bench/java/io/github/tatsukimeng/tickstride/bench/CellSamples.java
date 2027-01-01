package io.github.tatsukimeng.tickstride.bench;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public record CellSamples(long seed, List<Cell> cells) {
    private static final String FORMAT = "tickstride/cells/1";
    public static final int POINTS = 128;

    public record Cell(double[] corners, double[] expected) {
        public void interpolate(double[] out) {
            CellInterpolation.fill(
                    corners[0],
                    corners[1],
                    corners[2],
                    corners[3],
                    corners[4],
                    corners[5],
                    corners[6],
                    corners[7],
                    out);
        }

        public void scalar(double[] out) {
            for (int y = 7, index = 0; y >= 0; y--) {
                for (int x = 0; x < 4; x++) {
                    for (int z = 0; z < 4; z++) {
                        double left = plane(0, x * 0.25, y * 0.125);
                        double right = plane(4, x * 0.25, y * 0.125);
                        out[index++] = left + z * 0.25 * (right - left);
                    }
                }
            }
        }

        private double plane(int i, double x, double y) {
            double bottom = corners[i] + x * (corners[i + 1] - corners[i]);
            double top = corners[i + 2] + x * (corners[i + 3] - corners[i + 2]);
            return bottom + y * (top - bottom);
        }
    }

    public CellSamples {
        if (cells.isEmpty()) throw new IllegalArgumentException("未采到插值单元");
    }

    public void verify() {
        double[] out = new double[POINTS];
        for (int i = 0; i < cells.size(); i++) {
            Cell cell = cells.get(i);
            Arrays.fill(out, Double.NaN);
            cell.scalar(out);
            compare("标量", i, out);
            // 不让标量路径留下的正确值掩盖批量实现漏写的槽位。
            Arrays.fill(out, Double.NaN);
            cell.interpolate(out);
            compare("批量", i, out);
        }
    }

    public void compare(String name, int sample, double[] out) {
        double[] expected = cells.get(sample).expected();
        for (int i = 0; i < POINTS; i++) {
            long actual = Double.doubleToRawLongBits(out[i]);
            long original = Double.doubleToRawLongBits(expected[i]);
            if (actual != original)
                throw new IllegalStateException(
                        "%s样本 %d 位置 %d 原始位 %016x 实际 %016x".formatted(name, sample, i, original, actual));
        }
    }

    public void write(Path file) throws IOException {
        try (var out = new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(file)))) {
            out.writeUTF(FORMAT);
            out.writeLong(seed);
            out.writeInt(cells.size());
            for (var cell : cells) {
                for (double n : cell.corners()) out.writeLong(Double.doubleToRawLongBits(n));
                for (double n : cell.expected()) out.writeLong(Double.doubleToRawLongBits(n));
            }
        }
    }

    private static double[] values(DataInputStream in, int count) throws IOException {
        double[] data = new double[count];
        for (int i = 0; i < count; i++) data[i] = Double.longBitsToDouble(in.readLong());
        return data;
    }

    public static CellSamples read(Path file) throws IOException {
        try (var in = new DataInputStream(new BufferedInputStream(Files.newInputStream(file)))) {
            if (!in.readUTF().equals(FORMAT)) throw new IOException("插值样本格式不匹配");
            long seed = in.readLong();
            int count = in.readInt();
            var samples = new ArrayList<Cell>();
            for (int i = 0; i < count; i++) samples.add(new Cell(values(in, 8), values(in, POINTS)));
            return new CellSamples(seed, samples);
        } catch (EOFException e) {
            throw new IOException("插值样本不完整 " + file, e);
        }
    }

    public static void main(String[] args) throws IOException {
        var samples = read(Path.of(args[0]));
        samples.verify();
        int count = samples.cells().size();
        System.out.println("种子 " + samples.seed() + "，" + count + " 个单元，" + count * POINTS + " 个插值逐位一致");
    }
}
