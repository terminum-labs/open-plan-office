// stands in for office/agents.mjs: people who do nothing until the test says so
export const KIND = { claude: 'Claude Code', codex: 'Codex', grok: 'Grok', bot: 'Grok bot' };
export const limited = () => false;
export const W = new Map();
class F {
  constructor(a, on) {
    this.a = a;
    this.on = on;
    this.asks = new Map();
    W.set(a.name, this);
    this.log = [];
  }
  turn(t) {
    this.log.push(t);
    return new Promise((ok, no) => {
      this.ok = ok;
      this.no = no;
    });
  }
  interrupt() {
    this.ok?.(false);
  }
  stop() {}
  answer() {}
  stopTask() {}
}
class G extends F {
  async steer(t) {
    this.steered = t;
    return true;
  }
}
export const make = { claude: G, codex: G, grok: F };
