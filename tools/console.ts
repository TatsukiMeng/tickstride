import { spawn } from "node:child_process";
import {
  closeSync,
  constants,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeSync,
  statSync,
  readSync,
} from "node:fs";
import { resolve } from "node:path";

function send(pipe: string, command: string) {
  if (!command.trim() || /[\r\n]/.test(command)) throw Error("请输入一条非空的单行控制台命令");
  const fd = openSync(pipe, constants.O_WRONLY | constants.O_NONBLOCK);
  try {
    writeSync(fd, command + "\n");
  } finally {
    closeSync(fd);
  }
}

export class Console {
  readonly pipe: string;
  readonly log: string;
  readonly state: string;
  constructor(readonly dir: string) {
    this.pipe = resolve(dir, "stdin");
    this.log = resolve(dir, "console.log");
    this.state = resolve(dir, "launcher.pid");
  }
  active() {
    if (!existsSync(this.state)) return false;
    const pid = Number(readFileSync(this.state, "utf8"));
    try {
      process.kill(pid, 0);
    } catch {
      return false;
    }
    return true;
  }
  async start(command: string[], cwd: string, signal?: AbortSignal) {
    if (this.active()) throw Error("服务端已在运行");
    mkdirSync(this.dir, { recursive: true });
    if (!existsSync(this.pipe)) {
      const result = Bun.spawnSync(["mkfifo", this.pipe]);
      if (!result.success) throw Error(result.stderr.toString());
    }
    const input = openSync(this.pipe, "r+");
    const log = openSync(this.log, "w");
    const child = spawn(command[0], command.slice(1), {
      cwd,
      detached: true,
      stdio: [input, log, log],
    });
    closeSync(input);
    closeSync(log);
    child.unref();
    await Bun.write(this.state, String(child.pid));
    await this.waitFor(/Done \([^)]+\)!/, 0, 300000, signal);
  }
  async waitFor(pattern: RegExp, offset: number, timeout: number, signal?: AbortSignal) {
    const end = Date.now() + timeout;
    const fd = openSync(this.log, "r");
    let output = "";
    const chunk = Buffer.alloc(16384);
    try {
      while (Date.now() < end) {
        signal?.throwIfAborted();
        const n = readSync(fd, chunk, 0, chunk.length, offset);
        if (n) {
          offset += n;
          output += chunk.toString("utf8", 0, n);
          if (pattern.test(output)) return output;
          continue;
        }
        if (!this.active()) break;
        await Bun.sleep(150);
      }
    } finally {
      closeSync(fd);
    }
    throw Error(
      "未等到匹配 " + pattern + " 的日志，请查看 " + this.log + "\n" + output.slice(-1200),
    );
  }
  async exec(command: string, match = /\[Server thread\/[^\n]+\n/) {
    if (!this.active()) throw Error("服务端未运行");
    const offset = statSync(this.log).size;
    send(this.pipe, command);
    return await this.waitFor(match, offset, 10000);
  }
  async stop() {
    if (!this.active()) return;
    send(this.pipe, "stop");
    const end = Date.now() + 90000;
    while (this.active() && Date.now() < end) await Bun.sleep(250);
    if (this.active()) throw Error("服务端仍在运行，请查看 " + this.log);
  }
}
