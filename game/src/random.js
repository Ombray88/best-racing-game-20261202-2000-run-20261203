export function createRandom(seed = 12345) {
  let s = seed >>> 0;
  return {
    next() {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(arr) {
      if (!arr || arr.length === 0) return undefined;
      const idx = Math.floor(this.next() * arr.length);
      return arr[Math.min(idx, arr.length - 1)];
    }
  };
}
