//#region src/protocol/worker-protocol.js
var e = Object.freeze({
	INIT: "init",
	CANCEL: "cancel",
	CALCULATE_STATS: "calculate_stats",
	LOAD_TILE: "load_tile",
	GET_SPECTRUM: "get_spectrum"
}), t = Object.freeze({
	INIT_COMPLETE: "init_complete",
	CANCELED: "canceled",
	ERROR: "error",
	STATS_COMPLETE: "stats_complete",
	TILE_COMPLETE: "tile_complete",
	TILE_ERROR: "tile_error",
	SPECTRUM_COMPLETE: "spectrum_complete",
	SPECTRUM_ERROR: "spectrum_error"
});
Object.freeze({ STATS_CALCULATION: "stats_calculation" });
function n(e, { sourceId: t = 0, requestId: n, payload: r = {}, error: i } = {}) {
	let a = {
		type: e,
		sourceId: t,
		payload: r
	};
	return n !== void 0 && (a.requestId = n), i && (a.error = i), a;
}
function r(e, t = {}) {
	return n(e, t);
}
function i({ sourceId: e = 0, requestId: n, message: i, payload: a = {} } = {}) {
	return r(t.ERROR, {
		sourceId: e,
		requestId: n,
		payload: a,
		error: { message: i ?? "Unknown worker error." }
	});
}
//#endregion
//#region src/sources/data-source.js
function a(e) {
	return !!e && typeof e.arrayBuffer == "function" && typeof e.slice == "function";
}
function o(e) {
	return !!e && typeof e == "object" && !Array.isArray(e);
}
function s(e, t) {
	if (!e) return {
		start: 0,
		end: t
	};
	let { start: n, end: r } = e;
	if (!Number.isInteger(n) || !Number.isInteger(r)) throw TypeError("DataSource.read(range) requires integer \"start\" and \"end\" values.");
	if (n < 0 || r < n || r > t) throw RangeError(`DataSource.read(range) received an invalid range: ${n}-${r} of ${t}.`);
	return {
		start: n,
		end: r
	};
}
function c(e) {
	if (e == null) return;
	if (!o(e)) throw TypeError("HTTP data source headers must be a plain object.");
	let t = Object.fromEntries(Object.entries(e).filter(([, e]) => e != null).map(([e, t]) => [String(e), String(t)]));
	return Object.keys(t).length > 0 ? Object.freeze(t) : void 0;
}
function l(e, t = "remote-source") {
	try {
		return new URL(e, "https://cubescope.invalid").pathname.split("/").filter(Boolean).at(-1) ?? t;
	} catch {
		return t;
	}
}
function u(e) {
	if (typeof e != "string") return;
	let t = /^bytes\s+\d+-\d+\/(\d+|\*)$/i.exec(e.trim());
	if (!t || t[1] === "*") return;
	let n = Number(t[1]);
	return Number.isInteger(n) && n >= 0 ? n : void 0;
}
async function d(e, t = {}, n = "HTTP data source request") {
	let r = await fetch(e, t);
	if (!r.ok) throw Error(`${n} failed: ${r.status} ${r.statusText}`);
	return r;
}
function f(e, t = {}) {
	if (!a(e)) throw TypeError("createBlobDataSource(...) requires a Blob/File-like object.");
	let n = typeof e.name == "string" && e.name.length > 0 ? e.name : t.id ?? "anonymous-blob", r = Number.isFinite(e.size) ? e.size : 0, i = t.id ?? `blob:${n}:${r}`;
	return {
		id: i,
		kind: "blob",
		name: n,
		source: e,
		sizeHint: r,
		descriptor: Object.freeze({
			id: i,
			kind: "blob",
			name: n,
			size: r,
			source: e
		}),
		async size() {
			return r;
		},
		async read(t) {
			let { start: n, end: i } = s(t, r);
			return e.slice(n, i).arrayBuffer();
		},
		async readAll() {
			return e.arrayBuffer();
		},
		async close() {}
	};
}
function p(e, t = {}) {
	if (typeof e != "string" || e.trim().length === 0) throw TypeError("createHttpRangeDataSource(...) requires a non-empty URL string.");
	let n = e.trim(), r = t.name ?? l(n), i = t.id ?? `http-range:${n}`, a = c(t.headers), o = Number.isInteger(t.size) && t.size >= 0 ? t.size : void 0, f = null;
	async function p() {
		if (o != null) return o;
		try {
			let e = await fetch(n, {
				method: "HEAD",
				headers: a
			}), t = Number(e.headers.get("content-length"));
			if (e.ok && Number.isInteger(t) && t >= 0) return o = t, o;
		} catch {}
		let e = await d(n, {
			method: "GET",
			headers: {
				...a ?? {},
				Range: "bytes=0-0"
			}
		}, `HTTP size probe for ${r}`), t = u(e.headers.get("content-range")) ?? Number(e.headers.get("content-length"));
		if (!Number.isInteger(t) || t < 0) throw Error(`HTTP data source could not determine the remote size for ${r}.`);
		return o = t, o;
	}
	return {
		id: i,
		kind: "http-range",
		name: r,
		url: n,
		headers: a,
		get sizeHint() {
			return o;
		},
		descriptor: Object.freeze({
			id: i,
			kind: "http-range",
			name: r,
			url: n,
			headers: a,
			size: o
		}),
		async size() {
			return p();
		},
		async read(e) {
			let t = await p(), { start: i, end: c } = s(e, t);
			if (i === c) return /* @__PURE__ */ new ArrayBuffer(0);
			if (i === 0 && c === t) return this.readAll();
			let l = await d(n, {
				method: "GET",
				headers: {
					...a ?? {},
					Range: `bytes=${i}-${c - 1}`
				}
			}, `HTTP range read for ${r}`);
			if (l.status !== 206) throw Error(`HTTP data source expected a 206 response for ${r}, received ${l.status}.`);
			let f = u(l.headers.get("content-range"));
			return f != null && (o = f), l.arrayBuffer();
		},
		async readAll() {
			return f ||= (async () => {
				let e = await d(n, {
					method: "GET",
					headers: a
				}, `HTTP full read for ${r}`), t = Number(e.headers.get("content-length"));
				return Number.isInteger(t) && t >= 0 && (o = t), e.arrayBuffer();
			})().catch((e) => {
				throw f = null, e;
			}), f;
		},
		async close() {}
	};
}
function m(e) {
	return !!e && typeof e.id == "string" && typeof e.kind == "string" && typeof e.name == "string";
}
function h(e) {
	if (!m(e)) throw TypeError("createDataSourceFromDescriptor(...) requires a valid descriptor.");
	if (e.kind === "blob") return f(e.source, { id: e.id });
	if (e.kind === "http-range") return p(e.url, {
		id: e.id,
		name: e.name,
		headers: e.headers,
		size: e.size
	});
	throw Error(`Unsupported data source descriptor kind: ${e.kind}`);
}
//#endregion
//#region src/runtime/worker-cancel-registry.js
function g() {
	let e = /* @__PURE__ */ new Map();
	function t(t) {
		let n = e.get(t);
		return n || (n = /* @__PURE__ */ new Set(), e.set(t, n)), n;
	}
	function n(t, n) {
		n.size === 0 && e.delete(t);
	}
	return {
		cancel(e, n) {
			return !(e > 0) || !n ? !1 : (t(e).add(n), !0);
		},
		isCanceled(t, n) {
			return !!n && e.get(t)?.has(n) === !0;
		},
		consume(t, r) {
			if (!(t > 0) || !r) return !1;
			let i = e.get(t);
			return i?.delete(r) ? (n(t, i), !0) : !1;
		},
		clearSource(t) {
			return e.delete(t);
		}
	};
}
//#endregion
//#region src/runtime/tile-sampling.js
function _(e, t = 512) {
	let n = Number(e?.samples), r = Number(e?.lines), i = Number(t);
	if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(i) || n < 1 || r < 1 || i < 1) throw TypeError("getTileGrid(...) requires positive integer dimensions and tile size.");
	return Object.freeze({
		columns: Math.max(1, Math.ceil(n / i)),
		rows: Math.max(1, Math.ceil(r / i))
	});
}
function v(e, t, n, r, { columns: i, rows: a }) {
	let o = {
		x: Math.max(0, Math.min(i - 1, Number(n))),
		y: Math.max(0, Math.min(a - 1, Number(r)))
	}, s = `${o.x},${o.y}`;
	t.has(s) || (t.add(s), e.push(Object.freeze(o)));
}
function y(e, { tileSize: t = 512, sampleCount: n = 5 } = {}) {
	let r = _(e, t), i = Math.max(1, Number(n) || 1), a = [], o = /* @__PURE__ */ new Set(), s = r.columns - 1, c = r.rows - 1, l = Math.floor(s / 2), u = Math.floor(c / 2);
	for (let [e, t] of [
		[0, 0],
		[s, c],
		[l, u],
		[s, 0],
		[0, c],
		[Math.floor(s * .25), Math.floor(c * .25)],
		[Math.floor(s * .75), Math.floor(c * .75)]
	]) if (v(a, o, e, t, r), a.length >= i) return Object.freeze(a);
	for (let e = 0; e < r.rows && a.length < i; e += 1) for (let t = 0; t < r.columns && a.length < i; t += 1) v(a, o, t, e, r);
	return Object.freeze(a);
}
//#endregion
//#region src/runtime/viewer-worker.js
var b, x, S, C = g(), w = null;
function T(e, t) {
	if (!(e > 0) || !t) {
		w = null;
		return;
	}
	w = {
		sourceId: e,
		requestId: t
	};
}
function E() {
	w = null;
}
function D(e, t) {
	return w?.sourceId === e && w?.requestId === t;
}
self.onmessage = async (n) => {
	let { type: a, sourceId: o = 0, requestId: s, payload: c = {} } = n.data;
	if (a === e.INIT) {
		try {
			let e = await import(
				/* @vite-ignore */
				c.wasmJsPath
), n = await fetch(c.wasmWasmPath).then((e) => e.arrayBuffer());
			await e.default({ module_or_path: n }), b = e.EnviReader, x = e.normalizeBandInPlaceWithStats, S = e.calculateStatistics, self.postMessage(r(t.INIT_COMPLETE, {
				sourceId: o,
				requestId: s
			}));
		} catch (e) {
			console.error("[Worker] Fatal error during initialization:", e), self.postMessage(i({
				sourceId: o,
				requestId: s,
				message: `Worker WASM initialization failed: ${e.message}. Stack: ${e.stack}`
			}));
		}
		return;
	}
	if (a === e.CANCEL) {
		D(o, s) && C.cancel(o, s);
		return;
	}
	if (!b) {
		self.postMessage(i({
			sourceId: o,
			requestId: s,
			message: "Worker is not yet initialized."
		}));
		return;
	}
	switch (a) {
		case e.CALCULATE_STATS: {
			let { hdrBytes: e, dataSource: n, bands: a, header: l, isInitial: u } = c, d = h(n);
			T(o, s);
			try {
				if (C.consume(o, s)) {
					self.postMessage(r(t.CANCELED, {
						sourceId: o,
						requestId: s
					}));
					break;
				}
				let n = await P(new b(e), d, a, l, u);
				if (C.consume(o, s)) {
					self.postMessage(r(t.CANCELED, {
						sourceId: o,
						requestId: s
					}));
					break;
				}
				self.postMessage(r(t.STATS_COMPLETE, {
					sourceId: o,
					requestId: s,
					payload: {
						stats: n,
						bands: a,
						isInitial: u
					}
				}));
			} catch (e) {
				self.postMessage(i({
					sourceId: o,
					requestId: s,
					message: e.message,
					payload: {
						bands: a,
						isInitial: u
					}
				}));
			} finally {
				E();
			}
			break;
		}
		case e.LOAD_TILE: {
			let { hdrBytes: e, dataSource: n, tile: i, bands: a, globalStats: l, header: u } = c, d = h(n), f = new b(e);
			T(o, s);
			try {
				if (C.consume(o, s)) {
					self.postMessage(r(t.CANCELED, {
						sourceId: o,
						requestId: s
					}));
					break;
				}
				let e = await O(f, d, i, a, l, u);
				if (C.consume(o, s)) {
					self.postMessage(r(t.CANCELED, {
						sourceId: o,
						requestId: s
					}));
					break;
				}
				e ? self.postMessage(r(t.TILE_COMPLETE, {
					sourceId: o,
					requestId: s,
					payload: e
				}), [e.pixels.buffer]) : self.postMessage(r(t.TILE_ERROR, {
					sourceId: o,
					requestId: s,
					payload: { tile: i }
				}));
			} catch (e) {
				self.postMessage(r(t.TILE_ERROR, {
					sourceId: o,
					requestId: s,
					payload: {
						tile: i,
						message: e.message
					}
				}));
			} finally {
				E();
			}
			break;
		}
		case e.GET_SPECTRUM: {
			let { hdrBytes: e, dataSource: n, x: i, y: a, header: l } = c, u = h(n), d = new b(e);
			T(o, s);
			try {
				if (C.consume(o, s)) {
					self.postMessage(r(t.CANCELED, {
						sourceId: o,
						requestId: s
					}));
					break;
				}
				let e = Math.floor(i / 512), n = Math.floor(a / 512), c = Math.min(512, l.samples - e * 512), f = Math.min(512, l.lines - n * 512), p = i - e * 512, m = a - n * 512;
				if (p < 0 || m < 0 || p >= c || m >= f) throw Error("Invalid local pixel index");
				let h = m * c + p, g = l.bands, _ = new Float32Array(g), v = l.interleave;
				if (v === "bip") {
					let t = await N(u, l, e, n);
					if (!t) throw Error("Failed to read BIP chunk");
					let r = Array.from({ length: g }, (e, t) => t + 1), i = d.extractBipTileForBandsRaw(t.chunkData, t.chunkStartOffset, r, e, n, 512, 512);
					for (let e of i) _[e.band - 1] = e.data && e.data.length > h ? e.data[h] : 0, e.free();
				} else {
					let t = v === "bil" ? A : M;
					for (let r = 0; r < g; r++) {
						let i = await t(d, u, l, r, e, n);
						_[r] = i && i.length > h ? i[h] : 0;
					}
				}
				if (C.consume(o, s)) {
					self.postMessage(r(t.CANCELED, {
						sourceId: o,
						requestId: s
					}));
					break;
				}
				self.postMessage(r(t.SPECTRUM_COMPLETE, {
					sourceId: o,
					requestId: s,
					payload: {
						x: i,
						y: a,
						spectrum: Array.from(_)
					}
				}));
			} catch (e) {
				self.postMessage(r(t.SPECTRUM_ERROR, {
					sourceId: o,
					requestId: s,
					payload: { message: e.message }
				}));
			} finally {
				E();
			}
			break;
		}
		default: self.postMessage(i({
			sourceId: o,
			requestId: s,
			message: `Unsupported worker command: ${a}`
		}));
	}
};
async function O(e, t, n, r, i, a) {
	let { x: o, y: s } = n;
	if (!r || !Array.isArray(r) || r.length !== 3) return console.error("[Worker-ERROR] Invalid bands parameter received in loadAndRenderTile.", r), null;
	let [c, l, u] = r, d = c - 1, f = l - 1, p = u - 1, m = a.interleave, h, g, _, v;
	if (m === "bil") v = A;
	else if (m === "bip") v = j;
	else if (m === "bsq") v = M;
	else throw Error(`Unsupported interleave format: ${m}`);
	if ([h, g, _] = await Promise.all([
		v(e, t, a, d, o, s),
		v(e, t, a, f, o, s),
		v(e, t, a, p, o, s)
	]), !h || h.length === 0 || !i[c] || !i[l] || !i[u]) return console.warn(`Tile (${o},${s}) is missing band data or statistics; skipping render.`), null;
	await Promise.all([
		x(h, i[c].min, i[c].max),
		x(g, i[l].min, i[l].max),
		x(_, i[u].min, i[u].max)
	]);
	let y = Math.min(512, a.samples - o * 512), b = Math.min(512, a.lines - s * 512), S = new Uint8Array(y * b * 4);
	for (let e = 0; e < h.length; e++) S[e * 4] = Math.round(h[e] * 255), S[e * 4 + 1] = Math.round(g[e] * 255), S[e * 4 + 2] = Math.round(_[e] * 255), S[e * 4 + 3] = 255;
	return {
		pixels: S,
		effectiveWidth: y,
		effectiveHeight: b,
		tile: n,
		bands: r
	};
}
function k(e, t, n, r) {
	let { samples: i, lines: a, bytesPerPixel: o, headerOffset: s } = e, c = s + t * (i * a * o), l = i * o, u = n * r, d = Math.min((n + 1) * r, a);
	return u >= a ? null : {
		start: c + u * l,
		end: c + d * l
	};
}
async function A(e, t, n, r, i, a) {
	let { samples: o, lines: s, bands: c, bytesPerPixel: l, headerOffset: u } = n, d = a * 512;
	if (d >= s) return new Float32Array();
	let f = Math.min(512, s - d), p = o * l * c, m = u + d * p, h = m + f * p, g = new Uint8Array(await t.read({
		start: m,
		end: h
	}));
	return e.extractBilTileRaw(g, m, r, i, a, 512, 512);
}
async function j(e, t, n, r, i, a) {
	let { samples: o, lines: s, bands: c, bytesPerPixel: l, headerOffset: u } = n, d = a * 512;
	if (d >= s) return new Float32Array();
	let f = Math.min(512, s - d), p = c * l * o, m = u + d * p, h = m + f * p, g = new Uint8Array(await t.read({
		start: m,
		end: h
	}));
	return e.extractBipTileRaw(g, m, r, i, a, 512, 512);
}
async function M(e, t, n, r, i, a) {
	let o = k(n, r, a, 512);
	if (!o || o.start >= o.end) return new Float32Array();
	let s = new Uint8Array(await t.read(o));
	return e.extractBsqTileRaw(s, o.start, r, i, a, 512, 512);
}
async function N(e, t, n, r) {
	let { samples: i, lines: a, bands: o, bytesPerPixel: s, headerOffset: c } = t, l = r * 512;
	if (l >= a) return null;
	let u = Math.min(512, a - l), d = o * s * i, f = c + l * d, p = f + u * d;
	return {
		chunkData: new Uint8Array(await e.read({
			start: f,
			end: p
		})),
		chunkStartOffset: f
	};
}
async function P(e, t, n, r, i = !1) {
	let a = {}, o = i ? 2 : 5, s = r.interleave, c = new Map(n.map((e) => [e, []])), l = y(r, {
		tileSize: 512,
		sampleCount: o
	}), u = [];
	for (let i of l) {
		let a = i.x, o = i.y;
		u.push((async () => {
			try {
				if (s === "bip") {
					let i = await N(t, r, a, o);
					if (!i) return;
					let s = e.extractBipTileForBandsRaw(i.chunkData, i.chunkStartOffset, n, a, o, 512, 512);
					for (let e of s) c.has(e.band) && c.get(e.band).push(e.data), e.free();
				} else await Promise.all(n.map(async (n) => {
					let i, l = n - 1;
					s === "bil" ? i = await A(e, t, r, l, a, o) : s === "bsq" && (i = await M(e, t, r, l, a, o)), i && i.length > 0 && c.get(n).push(i);
				}));
			} catch (e) {
				console.error("[Worker-ERROR] Error during sampling:", e);
			}
		})());
	}
	await Promise.all(u);
	for (let [e, t] of c.entries()) if (t.length > 0) {
		let n = Infinity, r = -Infinity;
		for (let e of t) try {
			let t = S(e);
			t.min < n && (n = t.min), t.max > r && (r = t.max), t.free();
		} catch (e) {
			console.error("[Worker-ERROR] Error calculating statistics:", e);
		}
		a[e] = {
			min: n,
			max: r
		};
	} else console.warn(`[Worker-WARN] No valid data was collected for band ${e} to calculate statistics.`), a[e] = null;
	return a;
}
//#endregion
