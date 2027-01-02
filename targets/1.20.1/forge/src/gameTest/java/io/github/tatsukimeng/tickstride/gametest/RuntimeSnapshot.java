package io.github.tatsukimeng.tickstride.gametest;

import com.google.gson.Gson;
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.nio.file.Files;
import java.nio.file.Path;

record RuntimeSnapshot(String java, String javaArch, int processors, String gc, long xmsMiB, long xmxMiB) {
    static void write() throws IOException {
        var heap = ManagementFactory.getMemoryMXBean().getHeapMemoryUsage();
        var runtime = new RuntimeSnapshot(
                System.getProperty("java.vendor") + " " + System.getProperty("java.runtime.version"),
                System.getProperty("os.arch"),
                Runtime.getRuntime().availableProcessors(),
                String.join(
                        ", ",
                        ManagementFactory.getGarbageCollectorMXBeans().stream()
                                .map(bean -> bean.getName())
                                .toList()),
                heap.getInit() >> 20,
                heap.getMax() >> 20);
        Files.writeString(Path.of("runtime.json"), new Gson().toJson(runtime));
    }
}
