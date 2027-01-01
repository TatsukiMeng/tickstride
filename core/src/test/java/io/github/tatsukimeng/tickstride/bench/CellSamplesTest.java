package io.github.tatsukimeng.tickstride.bench;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class CellSamplesTest {
    @Test
    void reconstructsEveryPointInYxzOrder(@TempDir Path directory) throws IOException {
        double[] corners = {-8, -4, 8, 12, 24, 28, 40, 44};
        double[] reference = new double[128];
        for (int i = 0; i < 128; i++) reference[i] = -8 + (i / 4 % 4) + 2 * (7 - i / 16) + 8 * (i % 4);
        var data = new CellSamples(-42, List.of(new CellSamples.Cell(corners, reference)));
        Path file = directory.resolve("cells.bin");
        data.write(file);
        var stored = CellSamples.read(file);
        assertEquals(-42, stored.seed());
        assertArrayEquals(corners, stored.cells().get(0).corners());
        assertArrayEquals(reference, stored.cells().get(0).expected());
        stored.verify();
        stored.cells().get(0).expected()[51] += 1;
        var error = assertThrows(IllegalStateException.class, stored::verify);
        assertTrue(error.getMessage().contains("样本 0 位置 51"));
    }

    @Test
    void preservesRawBitsAndDetectsWrongFormat(@TempDir Path directory) throws IOException {
        Path file = directory.resolve("cells.bin");
        double[] input = {-0.0, 0, Double.MIN_VALUE, -Double.MIN_VALUE, 5, -2, 8, 42};
        double[] out = new double[128];
        var cell = new CellSamples.Cell(input, out);
        cell.scalar(out);
        var data = new CellSamples(0, List.of(cell));
        data.write(file);
        var stored = CellSamples.read(file);
        assertEquals(
                Long.MIN_VALUE, Double.doubleToRawLongBits(stored.cells().get(0).corners()[0]));
        stored.verify();
        byte[] bytes = Files.readAllBytes(file);
        Files.write(file, Arrays.copyOf(bytes, bytes.length - 1));
        assertThrows(IOException.class, () -> CellSamples.read(file));
        bytes[2] = 'X';
        Files.write(file, bytes);
        assertThrows(IOException.class, () -> CellSamples.read(file));
        assertThrows(IllegalArgumentException.class, () -> new CellSamples(999, List.of()));
    }

    @Test
    void matchesScalarInterpolationAcrossSigns() {
        Random random = new Random(20261231);
        for (int i = 0; i < 100; i++) {
            var cell = new CellSamples.Cell(random.doubles(8, -70, 70).toArray(), new double[128]);
            cell.scalar(cell.expected());
            new CellSamples(0, List.of(cell)).verify();
        }
    }
}
