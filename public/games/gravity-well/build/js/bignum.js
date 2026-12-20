// Numbers of any size, stored as mantissa * 10^exponent. Immutable.
const GAP = 15;
const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];

export class Big {
  static scientific = false; // "Always scientific notation" setting

  constructor(m = 0, e = 0) {
    if (m === 0 || Number.isNaN(m)) {
      this.m = 0;
      this.e = 0;
      return;
    }
    if (!Number.isFinite(m)) {
      this.m = 9.999999999 * Math.sign(m);
      this.e = Math.max(e, 308);
      return;
    }
    const a = Math.abs(m);
    if (a < 1 || a >= 10) {
      const shift = Math.floor(Math.log10(a));
      m /= Math.pow(10, shift);
      e += shift;
      if (Math.abs(m) >= 10) {
        m /= 10;
        e++;
      } else if (Math.abs(m) < 1) {
        m *= 10;
        e--;
      }
    }
    this.m = m;
    this.e = e;
  }

  static fromLog10(l) {
    if (l === -Infinity) return ZERO;
    const e = Math.floor(l);
    return new Big(Math.pow(10, l - e), e);
  }
  static from(d) {
    return new Big(Number(d?.m) || 0, Math.trunc(Number(d?.e) || 0));
  }
  static max(a, b) {
    return a.gte(b) ? a : b;
  }

  isZero() {
    return this.m === 0;
  }
  isNeg() {
    return this.m < 0;
  }
  neg() {
    return new Big(-this.m, this.e);
  }
  abs() {
    return this.m < 0 ? this.neg() : this;
  }
  // If the exponents differ by more than GAP the smaller value is ignored.
  add(o) {
    if (o.m === 0) return this;
    if (this.m === 0) return o;
    const diff = this.e - o.e;
    if (diff > GAP) return this;
    if (diff < -GAP) return o;
    return diff >= 0
      ? new Big(this.m + o.m * Math.pow(10, -diff), this.e)
      : new Big(o.m + this.m * Math.pow(10, diff), o.e);
  }
  sub(o) {
    return this.add(o.neg());
  }
  mul(o) {
    return new Big(this.m * o.m, this.e + o.e);
  }
  div(o) {
    if (o.m === 0) return this.m === 0 ? ZERO : new Big(9.999999999 * Math.sign(this.m), 308);
    return new Big(this.m / o.m, this.e - o.e);
  }
  times(x) {
    return new Big(this.m * x, this.e);
  }
  over(x) {
    return this.div(new Big(x));
  }
  pow(p) {
    if (p === 0) return ONE;
    if (this.m === 0) return ZERO;
    if (this.m < 0 && p !== Math.floor(p)) return ZERO;
    const r = Big.fromLog10(this.abs().log10() * p);
    return this.m < 0 && p % 2 !== 0 ? r.neg() : r;
  }
  log10() {
    return this.m <= 0 ? -Infinity : this.e + Math.log10(this.m);
  }

  cmp(o) {
    const sa = Math.sign(this.m);
    const sb = Math.sign(o.m);
    if (sa !== sb) return sa > sb ? 1 : -1;
    if (this.e !== o.e) return (this.e > o.e ? 1 : -1) * sa;
    return this.m === o.m ? 0 : this.m > o.m ? 1 : -1;
  }
  gte(o) {
    return this.cmp(o) >= 0;
  }
  gt(o) {
    return this.cmp(o) > 0;
  }
  lte(o) {
    return this.cmp(o) <= 0;
  }
  lt(o) {
    return this.cmp(o) < 0;
  }
  eq(o) {
    return this.cmp(o) === 0;
  }

  toNumber() {
    if (this.m === 0 || this.e < -307) return 0;
    if (this.e > 307) return Infinity * Math.sign(this.m);
    return this.m * Math.pow(10, this.e);
  }
  toJSON() {
    return { m: this.m, e: this.e };
  }

  // Suffixes up to 1e35, scientific above (or always, if set).
  format(scientific = Big.scientific) {
    if (this.m === 0) return "0";
    if (this.m < 0) return "-" + this.neg().format(scientific);
    if (this.e < 6) {
      const v = this.toNumber();
      if (this.e < 0 || (v < 100 && v !== Math.floor(v))) {
        if (v < 0.01) return "<0.01";
        return v >= 1 ? v.toFixed(1) : v.toFixed(2);
      }
      return String(Math.floor(v + 1e-9)).replace(/\B(?=(\d{3})+$)/g, ",");
    }
    if (scientific || this.e > 35) {
      let m = Math.round(this.m * 100) / 100;
      let e = this.e;
      if (m >= 10) {
        m /= 10;
        e++;
      }
      return `${m.toFixed(2)}e${e}`;
    }
    const group = Math.floor(this.e / 3);
    const v = this.m * Math.pow(10, this.e - group * 3);
    const places = v < 10 ? 2 : v < 100 ? 1 : 0;
    const k = Math.pow(10, places);
    return (Math.floor(v * k) / k).toFixed(places) + SUFFIXES[group];
  }
  toString() {
    return this.format();
  }
}

export const ZERO = new Big();
export const ONE = new Big(1);
export const big = (x) => new Big(x);
