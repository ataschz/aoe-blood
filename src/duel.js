// A match between two people. Both browsers run the same Blood engine and apply
// the same orders on the same turn, so only the orders travel. The server puts
// them in turns, stores them and hands them back to whoever reconnects.
const STEPS = 2; // engine steps per turn, 100 ms
const CHECK = 50; // turns between comparisons of both engines

export class Duel {
  constructor({ code, map, version, on }) {
    Object.assign(this, { code, map, version, on });
    this.queue = [];
    this.have = 0; // turns received
    this.played = 0; // turns simulated
    this.step = 0;
    this.tries = 0;
    this.buffering = true;
    this.connect();
  }
  door() {
    return ["duelo", this.code ? { codigo: this.code } : { mapa: this.map }];
  }
  connect() {
    const [room, query] = this.door();
    const url = new URL("/api/dominios/" + room, location.href);
    url.protocol = url.protocol.replace("http", "ws");
    url.search = new URLSearchParams({
      ...query,
      version: this.version,
      desde: this.have,
    });
    const socket = (this.socket = new WebSocket(url));
    socket.onmessage = (e) => {
      if (socket === this.socket) this.receive(JSON.parse(e.data));
    };
    socket.onclose = () => {
      if (this.over || socket !== this.socket) return;
      // Without an answer to the first request there is no room to return to.
      if (!this.code || (!this.began && this.tries >= 4))
        return this.fail("No se pudo conectar con la sala.");
      this.tries++;
      if (this.began) this.on.wait("Se cortó la conexión. Reconectando…");
      this.timer = setTimeout(
        () => this.connect(),
        Math.min(5000, 400 * 2 ** this.tries),
      );
    };
  }
  send(message) {
    if (this.socket.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify(message));
  }
  receive(m) {
    if (Array.isArray(m)) return this.turn(...m);
    if (m.t === "sala") {
      this.code = m.code;
      this.on.room(m.code);
    } else if (m.t === "inicio") {
      this.code = m.code;
      const log = new Map(m.log);
      for (let n = this.have + 1; n <= m.turn; n++) this.turn(n, log.get(n));
      if (this.began) this.ready();
      else {
        this.began = true;
        this.on.begin(m);
      }
    } else if (m.t === "espera") {
      if (m.left % 5 === 0) this.send({ t: "a" });
      this.on.wait(
        `Tu rival perdió la conexión. Si no vuelve en ${m.left} s, ganás.`,
      );
    } else if (m.t === "sigue") {
      this.tries = 0;
      this.on.wait("");
    } else if (m.t === "fin") this.fail(m.text);
  }
  turn(n, orders = []) {
    if (n <= this.have) return;
    // A gap means a turn was lost. Reconnecting recovers it from the log.
    if (n !== this.have + 1) return this.socket.close();
    this.have = n;
    this.queue.push(orders);
    if (n % CHECK === 0) this.send({ t: "a" });
  }
  ready() {
    this.send({ t: "listo" });
  }
  // Spelled out in full: JSON would turn a missing coordinate into null.
  order([op, ids = [], target = 0, k = 0, x = 0, z = 0]) {
    this.send({ t: "o", c: [op, ids, target, k, x, z] });
  }
  // One engine step. False when the next turn has not arrived yet.
  advance(game) {
    if (this.step === 0) {
      if (this.buffering && this.queue.length < 2) return false;
      const orders = this.queue.shift();
      this.buffering = !orders;
      if (!orders) return false;
      for (const [team, command] of orders) game.issue(team, command);
    }
    game.step();
    this.step = (this.step + 1) % STEPS;
    if (this.step === 0 && ++this.played % CHECK === 0) this.check(game);
    return true;
  }
  check(game) {
    this.send({ t: "h", n: this.played, h: game.fingerprint() });
  }
  // Consume slightly faster while turns pile up, after a hiccup.
  get rate() {
    const n = this.queue.length;
    return n > 6 ? 1.3 : n > 3 ? 1.06 : 1;
  }
  leave() {
    if (this.began) this.send({ t: "adios" });
    this.close();
  }
  close() {
    this.over = true;
    clearTimeout(this.timer);
    this.socket.close();
  }
  fail(text) {
    if (this.over) return;
    this.close();
    this.on.fail(text);
  }
}

/** A battle of the persistent world. The server runs it too, and its word is
 * final: a browser that drifts away starts over from the log. */
export class Siege extends Duel {
  constructor({ id, ...rest }) {
    super({ ...rest, code: id });
    this.marks = new Map();
  }
  door() {
    return ["batalla", { id: this.code }];
  }
  receive(m) {
    if (Array.isArray(m)) return this.turn(...m);
    if (m.t === "inicio") {
      this.tries = 0;
      const log = new Map(m.log);
      for (let n = this.have + 1; n <= m.turn; n++) this.turn(n, log.get(n));
      if (this.began) {
        this.on.wait("");
        this.ready();
      } else {
        this.began = true;
        this.on.begin(m);
      }
    } else if (m.t === "h") this.marks.set(m.n, m.h);
    else if (m.t === "parte") this.finished = true;
    else if (m.t === "fin") this.fail(m.text);
  }
  check(game) {
    const mark = this.marks.get(this.played);
    this.marks.delete(this.played);
    if (mark !== undefined && mark !== game.fingerprint()) this.lost = true;
  }
  leave() {
    this.close();
  }
}
