// Tiny low-poly kit: build a model from coloured primitives, get ONE merged geometry (one draw call).
const Geo = (() => {
  const T = THREE;
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const v = new T.Vector3(), n = new T.Vector3(), m = new T.Matrix4(), nm = new T.Matrix3(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();

  // Box with soft edges.
  function roundBox(w, h, d, r) {
    r = Math.min(r === undefined ? 0.08 : r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(2, 2, 2, 5, 5, 5), p = g.attributes.position, nn = g.attributes.normal;
    const map = (t, H) => { const s = Math.sign(t), a = Math.abs(t); return s * (a > 0.9 ? H : a > 0.5 ? H - 0.35 * r : H - r); };
    for (let i = 0; i < p.count; i++) {
      v.set(map(p.getX(i), w / 2), map(p.getY(i), h / 2), map(p.getZ(i), d / 2));
      n.set(T.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), T.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), T.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
      v.sub(n); if (v.lengthSq() > 1e-9) v.normalize(); else v.set(nn.getX(i), nn.getY(i), nn.getZ(i));
      nn.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, n.x + v.x * r, n.y + v.y * r, n.z + v.z * r);
    }
    return g;
  }

  class Builder {
    constructor() { this.parts = []; }
    // o: x,y,z position · rx,ry,rz rotation (radians) · sx,sy,sz or s scale. (x,y,z) is the CENTRE of the primitive.
    add(geom, color, o = {}) {
      const s = o.s || 1;
      e.set(o.rx || 0, o.ry || 0, o.rz || 0); q.setFromEuler(e);
      m.compose(new T.Vector3(o.x || 0, o.y || 0, o.z || 0), q, new T.Vector3(o.sx || s, o.sy || s, o.sz || s));
      this.parts.push({ g: geom.index ? geom.toNonIndexed() : geom, color, m: m.clone() });
      return this;
    }
    box(w, h, d, color, o = {}) { return this.add(roundBox(w, h, d, o.r), color, o); }
    ball(r, color, o = {}) { return this.add(new T.SphereGeometry(r, o.seg || 14, Math.ceil((o.seg || 14) * 0.7)), color, o); }
    cyl(rt, rb, h, color, o = {}) { return this.add(new T.CylinderGeometry(rt, rb, h, o.seg || 16), color, o); }
    cone(r, h, color, o = {}) { return this.add(new T.ConeGeometry(r, h, o.seg || 14), color, o); }
    pill(r, len, color, o = {}) { return this.add(new T.CapsuleGeometry(r, len, 5, 12), color, o); }
    ring(r, t, color, o = {}) { return this.add(new T.TorusGeometry(r, t, 8, o.seg || 20, o.arc || Math.PI * 2), color, o); }
    // Merge to one geometry with position, normal, color.
    geometry() {
      let count = 0; for (const p of this.parts) count += p.g.attributes.position.count;
      const P = new Float32Array(count * 3), N = new Float32Array(count * 3), C = new Float32Array(count * 3);
      let i = 0;
      for (const part of this.parts) {
        const gp = part.g.attributes.position, gn = part.g.attributes.normal; nm.getNormalMatrix(part.m); c.set(part.color);
        for (let k = 0; k < gp.count; k++, i += 3) {
          v.fromBufferAttribute(gp, k).applyMatrix4(part.m); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z;
          n.fromBufferAttribute(gn, k).applyMatrix3(nm).normalize(); N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z;
          C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b;
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
      return g;
    }
    mesh(opt = {}) { const x = new T.Mesh(this.geometry(), opt.mat || mat); x.castShadow = opt.cast !== false; x.receiveShadow = opt.receive !== false; return x; }
  }
  return { b: () => new Builder(), mat, roundBox };
})();
