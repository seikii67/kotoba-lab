(function() {
	// _fork-build/src/lib/poolIdentity.ts
	const SEP = "␟";
	const EPOCH_KEY = "kotoba-lab.epochs.v1";
	let clearEpoch = 0;
	let loadedEpochs = false;
	let statsEpochValue = 0;
	let mappingsEpochValue = 0;
	/** Bumped by an explicit card-cache clear so in-flight reads/writes cannot land stale data. */
	function cacheEpoch() {
		return clearEpoch;
	}
	function bumpCacheEpoch() {
		clearEpoch += 1;
		return clearEpoch;
	}
	function readStoredEpochs() {
		const result = {
			stats: 0,
			mappings: 0
		};
		if (typeof localStorage === "undefined") return result;
		let raw;
		try {
			raw = localStorage.getItem(EPOCH_KEY);
		} catch {
			return result;
		}
		if (!raw) return result;
		try {
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed === "object") {
				const stats = Number(parsed.stats);
				const mappings = Number(parsed.mappings);
				if (Number.isFinite(stats) && stats >= 0) result.stats = Math.trunc(stats);
				if (Number.isFinite(mappings) && mappings >= 0) result.mappings = Math.trunc(mappings);
			}
		} catch {}
		return result;
	}
	function ensureEpochs() {
		if (loadedEpochs) return;
		loadedEpochs = true;
		const stored = readStoredEpochs();
		statsEpochValue = stored.stats;
		mappingsEpochValue = stored.mappings;
	}
	function persistEpochs() {
		if (typeof localStorage === "undefined") return;
		try {
			localStorage.setItem(EPOCH_KEY, JSON.stringify({
				stats: statsEpochValue,
				mappings: mappingsEpochValue
			}));
		} catch {}
	}
	/** Bumped whenever local typing stats are written; selections built from old stats go stale. */
	function statsEpoch() {
		ensureEpochs();
		return statsEpochValue;
	}
	function bumpStatsEpoch() {
		ensureEpochs();
		statsEpochValue += 1;
		persistEpochs();
		return statsEpochValue;
	}
	/** Bumped whenever field mappings are saved; selections built with old mappings go stale. */
	function mappingsEpoch() {
		ensureEpochs();
		return mappingsEpochValue;
	}
	function bumpMappingsEpoch() {
		ensureEpochs();
		mappingsEpochValue += 1;
		persistEpochs();
		return mappingsEpochValue;
	}
	function poolCacheKey(backend, deckName, source) {
		return [
			backend,
			deckName,
			source
		].join(SEP);
	}
	function selectionCacheKey(input) {
		const sEpoch = input.statsEpoch ?? statsEpoch();
		const mEpoch = input.mappingsEpoch ?? mappingsEpoch();
		return [
			input.profileId,
			input.backend,
			input.deckName,
			input.source,
			input.cardType,
			String(input.count),
			input.order,
			String(sEpoch),
			String(mEpoch)
		].join(SEP);
	}
	function withMappingsEpoch(parts) {
		const epoch = mappingsEpoch();
		if (epoch > 0) parts.push(epoch);
		return parts.join(SEP);
	}
	function ankiSessionPoolKey(profileId, input) {
		return withMappingsEpoch([
			"anki",
			profileId,
			input.backend,
			input.deckName,
			input.source,
			input.order,
			String(input.count),
			input.cardType
		]);
	}
	function mistakesSessionPoolKey(profileId, input, mistakeKind) {
		return withMappingsEpoch([
			"mistakes",
			profileId,
			input.backend,
			input.deckName,
			input.order,
			mistakeKind
		]);
	}
	// _fork-build/src/lib/storage.ts
	const MAPPINGS_KEY = "kotoba-lab.mappings.v1";
	const PREFS_KEY = "kotoba-lab.prefs.v1";
	const PROFILES_KEY = "kotoba-lab.profiles.v1";
	const GOOGLE_CLIENT_KEY = "kotoba-lab.googleClientId.v1";
	const GOOGLE_SUB_RE$1 = /^[A-Za-z0-9_-]{1,128}$/;
	const GOOGLE_CLIENT_ID_RE = /^[A-Za-z0-9._-]{8,256}$/;
	/** Cumulative misses before a word enters the Mistake Book. */
	const MISTAKE_THRESHOLD_LIMITS = {
		min: 1,
		max: 10,
		step: 1,
		default: 3
	};
	/** Chips offered for "How many"; 0 is Max (every card in the pool). */
	const COUNT_CHOICES = [
		10,
		25,
		50,
		100
	];
	const GUEST_ID = "guest";
	const GUEST_NAME = "Guest";
	const SOURCES$2 = [
		"whole",
		"due-today",
		"due-tomorrow"
	];
	const ORDERS$1 = [
		"weak-first",
		"shuffle",
		"deck-order"
	];
	const CARD_TYPES$2 = ["word", "sentence"];
	const DIFFICULTIES$1 = ["normal", "expert"];
	function storageAvailable() {
		return typeof localStorage !== "undefined";
	}
	function readJson(key, fallback) {
		if (!storageAvailable()) return fallback;
		try {
			const raw = localStorage.getItem(key);
			if (raw === null) return fallback;
			return JSON.parse(raw);
		} catch {
			return fallback;
		}
	}
	function writeJson(key, value) {
		if (!storageAvailable()) return false;
		try {
			localStorage.setItem(key, JSON.stringify(value));
			return true;
		} catch {
			return false;
		}
	}
	function isMapping(value) {
		if (!value || typeof value !== "object") return false;
		const entry = value;
		if (typeof entry.expression !== "string" || typeof entry.reading !== "string" || typeof entry.meaning !== "string") return false;
		for (const optional of [
			"sentence",
			"sentenceReading",
			"sentenceMeaning",
			"sentenceTarget"
		]) if (entry[optional] !== void 0 && typeof entry[optional] !== "string") return false;
		return true;
	}
	function loadSavedMappings() {
		const parsed = readJson(MAPPINGS_KEY, {});
		if (!parsed || typeof parsed !== "object") return {};
		const result = {};
		for (const [key, value] of Object.entries(parsed)) if (isMapping(value)) result[key] = value;
		return result;
	}
	function saveMapping(key, mapping) {
		if (!storageAvailable()) return;
		try {
			const all = loadSavedMappings();
			all[key] = mapping;
			localStorage.setItem(MAPPINGS_KEY, JSON.stringify(all));
			bumpMappingsEpoch();
		} catch {}
	}
	/** A non-negative whole number; 0 means Max. Invalid values fall back. */
	function normalizeCount(value, fallback = 10) {
		const count = typeof value === "number" ? value : Number(value);
		if (!Number.isFinite(count) || !Number.isInteger(count) || count < 0) return fallback;
		return count;
	}
	function normalizeThreshold(value) {
		const threshold = typeof value === "number" ? value : Number(value);
		if (!Number.isFinite(threshold)) return MISTAKE_THRESHOLD_LIMITS.default;
		return Math.min(MISTAKE_THRESHOLD_LIMITS.max, Math.max(MISTAKE_THRESHOLD_LIMITS.min, Math.round(threshold)));
	}
	function loadPrefs() {
		const parsed = readJson(PREFS_KEY, {});
		if (!parsed || typeof parsed !== "object") return {};
		const prefs = {};
		if (parsed.backend === "anki" || parsed.backend === "mock") prefs.backend = parsed.backend;
		if (typeof parsed.deckName === "string") prefs.deckName = parsed.deckName;
		if (SOURCES$2.includes(parsed.source)) prefs.source = parsed.source;
		if (ORDERS$1.includes(parsed.order)) prefs.order = parsed.order;
		if (typeof parsed.count === "number" && Number.isFinite(parsed.count) && Number.isInteger(parsed.count) && parsed.count >= 0) prefs.count = parsed.count;
		if (CARD_TYPES$2.includes(parsed.cardType)) prefs.cardType = parsed.cardType;
		if (DIFFICULTIES$1.includes(parsed.difficulty)) prefs.difficulty = parsed.difficulty;
		else if (parsed.difficulty === "master") prefs.difficulty = "expert";
		prefs.mistakeThreshold = normalizeThreshold(parsed.mistakeThreshold);
		return prefs;
	}
	function savePrefs(prefs) {
		const clean = {
			backend: prefs.backend,
			deckName: prefs.deckName,
			source: prefs.source,
			order: prefs.order,
			count: normalizeCount(prefs.count),
			cardType: prefs.cardType,
			difficulty: prefs.difficulty === "expert" ? "expert" : "normal",
			mistakeThreshold: normalizeThreshold(prefs.mistakeThreshold)
		};
		writeJson(PREFS_KEY, clean);
	}
	const DEFAULT_PREFS = {
		backend: "anki",
		deckName: "",
		source: "due-today",
		order: "weak-first",
		count: 10,
		cardType: "word",
		difficulty: "normal",
		mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default
	};
	/** All preferences with defaults filled in for first-time users. */
	function loadFullPrefs() {
		const saved = loadPrefs();
		return {
			backend: saved.backend ?? DEFAULT_PREFS.backend,
			deckName: saved.deckName ?? DEFAULT_PREFS.deckName,
			source: saved.source ?? DEFAULT_PREFS.source,
			order: saved.order ?? DEFAULT_PREFS.order,
			count: saved.count ?? DEFAULT_PREFS.count,
			cardType: saved.cardType ?? DEFAULT_PREFS.cardType,
			difficulty: saved.difficulty ?? DEFAULT_PREFS.difficulty,
			mistakeThreshold: saved.mistakeThreshold ?? DEFAULT_PREFS.mistakeThreshold
		};
	}
	const prefsListeners = /* @__PURE__ */ new Set();
	/** Fired after updatePrefs saves, so live views can react without a re-render. */
	function onPrefsChange(listener) {
		prefsListeners.add(listener);
		return () => prefsListeners.delete(listener);
	}
	function notifyPrefs(prefs) {
		prefsListeners.forEach((listener) => {
			try {
				listener({ ...prefs });
			} catch (error) {
				console.error("Prefs listener failed", error);
			}
		});
	}
	/** Merge a partial change into stored preferences and return the full result. */
	function updatePrefs(patch) {
		const current = loadFullPrefs();
		const next = {
			...current,
			...patch,
			count: normalizeCount(patch.count ?? current.count, current.count),
			mistakeThreshold: normalizeThreshold(patch.mistakeThreshold ?? current.mistakeThreshold)
		};
		savePrefs(next);
		notifyPrefs(next);
		return next;
	}
	function sanitizeGoogleClientId(raw) {
		const value = typeof raw === "string" ? raw.trim() : "";
		return GOOGLE_CLIENT_ID_RE.test(value) ? value : "";
	}
	/** Google OAuth Client ID from local settings, falling back to the page meta tag. */
	function loadGoogleClientId() {
		if (storageAvailable()) try {
			const stored = sanitizeGoogleClientId(localStorage.getItem(GOOGLE_CLIENT_KEY));
			if (stored) return stored;
		} catch {}
		if (typeof document !== "undefined") return sanitizeGoogleClientId(document.querySelector("meta[name=\"google-oauth-client-id\"]")?.content ?? "");
		return "";
	}
	function saveGoogleClientId(raw) {
		const value = sanitizeGoogleClientId(raw);
		if (!value) throw new Error("Enter a valid Google OAuth Client ID.");
		if (storageAvailable()) try {
			localStorage.setItem(GOOGLE_CLIENT_KEY, value);
		} catch {}
		return value;
	}
	function clearGoogleClientId() {
		if (!storageAvailable()) return;
		try {
			localStorage.removeItem(GOOGLE_CLIENT_KEY);
		} catch {}
	}
	function cleanOptionalText(value, maxLength) {
		if (typeof value !== "string") return void 0;
		const trimmed = value.trim();
		if (!trimmed || trimmed.length > maxLength) return void 0;
		return trimmed;
	}
	function cleanPicture(value) {
		const picture = cleanOptionalText(value, 2048);
		return picture && /^https:\/\//i.test(picture) ? picture : void 0;
	}
	const GUEST_PROFILE = {
		id: GUEST_ID,
		name: GUEST_NAME,
		createdAt: 0
	};
	let profilesState = null;
	const profileListeners = /* @__PURE__ */ new Set();
	function isProfile(value) {
		if (!value || typeof value !== "object") return false;
		const entry = value;
		if (typeof entry.id !== "string" || !entry.id || entry.id === "guest") return false;
		if (typeof entry.name !== "string" || !entry.name.trim()) return false;
		if (entry.id.includes("/") || entry.id.includes(".")) return false;
		return true;
	}
	function sanitizeProfileName(raw) {
		return String(raw || "").replace(/\s+/g, " ").trim().slice(0, 32);
	}
	function loadProfilesState() {
		if (profilesState) return profilesState;
		const parsed = readJson(PROFILES_KEY, null);
		const profiles = [];
		let activeId = GUEST_ID;
		if (parsed && typeof parsed === "object") {
			const record = parsed;
			if (Array.isArray(record.profiles)) for (const item of record.profiles) {
				if (!isProfile(item)) continue;
				const profile = {
					id: item.id,
					name: sanitizeProfileName(item.name),
					createdAt: Number(item.createdAt) || Date.now()
				};
				const extra = item;
				if (typeof extra.googleSub === "string" && GOOGLE_SUB_RE$1.test(extra.googleSub)) {
					profile.googleSub = extra.googleSub;
					const email = cleanOptionalText(extra.email, 254);
					if (email && email.includes("@")) profile.email = email;
					const picture = cleanPicture(extra.picture);
					if (picture) profile.picture = picture;
				}
				profiles.push(profile);
			}
			if (typeof record.activeId === "string") activeId = record.activeId;
		}
		const all = [GUEST_PROFILE, ...profiles];
		if (!all.some((profile) => profile.id === activeId)) activeId = GUEST_ID;
		profilesState = {
			activeId,
			profiles: all
		};
		return profilesState;
	}
	function persistProfiles() {
		if (!profilesState) return;
		writeJson(PROFILES_KEY, profilesState);
	}
	function notifyProfileChange() {
		const snapshot = getProfilesState();
		profileListeners.forEach((listener) => {
			try {
				listener(snapshot);
			} catch (error) {
				console.error("Profile listener failed", error);
			}
		});
	}
	function getProfilesState() {
		const state = loadProfilesState();
		return {
			activeId: state.activeId,
			profiles: state.profiles.map((profile) => ({ ...profile }))
		};
	}
	function getActiveProfile() {
		const state = loadProfilesState();
		return { ...state.profiles.find((profile) => profile.id === state.activeId) ?? GUEST_PROFILE };
	}
	function activeProfileId() {
		return loadProfilesState().activeId;
	}
	function onProfileChange(listener) {
		profileListeners.add(listener);
		return () => profileListeners.delete(listener);
	}
	/** Storage key for one profile's data. Guest keeps the original `kotoba-lab.<kind>.v1` keys. */
	function profileStorageKey(kind, profileId = activeProfileId()) {
		if (profileId === "guest") return `kotoba-lab.${kind}.v1`;
		return `kotoba-lab.${profileId}.${kind}.v1`;
	}
	function newProfileId() {
		return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
	}
	/** Sign in by name: switches to the matching profile or creates a new one. */
	function signInProfile(rawName) {
		const name = sanitizeProfileName(rawName);
		if (!name) throw new Error("Enter a name to sign in.");
		const state = loadProfilesState();
		const existing = state.profiles.find((profile) => profile.id !== "guest" && !profile.googleSub && profile.name.toLowerCase() === name.toLowerCase());
		if (existing) {
			const changed = state.activeId !== existing.id;
			state.activeId = existing.id;
			persistProfiles();
			if (changed) notifyProfileChange();
			return {
				profile: { ...existing },
				created: false
			};
		}
		const profile = {
			id: newProfileId(),
			name,
			createdAt: Date.now()
		};
		state.profiles.push(profile);
		state.activeId = profile.id;
		persistProfiles();
		notifyProfileChange();
		return {
			profile: { ...profile },
			created: true
		};
	}
	/** Sign in with a verified Google identity. Progress stays in this browser. */
	function signInGoogleProfile(identity) {
		const sub = typeof identity?.sub === "string" ? identity.sub.trim() : "";
		if (!GOOGLE_SUB_RE$1.test(sub)) throw new Error("Google sign-in returned an invalid account id.");
		const email = cleanOptionalText(identity.email, 254);
		const safeEmail = email && email.includes("@") ? email : void 0;
		const fallbackName = safeEmail ? safeEmail.split("@")[0] : "Google user";
		const name = sanitizeProfileName(identity.name || fallbackName) || "Google user";
		const picture = cleanPicture(identity.picture);
		const id = `g-${sub}`;
		const state = loadProfilesState();
		const existing = state.profiles.find((profile) => profile.id === id);
		if (existing) {
			const changed = state.activeId !== existing.id || existing.name !== name || existing.email !== safeEmail || existing.picture !== picture;
			existing.name = name;
			existing.googleSub = sub;
			if (safeEmail) existing.email = safeEmail;
			else delete existing.email;
			if (picture) existing.picture = picture;
			else delete existing.picture;
			state.activeId = existing.id;
			persistProfiles();
			if (changed) notifyProfileChange();
			return {
				profile: { ...existing },
				created: false
			};
		}
		const profile = {
			id,
			name,
			createdAt: Date.now(),
			googleSub: sub
		};
		if (safeEmail) profile.email = safeEmail;
		if (picture) profile.picture = picture;
		state.profiles.push(profile);
		state.activeId = profile.id;
		persistProfiles();
		notifyProfileChange();
		return {
			profile: { ...profile },
			created: true
		};
	}
	function switchProfile(profileId) {
		const state = loadProfilesState();
		if (!state.profiles.some((profile) => profile.id === profileId)) return false;
		if (state.activeId === profileId) return true;
		state.activeId = profileId;
		persistProfiles();
		notifyProfileChange();
		return true;
	}
	function loadDailyLog() {
		const parsed = readJson(profileStorageKey("daily"), []);
		if (!Array.isArray(parsed)) return [];
		const rows = [];
		for (const item of parsed) {
			if (!item || typeof item !== "object") continue;
			const row = item;
			if (typeof row.at !== "number") continue;
			rows.push({
				at: row.at,
				deckName: typeof row.deckName === "string" ? row.deckName : "",
				total: Number(row.total) || 0,
				clean: Number(row.clean) || 0,
				misses: Number(row.misses) || 0,
				typos: Number(row.typos) || 0,
				avgCleanMs: Number(row.avgCleanMs) || 0
			});
		}
		return rows.sort((a, b) => a.at - b.at);
	}
	function appendDailyLog(entry) {
		const cutoff = entry.at - 31968e6;
		const next = [...loadDailyLog().filter((row) => row.at >= cutoff), entry];
		writeJson(profileStorageKey("daily"), next);
		return next;
	}
	// _fork-build/src/fork/helpers.ts
	function esc(value) {
		return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
	}
	function errorMessage(cause, fallback) {
		return cause instanceof Error && cause.message ? cause.message : fallback;
	}
	function clamp(value, min, max) {
		return Math.min(max, Math.max(min, value));
	}
	const ICON_PATHS = {
		arrowRight: "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>",
		bookOpen: "<path d=\"M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z\"/><path d=\"M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z\"/>",
		loader: "<path d=\"M21 12a9 9 0 1 1-6.219-8.56\"/>",
		refresh: "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>",
		sliders: "<line x1=\"21\" x2=\"14\" y1=\"4\" y2=\"4\"/><line x1=\"10\" x2=\"3\" y1=\"4\" y2=\"4\"/><line x1=\"21\" x2=\"12\" y1=\"12\" y2=\"12\"/><line x1=\"8\" x2=\"3\" y1=\"12\" y2=\"12\"/><line x1=\"21\" x2=\"16\" y1=\"20\" y2=\"20\"/><line x1=\"12\" x2=\"3\" y1=\"20\" y2=\"20\"/><line x1=\"14\" x2=\"14\" y1=\"2\" y2=\"6\"/><line x1=\"8\" x2=\"8\" y1=\"10\" y2=\"14\"/><line x1=\"16\" y1=\"18\" x2=\"16\" y2=\"22\"/>",
		keyboard: "<rect x=\"1.5\" y=\"5\" width=\"21\" height=\"14\" rx=\"2.5\"/><line x1=\"5.5\" y1=\"9\" x2=\"5.5\" y2=\"9\"/><line x1=\"9\" y1=\"9\" x2=\"9\" y2=\"9\"/><line x1=\"12.5\" y1=\"9\" x2=\"12.5\" y2=\"9\"/><line x1=\"16\" y1=\"9\" x2=\"16\" y2=\"9\"/><line x1=\"19\" y1=\"9\" x2=\"19\" y2=\"9\"/><line x1=\"5.5\" y1=\"12.5\" x2=\"5.5\" y2=\"12.5\"/><line x1=\"9\" y1=\"12.5\" x2=\"9\" y2=\"12.5\"/><line x1=\"12.5\" y1=\"12.5\" x2=\"12.5\" y2=\"12.5\"/><line x1=\"16\" y1=\"12.5\" x2=\"16\" y2=\"12.5\"/><line x1=\"19\" y1=\"12.5\" x2=\"19\" y2=\"12.5\"/><line x1=\"7.5\" y1=\"15.8\" x2=\"16.5\" y2=\"15.8\"/>",
		layers: "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z\"/><path d=\"m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65\"/><path d=\"m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65\"/>",
		archive: "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>",
		check: "<path d=\"M20 6 9 17l-5-5\"/>",
		chevronDown: "<path d=\"m6 9 6 6 6-6\"/>",
		externalLink: "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>",
		play: "<polygon points=\"6 3 20 12 6 21 6 3\"/>",
		search: "<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>",
		send: "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>",
		rotateCcw: "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>",
		volume: "<polygon points=\"11 5 6 9 2 9 2 15 6 15 11 19 11 5\"/><path d=\"M15.54 8.46a5 5 0 0 1 0 7.07\"/><path d=\"M19.07 4.93a10 10 0 0 1 0 14.14\"/>",
		volumeOff: "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/><line x1=\"22\" x2=\"16\" y1=\"9\" y2=\"15\"/><line x1=\"16\" x2=\"22\" y1=\"9\" y2=\"15\"/>",
		x: "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>"
	};
	function icon(name, size = 16, extraClass = "") {
		return `<svg class="kl-icon${extraClass ? ` ${extraClass}` : ""}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
	}
	function spinner(size = 14) {
		return icon("loader", size, "animate-spin");
	}
	function byId(root, id) {
		const element = root.querySelector(`#${id}`);
		if (!element) throw new Error(`Missing element #${id}`);
		return element;
	}
	/** render an HTML string into root and return root */
	function setHTML(root, html) {
		root.innerHTML = html;
	}
	// _fork-build/src/fork/appearance.ts
	const THEME_IDS = [
		"dark-slate",
		"void",
		"carbon",
		"cyberpunk",
		"serika",
		"dracula",
		"nord",
		"tokyo-night",
		"gruvbox",
		"rose-pine",
		"monokai",
		"one-dark",
		"everforest",
		"manga-print",
		"solarized-light",
		"github-light"
	];
	const FONT_IDS = [
		"font-modern",
		"font-serif",
		"font-hina",
		"font-brush",
		"font-yomogi",
		"font-hachi",
		"font-mochiy",
		"font-rounded",
		"font-pixel",
		"font-carved",
		"font-bomb",
		"font-zoo"
	];
	const SOUND_IDS = [
		"click",
		"thock",
		"typewriter",
		"pop",
		"beep",
		"osu",
		"hitmarker",
		"sine",
		"triangle",
		"square",
		"sawtooth",
		"pentatonic",
		"wholetone"
	];
	const THEME_GROUPS = [{
		label: "Dark Themes",
		options: [
			{
				value: "dark-slate",
				label: "Dark Slate (Default)"
			},
			{
				value: "void",
				label: "Void (True Black / OLED)"
			},
			{
				value: "carbon",
				label: "Carbon (High Contrast)"
			},
			{
				value: "cyberpunk",
				label: "Cyberpunk Neon"
			},
			{
				value: "serika",
				label: "Serika Dark"
			},
			{
				value: "dracula",
				label: "Dracula"
			},
			{
				value: "nord",
				label: "Nord"
			},
			{
				value: "tokyo-night",
				label: "Tokyo Night"
			},
			{
				value: "gruvbox",
				label: "Gruvbox Dark"
			},
			{
				value: "rose-pine",
				label: "Rosé Pine"
			},
			{
				value: "monokai",
				label: "Monokai Pro"
			},
			{
				value: "one-dark",
				label: "One Dark"
			},
			{
				value: "everforest",
				label: "Everforest"
			}
		]
	}, {
		label: "Light Themes",
		options: [
			{
				value: "manga-print",
				label: "Manga Print (Faded)"
			},
			{
				value: "solarized-light",
				label: "Solarized Light"
			},
			{
				value: "github-light",
				label: "GitHub Light"
			}
		]
	}];
	const FONT_GROUPS = [
		{
			label: "Standard Styles",
			options: [
				{
					value: "font-modern",
					label: "Noto Sans JP (Default)"
				},
				{
					value: "font-serif",
					label: "Traditional Mincho (Kaisei)"
				},
				{
					value: "font-hina",
					label: "Delicate Mincho (Hina)"
				}
			]
		},
		{
			label: "Handwriting & Pop",
			options: [
				{
					value: "font-brush",
					label: "Calligraphy Brush (Yuji)"
				},
				{
					value: "font-yomogi",
					label: "Thin Handwriting (Yomogi)"
				},
				{
					value: "font-hachi",
					label: "80s Gyaru Pop (Hachi Maru)"
				},
				{
					value: "font-mochiy",
					label: "Comic Pop Art (Mochiy)"
				},
				{
					value: "font-rounded",
					label: "Rounded Pop (Zen Maru)"
				}
			]
		},
		{
			label: "Experimental & Retro",
			options: [
				{
					value: "font-pixel",
					label: "Retro 8-Bit (DotGothic)"
				},
				{
					value: "font-carved",
					label: "Wood Carved (Chokokutai)"
				},
				{
					value: "font-bomb",
					label: "Bubble Graffiti (Cherry Bomb)"
				},
				{
					value: "font-zoo",
					label: "Abstract Grill (Zen Tokyo Zoo)"
				}
			]
		}
	];
	const SOUND_GROUPS = [
		{
			label: "Keyboards",
			options: [
				{
					value: "click",
					label: "Click"
				},
				{
					value: "thock",
					label: "Thock (Creams)"
				},
				{
					value: "typewriter",
					label: "Typewriter"
				},
				{
					value: "pop",
					label: "Pop"
				}
			]
		},
		{
			label: "Game",
			options: [
				{
					value: "beep",
					label: "Beep"
				},
				{
					value: "osu",
					label: "Osu"
				},
				{
					value: "hitmarker",
					label: "Hitmarker"
				}
			]
		},
		{
			label: "Tones",
			options: [
				{
					value: "sine",
					label: "Sine"
				},
				{
					value: "triangle",
					label: "Triangle"
				},
				{
					value: "square",
					label: "Square"
				},
				{
					value: "sawtooth",
					label: "Sawtooth"
				}
			]
		},
		{
			label: "Melodic",
			options: [{
				value: "pentatonic",
				label: "Pentatonic"
			}, {
				value: "wholetone",
				label: "Whole Tone"
			}]
		}
	];
	const THEME_SHORT_NAMES = {
		"dark-slate": "Dark Slate",
		void: "Void",
		carbon: "Carbon",
		cyberpunk: "Cyberpunk",
		serika: "Serika",
		dracula: "Dracula",
		nord: "Nord",
		"tokyo-night": "Tokyo Night",
		gruvbox: "Gruvbox",
		"rose-pine": "Rosé Pine",
		monokai: "Monokai",
		"one-dark": "One Dark",
		everforest: "Everforest",
		"manga-print": "Manga Print",
		"solarized-light": "Solarized Light",
		"github-light": "GitHub Light"
	};
	/** Short display name for a theme id (footer, swatches, search). */
	function themeName(id) {
		return THEME_SHORT_NAMES[id] ?? id;
	}
	const SIZE_LIMITS = {
		main: {
			min: 1.2,
			max: 4,
			step: .1,
			default: 2.6
		},
		sub: {
			min: .6,
			max: 2,
			step: .05,
			default: 1.3
		},
		meaning: {
			min: .5,
			max: 2,
			step: .05,
			default: 1
		}
	};
	const ROW_LIMITS = {
		min: 1,
		max: 5,
		default: 3
	};
	const WORDS_PER_ROW_AUTO = "auto";
	const APPEARANCE_DEFAULTS = {
		theme: "dark-slate",
		font: "font-modern",
		mainFontSize: SIZE_LIMITS.main.default,
		subFontSize: SIZE_LIMITS.sub.default,
		meaningFontSize: SIZE_LIMITS.meaning.default,
		tightSpacing: false,
		rowCount: ROW_LIMITS.default,
		wordsPerRow: WORDS_PER_ROW_AUTO,
		inputBoxHidden: false,
		sound: "click",
		soundOn: false
	};
	const KEYS = {
		mainFontSize: "anki_type_main_font_size",
		subFontSize: "anki_type_sub_font_size",
		meaningFontSize: "anki_type_meaning_font_size",
		tightSpacing: "anki_type_tight_spacing",
		rowCount: "anki_type_row_count",
		wordsPerRow: "anki_type_words_per_row",
		inputBoxHidden: "anki_type_hide_box",
		theme: "anki_type_theme",
		font: "anki_type_font",
		sound: "anki_type_sound",
		soundOn: "anki_type_sound_on"
	};
	function readRaw(key) {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	}
	function writeRaw(key, value) {
		try {
			localStorage.setItem(key, value);
		} catch {}
	}
	function removeRaw(key) {
		try {
			localStorage.removeItem(key);
		} catch {}
	}
	function readNumber(key, fallback, min, max) {
		const raw = readRaw(key);
		if (raw === null || raw === "") return fallback;
		const parsed = Number(raw);
		if (!Number.isFinite(parsed)) return fallback;
		return clamp(parsed, min, max);
	}
	function readWordsPerRow() {
		const raw = readRaw(KEYS.wordsPerRow);
		if (!raw || raw === "auto") return WORDS_PER_ROW_AUTO;
		const parsed = parseInt(raw, 10);
		if (!Number.isFinite(parsed)) return WORDS_PER_ROW_AUTO;
		return String(clamp(parsed, 1, 10));
	}
	function loadAppearance() {
		const theme = readRaw(KEYS.theme);
		const font = readRaw(KEYS.font);
		const sound = readRaw(KEYS.sound);
		const rowRaw = parseInt(readRaw(KEYS.rowCount) ?? "", 10);
		return {
			theme: theme && THEME_IDS.includes(theme) ? theme : APPEARANCE_DEFAULTS.theme,
			font: font && FONT_IDS.includes(font) ? font : APPEARANCE_DEFAULTS.font,
			mainFontSize: readNumber(KEYS.mainFontSize, SIZE_LIMITS.main.default, SIZE_LIMITS.main.min, SIZE_LIMITS.main.max),
			subFontSize: readNumber(KEYS.subFontSize, SIZE_LIMITS.sub.default, SIZE_LIMITS.sub.min, SIZE_LIMITS.sub.max),
			meaningFontSize: readNumber(KEYS.meaningFontSize, SIZE_LIMITS.meaning.default, SIZE_LIMITS.meaning.min, SIZE_LIMITS.meaning.max),
			tightSpacing: readRaw(KEYS.tightSpacing) === "true",
			rowCount: Number.isFinite(rowRaw) ? clamp(rowRaw, ROW_LIMITS.min, ROW_LIMITS.max) : ROW_LIMITS.default,
			wordsPerRow: readWordsPerRow(),
			inputBoxHidden: readRaw(KEYS.inputBoxHidden) === "true",
			sound: sound && SOUND_IDS.includes(sound) ? sound : APPEARANCE_DEFAULTS.sound,
			soundOn: readRaw(KEYS.soundOn) === "true"
		};
	}
	let current = loadAppearance();
	const listeners = /* @__PURE__ */ new Set();
	function getAppearance() {
		return { ...current };
	}
	function onAppearanceChange(listener) {
		listeners.add(listener);
		return () => listeners.delete(listener);
	}
	function notify() {
		const snapshot = getAppearance();
		listeners.forEach((listener) => {
			try {
				listener(snapshot);
			} catch (error) {
				console.error("Appearance listener failed", error);
			}
		});
	}
	/** Apply theme, spacing and font size variables to the document. */
	function applyAppearance(settings = current) {
		document.documentElement.setAttribute("data-theme", settings.theme);
		document.body.classList.toggle("tight-spacing", settings.tightSpacing);
		const root = document.documentElement.style;
		root.setProperty("--kanji-font-size", `${settings.mainFontSize}rem`);
		root.setProperty("--sub-font-size", `${settings.subFontSize}rem`);
		root.setProperty("--meaning-font-size", `${settings.meaningFontSize}rem`);
	}
	function validateAppearance(next) {
		return {
			theme: THEME_IDS.includes(next.theme) ? next.theme : APPEARANCE_DEFAULTS.theme,
			font: FONT_IDS.includes(next.font) ? next.font : APPEARANCE_DEFAULTS.font,
			mainFontSize: clamp(next.mainFontSize, SIZE_LIMITS.main.min, SIZE_LIMITS.main.max),
			subFontSize: clamp(next.subFontSize, SIZE_LIMITS.sub.min, SIZE_LIMITS.sub.max),
			meaningFontSize: clamp(next.meaningFontSize, SIZE_LIMITS.meaning.min, SIZE_LIMITS.meaning.max),
			tightSpacing: Boolean(next.tightSpacing),
			rowCount: clamp(Math.round(next.rowCount), ROW_LIMITS.min, ROW_LIMITS.max),
			wordsPerRow: next.wordsPerRow === "auto" || !next.wordsPerRow ? WORDS_PER_ROW_AUTO : String(clamp(parseInt(next.wordsPerRow, 10) || 1, 1, 10)),
			inputBoxHidden: Boolean(next.inputBoxHidden),
			sound: SOUND_IDS.includes(next.sound) ? next.sound : APPEARANCE_DEFAULTS.sound,
			soundOn: Boolean(next.soundOn)
		};
	}
	function persistAppearance(settings) {
		writeRaw(KEYS.theme, settings.theme);
		writeRaw(KEYS.font, settings.font);
		writeRaw(KEYS.mainFontSize, String(settings.mainFontSize));
		writeRaw(KEYS.subFontSize, String(settings.subFontSize));
		writeRaw(KEYS.meaningFontSize, String(settings.meaningFontSize));
		writeRaw(KEYS.tightSpacing, String(settings.tightSpacing));
		writeRaw(KEYS.rowCount, String(settings.rowCount));
		writeRaw(KEYS.wordsPerRow, settings.wordsPerRow);
		writeRaw(KEYS.inputBoxHidden, String(settings.inputBoxHidden));
		writeRaw(KEYS.sound, settings.sound);
		writeRaw(KEYS.soundOn, String(settings.soundOn));
	}
	function updateAppearance(patch) {
		const next = validateAppearance({
			...current,
			...patch
		});
		current = next;
		persistAppearance(next);
		applyAppearance(next);
		notify();
		return getAppearance();
	}
	function resetAppearance() {
		Object.values(KEYS).forEach(removeRaw);
		current = { ...APPEARANCE_DEFAULTS };
		persistAppearance(current);
		applyAppearance(current);
		notify();
		return getAppearance();
	}
	function formatRem(value, kind) {
		if (kind === "main") return `${value.toFixed(1)}rem`;
		return `${Number.isInteger(value) ? value.toFixed(1) : String(Number(value.toFixed(2)))}rem`;
	}
	function wordsPerRowLabel(value) {
		return value === "auto" ? "fits" : value;
	}
	let audioCtx = null;
	let soundBus = null;
	let noiseBuffer = null;
	let scaleStep = 0;
	function ensureAudio() {
		if (audioCtx) {
			if (audioCtx.state === "suspended") audioCtx.resume();
			return audioCtx;
		}
		const Ctor = window.AudioContext || window.webkitAudioContext;
		if (!Ctor) return null;
		audioCtx = new Ctor();
		soundBus = audioCtx.createGain();
		soundBus.gain.value = .55;
		soundBus.connect(audioCtx.destination);
		const frames = Math.floor(audioCtx.sampleRate * .3);
		noiseBuffer = audioCtx.createBuffer(1, frames, audioCtx.sampleRate);
		const channel = noiseBuffer.getChannelData(0);
		for (let i = 0; i < frames; i += 1) channel[i] = Math.random() * 2 - 1;
		return audioCtx;
	}
	function playTone({ type = "sine", freq = 440, glideTo = null, peak = .2, attack = .001, decay = .05, delay = 0 } = {}) {
		if (!audioCtx || !soundBus) return;
		const at = audioCtx.currentTime + delay;
		const osc = audioCtx.createOscillator();
		const gain = audioCtx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(freq, at);
		if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + decay);
		gain.gain.setValueAtTime(1e-4, at);
		gain.gain.exponentialRampToValueAtTime(peak, at + attack);
		gain.gain.exponentialRampToValueAtTime(1e-4, at + attack + decay);
		osc.connect(gain).connect(soundBus);
		osc.start(at);
		osc.stop(at + attack + decay + .02);
	}
	function playNoise({ type = "bandpass", freq = 2e3, q = 1, peak = .2, decay = .03, delay = 0 } = {}) {
		if (!audioCtx || !soundBus || !noiseBuffer) return;
		const at = audioCtx.currentTime + delay;
		const src = audioCtx.createBufferSource();
		const filter = audioCtx.createBiquadFilter();
		const gain = audioCtx.createGain();
		src.buffer = noiseBuffer;
		const offset = Math.random() * Math.max(0, noiseBuffer.duration - decay - .01);
		filter.type = type;
		filter.frequency.value = freq;
		filter.Q.value = q;
		gain.gain.setValueAtTime(peak, at);
		gain.gain.exponentialRampToValueAtTime(1e-4, at + decay);
		src.connect(filter).connect(gain).connect(soundBus);
		src.start(at, Math.max(0, offset));
		src.stop(at + decay + .02);
	}
	function playScaleNote(steps, type, decay) {
		const note = steps[scaleStep % steps.length];
		const octave = Math.floor(scaleStep / steps.length) % 2;
		scaleStep = (scaleStep + 1) % (steps.length * 2);
		playTone({
			type,
			freq: 261.63 * Math.pow(2, (note + octave * 12) / 12),
			peak: .16,
			decay
		});
	}
	const KEY_SOUNDS = {
		click: () => {
			playNoise({
				freq: 2600,
				q: .7,
				peak: .3,
				decay: .016
			});
			playTone({
				type: "triangle",
				freq: 340,
				glideTo: 170,
				peak: .1,
				decay: .03
			});
		},
		thock: () => {
			playNoise({
				type: "lowpass",
				freq: 900,
				q: .9,
				peak: .34,
				decay: .05
			});
			playTone({
				type: "sine",
				freq: 165,
				glideTo: 90,
				peak: .22,
				decay: .07
			});
		},
		typewriter: () => {
			playNoise({
				freq: 3200,
				q: .9,
				peak: .26,
				decay: .014
			});
			playTone({
				type: "square",
				freq: 220,
				glideTo: 120,
				peak: .09,
				decay: .04
			});
			playNoise({
				type: "lowpass",
				freq: 700,
				peak: .14,
				decay: .03,
				delay: .055
			});
		},
		pop: () => {
			playTone({
				type: "sine",
				freq: 720,
				glideTo: 190,
				peak: .26,
				decay: .07
			});
		},
		beep: () => {
			playTone({
				type: "square",
				freq: 920,
				peak: .1,
				decay: .045
			});
		},
		osu: () => {
			playTone({
				type: "sine",
				freq: 540,
				glideTo: 430,
				peak: .24,
				decay: .06
			});
			playTone({
				type: "sine",
				freq: 1080,
				peak: .07,
				decay: .035
			});
		},
		hitmarker: () => {
			playNoise({
				type: "highpass",
				freq: 3400,
				peak: .24,
				decay: .012
			});
			playNoise({
				type: "highpass",
				freq: 4200,
				peak: .14,
				decay: .01,
				delay: .045
			});
		},
		sine: () => playTone({
			type: "sine",
			freq: 520,
			peak: .22,
			decay: .045
		}),
		triangle: () => playTone({
			type: "triangle",
			freq: 520,
			peak: .18,
			decay: .045
		}),
		square: () => playTone({
			type: "square",
			freq: 520,
			peak: .09,
			decay: .04
		}),
		sawtooth: () => playTone({
			type: "sawtooth",
			freq: 520,
			peak: .09,
			decay: .04
		}),
		pentatonic: () => playScaleNote([
			0,
			2,
			4,
			7,
			9
		], "sine", .16),
		wholetone: () => playScaleNote([
			0,
			2,
			4,
			6,
			8,
			10
		], "triangle", .14)
	};
	/** Play the selected keystroke sound when sound is switched on. */
	function playKeySound() {
		if (!current.soundOn) return;
		const voice = KEY_SOUNDS[current.sound] || KEY_SOUNDS.click;
		try {
			if (!ensureAudio()) {
				current = {
					...current,
					soundOn: false
				};
				writeRaw(KEYS.soundOn, "false");
				notify();
				return;
			}
			voice();
		} catch (error) {
			console.warn("Keystroke sound unavailable:", error);
			current = {
				...current,
				soundOn: false
			};
			writeRaw(KEYS.soundOn, "false");
			notify();
		}
	}
	// _fork-build/src/lib/idb.ts
	function defaultFactory() {
		try {
			return typeof indexedDB === "undefined" ? null : indexedDB;
		} catch {
			return null;
		}
	}
	function openIdbDatabase(name, version, stores, options = {}) {
		const factory = options.factory === void 0 ? defaultFactory() : options.factory;
		let dbPromise = null;
		let writeQueue = Promise.resolve();
		function openDb() {
			if (dbPromise) return dbPromise;
			if (!factory || stores.length === 0) {
				dbPromise = Promise.resolve(null);
				return dbPromise;
			}
			const opening = new Promise((resolve) => {
				let request;
				try {
					request = factory.open(name, version);
				} catch {
					resolve(null);
					return;
				}
				let settled = false;
				const finish = (db) => {
					if (settled) return;
					settled = true;
					resolve(db);
				};
				request.onupgradeneeded = () => {
					const db = request.result;
					for (const store of stores) if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
				};
				request.onsuccess = () => {
					const db = request.result;
					db.onversionchange = () => {
						db.close();
						dbPromise = null;
					};
					db.onclose = () => {
						dbPromise = null;
					};
					finish(db);
				};
				request.onerror = () => finish(null);
				request.onblocked = () => finish(null);
			}).then((db) => {
				if (!db) dbPromise = null;
				return db;
			});
			dbPromise = opening;
			return opening;
		}
		function requestResult(request) {
			return new Promise((resolve) => {
				request.onsuccess = () => resolve(request.result ?? null);
				request.onerror = () => resolve(null);
			});
		}
		async function get(store, key) {
			const db = await openDb();
			if (!db) return null;
			try {
				return await requestResult(db.transaction(store, "readonly").objectStore(store).get(key));
			} catch {
				return null;
			}
		}
		async function getMany(store, keys) {
			if (keys.length === 0) return [];
			const db = await openDb();
			if (!db) return keys.map(() => null);
			try {
				const objectStore = db.transaction(store, "readonly").objectStore(store);
				return (await Promise.all(keys.map((key) => requestResult(objectStore.get(key))))).map((value) => value ?? null);
			} catch {
				return keys.map(() => null);
			}
		}
		async function write(store, action) {
			const db = await openDb();
			if (!db) return;
			await new Promise((resolve) => {
				let settled = false;
				const finish = () => {
					if (settled) return;
					settled = true;
					resolve();
				};
				try {
					const tx = db.transaction(store, "readwrite");
					action(tx.objectStore(store), finish);
					tx.oncomplete = finish;
					tx.onerror = finish;
					tx.onabort = finish;
				} catch {
					finish();
				}
			});
		}
		async function putMany(store, entries) {
			if (entries.length === 0) return;
			await write(store, (objectStore) => {
				for (const [key, value] of entries) objectStore.put(value, key);
			});
		}
		async function deleteMany(store, keys) {
			if (keys.length === 0) return;
			await write(store, (objectStore) => {
				for (const key of keys) objectStore.delete(key);
			});
		}
		async function clear(targetStores) {
			const db = await openDb();
			if (!db || targetStores.length === 0) return;
			await new Promise((resolve) => {
				let settled = false;
				const finish = () => {
					if (settled) return;
					settled = true;
					resolve();
				};
				try {
					const tx = db.transaction(targetStores, "readwrite");
					for (const store of targetStores) tx.objectStore(store).clear();
					tx.oncomplete = finish;
					tx.onerror = finish;
					tx.onabort = finish;
				} catch {
					finish();
				}
			});
		}
		function enqueue(task) {
			const run = writeQueue.then(task, task).catch(() => {});
			writeQueue = run;
			return run;
		}
		return {
			get,
			getMany,
			putMany,
			deleteMany,
			clear,
			enqueue
		};
	}
	// _fork-build/src/lib/cardCache.ts
	/**
	* Persistent browser cache for loaded Anki pools, raw card data and the last
	* selection picked for each session config. It is kept in IndexedDB with a
	* small in-memory mirror, and only an explicit Reload clears it.
	*/
	const DB_NAME$1 = "kotoba-lab-cache";
	const DB_VERSION$1 = 1;
	const STORE_POOLS = "pools";
	const STORE_CARDS$1 = "cards";
	const STORE_SELECTIONS = "selections";
	const STORES = [
		STORE_POOLS,
		STORE_CARDS$1,
		STORE_SELECTIONS
	];
	const pools = /* @__PURE__ */ new Map();
	const cards = /* @__PURE__ */ new Map();
	const selections = /* @__PURE__ */ new Map();
	const idb$1 = openIdbDatabase(DB_NAME$1, DB_VERSION$1, STORES);
	function normalizeIdList(raw) {
		let source = raw;
		if (source && typeof source === "object" && !Array.isArray(source)) source = source.ids;
		if (!Array.isArray(source)) return null;
		const ids = [];
		for (const value of source) {
			const id = Number(value);
			if (Number.isFinite(id)) ids.push(id);
		}
		return ids;
	}
	async function readCachedPool(key) {
		const startEpoch = cacheEpoch();
		const memory = pools.get(key);
		if (memory) return [...memory];
		const raw = await idb$1.get(STORE_POOLS, key);
		if (startEpoch !== cacheEpoch() || raw === null) return null;
		const ids = normalizeIdList(raw);
		if (!ids) return null;
		pools.set(key, ids);
		return [...ids];
	}
	function writeCachedPool(key, ids, expectedEpoch = cacheEpoch()) {
		if (expectedEpoch !== cacheEpoch()) return Promise.resolve();
		const copy = [...ids];
		pools.set(key, copy);
		return idb$1.enqueue(async () => {
			if (expectedEpoch !== cacheEpoch()) return;
			await idb$1.putMany(STORE_POOLS, [[key, {
				ids: copy,
				at: Date.now()
			}]]);
		});
	}
	function normalizeCardInfo(raw, expectedId) {
		if (!raw || typeof raw !== "object") return null;
		const record = raw;
		if (Number(record.cardId) !== expectedId) return null;
		const noteId = Number(record.noteId);
		if (!Number.isFinite(noteId)) return null;
		const rawFields = record.fields;
		if (!rawFields || typeof rawFields !== "object") return null;
		const fields = {};
		for (const [name, value] of Object.entries(rawFields)) {
			if (!value || typeof value !== "object") continue;
			const cell = value;
			fields[name] = {
				value: cell.value == null ? "" : String(cell.value),
				order: Number.isFinite(Number(cell.order)) ? Number(cell.order) : 0
			};
		}
		return {
			cardId: expectedId,
			noteId,
			deckName: typeof record.deckName === "string" ? record.deckName : "",
			modelName: typeof record.modelName === "string" ? record.modelName : "",
			fields
		};
	}
	async function readCachedCardInfos(cardIds) {
		const startEpoch = cacheEpoch();
		const result = /* @__PURE__ */ new Map();
		const missing = [];
		const seen = /* @__PURE__ */ new Set();
		for (const value of cardIds) {
			const id = Number(value);
			if (!Number.isFinite(id) || seen.has(id)) continue;
			seen.add(id);
			const memory = cards.get(id);
			if (memory) result.set(id, memory);
			else missing.push(id);
		}
		if (missing.length === 0) return result;
		const raws = await idb$1.getMany(STORE_CARDS$1, missing.map((id) => String(id)));
		if (startEpoch !== cacheEpoch()) return /* @__PURE__ */ new Map();
		missing.forEach((id, index) => {
			const info = normalizeCardInfo(raws[index], id);
			if (!info) return;
			cards.set(id, info);
			result.set(id, info);
		});
		return result;
	}
	function writeCachedCardInfos(infos, expectedEpoch = cacheEpoch()) {
		if (expectedEpoch !== cacheEpoch() || infos.length === 0) return Promise.resolve();
		const entries = [];
		for (const info of infos) {
			const id = Number(info?.cardId);
			if (!Number.isFinite(id)) continue;
			cards.set(id, info);
			entries.push([String(id), info]);
		}
		return idb$1.enqueue(async () => {
			if (expectedEpoch !== cacheEpoch()) return;
			await idb$1.putMany(STORE_CARDS$1, entries);
		});
	}
	async function readCachedSelection(key) {
		const startEpoch = cacheEpoch();
		const memory = selections.get(key);
		if (memory) return [...memory];
		const raw = await idb$1.get(STORE_SELECTIONS, key);
		if (startEpoch !== cacheEpoch() || raw === null) return null;
		const ids = normalizeIdList(raw);
		if (!ids) return null;
		selections.set(key, ids);
		return [...ids];
	}
	function writeCachedSelection(key, ids, expectedEpoch = cacheEpoch()) {
		if (expectedEpoch !== cacheEpoch()) return Promise.resolve();
		const copy = [...ids];
		selections.set(key, copy);
		return idb$1.enqueue(async () => {
			if (expectedEpoch !== cacheEpoch()) return;
			await idb$1.putMany(STORE_SELECTIONS, [[key, {
				ids: copy,
				at: Date.now()
			}]]);
		});
	}
	/** Drop every cached pool, card and selection. Bumps the epoch synchronously. */
	function clearCardCache() {
		bumpCacheEpoch();
		pools.clear();
		cards.clear();
		selections.clear();
		return idb$1.enqueue(() => idb$1.clear(STORES));
	}
	// _fork-build/src/data/mockDeck.ts
	const MOCK_DECK_NAME = "Demo Deck · JLPT N3 Starter";
	const WORDS = [
		{
			expr: "成績",
			reading: "せいせき",
			meaning: "grades; academic record",
			due: "due-today",
			audio: "seiseki.mp3",
			sentence: "あなたの<b>成績</b>なら私大くらいは狙えると思うけど…",
			sentenceMeaning: "With grades like yours, I think you could aim for a private university, though..."
		},
		{
			expr: "布団干し",
			reading: "ふとんほし",
			meaning: "airing out futons",
			due: "due-today",
			audio: "futonboshi.mp3",
			sentence: "天気のいい日は<b>布団干し</b>をするといい。",
			sentenceMeaning: "On a sunny day it is good to air out the futons."
		},
		{
			expr: "給料",
			reading: "きゅうりょう",
			meaning: "salary; wages",
			due: "due-today",
			audio: "kyuuryou.mp3",
			sentence: "来月から<b>給料</b>が少し上がる。",
			sentenceMeaning: "My salary goes up a little starting next month."
		},
		{
			expr: "混ざる",
			reading: "まざる",
			meaning: "to be mixed; to be blended",
			due: "due-today",
			audio: "mazaru.mp3",
			sentence: "雨の水が川に<b>混ざる</b>。",
			sentenceMeaning: "Rainwater mixes into the river."
		},
		{
			expr: "褒美",
			reading: "ほうび",
			meaning: "reward; prize",
			due: "due-today",
			audio: "houbi.mp3",
			sentence: "頑張った子どもには<b>褒美</b>をあげよう。",
			sentenceMeaning: "Let us give a reward to the child who did their best."
		},
		{
			expr: "坊ちゃん",
			reading: "ぼっちゃん",
			meaning: "young master; boy",
			due: "due-today",
			audio: "bocchan.mp3",
			sentence: "お屋敷の<b>坊ちゃん</b>は今日も元気だ。",
			sentenceMeaning: "The young master of the mansion is energetic today too."
		},
		{
			expr: "履く",
			reading: "はく",
			meaning: "to put on (footwear, lower body)",
			due: "due-today",
			audio: "haku.mp3",
			sentence: "出かける前に靴を<b>履く</b>。",
			sentenceMeaning: "Put on your shoes before going out."
		},
		{
			expr: "校則",
			reading: "こうそく",
			meaning: "school rules; school regulations",
			due: "due-today",
			audio: "kousoku.mp3",
			sentence: "この学校の<b>校則</b>はとても厳しい。",
			sentenceMeaning: "This school rules are very strict."
		},
		{
			expr: "挑戦",
			reading: "ちょうせん",
			meaning: "challenge; attempt",
			due: "due-today",
			audio: "chousen.mp3",
			sentence: "新しいことに<b>挑戦</b>してみよう。",
			sentenceMeaning: "Let us try taking on something new."
		},
		{
			expr: "約束",
			reading: "やくそく",
			meaning: "promise; appointment",
			due: "due-today",
			audio: "yakusoku.mp3",
			sentence: "友達との<b>約束</b>を忘れてしまった。",
			sentenceMeaning: "I forgot my promise with a friend."
		},
		{
			expr: "遠慮",
			reading: "えんりょ",
			meaning: "reserve; restraint; holding back",
			due: "due-today",
			audio: "enryo.mp3",
			sentence: "どうぞ<b>遠慮</b>せずに食べてください。",
			sentenceMeaning: "Please do not hold back, eat up."
		},
		{
			expr: "晴れて",
			reading: "はれて",
			meaning: "it cleared up; the weather cleared",
			due: "due-tomorrow",
			audio: "harete.mp3",
			sentence: "明日は<b>晴れて</b>暖かくなるそうだ。",
			sentenceMeaning: "I hear tomorrow will clear up and get warm."
		},
		{
			expr: "近寄る",
			reading: "ちかよる",
			meaning: "to approach; to draw near",
			due: "due-tomorrow",
			audio: "chikayoru.mp3",
			sentence: "危ないから川に<b>近寄る</b>な。",
			sentenceMeaning: "Do not go near the river, it is dangerous."
		},
		{
			expr: "我慢",
			reading: "がまん",
			meaning: "endurance; patience; bearing with",
			due: "due-tomorrow",
			audio: "gaman.mp3",
			sentence: "痛くても少し<b>我慢</b>してください。",
			sentenceMeaning: "Please bear with it a little even if it hurts."
		},
		{
			expr: "丁寧",
			reading: "ていねい",
			meaning: "polite; careful; thorough",
			due: "due-tomorrow",
			audio: "teinei.mp3",
			sentence: "彼女はいつも<b>丁寧</b>な言葉を使う。",
			sentenceMeaning: "She always uses polite language."
		},
		{
			expr: "複雑",
			reading: "ふくざつ",
			meaning: "complicated; complex",
			due: "due-tomorrow",
			audio: "fukuzatsu.mp3",
			sentence: "この問題は思ったより<b>複雑</b>だ。",
			sentenceMeaning: "This problem is more complicated than I thought."
		},
		{
			expr: "静か",
			reading: "しずか",
			meaning: "quiet; calm",
			due: "due-tomorrow",
			audio: "shizuka.mp3",
			sentence: "夜の図書館はとても<b>静か</b>だ。",
			sentenceMeaning: "The library at night is very quiet."
		},
		{
			expr: "経験",
			reading: "けいけん",
			meaning: "experience",
			due: "later",
			audio: "keiken.mp3",
			sentence: "海外で働いた<b>経験</b>がある。",
			sentenceMeaning: "I have experience working overseas."
		},
		{
			expr: "準備",
			reading: "じゅんび",
			meaning: "preparation; getting ready",
			due: "later",
			audio: "junbi.mp3",
			sentence: "旅行の<b>準備</b>はもう終わった。",
			sentenceMeaning: "The preparations for the trip are already done."
		},
		{
			expr: "相談",
			reading: "そうだん",
			meaning: "consultation; discussion",
			due: "later",
			audio: "soudan.mp3",
			sentence: "悩んだら先生に<b>相談</b>しよう。",
			sentenceMeaning: "If you are worried, let us talk it over with the teacher."
		},
		{
			expr: "わざと",
			reading: "わざと",
			meaning: "on purpose; deliberately",
			due: "later",
			audio: "wazato.mp3",
			sentence: "彼は<b>わざと</b>負けたらしい。",
			sentenceMeaning: "Apparently he lost on purpose."
		}
	];
	function field(value, order) {
		return {
			value,
			order
		};
	}
	const CARDS = WORDS.map((word, index) => {
		const cardId = -(1e3 + index);
		const furigana = word.expr === word.reading ? word.expr : `${word.expr}[${word.reading}]`;
		return {
			cardId,
			noteId: cardId - 5e3,
			deckName: MOCK_DECK_NAME,
			modelName: "Mock MLapis",
			due: word.due === "due-today" ? 1 : word.due === "due-tomorrow" ? 2 : 900 + index,
			queue: word.due === "later" ? 2 : word.due === "due-today" ? 2 : 2,
			fields: {
				Expression: field(word.expr, 0),
				Sentence: field(word.sentence, 1),
				ExpressionAudio: field(word.audio ?? "", 2),
				ExpressionFurigana: field(furigana, 3),
				ExpressionReading: field("", 4),
				MainDefinition: field(`<div class="yomitan-glossary"><ol><li>${word.meaning}</li></ol></div>`, 5),
				Glossary: field("", 6),
				SentenceFurigana: field("", 7),
				SentenceAudio: field("", 8),
				SentenceMeaning: field(word.sentenceMeaning, 9),
				FreqSort: field(String(1e3 + index * 137), 10)
			}
		};
	});
	const DUE_GROUP = new Map(WORDS.map((word, index) => [-(1e3 + index), word.due]));
	const mockDeckSource = {
		backend: "mock",
		async listDecks() {
			return [MOCK_DECK_NAME];
		},
		async listCards(deck, source) {
			if (deck !== "Demo Deck · JLPT N3 Starter") return [];
			return CARDS.filter((card) => {
				const group = DUE_GROUP.get(card.cardId);
				if (source === "whole") return true;
				if (source === "due-today") return group === "due-today";
				return group === "due-tomorrow";
			}).map((card) => card.cardId);
		},
		async cardsInfo(cardIds) {
			const byId = new Map(CARDS.map((card) => [card.cardId, card]));
			return cardIds.map((id) => byId.get(id)).filter((card) => Boolean(card));
		},
		async getMediaUrl(filename) {
			return null;
		},
		async clearCache() {
			await clearCardCache();
		}
	};
	// _fork-build/src/lib/anki.ts
	var AnkiUnavailableError = class extends Error {};
	const DIRECT_ENDPOINT = "http://127.0.0.1:8765";
	const PROXY_ENDPOINT = "/anki";
	let directMode = !(location.protocol === "http:" || location.protocol === "https:");
	let permissionRequest = null;
	function directBlockedMessage() {
		return `AnkiConnect blocked this site (${location.origin}). Approve the Anki prompt if shown, or add ${location.origin} to AnkiConnect's webCorsOriginList in Tools → Add-ons → AnkiConnect → Config, then retry.`;
	}
	function directUnreachableMessage() {
		return `Could not reach AnkiConnect at 127.0.0.1:8765. Open the Anki desktop app with AnkiConnect installed, allow ${location.origin} if prompted, then retry.`;
	}
	async function postAnki(url, body, headers, timeoutMs) {
		return fetch(url, {
			method: "POST",
			headers,
			body,
			signal: AbortSignal.timeout(timeoutMs)
		});
	}
	async function requestDirectPermission() {
		if (permissionRequest) return permissionRequest;
		permissionRequest = (async () => {
			try {
				const response = await postAnki(DIRECT_ENDPOINT, JSON.stringify({
					action: "requestPermission",
					version: 6,
					params: {}
				}), { "Content-Type": "application/json" }, 12e4);
				if (!response.ok) return false;
				const payload = await response.json();
				const permission = payload.result?.permission;
				return !payload.error && typeof permission === "string" && permission !== "denied";
			} catch {
				return false;
			}
		})();
		try {
			return await permissionRequest;
		} finally {
			permissionRequest = null;
		}
	}
	async function ankiRequest(action, params = {}) {
		const body = JSON.stringify({
			action,
			version: 6,
			params
		});
		let response = null;
		if (!directMode) {
			try {
				response = await postAnki(PROXY_ENDPOINT, body, {
					"Content-Type": "application/json",
					"X-Kotoba-Client": "1"
				}, 8e3);
			} catch {
				throw new AnkiUnavailableError("Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.");
			}
			if (response.status === 404 || response.status === 405) {
				directMode = true;
				response = null;
			}
		}
		if (!response) {
			const sendDirect = () => postAnki(DIRECT_ENDPOINT, body, { "Content-Type": "application/json" }, 8e3);
			try {
				response = await sendDirect();
			} catch {
				throw new AnkiUnavailableError(directUnreachableMessage());
			}
			if (response.status === 403) {
				if (!await requestDirectPermission()) throw new AnkiUnavailableError(directBlockedMessage());
				try {
					response = await sendDirect();
				} catch {
					throw new AnkiUnavailableError(directUnreachableMessage());
				}
				if (response.status === 403) throw new AnkiUnavailableError(directBlockedMessage());
			}
		}
		if (!response.ok) throw new AnkiUnavailableError("Anki is not answering on localhost:8765. Is Anki open?");
		let payload;
		try {
			payload = await response.json();
		} catch {
			throw new AnkiUnavailableError("Anki returned an unexpected response. Is AnkiConnect enabled?");
		}
		if (payload.error) throw new AnkiUnavailableError(payload.error);
		return payload.result;
	}
	function quoteDeckName(name) {
		return `"${name.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
	}
	/** Anki search behind each card-source option. Due today excludes new cards, like TangoType. */
	function buildAnkiQuery(deckName, source) {
		const base = `deck:${quoteDeckName(deckName)} -is:suspended`;
		if (source === "due-today") return `${base} is:due`;
		if (source === "due-tomorrow") return `${base} prop:due=1`;
		return base;
	}
	function mapFields(raw) {
		const fields = {};
		for (const [name, field] of Object.entries(raw ?? {})) fields[name] = {
			value: field?.value == null ? "" : String(field.value),
			order: Number.isFinite(Number(field?.order)) ? Number(field?.order) : 0
		};
		return fields;
	}
	function audioMime(filename) {
		const ext = filename.toLowerCase().split(".").pop() ?? "";
		if (ext === "mp3") return "audio/mpeg";
		if (ext === "wav") return "audio/wav";
		if (ext === "ogg" || ext === "oga" || ext === "opus") return "audio/ogg";
		if (ext === "m4a" || ext === "mp4" || ext === "aac") return "audio/mp4";
		if (ext === "flac") return "audio/flac";
		return "application/octet-stream";
	}
	var AnkiDeckSource = class {
		backend = "anki";
		poolRequests = /* @__PURE__ */ new Map();
		mediaUrls = /* @__PURE__ */ new Map();
		async clearCache() {
			this.poolRequests.clear();
			await clearCardCache();
		}
		async listDecks() {
			await ankiRequest("version");
			return [...await ankiRequest("deckNames") ?? []].sort((a, b) => a.localeCompare(b));
		}
		async listCards(deck, source) {
			const key = poolCacheKey(this.backend, deck, source);
			const cached = await readCachedPool(key);
			if (cached) return cached;
			const startEpoch = cacheEpoch();
			const flightKey = `${startEpoch}\u241E${key}`;
			const existing = this.poolRequests.get(flightKey);
			if (existing) return existing;
			const pending = (async () => {
				const normalized = (await ankiRequest("findCards", { query: buildAnkiQuery(deck, source) }) ?? []).map(Number).filter(Number.isFinite);
				writeCachedPool(key, normalized, startEpoch);
				return normalized;
			})();
			this.poolRequests.set(flightKey, pending);
			pending.then(() => {
				if (this.poolRequests.get(flightKey) === pending) this.poolRequests.delete(flightKey);
			}, () => {
				if (this.poolRequests.get(flightKey) === pending) this.poolRequests.delete(flightKey);
			});
			return pending;
		}
		async fetchCardsInfo(ids) {
			const noteByCard = /* @__PURE__ */ new Map();
			for (let start = 0; start < ids.length; start += 100) {
				const chunk = ids.slice(start, start + 100);
				const notes = await ankiRequest("cardsToNotes", { cards: chunk }) ?? [];
				chunk.forEach((cardId, index) => {
					const noteId = Number(notes[index]);
					if (Number.isFinite(noteId) && noteId > 0) noteByCard.set(cardId, noteId);
				});
			}
			const noteIds = [...new Set(noteByCard.values())];
			const noteById = /* @__PURE__ */ new Map();
			for (let start = 0; start < noteIds.length; start += 100) {
				const raw = await ankiRequest("notesInfo", { notes: noteIds.slice(start, start + 100) }) ?? [];
				for (const note of raw) if (note && Number.isFinite(Number(note.noteId))) noteById.set(Number(note.noteId), note);
			}
			const cards = [];
			for (const cardId of ids) {
				const noteId = noteByCard.get(cardId);
				if (noteId === void 0) continue;
				const note = noteById.get(noteId);
				if (!note) continue;
				cards.push({
					cardId,
					noteId,
					deckName: "",
					modelName: String(note.modelName ?? ""),
					fields: mapFields(note.fields)
				});
			}
			return cards;
		}
		async cardsInfo(cardIds) {
			if (cardIds.length === 0) return [];
			const uniqueIds = [];
			const seen = /* @__PURE__ */ new Set();
			for (const value of cardIds) {
				const id = Number(value);
				if (!Number.isFinite(id) || seen.has(id)) continue;
				seen.add(id);
				uniqueIds.push(id);
			}
			if (uniqueIds.length === 0) return [];
			const startEpoch = cacheEpoch();
			const cached = await readCachedCardInfos(uniqueIds);
			const missing = uniqueIds.filter((id) => !cached.has(id));
			const fetchedById = /* @__PURE__ */ new Map();
			if (missing.length > 0) {
				const fetched = await this.fetchCardsInfo(missing);
				for (const info of fetched) fetchedById.set(info.cardId, info);
				if (fetched.length > 0 && startEpoch === cacheEpoch()) writeCachedCardInfos(fetched, startEpoch);
			}
			const cards = [];
			for (const id of uniqueIds) {
				const info = cached.get(id) ?? fetchedById.get(id);
				if (info) cards.push(info);
			}
			return cards;
		}
		async getMediaUrl(filename) {
			const cached = this.mediaUrls.get(filename);
			if (cached) return cached;
			try {
				const data = await ankiRequest("retrieveMediaFile", { filename });
				if (!data) return null;
				const binary = atob(data);
				const bytes = new Uint8Array(binary.length);
				for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
				const url = URL.createObjectURL(new Blob([bytes], { type: audioMime(filename) }));
				this.mediaUrls.set(filename, url);
				return url;
			} catch {
				return null;
			}
		}
	};
	const realDeckSource = new AnkiDeckSource();
	function getDeckSource(backend) {
		return backend === "mock" ? mockDeckSource : realDeckSource;
	}
	// node_modules/wanakana/esm/index.js
	/**
	* Returns detailed type as string (instead of just 'object' for arrays etc)
	* @private
	* @param {any} value js value
	* @returns {String} type of value
	* @example
	* typeOf({}); // 'object'
	* typeOf([]); // 'array'
	* typeOf(function() {}); // 'function'
	* typeOf(/a/); // 'regexp'
	* typeOf(new Date()); // 'date'
	* typeOf(null); // 'null'
	* typeOf(undefined); // 'undefined'
	* typeOf('a'); // 'string'
	* typeOf(1); // 'number'
	* typeOf(true); // 'boolean'
	* typeOf(new Map()); // 'map'
	* typeOf(new Set()); // 'map'
	*/
	function typeOf(value) {
		if (value === null) return "null";
		if (value !== Object(value)) return typeof value;
		return {}.toString.call(value).slice(8, -1).toLowerCase();
	}
	/**
	* Checks if input string is empty
	* @param  {String} input text input
	* @return {Boolean} true if no input
	*/
	function isEmpty(input) {
		if (typeOf(input) !== "string") return true;
		return !input.length;
	}
	/**
	* Takes a character and a unicode range. Returns true if the char is in the range.
	* @param  {String}  char  unicode character
	* @param  {Number}  start unicode start range
	* @param  {Number}  end   unicode end range
	* @return {Boolean}
	*/
	function isCharInRange(char = "", start, end) {
		if (isEmpty(char)) return false;
		const code = char.charCodeAt(0);
		return start <= code && code <= end;
	}
	const TO_KANA_METHODS = {
		HIRAGANA: "toHiragana",
		KATAKANA: "toKatakana"
	};
	const ROMANIZATIONS = { HEPBURN: "hepburn" };
	/**
	* Default config for WanaKana, user passed options will be merged with these
	* @type {DefaultOptions}
	* @name DefaultOptions
	* @property {Boolean} [useObsoleteKana=false] - Set to true to use obsolete characters, such as ゐ and ゑ.
	* @example
	* toHiragana('we', { useObsoleteKana: true })
	* // => 'ゑ'
	* @property {Boolean} [passRomaji=false] - Set to true to pass romaji when using mixed syllabaries with toKatakana() or toHiragana()
	* @example
	* toHiragana('only convert the katakana: ヒラガナ', { passRomaji: true })
	* // => "only convert the katakana: ひらがな"
	* @property {Boolean} [convertLongVowelMark=true] - Set to false to prevent conversions of 'ー' to extended vowels with toHiragana()
	* @example
	* toHiragana('ラーメン', { convertLongVowelMark: false });
	* // => 'らーめん
	* @property {Boolean} [upcaseKatakana=false] - Set to true to convert katakana to uppercase using toRomaji()
	* @example
	* toRomaji('ひらがな カタカナ', { upcaseKatakana: true })
	* // => "hiragana KATAKANA"
	* @property {Boolean | 'toHiragana' | 'toKatakana'} [IMEMode=false] - Set to true, 'toHiragana', or 'toKatakana' to handle conversion while it is being typed.
	* @property {'hepburn'} [romanization='hepburn'] - choose toRomaji() romanization map (currently only 'hepburn')
	* @property {Object.<String, String>} [customKanaMapping] - custom map will be merged with default conversion
	* @example
	* toKana('wanakana', { customKanaMapping: { na: 'に', ka: 'Bana' }) };
	* // => 'わにBanaに'
	* @property {Object.<String, String>} [customRomajiMapping] - custom map will be merged with default conversion
	* @example
	* toRomaji('つじぎり', { customRomajiMapping: { じ: 'zi', つ: 'tu', り: 'li' }) };
	* // => 'tuzigili'
	*/
	const DEFAULT_OPTIONS = {
		useObsoleteKana: false,
		passRomaji: false,
		convertLongVowelMark: true,
		upcaseKatakana: false,
		IMEMode: false,
		romanization: ROMANIZATIONS.HEPBURN
	};
	const LATIN_UPPERCASE_START = 65;
	const LATIN_UPPERCASE_END = 90;
	const HIRAGANA_START = 12353;
	const HIRAGANA_END = 12438;
	const KATAKANA_START = 12449;
	const KATAKANA_END = 12540;
	const KANJI_START = 19968;
	const KANJI_END = 40879;
	const KANJI_ITERATION_MARK = 12293;
	const PROLONGED_SOUND_MARK = 12540;
	const KANA_SLASH_DOT = 12539;
	const ZENKAKU_PUNCTUATION_1 = [65281, 65295];
	const ZENKAKU_PUNCTUATION_2 = [65306, 65311];
	const ZENKAKU_PUNCTUATION_3 = [65339, 65343];
	const ZENKAKU_PUNCTUATION_4 = [65371, 65376];
	const ZENKAKU_SYMBOLS_CURRENCY = [65504, 65518];
	const HIRAGANA_CHARS = [12352, 12447];
	const KATAKANA_CHARS = [12448, 12543];
	const HANKAKU_KATAKANA = [65382, 65439];
	const KATAKANA_PUNCTUATION = [12539, 12540];
	const KANA_PUNCTUATION = [65377, 65381];
	const CJK_SYMBOLS_PUNCTUATION = [12288, 12351];
	const KANA_RANGES = [
		HIRAGANA_CHARS,
		KATAKANA_CHARS,
		KANA_PUNCTUATION,
		HANKAKU_KATAKANA
	];
	const JA_PUNCTUATION_RANGES = [
		CJK_SYMBOLS_PUNCTUATION,
		KANA_PUNCTUATION,
		KATAKANA_PUNCTUATION,
		ZENKAKU_PUNCTUATION_1,
		ZENKAKU_PUNCTUATION_2,
		ZENKAKU_PUNCTUATION_3,
		ZENKAKU_PUNCTUATION_4,
		ZENKAKU_SYMBOLS_CURRENCY
	];
	[...KANA_RANGES, ...JA_PUNCTUATION_RANGES];
	const MODERN_ENGLISH = [0, 127];
	const HEPBURN_MACRON_RANGES = [
		[256, 257],
		[274, 275],
		[298, 299],
		[332, 333],
		[362, 363]
	];
	const SMART_QUOTE_RANGES = [[8216, 8217], [8220, 8221]];
	const ROMAJI_RANGES = [MODERN_ENGLISH, ...HEPBURN_MACRON_RANGES];
	const EN_PUNCTUATION_RANGES = [
		[32, 47],
		[58, 63],
		[91, 96],
		[123, 126],
		...SMART_QUOTE_RANGES
	];
	var safeIsNaN = Number.isNaN || function ponyfill(value) {
		return typeof value === "number" && value !== value;
	};
	function isEqual(first, second) {
		if (first === second) return true;
		if (safeIsNaN(first) && safeIsNaN(second)) return true;
		return false;
	}
	function areInputsEqual(newInputs, lastInputs) {
		if (newInputs.length !== lastInputs.length) return false;
		for (var i = 0; i < newInputs.length; i++) if (!isEqual(newInputs[i], lastInputs[i])) return false;
		return true;
	}
	function memoizeOne(resultFn, isEqual) {
		if (isEqual === void 0) isEqual = areInputsEqual;
		var cache = null;
		function memoized() {
			var newArgs = [];
			for (var _i = 0; _i < arguments.length; _i++) newArgs[_i] = arguments[_i];
			if (cache && cache.lastThis === this && isEqual(newArgs, cache.lastArgs)) return cache.lastResult;
			var lastResult = resultFn.apply(this, newArgs);
			cache = {
				lastResult,
				lastArgs: newArgs,
				lastThis: this
			};
			return lastResult;
		}
		memoized.clear = function clear() {
			cache = null;
		};
		return memoized;
	}
	var has = Object.prototype.hasOwnProperty;
	function find(iter, tar, key) {
		for (key of iter.keys()) if (dequal(key, tar)) return key;
	}
	function dequal(foo, bar) {
		var ctor, len, tmp;
		if (foo === bar) return true;
		if (foo && bar && (ctor = foo.constructor) === bar.constructor) {
			if (ctor === Date) return foo.getTime() === bar.getTime();
			if (ctor === RegExp) return foo.toString() === bar.toString();
			if (ctor === Array) {
				if ((len = foo.length) === bar.length) while (len-- && dequal(foo[len], bar[len]));
				return len === -1;
			}
			if (ctor === Set) {
				if (foo.size !== bar.size) return false;
				for (len of foo) {
					tmp = len;
					if (tmp && typeof tmp === "object") {
						tmp = find(bar, tmp);
						if (!tmp) return false;
					}
					if (!bar.has(tmp)) return false;
				}
				return true;
			}
			if (ctor === Map) {
				if (foo.size !== bar.size) return false;
				for (len of foo) {
					tmp = len[0];
					if (tmp && typeof tmp === "object") {
						tmp = find(bar, tmp);
						if (!tmp) return false;
					}
					if (!dequal(len[1], bar.get(tmp))) return false;
				}
				return true;
			}
			if (ctor === ArrayBuffer) {
				foo = new Uint8Array(foo);
				bar = new Uint8Array(bar);
			} else if (ctor === DataView) {
				if ((len = foo.byteLength) === bar.byteLength) while (len-- && foo.getInt8(len) === bar.getInt8(len));
				return len === -1;
			}
			if (ArrayBuffer.isView(foo)) {
				if ((len = foo.byteLength) === bar.byteLength) while (len-- && foo[len] === bar[len]);
				return len === -1;
			}
			if (!ctor || typeof foo === "object") {
				len = 0;
				for (ctor in foo) {
					if (has.call(foo, ctor) && ++len && !has.call(bar, ctor)) return false;
					if (!(ctor in bar) || !dequal(foo[ctor], bar[ctor])) return false;
				}
				return Object.keys(bar).length === len;
			}
		}
		return foo !== foo && bar !== bar;
	}
	/**
	* Easy re-use of merging with default options
	* @param {Object} opts user options
	* @returns user options merged over default options
	*/
	const mergeWithDefaultOptions = (opts = {}) => Object.assign({}, DEFAULT_OPTIONS, opts);
	function applyMapping(string, mapping, convertEnding) {
		const root = mapping;
		function nextSubtree(tree, nextChar) {
			if (tree[nextChar] === void 0) return;
			return Object.assign({ "": tree[""] + nextChar }, tree[nextChar]);
		}
		function newChunk(remaining, currentCursor) {
			const firstChar = remaining.charAt(0);
			return parse(Object.assign({ "": firstChar }, root[firstChar]), remaining.slice(1), currentCursor, currentCursor + 1);
		}
		function parse(tree, remaining, lastCursor, currentCursor) {
			if (!remaining) {
				if (convertEnding || Object.keys(tree).length === 1) return tree[""] ? [[
					lastCursor,
					currentCursor,
					tree[""]
				]] : [];
				return [[
					lastCursor,
					currentCursor,
					null
				]];
			}
			if (Object.keys(tree).length === 1) return [[
				lastCursor,
				currentCursor,
				tree[""]
			]].concat(newChunk(remaining, currentCursor));
			const subtree = nextSubtree(tree, remaining.charAt(0));
			if (subtree === void 0) return [[
				lastCursor,
				currentCursor,
				tree[""]
			]].concat(newChunk(remaining, currentCursor));
			return parse(subtree, remaining.slice(1), lastCursor, currentCursor + 1);
		}
		return newChunk(string, 0);
	}
	function transform(tree) {
		return Object.entries(tree).reduce((map, [char, subtree]) => {
			map[char] = typeOf(subtree) === "string" ? { "": subtree } : transform(subtree);
			return map;
		}, {});
	}
	function getSubTreeOf(tree, string) {
		return string.split("").reduce((correctSubTree, char) => {
			if (correctSubTree[char] === void 0) correctSubTree[char] = {};
			return correctSubTree[char];
		}, tree);
	}
	/**
	* Creates a custom mapping tree, returns a function that accepts a defaultMap which the newly created customMapping will be merged with and returned
	* (customMap) => (defaultMap) => mergedMap
	* @param  {Object} customMap { 'ka' : 'な' }
	* @return {Function} (defaultMap) => defaultMergedWithCustomMap
	* @example
	* const sillyMap = createCustomMapping({ 'ちゃ': 'time', '茎': 'cookie'　});
	* // sillyMap is passed defaultMapping to merge with when called in toRomaji()
	* toRomaji("It's 茎 ちゃ よ", { customRomajiMapping: sillyMap });
	* // => 'It's cookie time yo';
	*/
	function createCustomMapping(customMap = {}) {
		const customTree = {};
		if (typeOf(customMap) === "object") Object.entries(customMap).forEach(([roma, kana]) => {
			let subTree = customTree;
			roma.split("").forEach((char) => {
				if (subTree[char] === void 0) subTree[char] = {};
				subTree = subTree[char];
			});
			subTree[""] = kana;
		});
		return function makeMap(map) {
			function transformMap(mapSubtree, customSubtree) {
				if (mapSubtree === void 0 || typeOf(mapSubtree) === "string") return customSubtree;
				return Object.entries(customSubtree).reduce((newSubtree, [char, subtree]) => {
					newSubtree[char] = transformMap(mapSubtree[char], subtree);
					return newSubtree;
				}, mapSubtree);
			}
			return transformMap(JSON.parse(JSON.stringify(map)), customTree);
		};
	}
	function mergeCustomMapping(map, customMapping) {
		if (!customMapping) return map;
		return typeOf(customMapping) === "function" ? customMapping(map) : createCustomMapping(customMapping)(map);
	}
	const BASIC_KUNREI = {
		a: "あ",
		i: "い",
		u: "う",
		e: "え",
		o: "お",
		k: {
			a: "か",
			i: "き",
			u: "く",
			e: "け",
			o: "こ"
		},
		s: {
			a: "さ",
			i: "し",
			u: "す",
			e: "せ",
			o: "そ"
		},
		t: {
			a: "た",
			i: "ち",
			u: "つ",
			e: "て",
			o: "と"
		},
		n: {
			a: "な",
			i: "に",
			u: "ぬ",
			e: "ね",
			o: "の"
		},
		h: {
			a: "は",
			i: "ひ",
			u: "ふ",
			e: "へ",
			o: "ほ"
		},
		m: {
			a: "ま",
			i: "み",
			u: "む",
			e: "め",
			o: "も"
		},
		y: {
			a: "や",
			u: "ゆ",
			o: "よ"
		},
		r: {
			a: "ら",
			i: "り",
			u: "る",
			e: "れ",
			o: "ろ"
		},
		w: {
			a: "わ",
			i: "ゐ",
			e: "ゑ",
			o: "を"
		},
		g: {
			a: "が",
			i: "ぎ",
			u: "ぐ",
			e: "げ",
			o: "ご"
		},
		z: {
			a: "ざ",
			i: "じ",
			u: "ず",
			e: "ぜ",
			o: "ぞ"
		},
		d: {
			a: "だ",
			i: "ぢ",
			u: "づ",
			e: "で",
			o: "ど"
		},
		b: {
			a: "ば",
			i: "び",
			u: "ぶ",
			e: "べ",
			o: "ぼ"
		},
		p: {
			a: "ぱ",
			i: "ぴ",
			u: "ぷ",
			e: "ぺ",
			o: "ぽ"
		},
		v: {
			a: "ゔぁ",
			i: "ゔぃ",
			u: "ゔ",
			e: "ゔぇ",
			o: "ゔぉ"
		}
	};
	const SPECIAL_SYMBOLS$1 = {
		".": "。",
		",": "、",
		":": "：",
		"/": "・",
		"!": "！",
		"?": "？",
		"~": "〜",
		"-": "ー",
		"‘": "「",
		"’": "」",
		"“": "『",
		"”": "』",
		"[": "［",
		"]": "］",
		"(": "（",
		")": "）",
		"{": "｛",
		"}": "｝"
	};
	const CONSONANTS = {
		k: "き",
		s: "し",
		t: "ち",
		n: "に",
		h: "ひ",
		m: "み",
		r: "り",
		g: "ぎ",
		z: "じ",
		d: "ぢ",
		b: "び",
		p: "ぴ",
		v: "ゔ",
		q: "く",
		f: "ふ"
	};
	const SMALL_Y$1 = {
		ya: "ゃ",
		yi: "ぃ",
		yu: "ゅ",
		ye: "ぇ",
		yo: "ょ"
	};
	const SMALL_VOWELS = {
		a: "ぁ",
		i: "ぃ",
		u: "ぅ",
		e: "ぇ",
		o: "ぉ"
	};
	const ALIASES = {
		sh: "sy",
		ch: "ty",
		cy: "ty",
		chy: "ty",
		shy: "sy",
		j: "zy",
		jy: "zy",
		shi: "si",
		chi: "ti",
		tsu: "tu",
		ji: "zi",
		fu: "hu"
	};
	const SMALL_LETTERS = Object.assign({
		tu: "っ",
		wa: "ゎ",
		ka: "ヵ",
		ke: "ヶ"
	}, SMALL_VOWELS, SMALL_Y$1);
	const SPECIAL_CASES = {
		yi: "い",
		wu: "う",
		ye: "いぇ",
		wi: "うぃ",
		we: "うぇ",
		kwa: "くぁ",
		whu: "う",
		tha: "てゃ",
		thu: "てゅ",
		tho: "てょ",
		dha: "でゃ",
		dhu: "でゅ",
		dho: "でょ"
	};
	const AIUEO_CONSTRUCTIONS = {
		wh: "う",
		kw: "く",
		qw: "く",
		q: "く",
		gw: "ぐ",
		sw: "す",
		ts: "つ",
		th: "て",
		tw: "と",
		dh: "で",
		dw: "ど",
		fw: "ふ",
		f: "ふ"
	};
	function createRomajiToKanaMap$1() {
		const kanaTree = transform(BASIC_KUNREI);
		const subtreeOf = (string) => getSubTreeOf(kanaTree, string);
		Object.entries(CONSONANTS).forEach(([consonant, yKana]) => {
			Object.entries(SMALL_Y$1).forEach(([roma, kana]) => {
				subtreeOf(consonant + roma)[""] = yKana + kana;
			});
		});
		Object.entries(SPECIAL_SYMBOLS$1).forEach(([symbol, jsymbol]) => {
			subtreeOf(symbol)[""] = jsymbol;
		});
		Object.entries(AIUEO_CONSTRUCTIONS).forEach(([consonant, aiueoKana]) => {
			Object.entries(SMALL_VOWELS).forEach(([vowel, kana]) => {
				const subtree = subtreeOf(consonant + vowel);
				subtree[""] = aiueoKana + kana;
			});
		});
		[
			"n",
			"n'",
			"xn"
		].forEach((nChar) => {
			subtreeOf(nChar)[""] = "ん";
		});
		kanaTree.c = JSON.parse(JSON.stringify(kanaTree.k));
		Object.entries(ALIASES).forEach(([string, alternative]) => {
			const allExceptLast = string.slice(0, string.length - 1);
			const last = string.charAt(string.length - 1);
			const parentTree = subtreeOf(allExceptLast);
			parentTree[last] = JSON.parse(JSON.stringify(subtreeOf(alternative)));
		});
		function getAlternatives(string) {
			return [...Object.entries(ALIASES), ...[["c", "k"]]].reduce((list, [alt, roma]) => string.startsWith(roma) ? list.concat(string.replace(roma, alt)) : list, []);
		}
		Object.entries(SMALL_LETTERS).forEach(([kunreiRoma, kana]) => {
			const last = (char) => char.charAt(char.length - 1);
			const allExceptLast = (chars) => chars.slice(0, chars.length - 1);
			const xRoma = `x${kunreiRoma}`;
			const xSubtree = subtreeOf(xRoma);
			xSubtree[""] = kana;
			const parentTree = subtreeOf(`l${allExceptLast(kunreiRoma)}`);
			parentTree[last(kunreiRoma)] = xSubtree;
			getAlternatives(kunreiRoma).forEach((altRoma) => {
				["l", "x"].forEach((prefix) => {
					const altParentTree = subtreeOf(prefix + allExceptLast(altRoma));
					altParentTree[last(altRoma)] = subtreeOf(prefix + kunreiRoma);
				});
			});
		});
		Object.entries(SPECIAL_CASES).forEach(([string, kana]) => {
			subtreeOf(string)[""] = kana;
		});
		function addTsu(tree) {
			return Object.entries(tree).reduce((tsuTree, [key, value]) => {
				if (!key) tsuTree[key] = `っ${value}`;
				else tsuTree[key] = addTsu(value);
				return tsuTree;
			}, {});
		}
		[
			...Object.keys(CONSONANTS),
			"c",
			"y",
			"w",
			"j"
		].forEach((consonant) => {
			const subtree = kanaTree[consonant];
			subtree[consonant] = addTsu(subtree);
		});
		delete kanaTree.n.n;
		return Object.freeze(JSON.parse(JSON.stringify(kanaTree)));
	}
	let romajiToKanaMap = null;
	function getRomajiToKanaTree() {
		if (romajiToKanaMap == null) romajiToKanaMap = createRomajiToKanaMap$1();
		return romajiToKanaMap;
	}
	const USE_OBSOLETE_KANA_MAP = createCustomMapping({
		wi: "ゐ",
		we: "ゑ"
	});
	function IME_MODE_MAP(map) {
		const mapCopy = JSON.parse(JSON.stringify(map));
		mapCopy.n.n = { "": "ん" };
		mapCopy.n[" "] = { "": "ん" };
		return mapCopy;
	}
	/**
	* Tests if char is in English unicode uppercase range
	* @param  {String} char
	* @return {Boolean}
	*/
	function isCharUpperCase(char = "") {
		if (isEmpty(char)) return false;
		return isCharInRange(char, LATIN_UPPERCASE_START, LATIN_UPPERCASE_END);
	}
	/**
	* Returns true if char is 'ー'
	* @param  {String} char to test
	* @return {Boolean}
	*/
	function isCharLongDash(char = "") {
		if (isEmpty(char)) return false;
		return char.charCodeAt(0) === PROLONGED_SOUND_MARK;
	}
	/**
	* Tests if char is '・'
	* @param  {String} char
	* @return {Boolean} true if '・'
	*/
	function isCharSlashDot(char = "") {
		if (isEmpty(char)) return false;
		return char.charCodeAt(0) === KANA_SLASH_DOT;
	}
	/**
	* Tests a character. Returns true if the character is [Hiragana](https://en.wikipedia.org/wiki/Hiragana).
	* @param  {String} char character string to test
	* @return {Boolean}
	*/
	function isCharHiragana(char = "") {
		if (isEmpty(char)) return false;
		if (isCharLongDash(char)) return true;
		return isCharInRange(char, HIRAGANA_START, HIRAGANA_END);
	}
	/**
	* Convert [Hiragana](https://en.wikipedia.org/wiki/Hiragana) to [Katakana](https://en.wikipedia.org/wiki/Katakana)
	* Passes through any non-hiragana chars
	* @private
	* @param  {String} [input=''] text input
	* @return {String} converted text
	* @example
	* hiraganaToKatakana('ひらがな')
	* // => "ヒラガナ"
	* hiraganaToKatakana('ひらがな is a type of kana')
	* // => "ヒラガナ is a type of kana"
	*/
	function hiraganaToKatakana(input = "") {
		const kata = [];
		input.split("").forEach((char) => {
			if (isCharLongDash(char) || isCharSlashDot(char)) kata.push(char);
			else if (isCharHiragana(char)) {
				const code = char.charCodeAt(0) + 96;
				const kataChar = String.fromCharCode(code);
				kata.push(kataChar);
			} else kata.push(char);
		});
		return kata.join("");
	}
	const createRomajiToKanaMap = memoizeOne((IMEMode, useObsoleteKana, customKanaMapping) => {
		let map = getRomajiToKanaTree();
		map = IMEMode ? IME_MODE_MAP(map) : map;
		map = useObsoleteKana ? USE_OBSOLETE_KANA_MAP(map) : map;
		if (customKanaMapping) map = mergeCustomMapping(map, customKanaMapping);
		return map;
	}, dequal);
	/**
	* Convert [Romaji](https://en.wikipedia.org/wiki/Romaji) to [Kana](https://en.wikipedia.org/wiki/Kana), lowercase text will result in [Hiragana](https://en.wikipedia.org/wiki/Hiragana) and uppercase text will result in [Katakana](https://en.wikipedia.org/wiki/Katakana).
	* @param  {String} [input=''] text
	* @param  {DefaultOptions} [options=defaultOptions]
	* @param  {Object.<string, string>} [map] custom mapping
	* @return {String} converted text
	* @example
	* toKana('onaji BUTTSUUJI')
	* // => 'おなじ ブッツウジ'
	* toKana('ONAJI buttsuuji')
	* // => 'オナジ ぶっつうじ'
	* toKana('座禅‘zazen’スタイル')
	* // => '座禅「ざぜん」スタイル'
	* toKana('batsuge-mu')
	* // => 'ばつげーむ'
	* toKana('!?.:/,~-‘’“”[](){}') // Punctuation conversion
	* // => '！？。：・、〜ー「」『』［］（）｛｝'
	* toKana('we', { useObsoleteKana: true })
	* // => 'ゑ'
	* toKana('wanakana', { customKanaMapping: { na: 'に', ka: 'bana' } });
	* // => 'わにbanaに'
	*/
	function toKana(input = "", options = {}, map) {
		let config;
		if (!map) {
			config = mergeWithDefaultOptions(options);
			map = createRomajiToKanaMap(config.IMEMode, config.useObsoleteKana, config.customKanaMapping);
		} else config = options;
		return splitIntoConvertedKana(input, config, map).map((kanaToken) => {
			const [start, end, kana] = kanaToken;
			if (kana === null) return input.slice(start);
			const enforceHiragana = config.IMEMode === TO_KANA_METHODS.HIRAGANA;
			const enforceKatakana = config.IMEMode === TO_KANA_METHODS.KATAKANA || [...input.slice(start, end)].every(isCharUpperCase);
			return enforceHiragana || !enforceKatakana ? kana : hiraganaToKatakana(kana);
		}).join("");
	}
	/**
	*
	* @private
	* @param {String} [input=''] input text
	* @param {DefaultOptions} [options=defaultOptions] toKana options
	* @param {Object} [map] custom mapping
	* @returns {Array[]} [[start, end, token]]
	* @example
	* splitIntoConvertedKana('buttsuuji')
	* // => [[0, 2, 'ぶ'], [2, 6, 'っつ'], [6, 7, 'う'], [7, 9, 'じ']]
	*/
	function splitIntoConvertedKana(input = "", options = {}, map) {
		const { IMEMode, useObsoleteKana, customKanaMapping } = options;
		if (!map) map = createRomajiToKanaMap(IMEMode, useObsoleteKana, customKanaMapping);
		return applyMapping(input.toLowerCase(), map, !IMEMode);
	}
	/**
	* Tests a character. Returns true if the character is [Romaji](https://en.wikipedia.org/wiki/Romaji) (allowing [Hepburn romanisation](https://en.wikipedia.org/wiki/Hepburn_romanization))
	* @param  {String} char character string to test
	* @return {Boolean}
	*/
	function isCharRomaji(char = "") {
		if (isEmpty(char)) return false;
		return ROMAJI_RANGES.some(([start, end]) => isCharInRange(char, start, end));
	}
	/**
	* Test if `input` is [Romaji](https://en.wikipedia.org/wiki/Romaji) (allowing [Hepburn romanisation](https://en.wikipedia.org/wiki/Hepburn_romanization))
	* @param  {String} [input=''] text
	* @param  {RegExp} [allowed] additional test allowed to pass for each char
	* @return {Boolean} true if [Romaji](https://en.wikipedia.org/wiki/Romaji)
	* @example
	* isRomaji('Tōkyō and Ōsaka')
	* // => true
	* isRomaji('12a*b&c-d')
	* // => true
	* isRomaji('あアA')
	* // => false
	* isRomaji('お願い')
	* // => false
	* isRomaji('a！b&cーd') // Zenkaku punctuation fails
	* // => false
	* isRomaji('a！b&cーd', /[！ー]/)
	* // => true
	*/
	function isRomaji(input = "", allowed) {
		const augmented = typeOf(allowed) === "regexp";
		return isEmpty(input) ? false : [...input].every((char) => {
			const isRoma = isCharRomaji(char);
			return !augmented ? isRoma : isRoma || allowed.test(char);
		});
	}
	/**
	* Tests a character. Returns true if the character is [Katakana](https://en.wikipedia.org/wiki/Katakana).
	* @param  {String} char character string to test
	* @return {Boolean}
	*/
	function isCharKatakana(char = "") {
		return isCharInRange(char, KATAKANA_START, KATAKANA_END);
	}
	/**
	* Test if `input` is [Hiragana](https://en.wikipedia.org/wiki/Hiragana)
	* @param  {String} [input=''] text
	* @return {Boolean} true if all [Hiragana](https://en.wikipedia.org/wiki/Hiragana)
	* @example
	* isHiragana('げーむ')
	* // => true
	* isHiragana('A')
	* // => false
	* isHiragana('あア')
	* // => false
	*/
	function isHiragana$1(input = "") {
		if (isEmpty(input)) return false;
		return [...input].every(isCharHiragana);
	}
	/**
	* Test if `input` is [Katakana](https://en.wikipedia.org/wiki/Katakana)
	* @param  {String} [input=''] text
	* @return {Boolean} true if all [Katakana](https://en.wikipedia.org/wiki/Katakana)
	* @example
	* isKatakana('ゲーム')
	* // => true
	* isKatakana('あ')
	* // => false
	* isKatakana('A')
	* // => false
	* isKatakana('あア')
	* // => false
	*/
	function isKatakana$1(input = "") {
		if (isEmpty(input)) return false;
		return [...input].every(isCharKatakana);
	}
	/**
	* Returns true if char is '々'
	* @param  {String} char to test
	* @return {Boolean}
	*/
	function isCharIterationMark(char = "") {
		if (isEmpty(char)) return false;
		return char.charCodeAt(0) === KANJI_ITERATION_MARK;
	}
	/**
	* Tests a character. Returns true if the character is a CJK ideograph (kanji).
	* @param  {String} char character string to test
	* @return {Boolean}
	*/
	function isCharKanji(char = "") {
		return isCharInRange(char, KANJI_START, KANJI_END) || isCharIterationMark(char);
	}
	/**
	* Tests if `input` is [Kanji](https://en.wikipedia.org/wiki/Kanji) ([Japanese CJK ideographs](https://en.wikipedia.org/wiki/CJK_Unified_Ideographs))
	* @param  {String} [input=''] text
	* @return {Boolean} true if all [Kanji](https://en.wikipedia.org/wiki/Kanji)
	* @example
	* isKanji('刀')
	* // => true
	* isKanji('切腹')
	* // => true
	* isKanji('勢い')
	* // => false
	* isKanji('あAア')
	* // => false
	* isKanji('🐸')
	* // => false
	*/
	function isKanji$1(input = "") {
		if (isEmpty(input)) return false;
		return [...input].every(isCharKanji);
	}
	/**
	* Test if `input` contains a mix of [Romaji](https://en.wikipedia.org/wiki/Romaji) *and* [Kana](https://en.wikipedia.org/wiki/Kana), defaults to pass through [Kanji](https://en.wikipedia.org/wiki/Kanji)
	* @param  {String} input text
	* @param  {{ passKanji: Boolean}} [options={ passKanji: true }] optional config to pass through kanji
	* @return {Boolean} true if mixed
	* @example
	* isMixed('Abあア'))
	* // => true
	* isMixed('お腹A')) // ignores kanji by default
	* // => true
	* isMixed('お腹A', { passKanji: false }))
	* // => false
	* isMixed('ab'))
	* // => false
	* isMixed('あア'))
	* // => false
	*/
	function isMixed(input = "", options = { passKanji: true }) {
		const chars = [...input];
		let hasKanji = false;
		if (!options.passKanji) hasKanji = chars.some(isKanji$1);
		return (chars.some(isHiragana$1) || chars.some(isKatakana$1)) && chars.some(isRomaji) && !hasKanji;
	}
	const isCharInitialLongDash = (char, index) => isCharLongDash(char) && index < 1;
	const isCharInnerLongDash = (char, index) => isCharLongDash(char) && index > 0;
	const isKanaAsSymbol = (char) => ["ヶ", "ヵ"].includes(char);
	const LONG_VOWELS = {
		a: "あ",
		i: "い",
		u: "う",
		e: "え",
		o: "う"
	};
	function katakanaToHiragana(input = "", toRomaji, { isDestinationRomaji, convertLongVowelMark } = {}) {
		let previousKana = "";
		return input.split("").reduce((hira, char, index) => {
			if (isCharSlashDot(char) || isCharInitialLongDash(char, index) || isKanaAsSymbol(char)) return hira.concat(char);
			if (convertLongVowelMark && previousKana && isCharInnerLongDash(char, index)) {
				const romaji = toRomaji(previousKana).slice(-1);
				if (isCharKatakana(input[index - 1]) && romaji === "o" && isDestinationRomaji) return hira.concat("お");
				return hira.concat(LONG_VOWELS[romaji]);
			}
			if (!isCharLongDash(char) && isCharKatakana(char)) {
				const code = char.charCodeAt(0) + -96;
				const hiraChar = String.fromCharCode(code);
				previousKana = hiraChar;
				return hira.concat(hiraChar);
			}
			previousKana = "";
			return hira.concat(char);
		}, []).join("");
	}
	let kanaToHepburnMap = null;
	const BASIC_ROMAJI = {
		あ: "a",
		い: "i",
		う: "u",
		え: "e",
		お: "o",
		か: "ka",
		き: "ki",
		く: "ku",
		け: "ke",
		こ: "ko",
		さ: "sa",
		し: "shi",
		す: "su",
		せ: "se",
		そ: "so",
		た: "ta",
		ち: "chi",
		つ: "tsu",
		て: "te",
		と: "to",
		な: "na",
		に: "ni",
		ぬ: "nu",
		ね: "ne",
		の: "no",
		は: "ha",
		ひ: "hi",
		ふ: "fu",
		へ: "he",
		ほ: "ho",
		ま: "ma",
		み: "mi",
		む: "mu",
		め: "me",
		も: "mo",
		ら: "ra",
		り: "ri",
		る: "ru",
		れ: "re",
		ろ: "ro",
		や: "ya",
		ゆ: "yu",
		よ: "yo",
		わ: "wa",
		ゐ: "wi",
		ゑ: "we",
		を: "wo",
		ん: "n",
		が: "ga",
		ぎ: "gi",
		ぐ: "gu",
		げ: "ge",
		ご: "go",
		ざ: "za",
		じ: "ji",
		ず: "zu",
		ぜ: "ze",
		ぞ: "zo",
		だ: "da",
		ぢ: "ji",
		づ: "zu",
		で: "de",
		ど: "do",
		ば: "ba",
		び: "bi",
		ぶ: "bu",
		べ: "be",
		ぼ: "bo",
		ぱ: "pa",
		ぴ: "pi",
		ぷ: "pu",
		ぺ: "pe",
		ぽ: "po",
		ゔぁ: "va",
		ゔぃ: "vi",
		ゔ: "vu",
		ゔぇ: "ve",
		ゔぉ: "vo"
	};
	const SPECIAL_SYMBOLS = {
		"。": ".",
		"、": ",",
		"：": ":",
		"・": "/",
		"！": "!",
		"？": "?",
		"〜": "~",
		"ー": "-",
		"「": "‘",
		"」": "’",
		"『": "“",
		"』": "”",
		"［": "[",
		"］": "]",
		"（": "(",
		"）": ")",
		"｛": "{",
		"｝": "}",
		"　": " "
	};
	const AMBIGUOUS_VOWELS = [
		"あ",
		"い",
		"う",
		"え",
		"お",
		"や",
		"ゆ",
		"よ"
	];
	const SMALL_Y = {
		ゃ: "ya",
		ゅ: "yu",
		ょ: "yo"
	};
	const SMALL_Y_EXTRA = {
		ぃ: "yi",
		ぇ: "ye"
	};
	const SMALL_AIUEO = {
		ぁ: "a",
		ぃ: "i",
		ぅ: "u",
		ぇ: "e",
		ぉ: "o"
	};
	const YOON_KANA = [
		"き",
		"に",
		"ひ",
		"み",
		"り",
		"ぎ",
		"び",
		"ぴ",
		"ゔ",
		"く",
		"ふ"
	];
	const YOON_EXCEPTIONS = {
		し: "sh",
		ち: "ch",
		じ: "j",
		ぢ: "j"
	};
	const SMALL_KANA$1 = {
		っ: "",
		ゃ: "ya",
		ゅ: "yu",
		ょ: "yo",
		ぁ: "a",
		ぃ: "i",
		ぅ: "u",
		ぇ: "e",
		ぉ: "o"
	};
	const SOKUON_WHITELIST = {
		b: "b",
		c: "t",
		d: "d",
		f: "f",
		g: "g",
		h: "h",
		j: "j",
		k: "k",
		m: "m",
		p: "p",
		q: "q",
		r: "r",
		s: "s",
		t: "t",
		v: "v",
		w: "w",
		x: "x",
		z: "z"
	};
	function getKanaToHepburnTree() {
		if (kanaToHepburnMap == null) kanaToHepburnMap = createKanaToHepburnMap();
		return kanaToHepburnMap;
	}
	function getKanaToRomajiTree(romanization) {
		switch (romanization) {
			case ROMANIZATIONS.HEPBURN: return getKanaToHepburnTree();
			default: return {};
		}
	}
	function createKanaToHepburnMap() {
		const romajiTree = transform(BASIC_ROMAJI);
		const subtreeOf = (string) => getSubTreeOf(romajiTree, string);
		const setTrans = (string, transliteration) => {
			subtreeOf(string)[""] = transliteration;
		};
		Object.entries(SPECIAL_SYMBOLS).forEach(([jsymbol, symbol]) => {
			subtreeOf(jsymbol)[""] = symbol;
		});
		[...Object.entries(SMALL_Y), ...Object.entries(SMALL_AIUEO)].forEach(([roma, kana]) => {
			setTrans(roma, kana);
		});
		YOON_KANA.forEach((kana) => {
			const firstRomajiChar = subtreeOf(kana)[""][0];
			Object.entries(SMALL_Y).forEach(([yKana, yRoma]) => {
				setTrans(kana + yKana, firstRomajiChar + yRoma);
			});
			Object.entries(SMALL_Y_EXTRA).forEach(([yKana, yRoma]) => {
				setTrans(kana + yKana, firstRomajiChar + yRoma);
			});
		});
		Object.entries(YOON_EXCEPTIONS).forEach(([kana, roma]) => {
			Object.entries(SMALL_Y).forEach(([yKana, yRoma]) => {
				setTrans(kana + yKana, roma + yRoma[1]);
			});
			setTrans(`${kana}ぃ`, `${roma}yi`);
			setTrans(`${kana}ぇ`, `${roma}e`);
		});
		romajiTree["っ"] = resolveTsu(romajiTree);
		Object.entries(SMALL_KANA$1).forEach(([kana, roma]) => {
			setTrans(kana, roma);
		});
		AMBIGUOUS_VOWELS.forEach((kana) => {
			setTrans(`ん${kana}`, `n'${subtreeOf(kana)[""]}`);
		});
		return Object.freeze(JSON.parse(JSON.stringify(romajiTree)));
	}
	function resolveTsu(tree) {
		return Object.entries(tree).reduce((tsuTree, [key, value]) => {
			if (!key) {
				const consonant = value.charAt(0);
				tsuTree[key] = Object.keys(SOKUON_WHITELIST).includes(consonant) ? SOKUON_WHITELIST[consonant] + value : value;
			} else tsuTree[key] = resolveTsu(value);
			return tsuTree;
		}, {});
	}
	const createKanaToRomajiMap = memoizeOne((romanization, customRomajiMapping) => {
		let map = getKanaToRomajiTree(romanization);
		if (customRomajiMapping) map = mergeCustomMapping(map, customRomajiMapping);
		return map;
	}, dequal);
	/**
	* Convert kana to romaji
	* @param  {String} kana text input
	* @param  {DefaultOptions} [options=defaultOptions]
	* @param  {Object.<string, string>} [map] custom mapping
	* @return {String} converted text
	* @example
	* toRomaji('ひらがな　カタカナ')
	* // => 'hiragana katakana'
	* toRomaji('げーむ　ゲーム')
	* // => 'ge-mu geemu'
	* toRomaji('ひらがな　カタカナ', { upcaseKatakana: true })
	* // => 'hiragana KATAKANA'
	* toRomaji('つじぎり', { customRomajiMapping: { じ: 'zi', つ: 'tu', り: 'li' } });
	* // => 'tuzigili'
	*/
	function toRomaji$1(input = "", options = {}, map) {
		const config = mergeWithDefaultOptions(options);
		if (!map) map = createKanaToRomajiMap(config.romanization, config.customRomajiMapping);
		return splitIntoRomaji(input, config, map).map((romajiToken) => {
			const [start, end, romaji] = romajiToken;
			return config.upcaseKatakana && isKatakana$1(input.slice(start, end)) ? romaji.toUpperCase() : romaji;
		}).join("");
	}
	function splitIntoRomaji(input, options, map) {
		if (!map) map = createKanaToRomajiMap(options.romanization, options.customRomajiMapping);
		return applyMapping(katakanaToHiragana(input, toRomaji$1, Object.assign({}, { isDestinationRomaji: true }, options)), map, !options.IMEMode);
	}
	/**
	* Tests a character. Returns true if the character is considered English punctuation.
	* @param  {String} char character string to test
	* @return {Boolean}
	*/
	function isCharEnglishPunctuation(char = "") {
		if (isEmpty(char)) return false;
		return EN_PUNCTUATION_RANGES.some(([start, end]) => isCharInRange(char, start, end));
	}
	/**
	* Convert input to [Hiragana](https://en.wikipedia.org/wiki/Hiragana)
	* @param  {String} [input=''] text
	* @param  {DefaultOptions} [options=defaultOptions]
	* @return {String} converted text
	* @example
	* toHiragana('toukyou, オオサカ')
	* // => 'とうきょう、　おおさか'
	* toHiragana('only カナ', { passRomaji: true })
	* // => 'only かな'
	* toHiragana('wi')
	* // => 'うぃ'
	* toHiragana('wi', { useObsoleteKana: true })
	* // => 'ゐ'
	*/
	function toHiragana(input = "", options = {}) {
		const config = mergeWithDefaultOptions(options);
		if (config.passRomaji) return katakanaToHiragana(input, toRomaji$1, config);
		if (isMixed(input, { passKanji: true })) return toKana(katakanaToHiragana(input, toRomaji$1, config).toLowerCase(), config);
		if (isRomaji(input) || isCharEnglishPunctuation(input)) return toKana(input.toLowerCase(), config);
		return katakanaToHiragana(input, toRomaji$1, config);
	}
	// _fork-build/src/lib/text.ts
	const NAMED_ENTITIES = {
		amp: "&",
		lt: "<",
		gt: ">",
		quot: "\"",
		apos: "'",
		nbsp: " ",
		hellip: "…",
		mdash: "—",
		ndash: "–",
		lsquo: "‘",
		rsquo: "’",
		ldquo: "“",
		rdquo: "”",
		middot: "·",
		bull: "•",
		times: "×"
	};
	function decodeEntities(input) {
		return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body) => {
			if (body[0] === "#") {
				const code = body[1]?.toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
				if (Number.isFinite(code) && code > 0 && code <= 1114111) try {
					return String.fromCodePoint(code);
				} catch {
					return match;
				}
				return match;
			}
			return NAMED_ENTITIES[body.toLowerCase()] ?? match;
		});
	}
	/**
	* Turn an Anki field's HTML into readable plain text.
	* Style/script blocks are dropped, block elements become line breaks.
	*/
	function stripHtml(raw) {
		if (!raw) return "";
		let text = String(raw);
		text = text.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
		text = text.replace(/<br\s*\/?>/gi, "\n");
		text = text.replace(/<\/(div|p|li|tr|h[1-6]|ul|ol|section|article|blockquote|dd|dt)>/gi, "\n");
		text = text.replace(/<li\b[^>]*>/gi, "• ");
		text = text.replace(/<[^>]+>/g, "");
		text = decodeEntities(text);
		text = text.replace(/\r\n?/g, "\n").replace(/[ \t\f\v\u00a0]+/g, " ");
		text = text.split("\n").map((line) => line.trim()).join("\n");
		return text.replace(/\n{3,}/g, "\n\n").trim();
	}
	const VOID_TAGS = /* @__PURE__ */ new Set([
		"area",
		"base",
		"br",
		"col",
		"embed",
		"hr",
		"img",
		"input",
		"link",
		"meta",
		"param",
		"source",
		"track",
		"wbr"
	]);
	function isDroppedTag(attrs) {
		return /data-sc-class\s*=\s*["'][^"']*\btag\b[^"']*["']/i.test(attrs) || /data-sc-content\s*=\s*["'](?:part-of-speech-info|attribution)["']/i.test(attrs) || /\bclass\s*=\s*["'][^"']*\b(?:tag|part-of-speech(?:-info)?|yomitan-glossary-attribution)\b[^"']*["']/i.test(attrs);
	}
	/** Drop elements that carry POS/grammar tags or dictionary attribution, keeping their siblings. */
	function removeTaggedElements(html) {
		const tagPattern = /<(\/?)([a-zA-Z][\w:-]*)([^>]*)>/g;
		const stack = [];
		let output = "";
		let last = 0;
		let dropDepth = 0;
		let match;
		while (match = tagPattern.exec(html)) {
			const closing = match[1] === "/";
			const name = match[2].toLowerCase();
			const attrs = match[3] ?? "";
			const selfClosing = /\/\s*>$/.test(match[0]) || VOID_TAGS.has(name);
			if (closing) {
				const wasOpen = dropDepth === 0;
				const index = stack.map((entry) => entry.name).lastIndexOf(name);
				if (index >= 0) {
					const removed = stack.splice(index);
					for (const entry of removed) if (entry.drop) dropDepth -= 1;
					if (dropDepth < 0) dropDepth = 0;
				}
				if (wasOpen) {
					output += html.slice(last, match.index);
					if (dropDepth === 0) output += match[0];
				}
				last = tagPattern.lastIndex;
				continue;
			}
			const drop = isDroppedTag(attrs);
			if (dropDepth === 0) output += html.slice(last, match.index);
			if (!selfClosing) stack.push({
				name,
				drop
			});
			if (drop && !selfClosing) dropDepth += 1;
			else if (dropDepth === 0) output += match[0];
			last = tagPattern.lastIndex;
		}
		if (dropDepth === 0) output += html.slice(last);
		return output;
	}
	function cleanLines(html) {
		return decodeEntities(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(div|p|li|tr|h[1-6]|ul|ol|section|article|blockquote|dd|dt)>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/\r\n?/g, "\n").replace(/[ \t\f\v\u00a0]+/g, " ").split("\n").map((line) => line.trim()).filter(Boolean);
	}
	/**
	* Pull plain glosses out of a Yomitan/Anki meaning field. List-based glossary
	* HTML yields one gloss per <li>; POS tags and attribution blocks are stripped.
	*/
	function extractGlossary(raw) {
		if (!raw) return [];
		const cleaned = removeTaggedElements(String(raw).replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, " "));
		const items = [];
		const liPattern = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
		let match;
		while (match = liPattern.exec(cleaned)) {
			const item = cleanLines(match[1]).join(" ").replace(/\s+/g, " ").trim();
			if (item) items.push(item);
		}
		if (items.length > 0) return items;
		return cleanLines(cleaned).map((line) => line.replace(/^[•\-*]\s*/, "").trim()).filter(Boolean);
	}
	/** Clean, compact plain-definition text for cards and the mistake book. */
	function meaningPreview(raw, max = 180) {
		const lines = extractGlossary(raw);
		if (lines.length === 0) return "";
		const joined = lines.slice(0, 4).join(" · ");
		const chars = Array.from(joined);
		if (chars.length <= max) return joined;
		const cut = chars.slice(0, max - 1).join("");
		const lastSpace = cut.lastIndexOf(" ");
		return `${(lastSpace > max * .6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
	}
	const KANJI = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005]/;
	const KANA_READING = /^[\u3041-\u3096\u309D\u309E\u30FC]+$/;
	function hasKanji(text) {
		return KANJI.test(text);
	}
	function isHiraganaReading(text) {
		return text.length > 0 && KANA_READING.test(text);
	}
	/** Convert typed romaji or katakana into the hiragana form used for comparison. */
	function normalizeAnswer(input) {
		const base = String(input ?? "").normalize("NFKC").replace(/[\s\u200b-\u200d]/g, "");
		if (!base) return "";
		try {
			return toHiragana(base);
		} catch {
			return base;
		}
	}
	function normalizeReadingPart(part) {
		const normalized = normalizeAnswer(part);
		return isHiraganaReading(normalized) ? normalized : null;
	}
	const KANA_RUN_END = /[ぁ-ゖー]+$/;
	const KANA_RUN_START = /^[ぁ-ゖー]+/;
	const ALTERNATIVE_SPLIT = /[|｜/／、,，;；]+/;
	/**
	* Rebuild a full reading from ruby-style furigana such as 縋[すが]る or
	* 布団干し[ふとんほし]. The bracket annotates the kanji run just before it;
	* surrounding kana (okurigana) is kept and put back around the reading.
	* A bracket that closes the group (no trailing text) covers the whole
	* segment, so its reading may already include the surrounding kana.
	*/
	function applyRuby(segment, reading, coversEnd) {
		if (!segment) return reading;
		const trail = segment.match(KANA_RUN_END)?.[0] ?? "";
		const head = segment.slice(0, segment.length - trail.length);
		const lead = head.match(KANA_RUN_START)?.[0] ?? "";
		if (!head.slice(lead.length)) return reading;
		let result = reading;
		if (lead && !(coversEnd && reading.startsWith(lead))) result = lead + result;
		if (trail && !(coversEnd && reading.endsWith(trail))) result += trail;
		return result;
	}
	function splitOutsideBrackets(text) {
		const parts = [];
		let depth = 0;
		let current = "";
		for (const ch of text) {
			if (ch === "[") depth += 1;
			if (ch === "]") depth = Math.max(0, depth - 1);
			if (depth === 0 && ALTERNATIVE_SPLIT.test(ch)) {
				parts.push(current);
				current = "";
				continue;
			}
			current += ch;
		}
		parts.push(current);
		return parts.map((part) => part.trim()).filter(Boolean);
	}
	function reconstructRuby(group) {
		const brackets = [];
		const regex = /\[([^\]]+)\]/g;
		let last = 0;
		let match;
		while (match = regex.exec(group)) {
			const alternatives = match[1].split(ALTERNATIVE_SPLIT).map((part) => normalizeReadingPart(part)).filter((part) => Boolean(part));
			if (alternatives.length === 0) return [];
			brackets.push({
				before: group.slice(last, match.index),
				alternatives
			});
			last = regex.lastIndex;
		}
		if (brackets.length === 0) return [];
		const tail = group.slice(last);
		let candidates = [""];
		brackets.forEach((bracket, index) => {
			const coversEnd = index === brackets.length - 1 && tail === "";
			candidates = candidates.flatMap((prefix) => bracket.alternatives.map((reading) => prefix + applyRuby(bracket.before, reading, coversEnd)));
		});
		return candidates.map((candidate) => candidate + tail);
	}
	/**
	* Pull accepted readings out of a reading or furigana field.
	*
	* Handles plain readings ("せいせき"), Yomitan-style furigana ("成績[せいせき]"
	* and ruby per kanji like "縋[すが]る" → "すがる"), romaji fields ("seiseki"),
	* and alternatives separated by commas/slashes. Returns an empty array for
	* fields that are not readings at all.
	*/
	function extractReadings(raw) {
		const text = stripHtml(raw).replace(/\[sound:[^\]]*\]/gi, "").trim();
		if (!text) return [];
		const seen = /* @__PURE__ */ new Set();
		const readings = [];
		const push = (value) => {
			if (value && !seen.has(value)) {
				seen.add(value);
				readings.push(value);
			}
		};
		for (const group of splitOutsideBrackets(text)) if (group.includes("[")) for (const candidate of reconstructRuby(group)) push(normalizeReadingPart(candidate));
		else push(normalizeReadingPart(group));
		return readings;
	}
	// _fork-build/src/lib/romaji.ts
	/** Kana → romaji with Hepburn-style っち/っちゃ (ccha/cchi/cchu/cche/ccho) instead of wanakana's tch. */
	function toRomaji(text) {
		return toRomaji$1(String(text ?? "")).replace(/tch/g, "cch");
	}
	// _fork-build/src/lib/sentence.ts
	const KANJI_RUN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヵヶ]/;
	const BRACKET_BASE_END = /([\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヵヶ][\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヵヶ\u3041-\u3096\u30FC]*)$/;
	const KANA_SENTENCE = /^[\u3041-\u3096\u30FC。、，．,.!?！？「」『』（）()【】\[\]…‥・〜～ー"'“”‘’\s]+$/;
	const SENTENCE_PUNCTUATION = /[。、，．,.!?！？「」『』（）()【】\[\]…‥・：:；;—–\-〜～"'“”‘’〈〉《》]/g;
	/**
	* Kana fold that keeps ー as ー: wanakana's default expands it to vowels
	* (コーヒー → こうひい), which would make a typed こーひー mismatch.
	*/
	function foldKana(input) {
		const base = String(input ?? "").normalize("NFKC").replace(/[\s\u200b-\u200d]/g, "");
		if (!base) return "";
		try {
			return toHiragana(base, { convertLongVowelMark: false });
		} catch {
			return base;
		}
	}
	/**
	* Strip punctuation and whitespace so sentence punctuation never has to be typed.
	* Kana conversion runs first: a typed romaji hyphen after a vowel (ju-su) becomes ー
	* rather than being discarded as punctuation.
	*/
	function normalizeSentenceAnswer(input) {
		return foldKana(String(input ?? "")).replace(SENTENCE_PUNCTUATION, "");
	}
	function sentenceTypingKey(reading) {
		return normalizeSentenceAnswer(reading);
	}
	const LONG_VOWEL_ROWS = [
		{
			vowel: "a",
			chars: "あかさたなはまやらわがざだばぱぁゃゎ"
		},
		{
			vowel: "i",
			chars: "いきしちにひみりぎじぢびぴぃ"
		},
		{
			vowel: "u",
			chars: "うくすつぬふむゆるぐずづぶぷぅゅゔ"
		},
		{
			vowel: "e",
			chars: "えけせてねへめれげぜでべぺぇ"
		},
		{
			vowel: "o",
			chars: "おこそとのほもよろをごぞどぼぽぉょ"
		}
	];
	/** Standard IME long-vowel spellings by the row of the kana before ー. */
	const LONG_VOWEL_SPELLINGS = {
		a: ["あ"],
		i: ["い"],
		u: ["う"],
		e: ["い", "え"],
		o: ["う", "お"]
	};
	const MAX_LONG_VOWEL_VARIANTS = 32;
	function vowelRowOf(kana) {
		for (const row of LONG_VOWEL_ROWS) if (row.chars.includes(kana)) return row.vowel;
		return null;
	}
	/**
	* Accept standard long-vowel kana spellings for readings that use ー:
	* じゅーす → じゅうす, こーひー → こうひい / こおひい / こうひー ...
	* Readings without ー produce no variants, so おもう still rejects おもー.
	*/
	function expandLongVowels(key) {
		if (!key.includes("ー")) return [];
		const chars = Array.from(key);
		let results = [""];
		for (let index = 0; index < chars.length; index += 1) {
			const ch = chars[index];
			if (ch !== "ー") {
				results = results.map((prefix) => prefix + ch);
				continue;
			}
			const vowel = index > 0 ? vowelRowOf(chars[index - 1]) : null;
			const spellings = vowel ? LONG_VOWEL_SPELLINGS[vowel] : [];
			if (spellings.length === 0) {
				results = results.map((prefix) => prefix + ch);
				continue;
			}
			const next = [];
			for (const prefix of results) {
				for (const spelling of spellings) {
					if (next.length >= MAX_LONG_VOWEL_VARIANTS) break;
					next.push(prefix + spelling);
				}
				if (next.length >= MAX_LONG_VOWEL_VARIANTS) break;
			}
			results = next;
		}
		return Array.from(new Set(results)).filter((candidate) => candidate !== key);
	}
	/** Accepted normalized spellings for a sentence reading; index 0 keeps the ー form. */
	function sentenceAcceptedKeys(reading) {
		const key = sentenceTypingKey(reading);
		if (!key) return [];
		return [key, ...expandLongVowels(key)];
	}
	/** Japanese kana (with punctuation) — a plain reading field that looks like this is usable as a reading. */
	function isKanaSentence(text) {
		const normalized = normalizeSentenceAnswer(text);
		return /[\u3041-\u3096]/.test(normalized) && KANA_SENTENCE.test(normalized);
	}
	/** Merge adjacent reading-free segments with the same target flag. */
	function mergeSegments(segments) {
		const merged = [];
		for (const segment of segments) {
			if (!segment.text) continue;
			const last = merged[merged.length - 1];
			if (last && !last.reading && !segment.reading && Boolean(last.target) === Boolean(segment.target)) {
				last.text += segment.text;
				continue;
			}
			merged.push({ ...segment });
		}
		return merged;
	}
	/** Parse Yomitan-style bracket furigana inside a plain text run: 成績[せいせき], 布団干し[ふとんほし]. */
	function parseBracketRuns(text, target) {
		const segments = [];
		let cursor = 0;
		let found = false;
		const regex = /\[([^\]]+)\]/g;
		let match;
		while (match = regex.exec(text)) {
			const before = text.slice(cursor, match.index);
			const bracketBase = before.match(BRACKET_BASE_END);
			const readingRaw = foldKana(match[1]);
			if (!bracketBase || !readingRaw || !isKanaSentence(readingRaw) || !KANJI_RUN.test(bracketBase[1])) continue;
			const base = bracketBase[1];
			const plainBefore = before.slice(0, before.length - base.length);
			if (plainBefore) segments.push({
				text: plainBefore,
				...target ? { target: true } : {}
			});
			segments.push({
				text: base,
				reading: readingRaw !== base ? readingRaw : void 0,
				...target ? { target: true } : {}
			});
			found = true;
			cursor = regex.lastIndex;
		}
		if (cursor === 0) return {
			segments: [],
			found: false
		};
		const tail = text.slice(cursor);
		if (tail) segments.push({
			text: tail,
			...target ? { target: true } : {}
		});
		return {
			segments,
			found
		};
	}
	/**
	* Parse an Anki sentence field into display segments, keeping ruby readings,
	* Yomitan bracket furigana, and bold target words.
	*/
	function parseFurigana(raw) {
		const source = String(raw ?? "").replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/\[sound:[^\]]*\]/gi, "");
		const segments = [];
		let hasInlineReading = false;
		const inRuby = {
			active: false,
			base: "",
			reading: "",
			inRt: false,
			inRp: false,
			target: false
		};
		let targetDepth = 0;
		const tokenPattern = /<[^>]+>|[^<]+/g;
		let match;
		const pushPlain = (rawText, target) => {
			const text = decodeEntities(rawText).replace(/\s+/g, " ");
			if (!text) return;
			const bracket = parseBracketRuns(text, target);
			if (bracket.found) {
				hasInlineReading = true;
				segments.push(...bracket.segments);
			} else segments.push({
				text,
				...target ? { target: true } : {}
			});
		};
		while (match = tokenPattern.exec(source)) {
			const token = match[0];
			if (token.startsWith("<")) {
				const tagMatch = token.match(/^<\s*(\/?)\s*([a-zA-Z][\w:-]*)/);
				if (!tagMatch) continue;
				const closing = tagMatch[1] === "/";
				const name = tagMatch[2].toLowerCase();
				if (name === "ruby") {
					if (!closing) {
						inRuby.active = true;
						inRuby.base = "";
						inRuby.reading = "";
						inRuby.inRt = false;
						inRuby.inRp = false;
						inRuby.target = targetDepth > 0;
					} else if (inRuby.active) {
						const base = inRuby.base.trim();
						const reading = foldKana(inRuby.reading);
						if (base) {
							if (reading && reading !== base) {
								hasInlineReading = true;
								segments.push({
									text: base,
									reading,
									...inRuby.target ? { target: true } : {}
								});
							} else segments.push({
								text: base,
								...inRuby.target ? { target: true } : {}
							});
						}
						inRuby.active = false;
					}
					continue;
				}
				if (inRuby.active) {
					if (name === "rt") inRuby.inRt = !closing;
					if (name === "rp") inRuby.inRp = !closing;
					continue;
				}
				if (name === "b" || name === "strong") targetDepth = Math.max(0, targetDepth + (closing ? -1 : 1));
				else if (name === "br") segments.push({
					text: " ",
					...targetDepth > 0 ? { target: true } : {}
				});
				continue;
			}
			if (inRuby.active) {
				if (inRuby.inRp) continue;
				if (inRuby.inRt) inRuby.reading += decodeEntities(token);
				else inRuby.base += decodeEntities(token);
				continue;
			}
			pushPlain(token, targetDepth > 0);
		}
		let cleaned = mergeSegments(segments).map((segment) => segment.reading ? segment : {
			...segment,
			text: segment.text.replace(/\s+/g, " ")
		}).filter((segment) => segment.text.length > 0);
		if (cleaned.length > 0) {
			cleaned[0] = {
				...cleaned[0],
				text: cleaned[0].text.trimStart()
			};
			const last = cleaned[cleaned.length - 1];
			cleaned[cleaned.length - 1] = {
				...last,
				text: last.text.trimEnd()
			};
			cleaned = cleaned.filter((segment) => segment.text.length > 0);
		}
		return {
			text: cleaned.map((segment) => segment.text).join(""),
			segments: cleaned,
			hasInlineReading
		};
	}
	/**
	* Full sentence reading from inline furigana, or null when any kanji lacks a reading.
	* A kana-only sentence reads as itself.
	*/
	function completeReadingFromSegments(segments) {
		if (segments.length === 0) return null;
		let reading = "";
		for (const segment of segments) if (segment.reading) reading += segment.reading;
		else if (hasKanji(segment.text)) return null;
		else reading += segment.text;
		const normalized = foldKana(reading);
		if (!normalized) return null;
		if (hasKanji(normalized)) return null;
		return normalized;
	}
	/** Flag occurrences of the target word in a segment list, splitting plain segments at boundaries. */
	function markTarget(segments, target) {
		const needle = target?.trim();
		if (!needle) return segments;
		if (segments.some((segment) => segment.target)) return segments;
		const chars = [];
		const spanOf = [];
		for (const segment of segments) {
			const segmentChars = Array.from(segment.text);
			const start = chars.length;
			chars.push(...segmentChars);
			spanOf.push({
				start,
				end: chars.length
			});
		}
		const needleChars = Array.from(needle);
		const ranges = [];
		for (let from = 0; from <= chars.length - needleChars.length; from += 1) {
			let matched = true;
			for (let offset = 0; offset < needleChars.length; offset += 1) if (chars[from + offset] !== needleChars[offset]) {
				matched = false;
				break;
			}
			if (matched) {
				ranges.push({
					start: from,
					end: from + needleChars.length
				});
				from += needleChars.length - 1;
			}
		}
		if (ranges.length === 0) return segments;
		const overlaps = (start, end) => ranges.some((range) => start < range.end && end > range.start);
		const inside = (start, end) => ranges.some((range) => start >= range.start && end <= range.end);
		const result = [];
		segments.forEach((segment, index) => {
			const { start, end } = spanOf[index];
			if (!overlaps(start, end)) {
				result.push(segment);
				return;
			}
			if (inside(start, end) || segment.reading) {
				result.push({
					...segment,
					target: inside(start, end)
				});
				return;
			}
			const segmentChars = Array.from(segment.text);
			let pieceStart = 0;
			let pieceTarget = overlaps(start, start + 1);
			for (let offset = 1; offset <= segmentChars.length; offset += 1) {
				const nextTarget = offset < segmentChars.length ? overlaps(start + offset, start + offset + 1) : !pieceTarget;
				if (offset === segmentChars.length || nextTarget !== pieceTarget) {
					const piece = segmentChars.slice(pieceStart, offset).join("");
					if (piece) result.push({
						text: piece,
						...pieceTarget ? { target: true } : {}
					});
					pieceStart = offset;
					pieceTarget = nextTarget;
				}
			}
		});
		return mergeSegments(result);
	}
	function buildSentenceData(segments, reading) {
		return {
			text: segments.map((segment) => segment.text).join(""),
			reading,
			segments
		};
	}
	let kuroshiroPromise = null;
	async function getKuroshiro() {
		if (kuroshiroPromise) return kuroshiroPromise;
		kuroshiroPromise = (async () => {
			try {
				const scope = globalThis;
				const KuroshiroCtor = scope.Kuroshiro;
				const AnalyzerCtor = scope.KuromojiAnalyzer;
				if (typeof KuroshiroCtor !== "function" || typeof AnalyzerCtor !== "function") return null;
				const instance = new KuroshiroCtor();
				await instance.init(new AnalyzerCtor({ dictPath: "/kuromoji-dict/raw/" }));
				return instance;
			} catch (error) {
				console.error("Could not initialize automatic furigana", error);
				return null;
			}
		})();
		return kuroshiroPromise;
	}
	/** Derive furigana segments for a sentence with Kuroshiro. Returns null when the analyzer is unavailable. */
	async function deriveSentenceFurigana(text) {
		const kuroshiro = await getKuroshiro();
		if (!kuroshiro) return null;
		try {
			const parsed = parseFurigana(await kuroshiro.convert(text, {
				mode: "furigana",
				to: "hiragana"
			}));
			if (parsed.segments.length === 0) return null;
			return completeReadingFromSegments(parsed.segments) ? parsed.segments : null;
		} catch (error) {
			console.error("Could not derive automatic furigana", error);
			return null;
		}
	}
	/**
	* Ensure a sentence card has a usable reading (and matching target highlight).
	* Inline/mapped furigana is kept; otherwise Kuroshiro derives it. Returns null when
	* no reading can be produced, so the card is skipped.
	*/
	async function enrichSentenceCard(card) {
		if (card.kind !== "sentence" || !card.sentence) return card;
		const { text } = card.sentence;
		let segments = card.sentence.segments;
		let reading = completeReadingFromSegments(segments);
		if (!reading) {
			const derived = await deriveSentenceFurigana(text);
			if (!derived) return null;
			segments = markTarget(derived, card.target ?? card.prompt);
			reading = completeReadingFromSegments(segments);
		}
		if (!reading) return null;
		const accepted = sentenceAcceptedKeys(reading);
		if (accepted.length === 0) return null;
		segments = markTarget(segments, card.target);
		return {
			...card,
			accepted,
			sentence: buildSentenceData(segments, reading)
		};
	}
	// _fork-build/src/lib/mapping.ts
	const WORD_CANDIDATES = [
		"Expression",
		"Word",
		"Kanji",
		"Vocabulary-Kanji",
		"Japanese",
		"Front",
		"Prompt",
		"Term",
		"文型"
	];
	const EXPLICIT_READING_NAMES = /* @__PURE__ */ new Set([
		"expressionreading",
		"reading",
		"kana",
		"furigana",
		"expressionfurigana",
		"pronunciation",
		"vocabularykana",
		"yomi",
		"よみ",
		"読み"
	]);
	const MEANING_CANDIDATES = [
		"MainDefinition",
		"Meaning",
		"Definition",
		"English",
		"Glossary",
		"Vocabulary-English",
		"Back",
		"Explanation",
		"意味"
	];
	const READING_HINT = /reading|furigana|kana|pronunciation|romaji|yomi|hiragana|katakana|読み|よみ/;
	const SENTENCE_HINT = /sentence|example|例文/;
	const NON_TEXT_HINT = /audio|sound|picture|image|frequency|freq|pitch|id$|sort|tag|css/;
	function normalizeName(name) {
		return name.toLowerCase().replace(/[\s_\-()]/g, "");
	}
	function fieldNamesFromCards(cards) {
		const ordered = [];
		const seen = /* @__PURE__ */ new Set();
		for (const card of cards) for (const [name, field] of Object.entries(card.fields)) {
			if (seen.has(name)) continue;
			seen.add(name);
			ordered.push({
				name,
				order: field.order ?? ordered.length
			});
		}
		return ordered.sort((a, b) => a.order - b.order).map((entry) => entry.name);
	}
	function rawValue(card, fieldName) {
		return fieldName ? card.fields[fieldName]?.value ?? "" : "";
	}
	function chooseByHint(cards, fieldNames, candidates) {
		for (const candidate of candidates) {
			const match = fieldNames.find((name) => normalizeName(name) === normalizeName(candidate));
			if (!match) continue;
			const filled = cards.filter((card) => stripHtml(rawValue(card, match)).length > 0).length;
			if (cards.length === 0 || filled / cards.length >= .5) return match;
		}
		return "";
	}
	/** Guess field roles for one note type from a sample of its cards. */
	function inferMapping(cards, givenFields) {
		const sample = cards.slice(0, 40);
		const fields = givenFields?.length ? givenFields : fieldNamesFromCards(sample);
		let expression = chooseByHint(sample, fields, WORD_CANDIDATES);
		if (!expression) expression = fields.find((name) => sample.some((card) => stripHtml(rawValue(card, name)).length > 0) && !NON_TEXT_HINT.test(normalizeName(name))) ?? fields[0] ?? "";
		const expressionNorm = expression ? normalizeName(expression) : "";
		const exprValues = new Map(sample.map((card) => [card.cardId, stripHtml(rawValue(card, expression)).replace(/\s+/g, " ").trim()]));
		let reading = "";
		let bestReadingScore = -1e400;
		for (const name of fields) {
			if (name === expression) continue;
			const normalized = normalizeName(name);
			if (NON_TEXT_HINT.test(normalized)) continue;
			let parsed = 0;
			let informative = 0;
			let bracketed = 0;
			let nonEmpty = 0;
			for (const card of sample) {
				const raw = rawValue(card, name);
				if (!raw.trim()) continue;
				nonEmpty += 1;
				if (/\[[^\]]+\]/.test(raw)) bracketed += 1;
				const readings = extractReadings(raw);
				if (readings.length === 0) continue;
				parsed += 1;
				const prompt = exprValues.get(card.cardId) ?? "";
				if (prompt && readings.some((readingValue) => readingValue !== prompt)) informative += 1;
			}
			if (sample.length === 0) continue;
			const parseRate = parsed / sample.length;
			if (parseRate < .5) continue;
			const readingLikeName = EXPLICIT_READING_NAMES.has(normalized) || READING_HINT.test(normalized);
			const furiganaLike = bracketed >= Math.max(1, Math.ceil(sample.length * .5));
			if (!readingLikeName && !furiganaLike) continue;
			let score = parseRate * 50;
			score += informative / sample.length * 15;
			if (EXPLICIT_READING_NAMES.has(normalized)) score += 60;
			else if (READING_HINT.test(normalized)) score += 35;
			if (SENTENCE_HINT.test(normalized)) score -= 80;
			if (normalized === expressionNorm) score -= 200;
			if (bracketed > 0) score += 8;
			if (nonEmpty > 0 && parsed / nonEmpty >= .8) score += 10;
			if (informative === 0) score -= 15;
			if (score > bestReadingScore) {
				bestReadingScore = score;
				reading = name;
			}
		}
		let meaning = chooseByHint(sample, fields, MEANING_CANDIDATES);
		if (!meaning) meaning = fields.find((name) => name !== expression && name !== reading && !READING_HINT.test(normalizeName(name)) && sample.some((card) => stripHtml(rawValue(card, name)).length > 2)) ?? "";
		const mapping = {
			expression,
			reading,
			meaning
		};
		const sentence = inferSentenceMapping(sample, fields);
		if (sentence.sentence) mapping.sentence = sentence.sentence;
		if (sentence.sentenceReading) mapping.sentenceReading = sentence.sentenceReading;
		if (sentence.sentenceMeaning) mapping.sentenceMeaning = sentence.sentenceMeaning;
		if (sentence.sentenceTarget) mapping.sentenceTarget = sentence.sentenceTarget;
		return mapping;
	}
	const SENTENCE_CANDIDATES = [
		"Sentence",
		"SentenceJapanese",
		"Japanese",
		"SentenceText",
		"ExampleSentence",
		"Example",
		"例文"
	];
	const SENTENCE_READING_CANDIDATES = [
		"SentenceFurigana",
		"SentenceReading",
		"SentenceKana",
		"ExampleFurigana",
		"ExampleReading",
		"例文ふりがな"
	];
	const SENTENCE_MEANING_CANDIDATES = [
		"SentenceMeaning",
		"SentenceTranslation",
		"SentenceEnglish",
		"Translation",
		"English",
		"ExampleMeaning",
		"例文訳",
		"和訳"
	];
	const SENTENCE_TARGET_CANDIDATES = [
		"Grammar Point",
		"TargetWord",
		"Target",
		"Word",
		"KeyWord",
		"Expression",
		"Vocabulary",
		"Term",
		"文型"
	];
	const JAPANESE_CHAR = /[\u3041-\u3096\u30A1-\u30FA\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
	function fieldFilledRatio(cards, fieldName) {
		if (cards.length === 0) return 0;
		return cards.filter((card) => stripHtml(rawValue(card, fieldName)).trim().length > 0).length / cards.length;
	}
	/**
	* Guess sentence-mode fields: the sentence itself, an optional furigana/reading
	* field, a translation, and the target word to highlight inside the sentence.
	*/
	function inferSentenceMapping(cards, givenFields) {
		const sample = cards.slice(0, 40);
		const fields = givenFields?.length ? givenFields : fieldNamesFromCards(sample);
		const pick = (candidates, requireJapanese = false) => {
			for (const candidate of candidates) {
				const match = fields.find((name) => normalizeName(name) === normalizeName(candidate));
				if (!match || fieldFilledRatio(sample, match) < .5) continue;
				if (requireJapanese) {
					if (!sample.some((card) => JAPANESE_CHAR.test(stripHtml(rawValue(card, match))))) continue;
				}
				return match;
			}
			return "";
		};
		const sentence = pick(SENTENCE_CANDIDATES, true);
		const sentenceReading = pick(SENTENCE_READING_CANDIDATES, true);
		const sentenceMeaning = pick(SENTENCE_MEANING_CANDIDATES);
		let sentenceTarget = "";
		if (sentence) {
			const sentenceValues = sample.map((card) => stripHtml(rawValue(card, sentence)).trim()).filter(Boolean);
			const avgSentence = sentenceValues.length > 0 ? sentenceValues.reduce((total, value) => total + Array.from(value).length, 0) / sentenceValues.length : 0;
			for (const candidate of SENTENCE_TARGET_CANDIDATES) {
				const match = fields.find((name) => normalizeName(name) === normalizeName(candidate));
				if (!match || match === sentence || fieldFilledRatio(sample, match) < .5) continue;
				const values = sample.map((card) => stripHtml(rawValue(card, match)).trim()).filter(Boolean);
				if (values.length === 0) continue;
				const avgTarget = values.reduce((total, value) => total + Array.from(value).length, 0) / values.length;
				if (avgSentence > 0 && avgTarget > avgSentence * .6) continue;
				if (!JAPANESE_CHAR.test(values.join(""))) continue;
				sentenceTarget = match;
				break;
			}
		}
		return {
			sentence,
			sentenceReading,
			sentenceMeaning,
			sentenceTarget
		};
	}
	function mappingKey(deckName, modelName) {
		return `${deckName}\u241F${modelName}`;
	}
	/** A saved mapping is only usable if every chosen field still exists on that note type. */
	function validateSavedMapping(mapping, fields) {
		if (!mapping) return void 0;
		const has = (name) => fields.includes(name);
		if (!has(mapping.expression) || !has(mapping.reading)) return void 0;
		if (mapping.meaning && !has(mapping.meaning)) return void 0;
		for (const optional of [
			mapping.sentence,
			mapping.sentenceReading,
			mapping.sentenceMeaning,
			mapping.sentenceTarget
		]) if (optional && !has(optional)) return void 0;
		return mapping;
	}
	const WORD_AUDIO_HINT = /audio|sound|voice|expression|word|term|vocab|pronunciation|reading/i;
	const NOT_WORD_AUDIO_HINT = /sentence|example|例文/i;
	/** Word audio from `[sound:…]` tags, preferring dedicated word/expression audio fields. */
	function extractAudioFiles(card) {
		const preferred = [];
		const other = [];
		for (const [name, field] of Object.entries(card.fields)) {
			const raw = field?.value ?? "";
			if (!raw || NOT_WORD_AUDIO_HINT.test(name)) continue;
			const files = [...raw.matchAll(/\[sound:([^\]]+)\]/gi)].map((match) => match[1].trim()).filter(Boolean);
			if (files.length === 0) continue;
			(WORD_AUDIO_HINT.test(name) ? preferred : other).push(...files);
		}
		return [.../* @__PURE__ */ new Set([...preferred, ...other])];
	}
	function cardToStudyCard(card, mapping) {
		if (!mapping.expression || !mapping.reading) return null;
		const prompt = stripHtml(rawValue(card, mapping.expression)).replace(/\s+/g, " ").trim();
		if (!prompt || !hasKanji(prompt)) return null;
		const accepted = extractReadings(rawValue(card, mapping.reading));
		if (accepted.length === 0) return null;
		const promptLength = Array.from(prompt.replace(/\s+/g, "")).length;
		const plausible = accepted.filter((reading) => reading.length >= promptLength * .6);
		if (plausible.length === 0) return null;
		const meaning = mapping.meaning ? meaningPreview(rawValue(card, mapping.meaning)) : "";
		return {
			cardId: card.cardId,
			noteId: card.noteId,
			deckName: card.deckName,
			modelName: card.modelName,
			prompt,
			accepted: plausible,
			meaning,
			audio: extractAudioFiles(card)
		};
	}
	const SENTENCE_AUDIO_HINT = /sentence|example|tts|awesome/i;
	/** Sentence audio from `[sound:…]` tags, preferring sentence/example audio fields. */
	function extractSentenceAudioFiles(card) {
		const preferred = [];
		const other = [];
		for (const [name, field] of Object.entries(card.fields)) {
			const raw = field?.value ?? "";
			if (!raw) continue;
			const files = [...raw.matchAll(/\[sound:([^\]]+)\]/gi)].map((match) => match[1].trim()).filter(Boolean);
			if (files.length === 0) continue;
			(SENTENCE_AUDIO_HINT.test(name) ? preferred : other).push(...files);
		}
		return [.../* @__PURE__ */ new Set([...preferred, ...other])];
	}
	/**
	* Build a sentence study card from a note. Inline ruby/bracket furigana or a
	* mapped kana reading is used immediately; cards without one carry an empty
	* reading and are completed later by enrichSentenceCard (Kuroshiro).
	*/
	function cardToSentenceStudyCard(card, mapping) {
		if (!mapping.sentence) return null;
		const rawSentence = rawValue(card, mapping.sentence);
		if (!rawSentence.trim()) return null;
		const parsed = parseFurigana(rawSentence);
		if (!parsed.text.trim() || !JAPANESE_CHAR.test(parsed.text)) return null;
		let segments = parsed.segments;
		let reading = completeReadingFromSegments(segments) ?? "";
		if (!reading && mapping.sentenceReading) {
			const rawReadingField = rawValue(card, mapping.sentenceReading);
			const parsedReading = parseFurigana(rawReadingField);
			if (parsedReading.hasInlineReading) {
				const full = completeReadingFromSegments(parsedReading.segments);
				if (full) {
					reading = full;
					if (parsedReading.text === parsed.text) segments = parsedReading.segments;
				}
			} else {
				const plain = stripHtml(rawReadingField).trim();
				if (plain && isKanaSentence(plain)) reading = normalizeAnswer(plain);
			}
		}
		let target = "";
		if (mapping.sentenceTarget) target = stripHtml(rawValue(card, mapping.sentenceTarget)).replace(/\s+/g, " ").trim();
		else if (mapping.expression && mapping.expression !== mapping.sentence) target = stripHtml(rawValue(card, mapping.expression)).replace(/\s+/g, " ").trim();
		if (target) segments = markTarget(segments, target);
		const sentenceMeaning = mapping.sentenceMeaning ? meaningPreview(rawValue(card, mapping.sentenceMeaning)) : "";
		const wordMeaning = mapping.meaning ? meaningPreview(rawValue(card, mapping.meaning)) : "";
		const meaning = sentenceMeaning || wordMeaning;
		const key = reading ? sentenceTypingKey(reading) : "";
		return {
			kind: "sentence",
			cardId: card.cardId,
			noteId: card.noteId,
			deckName: card.deckName,
			modelName: card.modelName,
			prompt: parsed.text.replace(/\s+/g, " ").trim(),
			accepted: key ? [key] : [],
			meaning,
			audio: extractSentenceAudioFiles(card),
			sentence: buildSentenceData(segments, reading),
			target: target || void 0
		};
	}
	// _fork-build/src/lib/grade.ts
	function localDateKey(timestamp) {
		const date = new Date(timestamp);
		return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
	}
	function blankStat(card, now) {
		return {
			cardId: card.cardId,
			deckName: card.deckName,
			prompt: card.prompt,
			reading: card.accepted[0] ?? "",
			meaning: card.meaning,
			attempts: 0,
			misses: 0,
			typoCount: 0,
			totalMs: 0,
			currentCleanStreak: 0,
			lastCleanDates: [],
			audio: [...card.audio ?? []],
			kind: card.kind ?? "word",
			lastResult: null,
			lastAttemptAt: null,
			lastMissAt: null,
			updatedAt: now
		};
	}
	/**
	* Fold one attempt result into a card's local history.
	* A miss adds its weight to the cumulative miss count and resets the clean streak;
	* a correct clear builds the streak. Cumulative misses never go down.
	*/
	function applyAttempt(existing, card, input) {
		const base = existing ? { ...existing } : blankStat(card, input.now);
		const next = {
			...base,
			cardId: card.cardId,
			deckName: card.deckName,
			prompt: card.prompt,
			reading: card.accepted[0] ?? "",
			meaning: card.meaning,
			audio: card.audio?.length ? [...card.audio] : [...base.audio ?? []],
			kind: card.kind ?? "word",
			updatedAt: input.now
		};
		if (input.firstTry === "typo") {
			next.typoCount = base.typoCount + 1;
			return next;
		}
		next.attempts = base.attempts + 1;
		next.totalMs = base.totalMs + Math.max(0, Math.round(input.elapsedMs));
		next.lastAttemptAt = input.now;
		if (input.firstTry === "correct") {
			next.currentCleanStreak = base.currentCleanStreak + 1;
			const date = localDateKey(input.now);
			next.lastCleanDates = [...base.lastCleanDates.filter((entry) => entry !== date), date].slice(-6);
			next.lastResult = "pass";
		} else {
			const weight = Math.max(1, Math.round(input.missWeight ?? 1));
			next.misses = base.misses + weight;
			next.currentCleanStreak = 0;
			next.lastCleanDates = [];
			next.lastMissAt = input.now;
			next.lastResult = "fail";
		}
		return next;
	}
	/** Word vs sentence, falling back to punctuation/length for rows saved before `kind` existed. */
	function statKind(stat) {
		if (stat.kind === "sentence" || stat.kind === "word") return stat.kind;
		return /[。！？!?]/.test(stat.prompt) || stat.reading.length > 10 ? "sentence" : "word";
	}
	/** Steady = three clean clears in a row, spread across at least two days. */
	function isSteady(stat) {
		return stat.currentCleanStreak >= 3 && new Set(stat.lastCleanDates).size >= 2;
	}
	function isWeak(stat) {
		return stat.misses > 0 && stat.attempts > 0 && !isSteady(stat);
	}
	/** Higher means more deserving of attention. Only meaningful for cards with misses. */
	function weaknessScore(stat, now) {
		const missRate = stat.attempts > 0 ? stat.misses / stat.attempts : 0;
		const daysSinceMiss = stat.lastMissAt === null ? 999 : Math.max(0, (now - stat.lastMissAt) / 864e5);
		const recentBoost = daysSinceMiss <= 14 ? 20 * (1 - daysSinceMiss / 14) : 0;
		return Math.max(.01, missRate * 80 + Math.min(stat.misses, 5) * 4 + recentBoost - stat.currentCleanStreak * 9);
	}
	/** Cumulative misses at or above the threshold put a card in the Mistake Book. */
	function isMistake(stat, threshold) {
		return stat.misses >= Math.max(1, Math.round(threshold));
	}
	/**
	* How many misses one wrong key adds:
	* Normal +1, Expert adds the whole current threshold (one wrong key = instant Mistake Book).
	*/
	function missWeightFor(difficulty, threshold) {
		if (difficulty === "expert") return Math.max(1, Math.round(threshold));
		return 1;
	}
	// _fork-build/src/lib/session.ts
	/** The fork has no Jisho proxy; cards without a meaning stay with an empty meaning. */
	function fillMissingMeanings(cards) {
		return cards;
	}
	function throwIfAborted(signal) {
		if (!signal?.aborted) return;
		const error = /* @__PURE__ */ new Error("Session build cancelled");
		error.name = "AbortError";
		throw error;
	}
	function shuffle(items, rng = Math.random) {
		const copy = [...items];
		for (let i = copy.length - 1; i > 0; i -= 1) {
			const j = Math.floor(rng() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	}
	/** Deterministic, evenly spread sample used for field-mapping previews. */
	function pickEvenly(items, max) {
		if (items.length === 0 || max <= 0) return [];
		if (items.length <= max) return [...items];
		if (max === 1) return [items[0]];
		const indices = /* @__PURE__ */ new Set();
		for (let i = 0; i < max; i += 1) indices.add(Math.round(i * (items.length - 1) / (max - 1)));
		return [...indices].sort((a, b) => a - b).map((index) => items[index]);
	}
	/**
	* Reorder the chosen pool for a session.
	* weak-first puts local mistakes at the front; everything else is shuffled behind them.
	*/
	function orderCandidates(cardIds, order, stats, now, rng = Math.random) {
		if (order === "deck-order") return [...cardIds];
		if (order === "shuffle") return shuffle(cardIds, rng);
		const byId = new Map(stats.map((stat) => [stat.cardId, stat]));
		const weak = [];
		const rest = [];
		for (const id of cardIds) {
			const stat = byId.get(id);
			if (stat && stat.misses > 0 && isWeak(stat) && !isSteady(stat)) weak.push({
				id,
				score: weaknessScore(stat, now),
				lastMissAt: stat.lastMissAt ?? 0
			});
			else rest.push(id);
		}
		weak.sort((a, b) => b.score - a.score || b.lastMissAt - a.lastMissAt || a.id - b.id);
		return [...weak.map((entry) => entry.id), ...shuffle(rest, rng)];
	}
	/**
	* Keep only card IDs the chosen backend can look up. AnkiConnect rejects non-positive IDs,
	* which show up when demo-deck rows are still sitting in the mistake book after switching back to Anki.
	*/
	function filterDrillCardsForBackend(backend, cards) {
		if (backend !== "anki") return [...cards];
		return cards.filter((card) => Number.isSafeInteger(card.cardId) && card.cardId > 0);
	}
	async function buildCardFromInfo(info, sample, config, resolvedMappings, seenNotes) {
		if (seenNotes.has(info.noteId)) return null;
		seenNotes.add(info.noteId);
		const sentenceMode = config.cardType === "sentence";
		const key = mappingKey(info.deckName || config.deckName, info.modelName);
		let mapping = resolvedMappings.get(key) ?? config.mappings[key];
		if (!mapping) {
			const modelSample = sample.filter((entry) => entry.modelName === info.modelName);
			mapping = inferMapping(modelSample.length > 0 ? modelSample : sample);
			resolvedMappings.set(key, mapping);
		} else if (sentenceMode && !mapping.sentence) {
			const modelSample = sample.filter((entry) => entry.modelName === info.modelName);
			mapping = {
				...mapping,
				...inferSentenceMapping(modelSample.length > 0 ? modelSample : sample)
			};
			resolvedMappings.set(key, mapping);
		}
		if (sentenceMode) {
			const built = cardToSentenceStudyCard(info, mapping);
			if (!built) return null;
			return enrichSentenceCard(built);
		}
		return cardToStudyCard(info, mapping);
	}
	/**
	* Build one test's cards. Only local stats are read here; callers pass them in,
	* which keeps this unit testable and keeps deck pools honest (no outside cards pulled in).
	* `config.count <= 0` loads the whole selected pool (Max).
	* When `config.drillCardIds` is set, those exact cards are built for the Mistake Book.
	*/
	async function buildSessionCards(source, config, stats, now = Date.now(), rng = Math.random, options = {}) {
		const { onProgress, signal } = options;
		const profileId = options.profileId ?? "guest";
		const startCacheEpoch = cacheEpoch();
		const startStatsEpoch = statsEpoch();
		const startMappingsEpoch = mappingsEpoch();
		const resolvedMappings = /* @__PURE__ */ new Map();
		throwIfAborted(signal);
		if (config.drillCardIds) {
			const ids = [...new Set(config.drillCardIds)];
			const total = ids.length;
			onProgress?.(0, 0, total);
			if (total === 0) return [];
			const byId = /* @__PURE__ */ new Map();
			const allInfos = [];
			const seenNotes = /* @__PURE__ */ new Set();
			const drilled = [];
			for (let start = 0; start < total; start += 100) {
				throwIfAborted(signal);
				const chunk = ids.slice(start, start + 100);
				const infos = await source.cardsInfo(chunk);
				throwIfAborted(signal);
				allInfos.push(...infos);
				for (const info of allInfos) byId.set(info.cardId, info);
				for (const id of chunk) {
					const info = byId.get(id);
					if (!info) continue;
					const drillKind = config.drillCardKinds?.[id] ?? config.cardType;
					const card = await buildCardFromInfo(info, allInfos, drillKind === config.cardType ? config : {
						...config,
						cardType: drillKind
					}, resolvedMappings, seenNotes);
					if (card) drilled.push(card);
				}
				onProgress?.(drilled.length, Math.min(start + chunk.length, total), total);
			}
			return fillMissingMeanings(drilled);
		}
		const pool = await source.listCards(config.deckName, config.source);
		throwIfAborted(signal);
		if (pool.length === 0) {
			onProgress?.(0, 0, 0);
			return [];
		}
		const selectKey = selectionCacheKey({
			profileId,
			backend: config.backend,
			deckName: config.deckName,
			source: config.source,
			cardType: config.cardType,
			count: config.count,
			order: config.order,
			statsEpoch: startStatsEpoch,
			mappingsEpoch: startMappingsEpoch
		});
		const cachedSelection = config.order === "shuffle" ? null : await readCachedSelection(selectKey);
		throwIfAborted(signal);
		const poolIds = new Set(pool);
		const firstIds = [];
		const firstSeen = /* @__PURE__ */ new Set();
		if (cachedSelection) for (const value of cachedSelection) {
			const id = Number(value);
			if (!poolIds.has(id) || firstSeen.has(id)) continue;
			firstSeen.add(id);
			firstIds.push(id);
		}
		const remainingPool = pool.filter((id) => !firstSeen.has(id));
		const candidates = [...firstIds, ...orderCandidates(remainingPool, config.order, stats, now, rng)];
		const total = candidates.length;
		const isMax = config.count <= 0;
		const maxExamined = isMax ? total : Math.min(total, Math.max(config.count * 8, 80));
		onProgress?.(0, 0, total);
		const cards = [];
		const seenNotes = /* @__PURE__ */ new Set();
		let cursor = 0;
		while (isMax ? cursor < maxExamined : cards.length < config.count && cursor < maxExamined) {
			throwIfAborted(signal);
			const remaining = isMax ? maxExamined - cursor : config.count - cards.length;
			const reuseFirst = !isMax && cursor === 0 && firstIds.length > 0;
			const batchSize = isMax ? Math.min(240, maxExamined - cursor) : reuseFirst ? Math.min(60, maxExamined - cursor, remaining) : Math.min(60, maxExamined - cursor, Math.max(12, remaining * 3));
			const ids = candidates.slice(cursor, cursor + batchSize);
			cursor += ids.length;
			const infos = await source.cardsInfo(ids);
			throwIfAborted(signal);
			const byId = new Map(infos.map((info) => [info.cardId, info]));
			for (const id of ids) {
				if (!isMax && cards.length >= config.count) break;
				const info = byId.get(id);
				if (!info) continue;
				const card = await buildCardFromInfo(info, infos, config, resolvedMappings, seenNotes);
				if (card) cards.push(card);
			}
			onProgress?.(cards.length, cursor, total);
		}
		throwIfAborted(signal);
		if (cacheEpoch() === startCacheEpoch && statsEpoch() === startStatsEpoch && mappingsEpoch() === startMappingsEpoch) await writeCachedSelection(selectKey, cards.map((card) => card.cardId), startCacheEpoch);
		return fillMissingMeanings(cards);
	}
	// _fork-build/src/fork/smart.ts
	const wordObjCache = /* @__PURE__ */ new WeakMap();
	function normalizeRomaji(text) {
		return String(text || "").toLowerCase().replace(/['’]/g, "").trim();
	}
	/** Build (and cache) the TangoType-shaped word for a StudyCard. */
	function wordForCard(card) {
		const cached = wordObjCache.get(card);
		if (cached) return cached;
		const reading = card.accepted[0] ?? "";
		let romaji = "";
		try {
			romaji = normalizeRomaji(toRomaji(reading));
		} catch {
			romaji = "";
		}
		const word = {
			...card,
			kanji: card.prompt,
			reading,
			romaji,
			meaning: card.meaning
		};
		wordObjCache.set(card, word);
		return word;
	}
	function isKanji(ch) {
		return /[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch);
	}
	function isHiragana(ch) {
		return /[\u3040-\u309f]/.test(ch);
	}
	function isKatakana(ch) {
		return /[\u30a0-\u30ff]/.test(ch);
	}
	const SMALL_KANA = /[\u3083\u3085\u3087\u3041\u3043\u3045\u3047\u3049\u308e\u30e3\u30e5\u30e7\u30a1\u30a3\u30a5\u30a7\u30a9\u30ee]/;
	const SOKUON_KANA = /[\u3063\u30c3]/;
	/** Katakana → hiragana so either script matches the other. */
	function toHiraganaKey(ch) {
		return ch.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
	}
	function isKanaKey(ch) {
		return ch.length === 1 && (isHiragana(ch) || isKatakana(ch));
	}
	function displayTextFor(word) {
		if (!word || !word.kanji) return "";
		return word.kanji;
	}
	function isWrittenInKana(word) {
		const glyphs = [...word.kanji || ""];
		return glyphs.length > 0 && glyphs.every((g) => isHiragana(g) || isKatakana(g));
	}
	const kanaUnitCache = /* @__PURE__ */ new WeakMap();
	/** The romaji a word is typed as. The fork keeps the stored spelling unless an okurigana mode is set. */
	function typedRomajiFor(word) {
		if (!word || !word.romaji) return "";
		return word.romaji;
	}
	function kanaUnitsFor(word) {
		const required = typedRomajiFor(word);
		const cached = kanaUnitCache.get(word);
		if (cached && cached.romaji === required) return cached.units;
		let units = null;
		try {
			const glyphs = [...word.kanji];
			const chars = [...toHiraganaKey(glyphs.length && glyphs.every((g) => isHiragana(g) || isKatakana(g)) ? word.kanji : toKana(required))];
			const built = [];
			let i = 0;
			while (i < chars.length) {
				let unit = chars[i++];
				if (SOKUON_KANA.test(unit) && i < chars.length) unit += chars[i++];
				while (i < chars.length && SMALL_KANA.test(chars[i])) unit += chars[i++];
				built.push({
					kana: unit,
					romaji: normalizeRomaji(toRomaji(unit))
				});
			}
			if (built.length && built.map((u) => u.romaji).join("") === required) units = built;
		} catch (err) {
			console.error("Could not derive kana units:", err);
		}
		kanaUnitCache.set(word, {
			romaji: required,
			units
		});
		return units;
	}
	const ROMAJI_ALTERNATES = {
		shi: [{ letters: "si" }],
		sha: [{ letters: "sya" }],
		shu: [{ letters: "syu" }],
		sho: [{ letters: "syo" }],
		chi: [{ letters: "ti" }],
		tsu: [{ letters: "tu" }],
		cha: [{ letters: "tya" }],
		chu: [{ letters: "tyu" }],
		cho: [{ letters: "tyo" }],
		fu: [{ letters: "hu" }],
		ji: [{ letters: "zi" }, {
			letters: "di",
			onlyKana: /[ぢヂ]/
		}],
		ja: [{ letters: "zya" }, { letters: "jya" }],
		ju: [{ letters: "zyu" }, { letters: "jyu" }],
		jo: [{ letters: "zyo" }, { letters: "jyo" }],
		zu: [{
			letters: "du",
			onlyKana: /[づヅ]/
		}]
	};
	const LONGEST_ALTERNATE_KEY = Math.max(...Object.keys(ROMAJI_ALTERNATES).map((key) => key.length));
	function kanaUnitsByRomajiStart(word) {
		const units = kanaUnitsFor(word);
		if (!units) return null;
		const byStart = /* @__PURE__ */ new Map();
		let at = 0;
		units.forEach((unit) => {
			byStart.set(at, unit);
			at += unit.romaji.length;
		});
		return byStart;
	}
	let kanjiYomi = null;
	let kanjiYomiPending = null;
	function loadKanjiYomi() {
		if (kanjiYomi) return Promise.resolve(kanjiYomi);
		if (kanjiYomiPending) return kanjiYomiPending;
		kanjiYomiPending = fetch("/kanji-yomi.json").then((res) => res.ok ? res.json() : {}).then((data) => {
			kanjiYomi = data || {};
			return kanjiYomi;
		}).catch(() => {
			kanjiYomi = {};
			return kanjiYomi;
		});
		return kanjiYomiPending;
	}
	function standaloneKanjiSpellings(word) {
		if (!kanjiYomi) return [];
		const shown = displayTextFor(word);
		if ([...shown].length !== 1 || !isKanji(shown)) return [];
		const readings = kanjiYomi[shown];
		if (!readings || !Array.isArray(readings)) return [];
		const spellings = /* @__PURE__ */ new Set();
		readings.forEach((kana) => {
			let letters = "";
			try {
				letters = normalizeRomaji(toRomaji(kana));
			} catch {
				letters = "";
			}
			if (letters && letters !== typedRomajiFor(word)) spellings.add(letters);
		});
		return [...spellings];
	}
	function findRomajiAlternate(word, cursor, pending, keyTyped) {
		const romaji = typedRomajiFor(word);
		const wholeWord = cursor === 0 || pending !== null ? standaloneKanjiSpellings(word) : [];
		if (wholeWord.length) {
			const attempt = (pending !== null ? pending : "") + keyTyped;
			let partialHere = null;
			for (const spelling of wholeWord) {
				if (spelling === attempt) return {
					start: 0,
					canonical: romaji,
					attempt,
					complete: true
				};
				if (!partialHere && spelling.startsWith(attempt)) partialHere = {
					start: 0,
					canonical: romaji,
					attempt,
					complete: false
				};
			}
			if (partialHere) return partialHere;
		}
		let unitsByStart;
		const kanaAt = (start) => {
			if (unitsByStart === void 0) unitsByStart = kanaUnitsByRomajiStart(word);
			const unit = unitsByStart && unitsByStart.get(start);
			return unit ? unit.kana : null;
		};
		const tries = pending !== null ? [{
			start: cursor,
			attempt: pending + keyTyped
		}] : Array.from({ length: LONGEST_ALTERNATE_KEY }, (_, back) => ({
			start: cursor - back,
			attempt: romaji.slice(cursor - back, cursor) + keyTyped
		})).filter((t) => t.start >= 0);
		let partial = null;
		for (const { start, attempt } of tries) for (const [canonical, alternates] of Object.entries(ROMAJI_ALTERNATES)) {
			if (!romaji.startsWith(canonical, start)) continue;
			for (const alternate of alternates) {
				if (alternate.onlyKana && isWrittenInKana(word)) {
					const kana = kanaAt(start);
					if (!kana || !alternate.onlyKana.test(kana)) continue;
				}
				if (alternate.letters === attempt) return {
					start,
					canonical,
					attempt,
					complete: true
				};
				if (!partial && alternate.letters.startsWith(attempt)) partial = {
					start,
					canonical,
					attempt,
					complete: false
				};
			}
		}
		return partial;
	}
	/**
	* TangoType's word-typing state machine, wrapped around one active word.
	* Accepts romaji (with alternates like si/ti/tu/hu/zi/du and standalone-kanji readings)
	* as well as kana keys, with the same Backspace rules as the original.
	*/
	var WordTypingSession = class {
		word;
		canonical;
		callbacks;
		keepMistakes;
		typedInput = [];
		wrongInput = [];
		kanaPartial = "";
		romajiAlt = "";
		done = false;
		constructor(word, callbacks = {}) {
			this.word = word;
			this.callbacks = callbacks;
			this.keepMistakes = Boolean(callbacks.keepMistakes);
			this.canonical = typedRomajiFor(word);
		}
		getState() {
			return {
				typed: [...this.typedInput, ...this.wrongInput],
				romaji: this.canonical,
				done: this.done,
				wrong: this.wrongInput.length
			};
		}
		getTypedDisplay() {
			return this.typedInput.join("") + this.wrongInput.join("");
		}
		/** Restore an accepted romaji prefix without firing callbacks or touching stats. */
		restoreTyped(prefix) {
			if (this.done) return;
			const canonical = [...this.canonical];
			const input = [...String(prefix || "").toLowerCase()];
			let count = 0;
			while (count < input.length && count < canonical.length && input[count] === canonical[count]) count += 1;
			if (count >= canonical.length && canonical.length > 0) count = canonical.length - 1;
			this.typedInput = canonical.slice(0, count);
			this.wrongInput = [];
			this.kanaPartial = "";
			this.romajiAlt = "";
		}
		handleKey(key) {
			if (this.done) return;
			this.callbacks.onKeySound?.();
			const currentWord = this.word;
			const currentRomaji = this.canonical;
			const keyChar = isKanaKey(key) ? toHiraganaKey(key) : key.toLowerCase();
			if (key === "Backspace") {
				if (this.wrongInput.length > 0) {
					this.wrongInput.pop();
					this.callbacks.onDisplayChange?.();
				} else if (this.kanaPartial) {
					this.kanaPartial = this.kanaPartial.slice(0, -1);
					this.callbacks.onDisplayChange?.();
				} else if (this.romajiAlt) {
					this.romajiAlt = this.romajiAlt.slice(0, -1);
					this.callbacks.onDisplayChange?.();
				} else if (this.typedInput.length > 0) {
					this.typedInput.pop();
					this.callbacks.onDisplayChange?.();
				}
				return;
			}
			if (key.length !== 1) return;
			this.callbacks.onUserActive?.();
			if (this.keepMistakes && this.wrongInput.length > 0) {
				const displayed = this.typedInput.join("") + this.wrongInput.join("") + keyChar;
				this.wrongInput.push(keyChar);
				this.callbacks.onMistake?.(displayed);
				this.callbacks.onDisplayChange?.();
				return;
			}
			const acceptKeypress = (letters) => {
				letters.forEach((ch) => this.typedInput.push(ch));
				if (this.typedInput.length === currentRomaji.length) {
					this.done = true;
					this.typedInput = [];
					this.wrongInput = [];
					this.kanaPartial = "";
					this.romajiAlt = "";
					this.callbacks.onComplete?.(currentRomaji);
				}
			};
			const registerMistake = () => {
				const displayed = this.typedInput.join("") + this.wrongInput.join("") + this.kanaPartial + this.romajiAlt + keyChar;
				if (this.keepMistakes) {
					this.wrongInput.push(keyChar);
					this.kanaPartial = "";
					this.romajiAlt = "";
					this.callbacks.onMistake?.(displayed);
					return;
				}
				this.typedInput = [];
				this.wrongInput = [];
				this.kanaPartial = "";
				this.romajiAlt = "";
				this.callbacks.onMistake?.(displayed);
			};
			if (isKanaKey(key)) {
				if (this.romajiAlt) {
					registerMistake();
					this.callbacks.onDisplayChange?.();
					return;
				}
				const units = kanaUnitsFor(currentWord);
				let unit = null;
				let unitStart = 0;
				for (const u of units || []) {
					if (this.typedInput.length < unitStart + u.romaji.length) {
						unit = u;
						break;
					}
					unitStart += u.romaji.length;
				}
				if (!unit || toHiraganaKey(key) !== unit.kana[this.kanaPartial.length]) registerMistake();
				else {
					this.kanaPartial += toHiraganaKey(key);
					if (this.kanaPartial.length === unit.kana.length) {
						this.kanaPartial = "";
						const upToUnitEnd = currentRomaji.slice(0, unitStart + unit.romaji.length);
						this.typedInput = [];
						acceptKeypress([...upToUnitEnd]);
					}
				}
				if (!this.done) this.callbacks.onDisplayChange?.();
				return;
			}
			const keyTyped = key.toLowerCase();
			const expectedChar = currentRomaji[this.typedInput.length];
			if (this.kanaPartial) registerMistake();
			else if (!this.romajiAlt && keyTyped === expectedChar) acceptKeypress([keyTyped]);
			else {
				const alt = findRomajiAlternate(currentWord, this.typedInput.length, this.romajiAlt || null, keyTyped);
				if (!alt) registerMistake();
				else if (alt.complete) {
					this.romajiAlt = "";
					this.typedInput = [...currentRomaji.slice(0, alt.start)];
					acceptKeypress([...currentRomaji.slice(alt.start, alt.start + alt.canonical.length)]);
				} else {
					this.romajiAlt = alt.attempt;
					this.typedInput = [...currentRomaji.slice(0, alt.start)];
				}
			}
			if (!this.done) this.callbacks.onDisplayChange?.();
		}
	};
	// _fork-build/src/fork/boardTiles.ts
	const NARROW_BREAKPOINT = 680;
	function isSentenceCard(card) {
		return card.kind === "sentence" && Boolean(card.sentence);
	}
	function sentenceSegmentsHTML(segments) {
		return segments.map((segment) => {
			const content = segment.reading && segment.reading !== segment.text ? `<ruby>${esc(segment.text)}<rt>${esc(segment.reading)}</rt></ruby>` : esc(segment.text);
			return segment.target ? `<mark class="kl-target">${content}</mark>` : content;
		}).join("");
	}
	function computeColumns(settings, hasSentenceCards) {
		const narrow = window.innerWidth <= NARROW_BREAKPOINT;
		const setting = settings.wordsPerRow;
		if (setting === "auto") {
			if (hasSentenceCards) return narrow ? 1 : 3;
			return narrow ? 3 : 6;
		}
		const requested = clamp(parseInt(setting, 10) || 6, 1, 10);
		if (hasSentenceCards) return narrow ? 1 : Math.min(requested, 3);
		return narrow ? Math.min(requested, 3) : requested;
	}
	function applyBoardAppearance(boardEl, settings, hasSentenceCards, romajiOn) {
		boardEl.classList.toggle("tt-no-input", settings.inputBoxHidden);
		boardEl.classList.toggle("tt-hide-romaji", !romajiOn);
		return {
			fontClass: settings.font,
			cols: computeColumns(settings, hasSentenceCards)
		};
	}
	function createBoardElement(cardCount) {
		const boardEl = document.createElement("div");
		boardEl.className = "tt-board";
		boardEl.innerHTML = `
    <div class="tt-grid" id="tt-grid"></div>
    <div class="tt-input-wrap">
      <div class="tt-input-box" id="tt-input-box">
        <span class="tt-input-placeholder">Type active word…</span>
        <span class="tt-input-text" id="tt-input-text"></span>
        <span class="tt-caret" aria-hidden="true"></span>
      </div>
    </div>
    <input class="tt-mobile-input" id="tt-mobile-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" tabindex="-1" aria-label="Type the active word" />
    <div class="tt-footer" aria-live="off">
      <span class="tt-foot"><span class="tt-foot-label">Words typed</span> <span class="tt-foot-num" id="tt-words-typed">0</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot"><span class="tt-foot-label">Loaded</span> <span class="tt-foot-num">${cardCount}w</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot"><span class="tt-foot-label">Cycle</span> <span class="tt-foot-num" id="tt-cycle">1</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <button type="button" class="tt-end-btn" id="tt-end-test" title="End test (Ctrl + Enter)">End test</button>
    </div>
    <button type="button" class="tt-focus-exit" id="tt-focus-exit" aria-label="Show typing UI">Show UI <kbd class="tt-key">ESC</kbd></button>
    <div class="tt-toast" id="tt-toast" role="status" aria-live="polite"></div>`;
		return boardEl;
	}
	function createTile(card, index, fontClass) {
		const sentence = isSentenceCard(card);
		const el = document.createElement("div");
		el.className = "tt-tile";
		el.dataset.index = String(index);
		if (sentence) el.classList.add("is-sentence");
		const mark = document.createElement("span");
		mark.className = "tt-tile-mark";
		mark.setAttribute("aria-hidden", "true");
		mark.textContent = "✓";
		const wordEl = document.createElement("div");
		wordEl.className = `tt-word ${fontClass}`;
		const romajiEl = document.createElement("div");
		romajiEl.className = "tt-romaji";
		if (sentence && card.sentence) {
			wordEl.innerHTML = card.sentence.segments.length ? sentenceSegmentsHTML(card.sentence.segments) : esc(card.sentence.text);
			romajiEl.textContent = card.sentence.reading || "";
		} else {
			const word = wordForCard(card);
			wordEl.textContent = displayTextFor(word);
			for (const ch of [...typedRomajiFor(word)]) {
				const span = document.createElement("span");
				span.className = "ch";
				span.textContent = ch;
				romajiEl.appendChild(span);
			}
		}
		const meaningEl = document.createElement("div");
		meaningEl.className = "tt-meaning";
		meaningEl.textContent = card.meaning || "";
		const historyEl = document.createElement("div");
		historyEl.className = "tt-tile-history";
		const missEl = document.createElement("span");
		missEl.className = "tt-tile-misses";
		missEl.hidden = true;
		const streakEl = document.createElement("span");
		streakEl.className = "tt-tile-streak";
		streakEl.setAttribute("aria-label", "Clean streak");
		const streakDots = [
			0,
			1,
			2
		].map(() => {
			const dot = document.createElement("span");
			dot.className = "tt-streak-dot";
			streakEl.appendChild(dot);
			return dot;
		});
		historyEl.append(missEl, streakEl);
		el.append(mark, wordEl, romajiEl, meaningEl, historyEl);
		return {
			index,
			card,
			el,
			wordEl,
			romajiEl,
			meaningEl,
			historyEl,
			missEl,
			streakEl,
			streakDots,
			sentence
		};
	}
	/** Build `count` tiles starting at `startOffset` relative to the queue cursor. */
	function buildTileRange(cards, queue, fontClass, startOffset, count) {
		const tiles = [];
		for (let position = 0; position < count; position += 1) {
			const index = queue.indexAtOffset(startOffset + position);
			if (index < 0) continue;
			const card = cards[index];
			if (!card) continue;
			const tile = createTile(card, index, fontClass);
			if (queue.isCleared(index)) tile.el.classList.add("is-cleared");
			tiles.push(tile);
		}
		return tiles;
	}
	/**
	* Build the visible cyclic window of W = min(rows * cols, cards.length) contiguous
	* slots. Without `savedSlot` the cursor sits in slot 0; with it the active word stays
	* in the top row even when the column count changed since saving.
	*/
	function buildWindowTiles(cards, queue, fontClass, rows, cols, savedSlot) {
		const windowSize = Math.min(rows * cols, cards.length);
		const slot = savedSlot === void 0 ? 0 : Math.min(Math.max(0, Math.trunc(savedSlot) || 0), Math.max(1, Math.min(cols, windowSize)) - 1);
		return {
			tiles: buildTileRange(cards, queue, fontClass, -slot, windowSize),
			activeSlot: slot
		};
	}
	/** Lay the persistent tiles out into rows of `cols` columns. */
	function layoutRows(gridEl, tiles, cols) {
		gridEl.style.setProperty("--tt-cols", String(cols));
		gridEl.innerHTML = "";
		const fragment = document.createDocumentFragment();
		for (let start = 0; start < tiles.length; start += cols) {
			const row = document.createElement("div");
			row.className = "tt-row";
			const end = Math.min(start + cols, tiles.length);
			for (let index = start; index < end; index += 1) row.appendChild(tiles[index].el);
			fragment.appendChild(row);
		}
		gridEl.appendChild(fragment);
	}
	function syncActiveTileDom(tiles, active) {
		for (const tile of tiles) tile.el.classList.toggle("tt-active", tile === active);
	}
	/** Meaning visibility rule shared by the DOM sync and click toggling. */
	function meaningShown(cardId, meaningClosed, meaningOpen, allMeanings) {
		return meaningClosed.has(cardId) ? false : allMeanings || meaningOpen.has(cardId);
	}
	/** Flip one word's meaning, respecting the global Shift toggle and per-card overrides. */
	function toggleMeaningShown(cardId, meaningClosed, meaningOpen, allMeanings) {
		const shown = meaningShown(cardId, meaningClosed, meaningOpen, allMeanings);
		if (allMeanings) {
			if (shown) meaningClosed.add(cardId);
			else meaningClosed.delete(cardId);
		} else if (shown) meaningOpen.delete(cardId);
		else {
			meaningOpen.add(cardId);
			meaningClosed.delete(cardId);
		}
	}
	function syncMeaningsDom(tiles, meaningClosed, meaningOpen, allMeanings) {
		for (const tile of tiles) {
			const show = meaningShown(tile.card.cardId, meaningClosed, meaningOpen, allMeanings);
			tile.el.classList.toggle("is-meaning", show);
		}
	}
	/** Paint each tile's miss tally and three clean-streak dots from its saved stats. */
	function syncTileHistory(tiles, statFor) {
		for (const tile of tiles) {
			const stat = statFor(tile.card.cardId);
			const misses = Math.max(0, stat?.misses ?? 0);
			tile.missEl.hidden = misses === 0;
			tile.missEl.textContent = misses > 0 ? `${misses} miss${misses === 1 ? "" : "es"}` : "";
			const streak = clamp(stat?.currentCleanStreak ?? 0, 0, 3);
			tile.streakDots.forEach((dot, index) => dot.classList.toggle("is-filled", index < streak));
			tile.streakEl.setAttribute("aria-label", streak === 0 ? "Clean streak 0 of 3" : `Clean streak ${streak} of 3`);
		}
	}
	/** Mark typed romaji characters done/current on the one live word tile. */
	function updateRomajiDom(tiles, active, liveState) {
		for (const tile of tiles) {
			const spans = tile.romajiEl.querySelectorAll(".ch");
			if (tile !== active || tile.sentence || !liveState) {
				spans.forEach((span) => span.classList.remove("done", "cur"));
				continue;
			}
			const validCount = Math.max(0, liveState.typed.length - liveState.wrong);
			const showCaret = liveState.wrong === 0;
			spans.forEach((span, index) => {
				span.classList.toggle("done", index < validCount);
				span.classList.toggle("cur", showCaret && index === validCount);
			});
		}
	}
	function renderInputChars(inputBoxEl, inputTextEl, chars, wrong) {
		inputTextEl.innerHTML = "";
		const validCount = Math.max(0, chars.length - wrong);
		inputBoxEl.classList.toggle("is-filled", chars.length > 0);
		inputBoxEl.classList.toggle("is-wrong", wrong > 0);
		chars.forEach((char, index) => {
			const span = document.createElement("span");
			span.textContent = char;
			span.className = index >= validCount ? "tt-ch-wrong" : "tt-ch-ok";
			inputTextEl.appendChild(span);
		});
	}
	// _fork-build/src/fork/anki.ts
	/** Last seen state per backend so the ANKI tab paints instantly when reopened. */
	const snapshots = {};
	const SOURCES$1 = [
		{
			value: "whole",
			label: "Whole deck"
		},
		{
			value: "due-today",
			label: "Due today"
		},
		{
			value: "due-tomorrow",
			label: "Due tomorrow"
		}
	];
	const CARD_TYPES$1 = [{
		value: "word",
		label: "Word"
	}, {
		value: "sentence",
		label: "Sentence"
	}];
	const CARD_TYPE_HINTS = {
		word: "Type the reading of each vocabulary word on its own.",
		sentence: "Type the reading of the whole sentence. The word you are learning stays highlighted; furigana comes from the deck or is derived automatically."
	};
	const SAMPLE_SIZE = 48;
	const SENTENCE_FIELDS = [
		"expression",
		"reading",
		"meaning",
		"sentence",
		"sentenceReading",
		"sentenceMeaning",
		"sentenceTarget"
	];
	function sentenceSampleKey(card, mapping) {
		return [String(card.cardId), ...SENTENCE_FIELDS.map((field) => String(mapping[field] ?? ""))].join("␟");
	}
	function sentenceSampleInner(state) {
		if (state.status === "empty") return "<p class=\"kl-sample-note kl-sample-warn\">Skipped: pick a sentence field that holds Japanese text.</p>";
		if (state.status === "loading") return "<p class=\"kl-sample-note kl-sample-faint\">Deriving furigana automatically…</p>";
		if (state.status === "unavailable") return "<p class=\"kl-sample-note kl-sample-warn\">Furigana could not be derived for this sentence.</p>";
		const ready = state.card;
		const target = ready.target ? `<span class="kl-sample-target-wrap">Target <span class="font-jp kl-sample-target">${esc(ready.target)}</span></span>` : "";
		const segments = ready.sentence ? sentenceSegmentsHTML(ready.sentence.segments) : esc(ready.prompt);
		const meaning = ready.meaning ? `<span class="kl-sample-meaning">${esc(ready.meaning)}</span>` : "";
		return `<div class="kl-sentence-sample-inner">
    <div class="kl-sentence-sample-line">${target}<span class="kl-sentence font-jp kl-sentence-sample-text">${segments}</span></div>
    <div class="kl-sentence-sample-meta">
      <span class="font-jp-sans kl-sample-reading">${esc(ready.sentence?.reading ?? "")}</span>
      ${meaning}
    </div>
  </div>`;
	}
	function fieldOptionsHTML(fields, selected) {
		return fields.map((name) => `<option value="${esc(name)}"${name === selected ? " selected" : ""}>${esc(name)}</option>`).join("");
	}
	function mountAnki(root) {
		const initial = loadFullPrefs();
		let destroyed = false;
		let connectionSeq = 0;
		let poolSeq = 0;
		const mappingsRef = loadSavedMappings();
		let savedDeck = initial.deckName;
		let backend = initial.backend;
		const cached = snapshots[backend];
		let connection = cached?.connection ?? (backend === "mock" ? "online" : "checking");
		let connectionError = cached?.connectionError ?? null;
		let decks = cached ? [...cached.decks] : backend === "mock" ? [MOCK_DECK_NAME] : [];
		let deckName = cached?.deckName ?? (backend === "mock" ? "Demo Deck · JLPT N3 Starter" : initial.deckName);
		let source = initial.source;
		let cardType = initial.cardType;
		let counts = cached?.counts ? { ...cached.counts } : null;
		let poolLoading = false;
		let models = cached?.models ?? [];
		let sampleLoading = false;
		let sampleError = cached?.sampleError ?? null;
		const sentenceCache = /* @__PURE__ */ new Map();
		const pendingDerivations = /* @__PURE__ */ new Set();
		function deckReady() {
			return Boolean(deckName) && (backend === "mock" || connection === "online");
		}
		function patchSentenceSlots(key, state) {
			if (destroyed) return;
			const html = sentenceSampleInner(state);
			root.querySelectorAll("[data-sentence-sample]").forEach((slot) => {
				if (slot.dataset.sampleKey === key) slot.innerHTML = html;
			});
		}
		function startDerivation(key, base) {
			if (pendingDerivations.has(key)) return;
			pendingDerivations.add(key);
			enrichSentenceCard(base).then((ready) => {
				pendingDerivations.delete(key);
				const next = ready ? {
					status: "ready",
					card: ready
				} : { status: "unavailable" };
				sentenceCache.set(key, next);
				patchSentenceSlots(key, next);
			}).catch(() => {
				pendingDerivations.delete(key);
				const next = { status: "unavailable" };
				sentenceCache.set(key, next);
				patchSentenceSlots(key, next);
			});
		}
		function getSentenceState(card, mapping) {
			const key = sentenceSampleKey(card, mapping);
			const cached = sentenceCache.get(key);
			if (cached) return cached;
			const base = cardToSentenceStudyCard(card, mapping);
			let state;
			if (!base) state = { status: "empty" };
			else if (base.sentence?.reading) state = {
				status: "ready",
				card: base
			};
			else {
				state = { status: "loading" };
				startDerivation(key, base);
			}
			sentenceCache.set(key, state);
			return state;
		}
		function saveSnapshot() {
			snapshots[backend] = {
				connection,
				connectionError,
				decks: [...decks],
				deckName,
				counts: counts ? { ...counts } : null,
				models,
				sampleError
			};
		}
		function restoreSnapshot(next) {
			const snap = snapshots[next];
			if (!snap) return false;
			connection = snap.connection;
			connectionError = snap.connectionError;
			decks = [...snap.decks];
			deckName = snap.deckName;
			counts = snap.counts ? { ...snap.counts } : null;
			models = snap.models;
			sampleError = snap.sampleError;
			return true;
		}
		async function loadConnection(options = {}) {
			if (destroyed) return;
			const seq = ++connectionSeq;
			++poolSeq;
			poolLoading = false;
			sampleLoading = false;
			if (options.clearCache) {
				try {
					await getDeckSource(backend).clearCache?.();
				} catch (cause) {
					console.warn("Could not clear the card cache", cause);
				}
				if (destroyed || seq !== connectionSeq) return;
			}
			if (backend === "mock") {
				connection = "online";
				connectionError = null;
				decks = [MOCK_DECK_NAME];
				deckName = MOCK_DECK_NAME;
				render();
				loadPool();
				return;
			}
			const src = getDeckSource("anki");
			try {
				const list = await src.listDecks();
				if (destroyed || seq !== connectionSeq) return;
				connection = "online";
				connectionError = null;
				decks = list;
				const saved = savedDeck;
				const preferred = saved && list.includes(saved) ? saved : list.includes("Mining") ? "Mining" : list.find((name) => name !== "Default") ?? list[0] ?? "";
				if (preferred !== deckName) {
					deckName = preferred;
					counts = null;
					models = [];
					sampleError = null;
				}
				if (preferred && preferred !== saved) {
					savedDeck = preferred;
					updatePrefs({ deckName: preferred });
				}
				render();
				loadPool();
			} catch (cause) {
				if (destroyed || seq !== connectionSeq) return;
				connection = "offline";
				decks = [];
				deckName = "";
				counts = null;
				models = [];
				sampleError = null;
				connectionError = errorMessage(cause, "Anki is not answering.");
				render();
			}
		}
		async function loadPool() {
			if (destroyed) return;
			const seq = ++poolSeq;
			if (!deckReady()) {
				poolLoading = false;
				sampleLoading = false;
				render();
				return;
			}
			const deck = deckName;
			const currentSource = source;
			const src = getDeckSource(backend);
			poolLoading = true;
			sampleLoading = true;
			sampleError = null;
			render();
			try {
				const lists = await Promise.all(SOURCES$1.map((entry) => src.listCards(deck, entry.value)));
				if (destroyed || seq !== poolSeq) return;
				counts = {
					whole: lists[0].length,
					"due-today": lists[1].length,
					"due-tomorrow": lists[2].length
				};
				poolLoading = false;
				render();
				const selected = lists[SOURCES$1.findIndex((entry) => entry.value === currentSource)] ?? [];
				const samplePool = selected.length > 0 ? selected : lists[0];
				const infos = await src.cardsInfo(pickEvenly(samplePool, SAMPLE_SIZE));
				if (destroyed || seq !== poolSeq) return;
				const groups = /* @__PURE__ */ new Map();
				for (const info of infos) {
					const group = groups.get(info.modelName);
					if (group) group.push(info);
					else groups.set(info.modelName, [info]);
				}
				const built = [];
				for (const [modelName, group] of groups) {
					const fields = fieldNamesFromCards(group);
					const key = mappingKey(deck, modelName);
					let mapping = validateSavedMapping(mappingsRef[key], fields) ?? inferMapping(group, fields);
					if (!mapping.sentence) {
						const sentenceGuess = inferSentenceMapping(group, fields);
						if (sentenceGuess.sentence) mapping = {
							...mapping,
							...sentenceGuess
						};
					}
					built.push({
						modelName,
						fields,
						mapping,
						sample: group.slice(0, 2)
					});
				}
				models = built;
				render();
			} catch (cause) {
				if (destroyed || seq !== poolSeq) return;
				sampleError = errorMessage(cause, "Could not read cards from this deck.");
			} finally {
				if (!destroyed && seq === poolSeq) {
					poolLoading = false;
					sampleLoading = false;
					render();
				}
			}
		}
		function changeBackend(next) {
			if (next === backend) return;
			updatePrefs({ backend: next });
			backend = next;
			++connectionSeq;
			++poolSeq;
			if (!restoreSnapshot(next)) {
				connection = next === "mock" ? "online" : "checking";
				connectionError = null;
				decks = next === "mock" ? [MOCK_DECK_NAME] : [];
				deckName = next === "mock" ? MOCK_DECK_NAME : savedDeck;
				counts = null;
				models = [];
				sampleError = null;
			}
			render();
			loadConnection();
		}
		function changeDeck(next) {
			deckName = next;
			if (backend === "anki") {
				savedDeck = next;
				updatePrefs({ deckName: next });
			}
			counts = null;
			models = [];
			sampleError = null;
			render();
			loadPool();
		}
		function changeSource(next) {
			source = next;
			updatePrefs({ source: next });
			models = [];
			sampleError = null;
			render();
			loadPool();
		}
		function changeCardType(next) {
			cardType = next;
			updatePrefs({ cardType: next });
			render();
		}
		function updateMapping(modelName, field, rawValue) {
			const entry = models.find((item) => item.modelName === modelName);
			if (!entry) return;
			const value = field === "sentence" || field === "sentenceReading" || field === "sentenceMeaning" || field === "sentenceTarget" ? rawValue || void 0 : rawValue;
			const mapping = {
				...entry.mapping,
				[field]: value
			};
			const key = mappingKey(deckName, modelName);
			saveMapping(key, mapping);
			mappingsRef[key] = mapping;
			entry.mapping = mapping;
			render();
		}
		function resetMapping(modelName) {
			const entry = models.find((item) => item.modelName === modelName);
			if (!entry) return;
			const mapping = inferMapping(entry.sample, entry.fields);
			const key = mappingKey(deckName, modelName);
			saveMapping(key, mapping);
			mappingsRef[key] = mapping;
			entry.mapping = mapping;
			render();
		}
		function renderModels() {
			return models.map((entry) => {
				const wordPreviews = entry.sample.map((card) => cardToStudyCard(card, entry.mapping));
				const sentencePreviews = entry.sample.map((card) => cardToSentenceStudyCard(card, entry.mapping));
				const previews = cardType === "sentence" ? sentencePreviews : wordPreviews;
				const usable = previews.filter(Boolean).length;
				let mappingControls;
				if (cardType === "sentence") {
					const sentenceOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentence ?? "");
					const readingOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentenceReading ?? "");
					const meaningOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentenceMeaning ?? "");
					const targetOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentenceTarget ?? "");
					mappingControls = `<div class="kl-mapping-grid kl-mapping-grid-sentence">
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Sentence (Japanese)</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentence" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentence ? " selected" : ""}>None — not typable</option>
                ${sentenceOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Sentence furigana / reading</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentenceReading" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentenceReading ? " selected" : ""}>None — derive automatically</option>
                ${readingOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Sentence meaning</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentenceMeaning" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentenceMeaning ? " selected" : ""}>None — use word meaning</option>
                ${meaningOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Highlight word</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentenceTarget" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentenceTarget ? " selected" : ""}>None</option>
                ${targetOptions}
              </select>
            </label>
          </div>`;
				} else {
					const expressionOptions = fieldOptionsHTML(entry.fields, entry.mapping.expression);
					const readingOptions = fieldOptionsHTML(entry.fields, entry.mapping.reading);
					const meaningOptions = fieldOptionsHTML(entry.fields, entry.mapping.meaning);
					mappingControls = `<div class="kl-mapping-grid kl-mapping-grid-word">
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Prompt (kanji)</span>
              <select class="kl-select kl-mapping-select" data-mapping="expression" data-model="${esc(entry.modelName)}">${expressionOptions}</select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Reading / furigana</span>
              <select class="kl-select kl-mapping-select" data-mapping="reading" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.reading ? " selected" : ""}>None</option>
                ${readingOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Meaning</span>
              <select class="kl-select kl-mapping-select" data-mapping="meaning" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.meaning ? " selected" : ""}>None</option>
                ${meaningOptions}
              </select>
            </label>
          </div>`;
				}
				let sampleHTML;
				if (cardType === "sentence") sampleHTML = entry.sample.map((card) => {
					const key = sentenceSampleKey(card, entry.mapping);
					const state = getSentenceState(card, entry.mapping);
					return `<div class="kl-sentence-sample-slot" data-sentence-sample data-sample-key="${esc(key)}">${sentenceSampleInner(state)}</div>`;
				}).join("");
				else sampleHTML = entry.sample.map((card, index) => {
					const preview = wordPreviews[index];
					if (!preview) return "<p class=\"kl-sample-note kl-sample-warn\">Skipped: needs a kanji prompt and a reading that parses as kana.</p>";
					const meaning = preview.meaning ? `<span class="kl-word-sample-meaning">${esc(preview.meaning)}</span>` : "";
					return `<div class="kl-word-sample">
                <span class="font-jp kl-word-sample-prompt">${esc(preview.prompt)}</span>
                <span class="kl-word-sample-arrow" aria-hidden="true">→</span>
                <span class="font-jp-sans kl-word-sample-reading">${esc(preview.accepted.join(" / "))}</span>
                ${meaning}
              </div>`;
				}).join("");
				const meta = usable > 0 ? `${usable} of ${previews.length} samples typable` : "not typable yet";
				return `<div class="kl-model-block" data-model-block="${esc(entry.modelName)}">
          <div class="kl-model-head">
            <div class="kl-model-heading">
              <h3 class="kl-model-name">${esc(entry.modelName)}</h3>
              <span class="kl-model-meta">${esc(entry.fields.length)} fields · ${esc(meta)}</span>
            </div>
            <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="reset-mapping" data-model="${esc(entry.modelName)}">${icon("rotateCcw", 12)} Reset to auto</button>
          </div>
          ${mappingControls}
          <div class="kl-sample-list">${sampleHTML}</div>
        </div>`;
			}).join("");
		}
		function renderMappingBody() {
			if (!deckReady()) return "<p class=\"kl-mapping-note\">Connect Anki or switch to the demo deck to inspect fields.</p>";
			if (sampleError && models.length === 0) return `<p class="kl-alert" role="alert">${esc(sampleError)}</p>`;
			if (models.length === 0) {
				if (sampleLoading || poolLoading) return `<p class="kl-mapping-note kl-mapping-loading">${spinner(14)} Reading a sample of cards…</p>`;
				return "<p class=\"kl-mapping-note\">No cards in this pool to sample.</p>";
			}
			return `<div class="kl-model-list">${renderModels()}</div>`;
		}
		function render() {
			if (destroyed) return;
			const ankiOffline = backend === "anki" && connection === "offline";
			const ready = deckReady();
			let connectionStatus = "";
			if (backend === "mock") connectionStatus = "Demo deck — nothing leaves this browser.";
			else if (connection === "checking") connectionStatus = `<span class="kl-inline-status">${spinner(12)} Looking for Anki on 127.0.0.1:8765…</span>`;
			else if (connection === "online") connectionStatus = "Connected to AnkiConnect.";
			else if (connection === "offline") connectionStatus = "Not connected.";
			const backendButtons = `<button type="button" class="kl-seg-btn${backend === "anki" ? " is-active" : ""}" data-action="backend" data-value="anki" aria-pressed="${backend === "anki"}">Anki collection</button>
      <button type="button" class="kl-seg-btn${backend === "mock" ? " is-active" : ""}" data-action="backend" data-value="mock" aria-pressed="${backend === "mock"}">Demo deck</button>`;
			let connectionBody;
			if (ankiOffline) connectionBody = `<div class="kl-alert kl-anki-offline kl-grid-full" role="alert">
        <p class="kl-anki-offline-title">Anki is not answering</p>
        <p class="kl-anki-offline-body">Open the Anki desktop app with AnkiConnect installed, then retry. If Anki asks to allow this site, approve it.</p>
        ${connectionError ? `<p class="kl-anki-offline-detail">${esc(connectionError)}</p>` : ""}
        <div class="kl-type-alert-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="retry">${icon("refresh", 14)} Retry connection</button>
          <button type="button" class="kl-btn" data-action="try-demo">Try the demo deck</button>
        </div>
      </div>`;
			else {
				const sourceButtons = SOURCES$1.map((entry) => {
					const value = counts ? counts[entry.value] : void 0;
					const countLabel = value === void 0 ? "…" : String(value);
					return `<button type="button" class="kl-seg-btn kl-anki-seg-btn${source === entry.value ? " is-active" : ""}" data-action="source" data-value="${esc(entry.value)}" aria-pressed="${source === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${esc(countLabel)}</span></button>`;
				}).join("");
				const cardTypeButtons = CARD_TYPES$1.map((entry) => `<button type="button" class="kl-seg-btn kl-anki-seg-btn${cardType === entry.value ? " is-active" : ""}" data-action="card-type" data-value="${esc(entry.value)}" aria-pressed="${cardType === entry.value}">${esc(entry.label)}</button>`).join("");
				const deckOptions = decks.length === 0 ? "<option value=\"\">Loading decks…</option>" : decks.map((name) => `<option value="${esc(name)}"${name === deckName ? " selected" : ""}>${esc(name)}</option>`).join("");
				connectionBody = `
        <label for="deck-select" class="kl-label kl-config-label">Deck</label>
        <div class="kl-config-field">
          <div class="kl-deck-row">
            <select id="deck-select" class="kl-select kl-deck-select" data-change="deck" ${decks.length === 0 ? "disabled" : ""}>${deckOptions}</select>
            <button type="button" class="kl-btn kl-btn-icon kl-deck-reload" data-action="reload" aria-label="Reload decks and cards" title="Reload decks and cards">${icon("refresh", 15, connection === "checking" ? "animate-spin" : "")}</button>
          </div>
        </div>

        <span id="pool-label" class="kl-label kl-config-label">Card pool</span>
        <div class="kl-config-field">
          <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="pool-label">${sourceButtons}</div>
          <p class="kl-hint">Counts are unsuspended cards in the deck. Field mapping previews sample from this pool.</p>
        </div>

        <span id="card-type-label" class="kl-label kl-config-label">Card type</span>
        <div class="kl-config-field">
          <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="card-type-label">${cardTypeButtons}</div>
          <p class="kl-hint">${esc(CARD_TYPE_HINTS[cardType])}</p>
        </div>`;
			}
			const emptyPool = !ankiOffline && ready && counts && counts[source] === 0 ? "<p class=\"kl-type-empty kl-anki-empty\">Nothing in this pool right now. Pick another pool or deck.</p>" : "";
			root.innerHTML = `<div class="kl-view kl-anki-view">
      <div class="kl-shell kl-view-shell">
        <header class="kl-view-header kl-view-header-wide">
          <p class="kl-view-eyebrow">Anki</p>
          <h1 class="kl-view-title">Deck &amp; fields</h1>
          <p class="kl-view-lead">Connect AnkiConnect, choose the deck and card type, and check the field mapping your sessions use.</p>
        </header>

        <div class="kl-anki-grid">
          <section class="kl-panel kl-config-panel kl-anki-connection" aria-label="Anki connection and deck">
            <h2 class="kl-config-panel-title">Connection</h2>
            <div class="kl-config-rows kl-anki-form">
              <span id="backend-label" class="kl-label kl-config-label">Card source</span>
              <div class="kl-config-field">
                <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="backend-label">${backendButtons}</div>
                <p class="kl-hint kl-connection-status" role="status">${connectionStatus}</p>
              </div>
              ${connectionBody}
            </div>
            ${emptyPool}
          </section>

          <aside class="kl-anki-aside">
            <section class="kl-panel kl-config-panel" aria-label="Typing settings">
              <h2 class="kl-config-panel-title">Next step</h2>
              <p class="kl-hint kl-desk-note">Card text sizes, Mistake Book threshold, font, theme and sounds live in Config (open Search with Ctrl+K). Pick your session pool, order and card count in the Session panel on the Type board.</p>
            </section>
          </aside>
        </div>

        <section class="kl-panel kl-config-panel kl-anki-mapping" aria-label="Field mapping">
          <h2 class="kl-config-panel-title">Field mapping</h2>
          <p class="kl-anki-mapping-lead">${esc((cardType === "sentence" ? "Sentence mode maps the sentence, its furigana or reading, a translation, and the target word to highlight. If a card has no furigana, it is derived automatically." : "Mekuri guesses the prompt, reading and meaning fields for each note type.") + " Check the previews; edits are saved in this browser.")}</p>
          <div class="kl-anki-mapping-body">${renderMappingBody()}</div>
        </section>
      </div>
    </div>`;
			saveSnapshot();
			bind();
		}
		function bind() {
			root.querySelectorAll("[data-action]").forEach((element) => {
				element.addEventListener("click", () => {
					switch (element.dataset.action || "") {
						case "backend":
							changeBackend(element.dataset.value || "anki");
							break;
						case "source":
							changeSource(element.dataset.value || "whole");
							break;
						case "card-type":
							changeCardType(element.dataset.value || "word");
							break;
						case "retry":
							loadConnection();
							break;
						case "reload":
							loadConnection({ clearCache: true });
							break;
						case "try-demo":
							changeBackend("mock");
							break;
						case "reset-mapping": resetMapping(element.dataset.model || "");
					}
				});
			});
			root.querySelectorAll("select[data-change]").forEach((select) => {
				select.addEventListener("change", () => {
					if (select.dataset.change === "deck") changeDeck(select.value);
				});
			});
			root.querySelectorAll("select[data-mapping]").forEach((select) => {
				select.addEventListener("change", () => {
					const field = select.dataset.mapping;
					if (field) updateMapping(select.dataset.model || "", field, select.value);
				});
			});
		}
		render();
		loadConnection();
		return { destroy() {
			destroyed = true;
			connectionSeq += 1;
			poolSeq += 1;
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/fork/config.ts
	const SIZE_ROWS = [
		{
			key: "main",
			id: "size-main",
			label: "Main expression",
			hint: "The big kanji prompt on word cards. Sentence cards keep a responsive sentence prompt instead.",
			limits: SIZE_LIMITS.main
		},
		{
			key: "sub",
			id: "size-sub",
			label: "Reading & input",
			hint: "The romaji reading under each word, the typing input, and the sentence reading line.",
			limits: SIZE_LIMITS.sub
		},
		{
			key: "meaning",
			id: "size-meaning",
			label: "Definition",
			hint: "The meaning shown on the active word while you hold Shift or click the word.",
			limits: SIZE_LIMITS.meaning
		}
	];
	function optionGroups(groups, selected) {
		return groups.map((group) => `<optgroup label="${esc(group.label)}">${group.options.map((option) => `<option value="${esc(option.value)}"${option.value === selected ? " selected" : ""}>${esc(option.label)}</option>`).join("")}</optgroup>`).join("");
	}
	function percent(value, min, max) {
		const ratio = max > min ? (value - min) / (max - min) * 100 : 0;
		return `${Math.round(ratio * 10) / 10}%`;
	}
	function thresholdWeightText(difficulty, threshold) {
		if (difficulty === "expert") return `${threshold} miss${threshold === 1 ? "" : "es"} per wrong key (Expert — one wrong key adds the whole threshold)`;
		return "1 miss per wrong key (Normal)";
	}
	function mountConfig(root) {
		let destroyed = false;
		let ignoreNotify = false;
		let prefs = loadFullPrefs();
		let appearance = getAppearance();
		const unsubscribe = onAppearanceChange((settings) => {
			if (destroyed || ignoreNotify) return;
			appearance = settings;
			render();
		});
		function render() {
			if (destroyed) return;
			prefs = loadFullPrefs();
			appearance = getAppearance();
			const sizeHTML = SIZE_ROWS.map((row) => {
				const value = row.key === "main" ? appearance.mainFontSize : row.key === "sub" ? appearance.subFontSize : appearance.meaningFontSize;
				const text = formatRem(value, row.key);
				return `<div class="kl-row">
        <label for="${row.id}" class="kl-row-label">${esc(row.label)}</label>
        <div class="kl-row-body">
          <div class="kl-slider-line">
            <input id="${row.id}" type="range" class="kl-slider kl-config-slider" data-slider="size" data-size-key="${row.key}" min="${row.limits.min}" max="${row.limits.max}" step="${row.limits.step}" value="${value}" style="--pct: ${percent(value, row.limits.min, row.limits.max)}" aria-valuetext="${esc(text)}" />
            <output for="${row.id}" class="kl-slider-value kl-tabular" data-slider-output="${row.key}" aria-live="polite">${esc(text)}</output>
          </div>
          <p class="kl-hint">${esc(row.hint)}</p>
        </div>
      </div>`;
			}).join("");
			const threshold = prefs.mistakeThreshold;
			const thresholdText = `${threshold} miss${threshold === 1 ? "" : "es"}`;
			const weightText = thresholdWeightText(prefs.difficulty, threshold);
			const rows = appearance.rowCount;
			const rowsText = String(rows);
			const wordSpacingButtons = `<button type="button" class="kl-seg-btn${!appearance.tightSpacing ? " is-active" : ""}" data-action="spacing-normal" aria-pressed="${!appearance.tightSpacing}">Normal</button>
      <button type="button" class="kl-seg-btn${appearance.tightSpacing ? " is-active" : ""}" data-action="spacing-tight" aria-pressed="${appearance.tightSpacing}">No spaces</button>`;
			const liveInputButtons = `<button type="button" class="kl-seg-btn${!appearance.inputBoxHidden ? " is-active" : ""}" data-action="input-show" aria-pressed="${!appearance.inputBoxHidden}">Show</button>
      <button type="button" class="kl-seg-btn${appearance.inputBoxHidden ? " is-active" : ""}" data-action="input-hide" aria-pressed="${appearance.inputBoxHidden}">Hide</button>`;
			const soundButtons = `<button type="button" class="kl-seg-btn${appearance.soundOn ? " is-active" : ""}" data-action="sound-on" aria-pressed="${appearance.soundOn}">${icon("volume", 14)} On</button>
      <button type="button" class="kl-seg-btn${!appearance.soundOn ? " is-active" : ""}" data-action="sound-off" aria-pressed="${!appearance.soundOn}">${icon("volumeOff", 14)} Off</button>`;
			root.innerHTML = `<div class="kl-view kl-config-view">
      <div class="kl-shell kl-view-shell">
        <header class="kl-view-header kl-config-header">
          <p class="kl-view-eyebrow">Config</p>
          <h1 class="kl-view-title">Typing settings</h1>
          <p class="kl-view-lead">Saved in this browser and applied to the live typing board.</p>
        </header>

        <div class="kl-config-grid">
          <div class="kl-config-main">
            <section class="kl-panel kl-config-panel" aria-label="Typing card text">
              <div class="kl-config-panel-head">
                <div>
                  <h2 class="kl-config-panel-title">Typing card text</h2>
                  <p class="kl-hint kl-config-panel-sub">Only the typing card changes; menus and lists stay at normal size.</p>
                </div>
                <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="reset">${icon("rotateCcw", 12)} Reset to defaults</button>
              </div>
              <div class="kl-config-rows">${sizeHTML}</div>
            </section>

            <section class="kl-panel kl-config-panel" aria-label="Session and appearance">
              <h2 class="kl-config-panel-title">Session &amp; appearance</h2>
              <div class="kl-config-rows">
                <div class="kl-row">
                  <label for="mistake-threshold" class="kl-row-label">Mistake Book threshold</label>
                  <div class="kl-row-body">
                    <div class="kl-slider-line">
                      <input id="mistake-threshold" type="range" class="kl-slider kl-config-slider" data-slider="threshold" min="${MISTAKE_THRESHOLD_LIMITS.min}" max="${MISTAKE_THRESHOLD_LIMITS.max}" step="${MISTAKE_THRESHOLD_LIMITS.step}" value="${threshold}" style="--pct: ${percent(threshold, MISTAKE_THRESHOLD_LIMITS.min, MISTAKE_THRESHOLD_LIMITS.max)}" aria-valuetext="${esc(thresholdText)}" />
                      <output for="mistake-threshold" class="kl-slider-value kl-tabular" data-slider-output="threshold" aria-live="polite">${esc(thresholdText)}</output>
                    </div>
                    <p class="kl-hint">Cumulative misses needed to put a word in the Mistake Book (1–10). Misses come from wrong keys: <span data-threshold-weight>${esc(weightText)}</span>. Misses never reset.</p>
                  </div>
                </div>

                <div class="kl-row">
                  <label for="theme-select" class="kl-row-label">Color theme</label>
                  <div class="kl-row-body">
                    <select id="theme-select" class="kl-select kl-config-select" data-change="theme">${optionGroups(THEME_GROUPS, appearance.theme)}</select>
                  </div>
                </div>

                <div class="kl-row">
                  <label for="font-select" class="kl-row-label">Japanese font</label>
                  <div class="kl-row-body">
                    <select id="font-select" class="kl-select kl-config-select" data-change="font">${optionGroups(FONT_GROUPS, appearance.font)}</select>
                  </div>
                </div>

                <div class="kl-row">
                  <span id="spacing-label" class="kl-row-label">Word spacing</span>
                  <div class="kl-row-body">
                    <div class="kl-seg kl-config-seg" role="group" aria-labelledby="spacing-label">${wordSpacingButtons}</div>
                  </div>
                </div>

                <div class="kl-row">
                  <label for="row-count" class="kl-row-label">Visible rows</label>
                  <div class="kl-row-body">
                    <div class="kl-slider-line">
                      <input id="row-count" type="range" class="kl-slider kl-config-slider" data-slider="rows" min="${ROW_LIMITS.min}" max="${ROW_LIMITS.max}" step="1" value="${rows}" style="--pct: ${percent(rows, ROW_LIMITS.min, ROW_LIMITS.max)}" aria-valuetext="${rows} row${rows === 1 ? "" : "s"}" />
                      <output for="row-count" class="kl-slider-value kl-tabular" data-slider-output="rows" aria-live="polite">${rowsText}</output>
                    </div>
                    <p class="kl-hint">Rows of words shown around the active card.</p>
                  </div>
                </div>

                <div class="kl-row">
                  <label for="words-per-row" class="kl-row-label">Words per row</label>
                  <div class="kl-row-body">
                    <select id="words-per-row" class="kl-select kl-config-select" data-change="words-per-row">
                      <option value="${WORDS_PER_ROW_AUTO}"${appearance.wordsPerRow === "auto" ? " selected" : ""}>Auto (${wordsPerRowLabel(WORDS_PER_ROW_AUTO)})</option>
                      ${Array.from({ length: 10 }, (_, index) => index + 1).map((value) => `<option value="${value}"${appearance.wordsPerRow === String(value) ? " selected" : ""}>${value} per row</option>`).join("")}
                    </select>
                  </div>
                </div>

                <div class="kl-row">
                  <span id="live-input-label" class="kl-row-label">Live input box</span>
                  <div class="kl-row-body">
                    <div class="kl-seg kl-config-seg" role="group" aria-labelledby="live-input-label">${liveInputButtons}</div>
                  </div>
                </div>

                <div class="kl-row">
                  <span id="sound-label" class="kl-row-label">Keystroke sound</span>
                  <div class="kl-row-body">
                    <div class="kl-config-sound-row">
                      <div class="kl-seg kl-config-seg" role="group" aria-label="Keystroke sound on or off">${soundButtons}</div>
                      <select id="sound-select" class="kl-select kl-config-select kl-config-sound-select" data-change="sound" aria-label="Keystroke sound">${optionGroups(SOUND_GROUPS, appearance.sound)}</select>
                    </div>
                    <p class="kl-hint">A short local tone for each key you press while typing. Nothing is downloaded.</p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <aside class="kl-config-aside">
            <section class="kl-panel kl-config-panel kl-config-preview" aria-label="Typing card preview">
              <h2 class="kl-config-panel-title">Preview</h2>
              <div class="kl-config-preview-stage">
                <p class="kl-prompt kl-config-preview-prompt ${esc(appearance.font)}">成績</p>
                <p class="kl-typing-reading kl-config-preview-reading font-jp-sans">せいせき</p>
                <p class="kl-meaning kl-config-preview-meaning">grades; academic record</p>
              </div>
              <p class="kl-hint kl-config-preview-note">Sizes are shown live on the card. Sentence mode keeps a responsive sentence prompt and uses the reading and definition sizes for its reading, input and meaning.</p>
            </section>
          </aside>
        </div>
      </div>
    </div>`;
			bind();
		}
		function bind() {
			root.querySelectorAll("[data-action]").forEach((element) => {
				element.addEventListener("click", () => handleAction(element.dataset.action || ""));
			});
			root.querySelectorAll("select[data-change]").forEach((select) => {
				select.addEventListener("change", () => handleSelect(select.dataset.change || "", select.value));
			});
			root.querySelectorAll("input[data-slider]").forEach((input) => {
				input.addEventListener("input", () => handleSlider(input));
			});
		}
		function handleAction(action) {
			switch (action) {
				case "reset":
					ignoreNotify = true;
					resetAppearance();
					ignoreNotify = false;
					prefs = updatePrefs({ mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default });
					appearance = getAppearance();
					render();
					break;
				case "spacing-normal":
					setAppearance({ tightSpacing: false });
					break;
				case "spacing-tight":
					setAppearance({ tightSpacing: true });
					break;
				case "input-show":
					setAppearance({ inputBoxHidden: false });
					break;
				case "input-hide":
					setAppearance({ inputBoxHidden: true });
					break;
				case "sound-on":
					setAppearance({ soundOn: true });
					playKeySound();
					break;
				case "sound-off": setAppearance({ soundOn: false });
			}
		}
		function setAppearance(patch) {
			ignoreNotify = true;
			appearance = updateAppearance(patch);
			ignoreNotify = false;
			render();
		}
		function handleSelect(change, value) {
			if (change === "theme") {
				if (!THEME_IDS.includes(value)) return;
				setAppearance({ theme: value });
			} else if (change === "font") {
				if (!FONT_IDS.includes(value)) return;
				setAppearance({ font: value });
			} else if (change === "sound") {
				if (!SOUND_IDS.includes(value)) return;
				ignoreNotify = true;
				appearance = updateAppearance({
					sound: value,
					soundOn: true
				});
				ignoreNotify = false;
				render();
				playKeySound();
			} else if (change === "words-per-row") setAppearance({ wordsPerRow: value });
		}
		function updateSliderUI(slider, outputText, value, min, max, ariaText) {
			const output = root.querySelector(`[data-slider-output="${slider.dataset.slider === "size" ? slider.dataset.sizeKey : slider.dataset.slider}"]`);
			if (output) output.textContent = outputText;
			slider.style.setProperty("--pct", percent(value, min, max));
			slider.setAttribute("aria-valuetext", ariaText);
		}
		function handleSlider(slider) {
			const kind = slider.dataset.slider;
			const value = Number(slider.value);
			if (kind === "size") {
				const key = slider.dataset.sizeKey;
				const limits = key === "main" ? SIZE_LIMITS.main : key === "sub" ? SIZE_LIMITS.sub : SIZE_LIMITS.meaning;
				const next = clamp(value, limits.min, limits.max);
				ignoreNotify = true;
				appearance = updateAppearance(key === "main" ? { mainFontSize: next } : key === "sub" ? { subFontSize: next } : { meaningFontSize: next });
				ignoreNotify = false;
				const text = formatRem(next, key);
				updateSliderUI(slider, text, next, limits.min, limits.max, text);
			} else if (kind === "threshold") {
				const next = clamp(Math.round(value), MISTAKE_THRESHOLD_LIMITS.min, MISTAKE_THRESHOLD_LIMITS.max);
				prefs = updatePrefs({ mistakeThreshold: next });
				const label = `${next} miss${next === 1 ? "" : "es"}`;
				updateSliderUI(slider, label, next, MISTAKE_THRESHOLD_LIMITS.min, MISTAKE_THRESHOLD_LIMITS.max, label);
				const weight = root.querySelector("[data-threshold-weight]");
				if (weight) weight.textContent = thresholdWeightText(prefs.difficulty, next);
			} else if (kind === "rows") {
				const next = clamp(Math.round(value), ROW_LIMITS.min, ROW_LIMITS.max);
				ignoreNotify = true;
				appearance = updateAppearance({ rowCount: next });
				ignoreNotify = false;
				updateSliderUI(slider, String(next), next, ROW_LIMITS.min, ROW_LIMITS.max, `${next} row${next === 1 ? "" : "s"}`);
			}
		}
		render();
		return { destroy() {
			destroyed = true;
			unsubscribe();
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/lib/audio.ts
	let mediaPlayer = null;
	let mediaUrl = null;
	/**
	* Bumped on every new playback and on every stop. Async media resolution
	* checks it after awaiting so a stale card's audio can never start.
	*/
	let playbackGeneration = 0;
	function getMediaPlayer() {
		if (typeof Audio === "undefined") return null;
		if (!mediaPlayer) mediaPlayer = new Audio();
		return mediaPlayer;
	}
	function stopSpeech() {
		if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
	}
	function stopMedia() {
		if (!mediaPlayer) return;
		try {
			mediaPlayer.pause();
			mediaPlayer.currentTime = 0;
		} catch {}
	}
	/** Immediately cut any card audio: stop media playback, cancel speech, invalidate pending plays. */
	function stopWordAudio() {
		playbackGeneration += 1;
		stopSpeech();
		stopMedia();
	}
	function speakFallback(text, generation) {
		if (generation !== playbackGeneration) return;
		if (!text || typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") return;
		stopSpeech();
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.lang = "ja-JP";
		utterance.rate = 1.05;
		try {
			const japanese = (speechSynthesis.getVoices?.() ?? []).find((voice) => voice.lang?.toLowerCase().startsWith("ja"));
			if (japanese) utterance.voice = japanese;
		} catch {}
		speechSynthesis.speak(utterance);
	}
	async function playMedia(url, generation) {
		if (generation !== playbackGeneration) return false;
		const player = getMediaPlayer();
		if (!player) return false;
		try {
			if (mediaUrl !== url) {
				player.src = url;
				mediaUrl = url;
			} else player.currentTime = 0;
			await player.play();
			if (generation !== playbackGeneration) {
				player.pause();
				player.currentTime = 0;
				return false;
			}
			return true;
		} catch {
			return false;
		}
	}
	/**
	* Play a word's audio: first try the card's own media file from the active backend,
	* then fall back to browser speech synthesis for the reading. Any previous card's
	* audio is cut before the new one starts.
	*/
	async function playWordAudio(backend, files, fallbackText) {
		playbackGeneration += 1;
		const generation = playbackGeneration;
		stopSpeech();
		stopMedia();
		const filename = files?.[0];
		if (filename) {
			const source = getDeckSource(backend);
			let url = null;
			if (source.getMediaUrl) try {
				url = await source.getMediaUrl(filename);
			} catch {
				url = null;
			}
			if (generation !== playbackGeneration) return;
			if (url && await playMedia(url, generation)) return;
		}
		speakFallback(fallbackText, generation);
	}
	// _fork-build/src/lib/history.ts
	/**
	* Local typing history (per profile, stored as one localStorage array).
	*
	* Reads surface storage errors instead of pretending history is empty, so the views that
	* show an error state can actually do so. The board keeps its own in-memory map and treats
	* a write failure as non-fatal.
	*/
	function ensureStorage() {
		if (typeof localStorage === "undefined") throw new Error("Local storage is unavailable in this browser.");
		return localStorage;
	}
	function readStats(profileId = activeProfileId()) {
		const storage = ensureStorage();
		let raw;
		try {
			raw = storage.getItem(profileStorageKey("stats", profileId));
		} catch {
			throw new Error("Could not read local typing history.");
		}
		if (!raw) return [];
		let parsed;
		try {
			parsed = JSON.parse(raw);
		} catch {
			throw new Error("Local typing history is not valid data.");
		}
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((row) => Boolean(row) && typeof row === "object" && Number.isFinite(row.cardId));
	}
	function writeStats(rows, profileId = activeProfileId()) {
		const storage = ensureStorage();
		try {
			storage.setItem(profileStorageKey("stats", profileId), JSON.stringify(rows));
		} catch {
			throw new Error("Could not save local typing history.");
		}
		bumpStatsEpoch();
	}
	/** Insert or replace one card's history row. */
	function saveStat(stat, profileId = activeProfileId()) {
		const rows = readStats(profileId);
		const index = rows.findIndex((row) => row.cardId === stat.cardId);
		if (index >= 0) rows[index] = stat;
		else rows.push(stat);
		writeStats(rows, profileId);
	}
	/** Fold one attempt into its card row and persist only that changed row. */
	function recordAttempt(card, existing, input, profileId = activeProfileId()) {
		const stat = applyAttempt(existing, card, input);
		try {
			saveStat(stat, profileId);
			return { stat };
		} catch (error) {
			return {
				stat,
				error
			};
		}
	}
	function mistakeRows(rows, threshold) {
		return rows.filter((stat) => isMistake(stat, threshold));
	}
	function countMistakes(rows, threshold) {
		let count = 0;
		for (const stat of rows) if (isMistake(stat, threshold)) count += 1;
		return count;
	}
	function kindCounts(rows) {
		let word = 0;
		let sentence = 0;
		for (const stat of rows) if (statKind(stat) === "sentence") sentence += 1;
		else word += 1;
		return {
			all: rows.length,
			word,
			sentence
		};
	}
	function filterRowsByKind(rows, kind) {
		if (kind === "all") return [...rows];
		return rows.filter((stat) => statKind(stat) === kind);
	}
	function filterBookRows(rows, kind, query) {
		const byKind = filterRowsByKind(rows, kind);
		const needle = query.trim().toLowerCase();
		if (!needle) return byKind;
		return byKind.filter((stat) => [
			stat.prompt,
			stat.reading,
			stat.meaning,
			stat.deckName
		].some((value) => String(value ?? "").toLowerCase().includes(needle)));
	}
	function shuffleRows(items, rng = Math.random) {
		const copy = [...items];
		for (let i = copy.length - 1; i > 0; i -= 1) {
			const j = Math.floor(rng() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	}
	/** Order the Mistake Book pool for a typing session (weak-first / shuffle / Most misses). */
	function sortMistakeRows(rows, order, now, rng = Math.random) {
		if (order === "shuffle") return shuffleRows(rows, rng);
		const sorted = [...rows];
		if (order === "weak-first") sorted.sort((a, b) => weaknessScore(b, now) - weaknessScore(a, now) || b.misses - a.misses || (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) || a.prompt.localeCompare(b.prompt));
		else sorted.sort((a, b) => b.misses - a.misses || (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) || a.prompt.localeCompare(b.prompt));
		return sorted;
	}
	/** Order rows for the Mistake Book view: most misses first, then weakness. */
	function sortMistakeBook(rows, now) {
		return [...rows].sort((a, b) => b.misses - a.misses || weaknessScore(b, now) - weaknessScore(a, now) || (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) || a.prompt.localeCompare(b.prompt));
	}
	function summarizeDesk(rows) {
		let weak = 0;
		let steady = 0;
		for (const row of rows) {
			if (isWeak(row)) weak += 1;
			if (isSteady(row)) steady += 1;
		}
		return {
			total: rows.length,
			weak,
			steady
		};
	}
	// _fork-build/src/lib/jisho.ts
	/** Jisho search URL for a word or sentence, opened in a new tab. */
	function jishoUrl(text) {
		return `https://jisho.org/search/${encodeURIComponent(text)}`;
	}
	// _fork-build/src/lib/snapshot.ts
	const DB_NAME = "kotoba-lab-session";
	const DB_VERSION = 1;
	const STORE_CARDS = "cards";
	const STORE_META = "meta";
	const LOCAL_META_PREFIX = "kotoba-lab.session.v1.";
	const SAVE_DEBOUNCE_MS = 150;
	const idb = openIdbDatabase(DB_NAME, DB_VERSION, [STORE_CARDS, STORE_META]);
	const pendingMeta = /* @__PURE__ */ new Map();
	let metaTimer = null;
	function metaStorageKey(profileId) {
		return `${LOCAL_META_PREFIX}${profileId}`;
	}
	function cardStoreKey(profileId, sessionId) {
		return `${profileId}\u241F${sessionId}`;
	}
	function newSessionId() {
		return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	}
	/** Snapshot configs only carry what the board itself needs; mappings are overlaid on restore. */
	function configForSnapshot(config, difficulty, threshold) {
		return {
			...config,
			difficulty,
			mistakeThreshold: threshold,
			mappings: {}
		};
	}
	function readLocalMeta(profileId) {
		if (typeof localStorage === "undefined") return { status: "unavailable" };
		let text;
		try {
			text = localStorage.getItem(metaStorageKey(profileId));
		} catch {
			return { status: "unavailable" };
		}
		if (text === null) return {
			status: "ok",
			value: null
		};
		try {
			return {
				status: "ok",
				value: JSON.parse(text)
			};
		} catch {
			return {
				status: "ok",
				value: null
			};
		}
	}
	function writeLocalMeta(profileId, meta) {
		if (typeof localStorage === "undefined") return false;
		try {
			localStorage.setItem(metaStorageKey(profileId), JSON.stringify(meta));
			return true;
		} catch {
			return false;
		}
	}
	function removeLocalMeta(profileId) {
		if (typeof localStorage === "undefined") return;
		try {
			localStorage.removeItem(metaStorageKey(profileId));
		} catch {}
	}
	function flushPendingMeta(profileId) {
		if (profileId !== void 0) {
			const meta = pendingMeta.get(profileId);
			if (!meta) return;
			pendingMeta.delete(profileId);
			writePendingEntry(profileId, meta);
			return;
		}
		if (metaTimer !== null) {
			clearTimeout(metaTimer);
			metaTimer = null;
		}
		if (pendingMeta.size === 0) return;
		const batch = [...pendingMeta.entries()];
		pendingMeta.clear();
		const failed = [];
		for (const [id, meta] of batch) if (!writeLocalMeta(id, meta)) failed.push([id, meta]);
		persistFailedMeta(failed);
	}
	function writePendingEntry(profileId, meta) {
		if (writeLocalMeta(profileId, meta)) return;
		persistFailedMeta([[profileId, meta]]);
	}
	function persistFailedMeta(entries) {
		if (entries.length === 0) return;
		for (const [profileId] of entries) removeLocalMeta(profileId);
		const wrapped = entries.map(([profileId, meta]) => [profileId, {
			fallback: true,
			meta
		}]);
		idb.enqueue(async () => {
			await idb.putMany(STORE_META, wrapped);
		});
	}
	/** New fallback entries are wrapped; older raw IDB metadata is not trusted as a fallback. */
	function unwrapFallbackMeta(raw) {
		if (!raw || typeof raw !== "object") return null;
		const record = raw;
		if (record.fallback !== true) return null;
		return record.meta;
	}
	function storedMetaPayload(raw) {
		if (!raw || typeof raw !== "object") return null;
		const record = raw;
		if (record.fallback === true) return record.meta;
		return raw;
	}
	/**
	* Queue an in-progress snapshot. Rapid typing events are coalesced into one write;
	* callers flush immediately on blur/pagehide/destroy/finish.
	*/
	function saveSnapshotMeta(meta, immediate = false) {
		pendingMeta.set(meta.profileId, meta);
		if (immediate) {
			flushPendingMeta(meta.profileId);
			return;
		}
		if (metaTimer === null) metaTimer = setTimeout(() => {
			metaTimer = null;
			flushPendingMeta();
		}, SAVE_DEBOUNCE_MS);
	}
	function wholeNumber(value, fallback = 0) {
		const n = Number(value);
		if (!Number.isFinite(n)) return fallback;
		return Math.max(0, Math.trunc(n));
	}
	function numberList(value) {
		if (!Array.isArray(value)) return [];
		const out = [];
		for (const item of value) {
			const n = Number(item);
			if (Number.isSafeInteger(n) && n >= 0) out.push(n);
		}
		return out;
	}
	function sanitizeConfig(raw) {
		if (!raw || typeof raw !== "object") return null;
		const c = raw;
		if (c.backend !== "anki" && c.backend !== "mock") return null;
		if (typeof c.deckName !== "string") return null;
		if (c.source !== "whole" && c.source !== "due-today" && c.source !== "due-tomorrow") return null;
		if (c.order !== "weak-first" && c.order !== "shuffle" && c.order !== "deck-order") return null;
		if (!Number.isFinite(Number(c.count))) return null;
		if (c.cardType !== "word" && c.cardType !== "sentence") return null;
		if (c.difficulty !== "normal" && c.difficulty !== "expert") return null;
		if (!Number.isFinite(Number(c.mistakeThreshold))) return null;
		if (!c.mappings || typeof c.mappings !== "object") return null;
		const config = {
			backend: c.backend,
			deckName: c.deckName,
			source: c.source,
			order: c.order,
			count: wholeNumber(c.count),
			difficulty: c.difficulty,
			cardType: c.cardType,
			mistakeThreshold: Math.max(1, wholeNumber(c.mistakeThreshold, 3)),
			mappings: c.mappings
		};
		if (c.mistakeBook === true) config.mistakeBook = true;
		if (Array.isArray(c.drillCardIds)) config.drillCardIds = c.drillCardIds.map(Number).filter((id) => Number.isFinite(id));
		if (c.drillCardKinds && typeof c.drillCardKinds === "object") {
			const kinds = {};
			for (const [key, value] of Object.entries(c.drillCardKinds)) {
				const id = Number(key);
				if (Number.isFinite(id) && (value === "word" || value === "sentence")) kinds[id] = value;
			}
			config.drillCardKinds = kinds;
		}
		return config;
	}
	function sanitizeMeta(raw, profileId) {
		if (!raw || typeof raw !== "object") return null;
		const r = raw;
		if (r.version !== 1) return null;
		if (typeof r.sessionId !== "string" || !r.sessionId) return null;
		if (r.profileId !== profileId) return null;
		if (typeof r.poolKey !== "string" || !r.poolKey) return null;
		if (r.poolMode !== "anki" && r.poolMode !== "mistakes") return null;
		if (r.mistakeKind !== "all" && r.mistakeKind !== "word" && r.mistakeKind !== "sentence") return null;
		const config = sanitizeConfig(r.config);
		if (!config) return null;
		const q = r.queue;
		if (!q || typeof q !== "object") return null;
		const queueRaw = q;
		const queue = {
			cursor: wholeNumber(queueRaw.cursor),
			cleared: numberList(queueRaw.cleared),
			cycleCount: wholeNumber(queueRaw.cycleCount)
		};
		const touches = [];
		if (Array.isArray(r.touches)) for (const item of r.touches) {
			if (!item || typeof item !== "object") continue;
			const t = item;
			const cardId = Number(t.cardId);
			if (!Number.isFinite(cardId)) continue;
			const kind = t.firstKind;
			touches.push({
				cardId,
				misses: wholeNumber(t.misses),
				firstKind: kind === "correct" || kind === "miss" ? kind : null,
				firstMs: wholeNumber(t.firstMs)
			});
		}
		return {
			version: 1,
			sessionId: r.sessionId,
			profileId,
			poolKey: r.poolKey,
			poolMode: r.poolMode,
			mistakeKind: r.mistakeKind,
			config,
			queue,
			activeSlot: wholeNumber(r.activeSlot),
			typedTotal: wholeNumber(r.typedTotal),
			missesTotal: wholeNumber(r.missesTotal),
			touches,
			allMeanings: Boolean(r.allMeanings),
			meaningOpen: numberList(r.meaningOpen),
			meaningClosed: numberList(r.meaningClosed),
			elapsedMs: wholeNumber(r.elapsedMs),
			cardElapsedMs: wholeNumber(r.cardElapsedMs),
			wordTyped: typeof r.wordTyped === "string" ? r.wordTyped : "",
			sentenceRaw: typeof r.sentenceRaw === "string" ? r.sentenceRaw : "",
			romajiOn: r.romajiOn !== false,
			savedAt: Number.isFinite(Number(r.savedAt)) ? Number(r.savedAt) : Date.now()
		};
	}
	function isStudyCardList(raw) {
		if (!Array.isArray(raw) || raw.length === 0) return false;
		for (const item of raw) {
			if (!item || typeof item !== "object") return false;
			const card = item;
			if (!Number.isFinite(Number(card.cardId))) return false;
			if (typeof card.prompt !== "string") return false;
			if (!Array.isArray(card.accepted)) return false;
			if (typeof card.meaning !== "string") return false;
		}
		return true;
	}
	/** Read the saved snapshot metadata (localStorage first, IndexedDB fallback). */
	async function readSnapshotMeta(profileId) {
		const local = readLocalMeta(profileId);
		if (local.status === "unavailable") return sanitizeMeta(storedMetaPayload(await idb.get(STORE_META, profileId)), profileId);
		if (local.value !== null) {
			const meta = sanitizeMeta(local.value, profileId);
			if (meta) return meta;
			return null;
		}
		return sanitizeMeta(unwrapFallbackMeta(await idb.get(STORE_META, profileId)), profileId);
	}
	function saveSessionCards(profileId, sessionId, cards) {
		const key = cardStoreKey(profileId, sessionId);
		const copy = [...cards];
		return idb.enqueue(async () => {
			await idb.putMany(STORE_CARDS, [[key, copy]]);
		});
	}
	async function loadSessionCards(profileId, sessionId) {
		const raw = await idb.get(STORE_CARDS, cardStoreKey(profileId, sessionId));
		return isStudyCardList(raw) ? raw : null;
	}
	function deleteSessionCards(profileId, sessionId) {
		idb.enqueue(async () => {
			await idb.deleteMany(STORE_CARDS, [cardStoreKey(profileId, sessionId)]);
		});
	}
	/** Delete the saved snapshot (meta + session cards). Safe to call repeatedly. */
	function clearSessionSnapshot(profileId, sessionId) {
		const pending = pendingMeta.get(profileId);
		pendingMeta.delete(profileId);
		if (pendingMeta.size === 0 && metaTimer !== null) {
			clearTimeout(metaTimer);
			metaTimer = null;
		}
		let knownSessionId = sessionId ?? pending?.sessionId;
		const local = readLocalMeta(profileId);
		if (!knownSessionId && local.status === "ok" && local.value && typeof local.value === "object") {
			const id = local.value.sessionId;
			if (typeof id === "string" && id) knownSessionId = id;
		}
		removeLocalMeta(profileId);
		idb.enqueue(async () => {
			if (!knownSessionId) {
				const payload = storedMetaPayload(await idb.get(STORE_META, profileId));
				if (payload && typeof payload === "object") {
					const id = payload.sessionId;
					if (typeof id === "string" && id) knownSessionId = id;
				}
			}
			await idb.deleteMany(STORE_META, [profileId]);
			if (knownSessionId) await idb.deleteMany(STORE_CARDS, [cardStoreKey(profileId, knownSessionId)]);
		});
	}
	async function discardSnapshot(profileId) {
		let existing = null;
		try {
			existing = await readSnapshotMeta(profileId);
		} catch {
			existing = null;
		}
		clearSessionSnapshot(profileId, existing?.sessionId);
	}
	/**
	* Read the saved snapshot once and keep it only when it belongs to the current pool.
	* A fresh request discards any saved snapshot; mismatched snapshots are cleared.
	*/
	async function prepareSnapshot(scope, fresh) {
		if (fresh) {
			await discardSnapshot(scope.profileId);
			return null;
		}
		let candidate = null;
		try {
			candidate = await readSnapshotMeta(scope.profileId);
		} catch {
			candidate = null;
		}
		if (!candidate) return null;
		if (candidate.profileId === scope.profileId && candidate.poolMode === scope.poolMode && candidate.poolKey === scope.poolKey) return candidate;
		clearSessionSnapshot(scope.profileId, candidate.sessionId);
		return null;
	}
	/** Resume a validated snapshot, or report that its cards are gone or the load was superseded. */
	async function restoreSession(snapshot, options) {
		if (!snapshot) return { status: "fresh" };
		if (options.isStale()) return { status: "stop" };
		const cards = await loadSessionCards(snapshot.profileId, snapshot.sessionId);
		if (options.isStale()) return { status: "stop" };
		if (!cards || cards.length === 0) {
			clearSessionSnapshot(snapshot.profileId, snapshot.sessionId);
			return { status: "fresh" };
		}
		let allStats = [];
		try {
			allStats = readStats(snapshot.profileId);
		} catch {
			allStats = [];
		}
		if (options.isStale()) return { status: "stop" };
		return {
			status: "restored",
			session: {
				cards,
				config: options.latestConfig(snapshot.config),
				allStats,
				sessionId: snapshot.sessionId,
				snapshot
			}
		};
	}
	/** Start a new session id and persist its cards; deletes the cards if the load went stale. */
	async function createFreshSession(profileId, cards, isStale) {
		const sessionId = newSessionId();
		clearSessionSnapshot(profileId);
		try {
			await saveSessionCards(profileId, sessionId, cards);
		} catch (cause) {
			console.warn("Could not persist session cards", cause);
		}
		if (isStale()) {
			deleteSessionCards(profileId, sessionId);
			return { status: "stop" };
		}
		return {
			status: "ready",
			sessionId
		};
	}
	// _fork-build/src/fork/sessionFlow.ts
	function effectiveDeck(prefs) {
		return prefs.backend === "mock" ? MOCK_DECK_NAME : prefs.deckName;
	}
	function currentPoolKey(scope) {
		const { profileId, poolMode, mistakeKind, prefs } = scope;
		const deck = effectiveDeck(prefs);
		if (poolMode === "mistakes") return mistakesSessionPoolKey(profileId, {
			backend: prefs.backend,
			deckName: deck,
			order: prefs.order
		}, mistakeKind);
		return ankiSessionPoolKey(profileId, {
			backend: prefs.backend,
			deckName: deck,
			source: prefs.source,
			order: prefs.order,
			count: prefs.count,
			cardType: prefs.cardType
		});
	}
	/** Current difficulty, mistake threshold and field mappings always win over saved ones. */
	function latestSessionConfig(base, prefs) {
		return {
			...base,
			difficulty: prefs.difficulty,
			mistakeThreshold: prefs.mistakeThreshold,
			mappings: loadSavedMappings()
		};
	}
	function buildAnkiConfig(prefs) {
		return {
			backend: prefs.backend,
			deckName: effectiveDeck(prefs),
			source: prefs.source,
			order: prefs.order,
			count: prefs.count,
			difficulty: prefs.difficulty,
			cardType: prefs.cardType,
			mistakeThreshold: prefs.mistakeThreshold,
			mappings: loadSavedMappings()
		};
	}
	function buildMistakeConfig(prefs, usable) {
		const drillCardKinds = {};
		for (const row of usable) drillCardKinds[row.cardId] = statKind(row);
		return {
			backend: prefs.backend,
			deckName: effectiveDeck(prefs),
			source: prefs.source,
			order: prefs.order,
			count: usable.length,
			difficulty: prefs.difficulty,
			cardType: statKind(usable[0]),
			mistakeThreshold: prefs.mistakeThreshold,
			mistakeBook: true,
			drillCardIds: usable.map((row) => row.cardId),
			drillCardKinds,
			mappings: loadSavedMappings()
		};
	}
	// _fork-build/src/fork/boardLoader.ts
	function isAbort(cause) {
		if (!cause || typeof cause !== "object") return false;
		return cause.name === "AbortError";
	}
	function offlineAlert(cause) {
		return {
			tone: "offline",
			title: "Anki is not answering",
			body: errorMessage(cause, "Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry."),
			actions: [
				{
					action: "retry",
					label: "Retry connection",
					primary: true
				},
				{
					action: "try-demo",
					label: "Try demo deck"
				},
				{
					action: "open-anki",
					label: "Open ANKI"
				}
			]
		};
	}
	function genericErrorAlert(cause) {
		return {
			tone: "error",
			title: "Could not load these cards",
			body: "Something went wrong while building the typing board.",
			detail: errorMessage(cause, "Unknown error"),
			actions: [
				{
					action: "retry",
					label: "Retry",
					primary: true
				},
				{
					action: "open-anki",
					label: "Open ANKI"
				},
				{
					action: "try-demo",
					label: "Try demo deck"
				}
			]
		};
	}
	function emptyPoolAlert(cardType, source) {
		const actions = [];
		if (source !== "whole") actions.push({
			action: "try-whole",
			label: "Load whole deck",
			primary: true
		});
		actions.push({
			action: "open-anki",
			label: "Open ANKI",
			primary: actions.length === 0
		});
		return {
			tone: "empty",
			title: "No typable cards in this pool",
			body: cardType === "sentence" ? "No typable sentences in this pool. Check the sentence field in Field mapping, try another pool, or load the whole deck." : "No typable kanji cards in this pool. A card needs a kanji prompt and a reading or furigana field that parses as kana. Try another pool, check the field mapping, or load the whole deck.",
			actions
		};
	}
	function progressMessage(loaded, total, count) {
		if (total <= 0) return "Loading…";
		const target = count <= 0 ? total : Math.min(total, count);
		if (target <= 0) return "Loading…";
		return `Loading… ${Math.min(loaded, target)} / ${target}`;
	}
	function alertResult(alert, statusText, extra = {}) {
		return {
			status: "alert",
			alert,
			statusText,
			...extra
		};
	}
	async function restoreIfAvailable(options, snapshot, poolKey) {
		const { scope, isStale } = options;
		const result = await restoreSession(snapshot, {
			isStale,
			latestConfig: (base) => latestSessionConfig(base, scope.prefs)
		});
		if (result.status === "stop") return { status: "aborted" };
		if (result.status === "fresh") return null;
		const { cards, config, allStats, sessionId, snapshot: restored } = result.session;
		return {
			status: "restored",
			session: {
				cards,
				config,
				allStats,
				sessionId,
				poolKey,
				restore: restored
			},
			mistakeCount: countMistakes(allStats, config.mistakeThreshold)
		};
	}
	async function buildAndStart(options, poolKey, cardsPromise, config, allStats, mistakeCount, failureStatus, zeroCards) {
		const { scope, isStale } = options;
		let cards;
		try {
			cards = await cardsPromise;
		} catch (cause) {
			if (isStale() || isAbort(cause)) return { status: "aborted" };
			console.error("Could not build the typing board", cause);
			if (cause instanceof AnkiUnavailableError) return alertResult(offlineAlert(cause), failureStatus.offline, {
				offlineError: errorMessage(cause, "Anki is not answering."),
				mistakeCount
			});
			return alertResult(genericErrorAlert(cause), failureStatus.generic, { mistakeCount });
		}
		if (isStale()) return { status: "aborted" };
		if (cards.length === 0) return alertResult(zeroCards.alert, zeroCards.statusText, { mistakeCount });
		const prepared = await createFreshSession(scope.profileId, cards, isStale);
		if (prepared.status === "stop") return { status: "aborted" };
		if (isStale()) return { status: "aborted" };
		return {
			status: "ready",
			session: {
				cards,
				config,
				allStats,
				sessionId: prepared.sessionId,
				poolKey,
				restore: null
			},
			mistakeCount
		};
	}
	async function loadAnkiBoard(options, snapshot, poolKey) {
		const { scope, isStale, onProgress } = options;
		const { prefs, profileId } = scope;
		const backend = prefs.backend;
		const deck = effectiveDeck(prefs);
		if (backend === "anki" && !deck) {
			if (snapshot) {
				await discardSnapshot(profileId);
				if (isStale()) return { status: "aborted" };
			}
			return alertResult({
				tone: "error",
				title: "No deck selected",
				body: "Pick an Anki deck on the ANKI page first, or try the demo deck to start typing right away.",
				actions: [{
					action: "open-anki",
					label: "Open ANKI",
					primary: true
				}, {
					action: "try-demo",
					label: "Try demo deck"
				}]
			}, "No deck selected");
		}
		if (snapshot) {
			const restored = await restoreIfAvailable(options, snapshot, poolKey);
			if (restored) return restored;
			if (isStale()) return { status: "aborted" };
		}
		let allStats = [];
		try {
			allStats = readStats(profileId);
		} catch {
			allStats = [];
		}
		if (isStale()) return { status: "aborted" };
		const mistakeCount = countMistakes(allStats, prefs.mistakeThreshold);
		const config = buildAnkiConfig(prefs);
		return buildAndStart(options, poolKey, buildSessionCards(getDeckSource(backend), config, allStats, Date.now(), Math.random, {
			signal: options.signal,
			profileId,
			onProgress: (loaded, _examined, total) => {
				if (isStale()) return;
				onProgress(progressMessage(loaded, total, config.count));
			}
		}), config, allStats, mistakeCount, {
			offline: "Anki offline",
			generic: "Could not load cards"
		}, {
			alert: emptyPoolAlert(config.cardType, config.source),
			statusText: "No cards loaded"
		});
	}
	async function loadMistakeBoard(options, snapshot, poolKey) {
		const { scope, isStale, onProgress } = options;
		const { prefs, profileId, mistakeKind } = scope;
		if (snapshot) {
			const restored = await restoreIfAvailable(options, snapshot, poolKey);
			if (restored) return restored;
			if (isStale()) return { status: "aborted" };
		}
		let allStats;
		try {
			allStats = readStats(profileId);
		} catch (cause) {
			if (isStale()) return { status: "aborted" };
			return alertResult({
				tone: "error",
				title: "Could not read local history",
				body: "The Mistake Book is stored in this browser and could not be read.",
				detail: errorMessage(cause, "Unknown error"),
				actions: [{
					action: "retry",
					label: "Retry",
					primary: true
				}]
			}, "Could not read local history");
		}
		if (isStale()) return { status: "aborted" };
		const backend = prefs.backend;
		const threshold = prefs.mistakeThreshold;
		const rowsAll = mistakeRows(allStats, threshold);
		const mistakeCount = rowsAll.length;
		if (rowsAll.length === 0) return alertResult({
			tone: "empty",
			title: "No Mistake Book words yet",
			body: `Words join the Mistake Book once their cumulative misses reach ${threshold}. A wrong key adds 1 miss on Normal and ${threshold} on Expert.`,
			actions: [{
				action: "mode",
				value: "anki",
				label: "Back to deck pool",
				primary: true
			}, {
				action: "open-config",
				label: "Open Config"
			}]
		}, "No Mistake Book words yet", { mistakeCount });
		const rowsKind = filterRowsByKind(rowsAll, mistakeKind);
		if (rowsKind.length === 0) return alertResult({
			tone: "empty",
			title: "No matching Mistake Book words",
			body: `The Mistake Book has ${rowsAll.length} word${rowsAll.length === 1 ? "" : "s"}, but none of type ${mistakeKind === "word" ? "Word" : "Sentence"}. Switch Type to All, or head back to the deck pool.`,
			actions: [{
				action: "mode",
				value: "anki",
				label: "Back to deck pool",
				primary: true
			}, {
				action: "open-config",
				label: "Open Config"
			}]
		}, "No matching Mistake Book words", { mistakeCount });
		const usable = filterDrillCardsForBackend(backend, sortMistakeRows(rowsKind, prefs.order, Date.now()));
		if (usable.length === 0) return alertResult({
			tone: "empty",
			title: "Only demo-deck rows here",
			body: "These Mistake Book rows come from the demo deck, so Anki cannot load them. Switch to the demo deck to review them.",
			actions: [
				{
					action: "try-demo",
					label: "Try demo deck",
					primary: true
				},
				{
					action: "mode",
					value: "anki",
					label: "Back to deck pool"
				},
				{
					action: "open-anki",
					label: "Open ANKI"
				}
			]
		}, "No usable Mistake Book cards", { mistakeCount });
		const config = buildMistakeConfig(prefs, usable);
		return buildAndStart(options, poolKey, buildSessionCards(getDeckSource(backend), config, allStats, Date.now(), Math.random, {
			signal: options.signal,
			profileId,
			onProgress: (loaded, _examined, total) => {
				if (isStale()) return;
				onProgress(progressMessage(loaded, total, usable.length));
			}
		}), config, allStats, mistakeCount, {
			offline: "Anki offline",
			generic: "Could not load Mistake Book cards"
		}, {
			alert: {
				tone: "empty",
				title: "Could not load Mistake Book cards",
				body: "Anki returned no usable cards for these rows. Refresh the book, or review from the deck pool instead.",
				actions: [
					{
						action: "retry",
						label: "Refresh",
						primary: true
					},
					{
						action: "open-anki",
						label: "Open ANKI"
					},
					{
						action: "mode",
						value: "anki",
						label: "Back to deck pool"
					}
				]
			},
			statusText: "Could not load Mistake Book cards"
		});
	}
	/** Prepare, restore or build the board for the given scope. Never touches the DOM. */
	async function loadBoardData(options) {
		const { scope, isStale } = options;
		const poolKey = currentPoolKey(scope);
		const snapshot = await prepareSnapshot({
			profileId: scope.profileId,
			poolKey,
			poolMode: scope.poolMode
		}, options.fresh);
		if (isStale()) return { status: "aborted" };
		if (snapshot) options.onProgress("Restoring board…");
		else if (scope.poolMode === "anki" && scope.prefs.backend === "anki") options.onProgress("Checking Anki…");
		else options.onProgress("Loading…");
		if (scope.poolMode === "mistakes") return loadMistakeBoard(options, snapshot, poolKey);
		return loadAnkiBoard(options, snapshot, poolKey);
	}
	// _fork-build/src/lib/typingQueue.ts
	/**
	* Endless review cycles over a fixed list of loaded cards.
	*
	* The cursor points at the active card. Clearing a card correctly marks it done for this
	* cycle; once every card has been cleared once the cycle is complete, the marks reset and
	* the next cycle begins. A wrong key never clears a card and never moves the cursor, so
	* the same card stays active until it is typed correctly.
	*/
	var CycleQueue = class {
		items;
		cursor = 0;
		cleared = /* @__PURE__ */ new Set();
		cycleCount = 0;
		constructor(items) {
			this.items = items;
		}
		get size() {
			return this.items.length;
		}
		/** Completed full passes through the loaded cards. */
		get cycle() {
			return this.cycleCount;
		}
		get clearedCount() {
			return this.cleared.size;
		}
		get remaining() {
			return Math.max(0, this.items.length - this.cleared.size);
		}
		currentIndex() {
			return this.items.length === 0 ? -1 : this.cursor;
		}
		current() {
			return this.items.length === 0 ? null : this.items[this.cursor];
		}
		/** Index of the card `offset` places after the active one, wrapping around. */
		indexAtOffset(offset) {
			const size = this.items.length;
			if (size === 0) return -1;
			return ((this.cursor + offset) % size + size) % size;
		}
		cardAtOffset(offset) {
			const index = this.indexAtOffset(offset);
			return index < 0 ? null : this.items[index];
		}
		/** True when the card at `index` has already been cleared in the current cycle. */
		isCleared(index) {
			return this.cleared.has(index);
		}
		/** Snapshot the cursor, cleared marks and completed cycle count. */
		exportState() {
			return {
				cursor: this.cursor,
				cleared: [...this.cleared].sort((a, b) => a - b),
				cycleCount: this.cycleCount
			};
		}
		/** Restore a snapshot; invalid values are clamped or ignored. */
		restoreState(state) {
			const size = this.items.length;
			if (size === 0) {
				this.cursor = 0;
				this.cleared.clear();
				this.cycleCount = 0;
				return;
			}
			const rawCursor = Number(state?.cursor);
			this.cursor = Number.isFinite(rawCursor) ? Math.min(size - 1, Math.max(0, Math.trunc(rawCursor))) : 0;
			this.cleared.clear();
			if (Array.isArray(state?.cleared)) for (const value of state.cleared) {
				const index = Number(value);
				if (Number.isInteger(index) && index >= 0 && index < size) this.cleared.add(index);
			}
			if (this.cleared.size >= size) this.cleared.clear();
			const rawCycle = Number(state?.cycleCount);
			this.cycleCount = Number.isFinite(rawCycle) ? Math.max(0, Math.trunc(rawCycle)) : 0;
		}
		/** Move to the next card. The active card goes to the back of the queue. */
		advance() {
			if (this.items.length === 0) return;
			this.cursor = (this.cursor + 1) % this.items.length;
		}
		/**
		* Mark the card at `index` as cleared this cycle. Returns true when that was the last
		* uncleared card: the cycle count goes up and the marks reset for the next cycle.
		*/
		clearAt(index) {
			if (this.items.length === 0) return false;
			this.cleared.add(index);
			if (this.cleared.size >= this.items.length) {
				this.cleared.clear();
				this.cycleCount += 1;
				return true;
			}
			return false;
		}
	};
	// _fork-build/src/fork/typingSession.ts
	function commonPrefixLength(a, b) {
		const left = [...a.toLowerCase()];
		const right = [...b.toLowerCase()];
		let index = 0;
		while (index < left.length && index < right.length && left[index] === right[index]) index += 1;
		return index;
	}
	function normalizeWhitespaceFree(text) {
		return text.replace(/\s+/g, "");
	}
	function sentenceIsPending(raw, normalized, accepted) {
		const rawLower = normalizeWhitespaceFree(raw.normalize("NFKC").toLowerCase());
		let typedRomaji = "";
		try {
			typedRomaji = normalizeWhitespaceFree(toRomaji(normalized).toLowerCase());
		} catch {
			typedRomaji = "";
		}
		return accepted.some((reading) => {
			if (reading.startsWith(normalized)) return true;
			let readingRomaji = "";
			try {
				readingRomaji = normalizeWhitespaceFree(toRomaji(reading).toLowerCase());
			} catch {
				readingRomaji = "";
			}
			if (!readingRomaji) return false;
			return readingRomaji.startsWith(rawLower) || typedRomaji !== "" && readingRomaji.startsWith(typedRomaji);
		});
	}
	/**
	* Typing session state and history: queue, inputs, stats, touches, meanings,
	* timing, snapshot metadata and the finish summary. No DOM access.
	*/
	var TypingSession = class {
		cards;
		queue;
		sessionId;
		profileId;
		poolKey;
		poolMode;
		mistakeKind;
		baseConfig;
		callbacks;
		stats = /* @__PURE__ */ new Map();
		touches = /* @__PURE__ */ new Map();
		meaningOpenSet;
		meaningClosedSet;
		startedAt;
		elapsedBaseMs;
		_difficulty;
		_threshold;
		_romajiOn;
		_allMeanings;
		_activeSlot = 0;
		_lockState = "none";
		_finished = false;
		_disposed = false;
		_attemptToken = 0;
		_typedTotal;
		_missesTotal;
		lastMistakeCount = -1;
		wordSession = null;
		sentenceRaw = "";
		cardStartedAt;
		constructor(options) {
			const restore = options.restore ?? null;
			this.cards = options.cards;
			this.queue = new CycleQueue(options.cards);
			if (restore) this.queue.restoreState(restore.queue);
			this.sessionId = options.sessionId;
			this.profileId = options.profileId;
			this.poolKey = options.poolKey;
			this.poolMode = options.poolMode;
			this.mistakeKind = options.mistakeKind;
			this.baseConfig = options.config;
			this.callbacks = {
				onKeySound: options.onKeySound,
				onChange: options.onChange,
				onCorrect: options.onCorrect,
				onMistakeCount: options.onMistakeCount,
				onStatsError: options.onStatsError
			};
			for (const row of options.initialStats) this.stats.set(row.cardId, row);
			this._difficulty = options.config.difficulty;
			this._threshold = Math.max(1, Math.round(options.config.mistakeThreshold));
			this._romajiOn = restore ? restore.romajiOn : true;
			this.meaningOpenSet = new Set(restore ? restore.meaningOpen : []);
			this.meaningClosedSet = new Set(restore ? restore.meaningClosed : []);
			this._allMeanings = restore ? restore.allMeanings : false;
			this._typedTotal = restore ? restore.typedTotal : 0;
			this._missesTotal = restore ? restore.missesTotal : 0;
			if (restore) for (const entry of restore.touches) this.touches.set(entry.cardId, {
				misses: entry.misses,
				firstKind: entry.firstKind,
				firstMs: entry.firstMs
			});
			this.elapsedBaseMs = restore ? Math.max(0, restore.elapsedMs) : 0;
			const now = performance.now();
			this.startedAt = now;
			this.cardStartedAt = now;
		}
		get lockState() {
			return this._lockState;
		}
		get activeSlot() {
			return this._activeSlot;
		}
		get finished() {
			return this._finished;
		}
		get attemptToken() {
			return this._attemptToken;
		}
		get typedTotal() {
			return this._typedTotal;
		}
		get romajiOn() {
			return this._romajiOn;
		}
		get allMeanings() {
			return this._allMeanings;
		}
		get meaningOpen() {
			return this.meaningOpenSet;
		}
		get meaningClosed() {
			return this.meaningClosedSet;
		}
		currentCard() {
			return this.queue.current();
		}
		statFor(cardId) {
			return this.stats.get(cardId);
		}
		setActiveSlot(slot) {
			this._activeSlot = slot;
		}
		advanceSlot() {
			this._activeSlot += 1;
		}
		lockRow() {
			this._lockState = "row";
		}
		clearLock() {
			this._lockState = "none";
		}
		notifyMistakeCount(force = false) {
			const count = countMistakes([...this.stats.values()], this._threshold);
			if (!force && count === this.lastMistakeCount) return;
			this.lastMistakeCount = count;
			this.callbacks.onMistakeCount?.(count);
		}
		inputDisplay() {
			if (this._finished || this._disposed || this._lockState !== "none") return {
				chars: [],
				wrong: 0
			};
			const card = this.queue.current();
			if (!card) return {
				chars: [],
				wrong: 0
			};
			if (isSentenceCard(card)) return {
				chars: [...normalizeSentenceAnswer(this.sentenceRaw)],
				wrong: 0
			};
			if (!this.wordSession) return {
				chars: [],
				wrong: 0
			};
			const state = this.wordSession.getState();
			return {
				chars: state.typed,
				wrong: state.wrong
			};
		}
		liveDisplay() {
			if (this._finished || this._disposed || this._lockState !== "none" || !this.wordSession) return null;
			const state = this.wordSession.getState();
			return {
				typed: state.typed,
				wrong: state.wrong
			};
		}
		touch(cardId) {
			let entry = this.touches.get(cardId);
			if (!entry) {
				entry = {
					misses: 0,
					firstKind: null,
					firstMs: 0
				};
				this.touches.set(cardId, entry);
			}
			return entry;
		}
		currentElapsedMs() {
			return Math.max(0, Math.round(this.elapsedBaseMs + Math.max(0, performance.now() - this.startedAt)));
		}
		notifyChange() {
			if (this._disposed) return;
			this.callbacks.onChange?.();
		}
		/** Build the resumable snapshot; field mappings are overlaid fresh on restore. */
		snapshotMeta() {
			const now = performance.now();
			const rowLocked = this._lockState === "row";
			const unlocked = this._lockState === "none";
			const activeCard = this.queue.current();
			const wordTyped = unlocked && this.wordSession && activeCard && !isSentenceCard(activeCard) ? this.wordSession.getTypedDisplay() : "";
			const sentenceValue = unlocked ? this.sentenceRaw : "";
			return {
				version: 1,
				sessionId: this.sessionId,
				profileId: this.profileId,
				poolKey: this.poolKey,
				poolMode: this.poolMode,
				mistakeKind: this.mistakeKind,
				config: configForSnapshot(this.baseConfig, this._difficulty, this._threshold),
				queue: this.queue.exportState(),
				activeSlot: rowLocked ? 0 : this._activeSlot,
				typedTotal: this._typedTotal,
				missesTotal: this._missesTotal,
				touches: [...this.touches.entries()].map(([cardId, entry]) => ({
					cardId,
					misses: entry.misses,
					firstKind: entry.firstKind,
					firstMs: entry.firstMs
				})),
				allMeanings: this._allMeanings,
				meaningOpen: [...this.meaningOpenSet],
				meaningClosed: [...this.meaningClosedSet],
				elapsedMs: this.currentElapsedMs(),
				cardElapsedMs: this._lockState === "none" ? Math.max(0, Math.round(now - this.cardStartedAt)) : 0,
				wordTyped,
				sentenceRaw: sentenceValue,
				romajiOn: this._romajiOn,
				savedAt: Date.now()
			};
		}
		/** Prepare the active card; returns the hidden mobile input seed. */
		startCard(restored) {
			if (this._finished || this._disposed) return "";
			const card = this.queue.current();
			if (!card) return "";
			this._attemptToken += 1;
			const token = this._attemptToken;
			this.cardStartedAt = performance.now() - Math.max(0, Math.round(restored?.cardElapsedMs ?? 0));
			this.sentenceRaw = "";
			let mobileSeed = "";
			if (isSentenceCard(card)) {
				this.wordSession = null;
				if (restored?.sentenceRaw) {
					this.sentenceRaw = restored.sentenceRaw;
					mobileSeed = restored.sentenceRaw;
				}
			} else {
				const word = wordForCard(card);
				const canonical = typedRomajiFor(word);
				const wordSession = new WordTypingSession(word, {
					keepMistakes: false,
					onKeySound: () => this.callbacks.onKeySound?.(),
					onDisplayChange: () => {
						if (token !== this._attemptToken || this._lockState !== "none" || this._finished || this._disposed) return;
						this.notifyChange();
					},
					onMistake: (typed) => {
						if (token !== this._attemptToken || this._lockState !== "none" || this._finished || this._disposed) return;
						const valid = commonPrefixLength(typed, canonical);
						this.handleWrong(card, Math.max(1, typed.length - valid));
					},
					onComplete: () => {
						if (token !== this._attemptToken || this._lockState !== "none" || this._finished || this._disposed) return;
						this.handleCorrect(card);
					}
				});
				this.wordSession = wordSession;
				if (restored?.wordTyped) {
					wordSession.restoreTyped(restored.wordTyped);
					mobileSeed = wordSession.getTypedDisplay();
				}
			}
			this.notifyChange();
			return mobileSeed;
		}
		typeKey(key) {
			if (this._lockState !== "none" || this._finished || this._disposed) return;
			const card = this.queue.current();
			if (!card) return;
			if (isSentenceCard(card)) {
				if (key === "Backspace") {
					this.callbacks.onKeySound?.();
					if (!this.sentenceRaw) return;
					this.sentenceRaw = [...this.sentenceRaw].slice(0, -1).join("");
					this.notifyChange();
					return;
				}
				if (key.length !== 1) return;
				this.callbacks.onKeySound?.();
				this.sentenceRaw += key;
				this.processSentenceRaw(card);
				return;
			}
			if (key !== "Backspace" && key.length !== 1) return;
			this.wordSession?.handleKey(key);
		}
		processSentenceRaw(card) {
			if (this._lockState !== "none" || this._finished || this._disposed) return;
			const raw = this.sentenceRaw;
			const normalized = normalizeSentenceAnswer(raw);
			if (!normalized) {
				this.notifyChange();
				return;
			}
			const accepted = card.accepted;
			if (accepted.includes(normalized)) {
				this.handleCorrect(card);
				return;
			}
			if (sentenceIsPending(raw, normalized, accepted)) {
				this.notifyChange();
				return;
			}
			this.sentenceRaw = "";
			this.handleWrong(card, 1);
		}
		handleWrong(card, wrongCount) {
			if (this._lockState !== "none" || this._finished || this._disposed) return;
			this._attemptToken += 1;
			this._lockState = "wrong";
			const elapsedMs = Math.max(0, Math.round(performance.now() - this.cardStartedAt));
			this._missesTotal += 1;
			const entry = this.touch(card.cardId);
			entry.misses += 1;
			if (entry.firstKind === null) {
				entry.firstKind = "miss";
				entry.firstMs = elapsedMs;
			}
			const result = recordAttempt(card, this.stats.get(card.cardId), {
				firstTry: "miss",
				elapsedMs,
				now: Date.now(),
				missWeight: missWeightFor(this._difficulty, this._threshold)
			}, this.profileId);
			this.stats.set(card.cardId, result.stat);
			if (result.error) this.callbacks.onStatsError?.(result.error);
			this.notifyMistakeCount();
			this.wordSession = null;
			this.sentenceRaw = "";
			this.notifyChange();
		}
		handleCorrect(card) {
			if (this._lockState !== "none" || this._finished || this._disposed) return;
			this._attemptToken += 1;
			const elapsedMs = Math.max(0, Math.round(performance.now() - this.cardStartedAt));
			const result = recordAttempt(card, this.stats.get(card.cardId), {
				firstTry: "correct",
				elapsedMs,
				now: Date.now()
			}, this.profileId);
			this.stats.set(card.cardId, result.stat);
			if (result.error) this.callbacks.onStatsError?.(result.error);
			const entry = this.touch(card.cardId);
			if (entry.firstKind === null) {
				entry.firstKind = "correct";
				entry.firstMs = elapsedMs;
			}
			this._typedTotal += 1;
			const clearedIndex = this.queue.currentIndex();
			const cycleDone = this.queue.clearAt(clearedIndex);
			this.queue.advance();
			this.wordSession = null;
			this.sentenceRaw = "";
			this.callbacks.onCorrect?.({
				card,
				cycleDone,
				cycle: this.queue.cycle
			});
			this.notifyChange();
		}
		toggleMeaning(cardId) {
			if (this._finished || this._disposed) return;
			toggleMeaningShown(cardId, this.meaningClosedSet, this.meaningOpenSet, this._allMeanings);
			this.notifyChange();
		}
		toggleAllMeanings() {
			if (this._finished || this._disposed) return;
			this._allMeanings = !this._allMeanings;
			this.notifyChange();
		}
		toggleRomaji() {
			if (this._finished || this._disposed) return;
			this._romajiOn = !this._romajiOn;
			this.notifyChange();
		}
		setDifficulty(next) {
			if (this._finished || this._disposed || this._difficulty === next) return;
			this._difficulty = next;
			this.notifyChange();
		}
		setThreshold(next) {
			if (this._finished || this._disposed) return;
			const value = Math.max(1, Math.round(next));
			if (value === this._threshold) return;
			this._threshold = value;
			this.notifyMistakeCount();
			this.notifyChange();
		}
		finish() {
			if (this._finished || this._disposed) return null;
			this._finished = true;
			this._attemptToken += 1;
			this._lockState = "none";
			this.wordSession = null;
			const outcomes = [];
			for (const card of this.cards) {
				const entry = this.touches.get(card.cardId);
				if (!entry || entry.firstKind === null) continue;
				outcomes.push({
					card,
					firstTry: entry.firstKind,
					elapsedMs: Math.max(0, Math.round(entry.firstMs)),
					misses: entry.misses
				});
			}
			const clean = outcomes.filter((outcome) => outcome.firstTry === "correct").length;
			const summary = {
				wordsTyped: this._typedTotal,
				misses: this._missesTotal,
				clean,
				unique: outcomes.length,
				loaded: this.cards.length,
				cycles: this.queue.cycle,
				elapsedMs: this.currentElapsedMs(),
				outcomes
			};
			clearSessionSnapshot(this.profileId, this.sessionId);
			return summary;
		}
		dispose() {
			if (this._disposed) return;
			this._disposed = true;
			this._attemptToken += 1;
			this.wordSession = null;
			this._lockState = "none";
		}
	};
	// _fork-build/src/fork/typing.ts
	/** How long the finished top row stays visible before it is removed and the next row rises. */
	const ROW_LOCK_MS = 180;
	/** How long the active word stays locked and shaking after a wrong key. */
	const WRONG_LOCK_MS = 450;
	const TOAST_MS = 1600;
	function isTouchPointer() {
		try {
			return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
		} catch {
			return false;
		}
	}
	/**
	* The live TangoType-style typing board.
	*
	* Fixed slots form a contiguous cyclic window of the loaded cards. The active word sits
	* in the top row; a correct answer fades its tile in place and moves to the tile on its
	* right. When the row is used up it fades out, the remaining rows shift up and a fresh
	* row enters at the bottom. A wrong key shakes the active tile and keeps the same word
	* active after a short lock. Clearing every card finishes a cycle; the loop continues.
	*/
	function mountBoard(stage, props) {
		const restore = props.restore ?? null;
		const boardEl = createBoardElement(props.cards.length);
		stage.appendChild(boardEl);
		const gridEl = boardEl.querySelector("#tt-grid");
		const inputBoxEl = boardEl.querySelector("#tt-input-box");
		const inputTextEl = boardEl.querySelector("#tt-input-text");
		const mobileInput = boardEl.querySelector("#tt-mobile-input");
		const wordsTypedEl = boardEl.querySelector("#tt-words-typed");
		const cycleEl = boardEl.querySelector("#tt-cycle");
		const toastEl = boardEl.querySelector("#tt-toast");
		const focusExitEl = boardEl.querySelector("#tt-focus-exit");
		const endTestEl = boardEl.querySelector("#tt-end-test");
		const hasSentenceCards = props.cards.some(isSentenceCard);
		let appearance = getAppearance();
		let fontClass = appearance.font;
		let currentCols = 6;
		let destroyed = false;
		let focusMode = false;
		let lastPointerX = null;
		let lastPointerY = null;
		let wrongTimer = null;
		let rowTimer = null;
		let toastTimer = null;
		let mobileInputLast = "";
		/** Persistent slot tiles, ordered row by row from the top-left slot. */
		const tiles = [];
		const session = new TypingSession({
			cards: props.cards,
			config: props.config,
			initialStats: props.initialStats,
			sessionId: props.sessionId,
			profileId: props.profileId,
			poolKey: props.poolKey,
			poolMode: props.poolMode,
			mistakeKind: props.mistakeKind,
			restore,
			onKeySound: () => playKeySound(),
			onChange: () => {
				render();
				scheduleSnapshot();
			},
			onCorrect: (result) => handleCorrectResult(result),
			onMistakeCount: (count) => {
				if (!destroyed) props.onMistakeCount(count);
			},
			onStatsError: (error) => {
				console.error("Could not save typing stats", error);
			}
		});
		function render() {
			if (destroyed) return;
			const active = session.lockState === "row" ? null : tiles[session.activeSlot] ?? null;
			for (const tile of tiles) {
				const wrong = session.lockState === "wrong" && tile === active;
				tile.el.classList.toggle("tt-wrong", wrong);
				tile.el.classList.toggle("tt-shake", wrong);
			}
			syncActiveTileDom(tiles, active);
			syncMeaningsDom(tiles, session.meaningClosed, session.meaningOpen, session.allMeanings);
			syncTileHistory(tiles, (cardId) => session.statFor(cardId));
			updateRomajiDom(tiles, active, session.liveDisplay());
			const input = session.inputDisplay();
			renderInputChars(inputBoxEl, inputTextEl, input.chars, input.wrong);
			wordsTypedEl.textContent = String(session.typedTotal);
			cycleEl.textContent = String(session.queue.cycle + 1);
			boardEl.classList.toggle("tt-hide-romaji", !session.romajiOn);
		}
		function applyAppearanceToBoard() {
			const applied = applyBoardAppearance(boardEl, appearance, hasSentenceCards, session.romajiOn);
			fontClass = applied.fontClass;
			currentCols = applied.cols;
		}
		function showToast(text) {
			toastEl.textContent = text;
			toastEl.classList.add("is-visible");
			if (toastTimer !== null) clearTimeout(toastTimer);
			toastTimer = window.setTimeout(() => {
				toastTimer = null;
				toastEl.classList.remove("is-visible");
			}, TOAST_MS);
		}
		function scheduleSnapshot() {
			if (destroyed || session.finished) return;
			saveSnapshotMeta(session.snapshotMeta());
		}
		function saveSnapshotImmediate() {
			if (destroyed || session.finished) return;
			saveSnapshotMeta(session.snapshotMeta(), true);
		}
		/**
		* Build (or rebuild) the visible cyclic window around the current cursor. The window
		* holds W = min(rows * cols, cards.length) contiguous slots starting at the cursor,
		* or around `savedSlot` when restoring.
		*/
		function populateTiles(savedSlot) {
			const rows = clamp(Math.round(appearance.rowCount), ROW_LIMITS.min, ROW_LIMITS.max);
			const built = buildWindowTiles(session.cards, session.queue, fontClass, rows, currentCols, savedSlot);
			tiles.length = 0;
			tiles.push(...built.tiles);
			session.setActiveSlot(built.activeSlot);
			layoutRows(gridEl, tiles, currentCols);
		}
		function rebuildAroundCursor() {
			if (destroyed || session.finished) return;
			const wasLock = session.lockState;
			if (wasLock === "row") {
				if (rowTimer !== null) {
					clearTimeout(rowTimer);
					rowTimer = null;
				}
				session.clearLock();
			}
			populateTiles();
			if (wasLock === "wrong") {
				resetMobileInput();
				render();
				return;
			}
			if (wasLock === "row") {
				restartCard();
				return;
			}
			render();
		}
		function resetMobileInput(seed = "") {
			mobileInput.value = seed;
			mobileInputLast = seed;
		}
		function restartCard(restored) {
			resetMobileInput(session.startCard(restored));
		}
		function scheduleWrongTimer() {
			if (wrongTimer !== null) clearTimeout(wrongTimer);
			wrongTimer = window.setTimeout(() => {
				wrongTimer = null;
				if (destroyed || session.finished) return;
				if (session.lockState !== "wrong") return;
				session.clearLock();
				restartCard();
			}, WRONG_LOCK_MS);
		}
		function scheduleRowTimer() {
			if (rowTimer !== null) clearTimeout(rowTimer);
			rowTimer = window.setTimeout(() => {
				rowTimer = null;
				if (destroyed || session.finished) return;
				if (session.lockState !== "row") return;
				finishRowLock();
			}, ROW_LOCK_MS);
		}
		function handleCorrectResult(result) {
			const tile = tiles[session.activeSlot] ?? null;
			if (tile) {
				tile.el.classList.remove("tt-active", "tt-wrong", "tt-shake");
				tile.el.classList.add("is-correct");
			}
			if (result.cycleDone) {
				showToast(`Cycle ${result.cycle} complete`);
				for (const visible of tiles) if (!visible.el.classList.contains("is-correct")) visible.el.classList.remove("is-cleared");
			}
			const topRowLength = Math.min(currentCols, tiles.length);
			const rowDone = session.activeSlot >= topRowLength - 1;
			resetMobileInput();
			if (rowDone) {
				session.lockRow();
				scheduleRowTimer();
			} else {
				session.advanceSlot();
				restartCard();
			}
		}
		/** Drop the finished top row, let the remaining rows rise and append a fresh row. */
		function finishRowLock() {
			if (destroyed || session.finished) return;
			session.clearLock();
			const oldLength = tiles.length;
			if (oldLength === 0) return;
			const rowLength = Math.min(currentCols, oldLength);
			const removed = tiles.splice(0, rowLength);
			for (const tile of removed) tile.el.remove();
			tiles.push(...buildTileRange(session.cards, session.queue, fontClass, tiles.length, rowLength));
			session.setActiveSlot(0);
			layoutRows(gridEl, tiles, currentCols);
			restartCard();
		}
		function handleAnswerKey(key) {
			if (destroyed || session.finished || session.lockState !== "none") return;
			if (!session.currentCard()) return;
			if (key !== "Backspace" && key.length === 1) enterFocusMode();
			session.typeKey(key);
			if (session.lockState === "wrong") {
				resetMobileInput();
				scheduleWrongTimer();
			}
		}
		function readMobileInput() {
			if (destroyed || session.finished) return;
			const incoming = mobileInput.value;
			if (session.lockState === "row") {
				if (rowTimer !== null) {
					clearTimeout(rowTimer);
					rowTimer = null;
				}
				finishRowLock();
			}
			if (session.lockState !== "none") {
				mobileInput.value = "";
				mobileInputLast = "";
				return;
			}
			mobileInput.value = incoming;
			const now = incoming;
			const before = mobileInputLast;
			mobileInputLast = now;
			const token = session.attemptToken;
			let shared = 0;
			while (shared < now.length && shared < before.length && now[shared] === before[shared]) shared += 1;
			for (let i = before.length - shared; i > 0; i -= 1) {
				handleAnswerKey("Backspace");
				if (token !== session.attemptToken) return;
			}
			for (const ch of now.slice(shared)) {
				handleAnswerKey(ch);
				if (token !== session.attemptToken) return;
			}
			if (now.length > 64) {
				mobileInput.value = "";
				mobileInputLast = "";
			}
		}
		function enterFocusMode() {
			if (focusMode || destroyed || session.finished) return;
			focusMode = true;
			document.body.classList.add("tt-focus-mode");
		}
		function exitFocusMode() {
			if (!focusMode) return;
			focusMode = false;
			document.body.classList.remove("tt-focus-mode");
		}
		function onMouseMove(event) {
			if (destroyed) return;
			const x = event.clientX;
			const y = event.clientY;
			const moved = lastPointerX === null || x !== lastPointerX || y !== lastPointerY;
			lastPointerX = x;
			lastPointerY = y;
			if (moved && focusMode) exitFocusMode();
		}
		function finish() {
			if (destroyed || session.finished) return;
			if (wrongTimer !== null) {
				clearTimeout(wrongTimer);
				wrongTimer = null;
			}
			if (rowTimer !== null) {
				clearTimeout(rowTimer);
				rowTimer = null;
			}
			exitFocusMode();
			const summary = session.finish();
			if (summary) props.onFinish(summary);
		}
		function toggleRomaji() {
			session.toggleRomaji();
		}
		function overlaysOpen() {
			const palette = document.getElementById("palette-overlay");
			if (palette && !palette.hidden) return true;
			const modal = document.getElementById("profile-modal");
			if (modal && !modal.hidden) return true;
			return false;
		}
		function onKeyDown(event) {
			if (destroyed || session.finished || event.isComposing) return;
			const target = event.target;
			if (target) {
				const tag = target.tagName;
				if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || target.isContentEditable) return;
			}
			if (overlaysOpen()) return;
			if (event.key === "Shift") {
				if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) session.toggleAllMeanings();
				return;
			}
			const mod = event.ctrlKey || event.metaKey;
			if (mod && event.key === "Enter") {
				event.preventDefault();
				finish();
				return;
			}
			if (event.key === "Tab") {
				if (event.ctrlKey || event.metaKey || event.altKey) return;
				event.preventDefault();
				toggleRomaji();
				return;
			}
			if (event.key === "Escape") {
				if (focusMode) {
					event.preventDefault();
					exitFocusMode();
				}
				return;
			}
			if (mod || event.altKey) return;
			if (session.lockState === "row") {
				if (event.key.length === 1) {
					event.preventDefault();
					if (rowTimer !== null) {
						clearTimeout(rowTimer);
						rowTimer = null;
					}
					finishRowLock();
					handleAnswerKey(event.key);
					return;
				}
				if (event.key === "Backspace") {
					event.preventDefault();
					return;
				}
				return;
			}
			if (session.lockState !== "none") {
				if (event.key.length === 1 || event.key === "Backspace") event.preventDefault();
				return;
			}
			if (event.key === "Backspace") {
				event.preventDefault();
				handleAnswerKey("Backspace");
				return;
			}
			if (event.key.length === 1) {
				event.preventDefault();
				handleAnswerKey(event.key);
			}
		}
		function onWindowBlur() {
			if (destroyed) return;
			saveSnapshotImmediate();
		}
		function onVisibilityChange() {
			if (destroyed) return;
			if (document.visibilityState === "hidden") saveSnapshotImmediate();
		}
		function onPageHide() {
			if (destroyed) return;
			saveSnapshotImmediate();
		}
		function onBoardClick(event) {
			const target = event.target;
			if (!target) return;
			const tileEl = target.closest(".tt-tile");
			if (tileEl && gridEl.contains(tileEl)) {
				const tile = tiles.find((entry) => entry.el === tileEl);
				if (tile) session.toggleMeaning(tile.card.cardId);
			} else if (target.closest("button, a, input, select, textarea")) return;
			if (isTouchPointer()) {
				mobileInput.focus({ preventScroll: true });
				return;
			}
			if (document.activeElement instanceof HTMLElement && document.activeElement !== mobileInput) document.activeElement.blur();
		}
		function onResize() {
			if (destroyed || session.finished) return;
			applyAppearanceToBoard();
			rebuildAroundCursor();
		}
		const unsubscribeAppearance = onAppearanceChange((settings) => {
			if (destroyed) return;
			appearance = settings;
			applyAppearanceToBoard();
			rebuildAroundCursor();
		});
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("blur", onWindowBlur);
		window.addEventListener("mousemove", onMouseMove, { passive: true });
		window.addEventListener("pagehide", onPageHide);
		document.addEventListener("visibilitychange", onVisibilityChange);
		window.addEventListener("resize", onResize);
		mobileInput.addEventListener("input", readMobileInput);
		boardEl.addEventListener("click", onBoardClick);
		focusExitEl.addEventListener("click", exitFocusMode);
		endTestEl.addEventListener("click", finish);
		applyAppearanceToBoard();
		loadKanjiYomi();
		session.notifyMistakeCount(true);
		if (restore) {
			populateTiles(restore.activeSlot);
			restartCard({
				wordTyped: restore.wordTyped,
				sentenceRaw: restore.sentenceRaw,
				cardElapsedMs: restore.cardElapsedMs
			});
		} else {
			populateTiles();
			restartCard();
		}
		return {
			destroy(options) {
				if (destroyed) return;
				const keepSnapshot = options?.keepSnapshot !== false;
				if (!session.finished && keepSnapshot) saveSnapshotImmediate();
				destroyed = true;
				session.dispose();
				if (wrongTimer !== null) {
					clearTimeout(wrongTimer);
					wrongTimer = null;
				}
				if (rowTimer !== null) {
					clearTimeout(rowTimer);
					rowTimer = null;
				}
				if (toastTimer !== null) {
					clearTimeout(toastTimer);
					toastTimer = null;
				}
				exitFocusMode();
				if (!keepSnapshot) clearSessionSnapshot(session.profileId, session.sessionId);
				unsubscribeAppearance();
				window.removeEventListener("keydown", onKeyDown);
				window.removeEventListener("blur", onWindowBlur);
				window.removeEventListener("mousemove", onMouseMove);
				window.removeEventListener("pagehide", onPageHide);
				document.removeEventListener("visibilitychange", onVisibilityChange);
				window.removeEventListener("resize", onResize);
				mobileInput.removeEventListener("input", readMobileInput);
				boardEl.removeEventListener("click", onBoardClick);
				focusExitEl.removeEventListener("click", exitFocusMode);
				endTestEl.removeEventListener("click", finish);
				boardEl.remove();
			},
			setDifficulty(next) {
				session.setDifficulty(next);
			},
			setThreshold(next) {
				session.setThreshold(next);
			},
			focus() {
				if (destroyed) return;
				if (isTouchPointer()) {
					mobileInput.focus({ preventScroll: true });
					return;
				}
				const active = document.activeElement;
				if (active instanceof HTMLElement && active !== document.body && active !== mobileInput) active.blur();
			}
		};
	}
	// _fork-build/src/fork/type.ts
	const SOURCES = [
		{
			value: "whole",
			label: "Whole deck"
		},
		{
			value: "due-today",
			label: "Due today"
		},
		{
			value: "due-tomorrow",
			label: "Due tomorrow"
		}
	];
	const ORDERS = [
		{
			value: "weak-first",
			label: "Weak first"
		},
		{
			value: "shuffle",
			label: "Shuffle"
		},
		{
			value: "deck-order",
			label: "Deck order"
		}
	];
	const MISTAKE_ORDERS = [
		{
			value: "weak-first",
			label: "Weak first"
		},
		{
			value: "shuffle",
			label: "Shuffle"
		},
		{
			value: "deck-order",
			label: "Most misses"
		}
	];
	const DIFFICULTIES = [{
		value: "normal",
		label: "Normal"
	}, {
		value: "expert",
		label: "Expert"
	}];
	const CARD_TYPES = [{
		value: "word",
		label: "Word"
	}, {
		value: "sentence",
		label: "Sentence"
	}];
	const MISTAKE_KINDS = [
		{
			value: "all",
			label: "All"
		},
		{
			value: "word",
			label: "Word"
		},
		{
			value: "sentence",
			label: "Sentence"
		}
	];
	function difficultyHint$1(threshold) {
		return `Normal +1 miss · Expert +${threshold} (whole threshold)`;
	}
	/** Set by the Mistake Book view so the next mount of TYPE starts in the mistake pool. */
	let pendingMistakePool = false;
	function requestMistakePool() {
		pendingMistakePool = true;
	}
	function formatCount$1(value) {
		try {
			return new Intl.NumberFormat("en-US").format(value);
		} catch {
			return String(value);
		}
	}
	function alertButton(item) {
		const cls = item.primary ? "kl-btn kl-btn-primary tt-alert-btn" : "kl-btn tt-alert-btn";
		const valueAttr = item.value !== void 0 ? ` data-value="${esc(item.value)}"` : "";
		return `<button type="button" class="${cls}" data-action="${esc(item.action)}"${valueAttr}>${esc(item.label)}</button>`;
	}
	function mountType(root, ctx) {
		let destroyed = false;
		let booting = true;
		const queuedActions = [];
		const profileId = activeProfileId();
		let prefs = loadFullPrefs();
		let poolMode = "anki";
		let mistakeKind = "all";
		let mistakeCount = 0;
		let sessionOpen = false;
		let board = null;
		let controller = null;
		let loadSeq = 0;
		let countsSeq = 0;
		let counts = null;
		let countsKey = "";
		let offlineError = null;
		let statusText = "";
		let stageState = {
			kind: "loading",
			message: "Loading…"
		};
		root.innerHTML = `<div class="tt-page">
    <div class="tt-shell">
      <header class="tt-head">
        <div class="tt-head-row">
          <div class="tt-tabs" role="group" aria-label="Card pool">
            <button type="button" class="tt-tab" data-action="mode" data-value="anki">Deck pool</button>
            <button type="button" class="tt-tab" data-action="mode" data-value="mistakes">Mistake pool <span class="tt-tab-count" data-mistake-count>0</span></button>
          </div>
          <div class="tt-head-tools">
            <button type="button" class="tt-tool" data-action="reload" title="Reload cards" aria-label="Reload cards">${icon("refresh", 15)}</button>
            <button type="button" class="tt-tool tt-session-toggle" data-action="toggle-session" aria-expanded="false" aria-controls="tt-session-panel">Session ${icon("chevronDown", 14)}</button>
          </div>
        </div>
        <div class="tt-head-meta">
          <span class="tt-deck-kind"></span>
          <span class="tt-deck-name"></span>
          <span class="tt-status" role="status" aria-live="polite"></span>
        </div>
        <div class="tt-session-pop" id="tt-session-panel" data-session-panel hidden>
          <p class="tt-session-summary" data-session-summary></p>
          <div class="tt-chips" data-chips></div>
          <div class="tt-shortcuts" aria-label="Shortcuts">
            <span class="tt-shortcut"><kbd class="tt-key">TAB</kbd> Romaji readings</span>
            <span class="tt-shortcut"><kbd class="tt-key">SHIFT</kbd> Toggle meanings</span>
            <span class="tt-shortcut"><kbd class="tt-key">CLICK</kbd> Toggle meaning</span>
            <span class="tt-shortcut"><kbd class="tt-key">CTRL + ENTER</kbd> End test</span>
            <span class="tt-shortcut"><kbd class="tt-key">ESC</kbd> Show UI</span>
          </div>
        </div>
      </header>
      <p class="tt-book-note" data-book-note hidden></p>
      <div class="tt-stage" id="tt-stage"></div>
    </div>
  </div>`;
		const stageEl = root.querySelector("#tt-stage");
		const chipsEl = root.querySelector("[data-chips]");
		const bookNoteEl = root.querySelector("[data-book-note]");
		const kindEl = root.querySelector(".tt-deck-kind");
		const nameEl = root.querySelector(".tt-deck-name");
		const statusEl = root.querySelector(".tt-status");
		const tabAnki = root.querySelector(".tt-tab[data-value=\"anki\"]");
		const tabMistakes = root.querySelector(".tt-tab[data-value=\"mistakes\"]");
		const sessionPanelEl = root.querySelector("[data-session-panel]");
		const sessionSummaryEl = root.querySelector("[data-session-summary]");
		const sessionToggleEl = root.querySelector(".tt-session-toggle");
		function chip(action, value, label, active, extra = "") {
			return `<button type="button" class="tt-chip${active ? " is-active" : ""}" data-action="${esc(action)}" data-value="${esc(value)}" aria-pressed="${active}">${esc(label)}${extra}</button>`;
		}
		function group(label, inner, hint = "") {
			return `<div class="tt-chip-group"><span class="tt-chip-label">${esc(label)}</span><div class="tt-chip-row" role="group" aria-label="${esc(label)}">${inner}</div>${hint}</div>`;
		}
		function countChip(value, label, active) {
			return chip("count", String(value), label, active);
		}
		function chipsHTML() {
			const parts = [];
			if (poolMode === "anki") {
				const poolChips = SOURCES.map((source) => {
					const count = counts?.[source.value];
					const suffix = `<span class="tt-chip-count">${count === void 0 ? "…" : esc(formatCount$1(count))}</span>`;
					return chip("source", source.value, source.label, prefs.source === source.value, suffix);
				}).join("");
				parts.push(group("Pool", poolChips));
				const choices = COUNT_CHOICES;
				const countChips = [];
				if (prefs.count > 0 && !choices.includes(prefs.count)) countChips.push(countChip(prefs.count, String(prefs.count), true));
				for (const n of choices) countChips.push(countChip(n, String(n), prefs.count === n));
				countChips.push(countChip(0, "Max", prefs.count === 0));
				parts.push(group("How many", countChips.join("")));
				parts.push(group("Order", ORDERS.map((order) => chip("order", order.value, order.label, prefs.order === order.value)).join("")));
				parts.push(group("Type", CARD_TYPES.map((type) => chip("cardType", type.value, type.label, prefs.cardType === type.value)).join("")));
			} else {
				parts.push(group("Order", MISTAKE_ORDERS.map((order) => chip("order", order.value, order.label, prefs.order === order.value)).join("")));
				parts.push(group("Type", MISTAKE_KINDS.map((kind) => chip("mistake-kind", kind.value, kind.label, mistakeKind === kind.value)).join("")));
			}
			parts.push(group("Level", DIFFICULTIES.map((level) => chip("difficulty", level.value, level.label, prefs.difficulty === level.value)).join(""), `<span class="tt-chip-hint">${esc(difficultyHint$1(prefs.mistakeThreshold))}</span>`));
			return parts.join("");
		}
		function labelFor(items, value) {
			return items.find((item) => item.value === value)?.label ?? value;
		}
		function sessionSummary() {
			const difficulty = labelFor(DIFFICULTIES, prefs.difficulty);
			if (poolMode === "anki") return `${labelFor(SOURCES, prefs.source)} · ${prefs.count === 0 ? "Max cards" : `${formatCount$1(prefs.count)} card${prefs.count === 1 ? "" : "s"}`} · ${labelFor(ORDERS, prefs.order)} · ${labelFor(CARD_TYPES, prefs.cardType)} · ${difficulty}`;
			const order = labelFor(MISTAKE_ORDERS, prefs.order);
			return `Mistake pool · ${labelFor(MISTAKE_KINDS, mistakeKind)} · ${order} · ${difficulty}`;
		}
		function updateBookNote() {
			if (poolMode !== "mistakes") {
				bookNoteEl.hidden = true;
				bookNoteEl.innerHTML = "";
				return;
			}
			const threshold = prefs.mistakeThreshold;
			bookNoteEl.hidden = false;
			bookNoteEl.innerHTML = `<span class="tt-book-note-text">Mistake Book shows words with at least ${threshold} cumulative miss${threshold === 1 ? "" : "es"}. Each wrong key adds 1 miss on Normal and ${threshold} on Expert.</span><button type="button" class="tt-book-back" data-action="mode" data-value="anki">Back to deck pool</button>`;
		}
		function syncShell() {
			if (destroyed) return;
			tabAnki.classList.toggle("is-active", poolMode === "anki");
			tabAnki.setAttribute("aria-pressed", String(poolMode === "anki"));
			tabMistakes.classList.toggle("is-active", poolMode === "mistakes");
			tabMistakes.setAttribute("aria-pressed", String(poolMode === "mistakes"));
			const countEl = tabMistakes.querySelector("[data-mistake-count]");
			if (countEl) countEl.textContent = String(mistakeCount);
			kindEl.textContent = poolMode === "anki" ? prefs.backend === "mock" ? "Demo deck" : "Anki deck" : "Mistake Book";
			nameEl.textContent = poolMode === "anki" ? effectiveDeck(prefs) || "No deck selected" : "Review pool";
			const showOffline = Boolean(offlineError) && stageState.kind !== "loading";
			statusEl.textContent = showOffline ? "Anki offline" : statusText;
			sessionPanelEl.hidden = !sessionOpen;
			sessionToggleEl.setAttribute("aria-expanded", String(sessionOpen));
			sessionToggleEl.classList.toggle("is-active", sessionOpen);
			sessionSummaryEl.textContent = sessionSummary();
			chipsEl.innerHTML = chipsHTML();
			updateBookNote();
		}
		function setMistakeCount(count) {
			mistakeCount = Math.max(0, count);
			const countEl = tabMistakes.querySelector("[data-mistake-count]");
			if (countEl) countEl.textContent = String(mistakeCount);
		}
		function setStatus(text) {
			statusText = text;
			const showOffline = Boolean(offlineError) && stageState.kind !== "loading";
			statusEl.textContent = showOffline ? "Anki offline" : statusText;
		}
		function renderStage() {
			if (destroyed) return;
			if (stageState.kind === "loading") {
				stageEl.innerHTML = `<div class="tt-state tt-loading" role="status">${spinner(18)}<span>${esc(stageState.message)}</span></div>`;
				return;
			}
			if (stageState.kind === "alert") {
				const alert = stageState.alert;
				stageEl.innerHTML = `<div class="tt-state tt-alert tt-alert-${alert.tone}" role="alert">
        <h2 class="tt-alert-title">${esc(alert.title)}</h2>
        <p class="tt-alert-body">${esc(alert.body)}</p>
        ${alert.detail ? `<p class="tt-alert-detail">${esc(alert.detail)}</p>` : ""}
        <div class="tt-alert-actions">${alert.actions.map(alertButton).join("")}</div>
      </div>`;
			}
		}
		function destroyBoard(keepSnapshot = true) {
			if (board) {
				try {
					board.destroy({ keepSnapshot });
				} catch (error) {
					console.error("Board cleanup failed", error);
				}
				board = null;
			}
			stageEl.innerHTML = "";
		}
		function isCurrent(seq) {
			return !destroyed && seq === loadSeq;
		}
		function currentScope() {
			return {
				profileId,
				poolMode,
				mistakeKind,
				prefs
			};
		}
		function showLoading(message) {
			stageState = {
				kind: "loading",
				message
			};
			statusText = message;
			syncShell();
			renderStage();
		}
		async function loadCounts() {
			const seq = ++countsSeq;
			const backend = prefs.backend;
			const deck = effectiveDeck(prefs);
			const key = `${backend}|${deck}`;
			if (!deck) {
				counts = null;
				countsKey = "";
				return;
			}
			if (countsKey !== key) {
				counts = null;
				countsKey = key;
			}
			const source = getDeckSource(backend);
			try {
				const results = await Promise.all(SOURCES.map((entry) => source.listCards(deck, entry.value)));
				if (destroyed || seq !== countsSeq) return;
				const next = {};
				SOURCES.forEach((entry, index) => {
					next[entry.value] = results[index]?.length ?? 0;
				});
				counts = next;
				countsKey = key;
				if (offlineError) offlineError = null;
				if (poolMode === "anki") syncShell();
			} catch (cause) {
				if (destroyed || seq !== countsSeq) return;
				offlineError = errorMessage(cause, "Anki is not answering.");
				if (poolMode === "anki") setStatus(statusText);
			}
		}
		function mountStage(cards, config, allStats, sessionId, restore, poolKey) {
			stageEl.innerHTML = "";
			stageState = { kind: "ready" };
			statusText = `${cards.length} card${cards.length === 1 ? "" : "s"} loaded · endless cycles`;
			const mounted = mountBoard(stageEl, {
				cards,
				config,
				initialStats: allStats,
				sessionId,
				profileId,
				poolKey,
				poolMode,
				mistakeKind: poolMode === "mistakes" ? mistakeKind : "all",
				restore,
				onFinish: (summary) => {
					if (destroyed) return;
					ctx.finishSession(summary, latestSessionConfig(config, loadFullPrefs()));
				},
				onMistakeCount: (count) => {
					if (destroyed) return;
					if (count !== mistakeCount) setMistakeCount(count);
				}
			});
			board = mounted;
			syncShell();
			mounted.focus();
		}
		async function loadBoard(options) {
			if (destroyed || booting) return;
			const fresh = Boolean(options?.fresh);
			controller?.abort();
			const ac = new AbortController();
			controller = ac;
			const seq = ++loadSeq;
			destroyBoard(!fresh);
			offlineError = null;
			if (options?.clearCache) {
				countsSeq += 1;
				counts = null;
				countsKey = "";
				showLoading("Reloading cards…");
				try {
					await getDeckSource(prefs.backend).clearCache?.();
				} catch (cause) {
					console.warn("Could not clear the card cache", cause);
				}
				if (!isCurrent(seq) || ac.signal.aborted) return;
				if (poolMode === "anki") loadCounts();
			} else showLoading("Loading…");
			const result = await loadBoardData({
				scope: currentScope(),
				fresh,
				signal: ac.signal,
				isStale: () => !isCurrent(seq) || ac.signal.aborted,
				onProgress: (message) => {
					if (!isCurrent(seq) || ac.signal.aborted) return;
					stageState = {
						kind: "loading",
						message
					};
					setStatus(message);
					renderStage();
				}
			});
			if (!isCurrent(seq) || ac.signal.aborted) return;
			if (result.status === "aborted") return;
			if (result.mistakeCount !== void 0) setMistakeCount(result.mistakeCount);
			if (result.status === "alert") {
				if (result.offlineError) offlineError = result.offlineError;
				statusText = result.statusText;
				stageState = {
					kind: "alert",
					alert: result.alert
				};
				syncShell();
				renderStage();
				return;
			}
			const { cards, config, allStats, sessionId, restore, poolKey } = result.session;
			mountStage(cards, config, allStats, sessionId, restore, poolKey);
		}
		function blurActive() {
			const active = document.activeElement;
			if (active instanceof HTMLElement && active !== document.body && active.id !== "tt-mobile-input" && root.contains(active)) active.blur();
		}
		function handleAction(action, value) {
			if (booting) {
				queuedActions.push({
					action,
					value
				});
				return;
			}
			switch (action) {
				case "mode":
					if (value !== "anki" && value !== "mistakes") return;
					poolMode = value;
					offlineError = null;
					statusText = "";
					if (poolMode === "anki" && !counts) loadCounts();
					syncShell();
					loadBoard();
					break;
				case "source":
					if (value !== "whole" && value !== "due-today" && value !== "due-tomorrow") return;
					if (prefs.source === value) return;
					updatePrefs({ source: value });
					break;
				case "order":
					if (value !== "weak-first" && value !== "shuffle" && value !== "deck-order") return;
					if (prefs.order === value) {
						if (value === "shuffle") loadBoard({ fresh: true });
						return;
					}
					updatePrefs({ order: value });
					break;
				case "count": {
					const count = Number(value);
					if (!Number.isInteger(count) || count < 0) return;
					if (prefs.count === count) return;
					updatePrefs({ count });
					break;
				}
				case "difficulty":
					if (value !== "normal" && value !== "expert") return;
					if (prefs.difficulty === value) return;
					updatePrefs({ difficulty: value });
					break;
				case "cardType":
					if (value !== "word" && value !== "sentence") return;
					if (prefs.cardType === value) return;
					updatePrefs({ cardType: value });
					break;
				case "mistake-kind":
					if (value !== "all" && value !== "word" && value !== "sentence") return;
					if (mistakeKind === value) return;
					mistakeKind = value;
					syncShell();
					loadBoard();
					break;
				case "reload":
					loadBoard({
						fresh: true,
						clearCache: true
					});
					break;
				case "toggle-session":
					sessionOpen = !sessionOpen;
					syncShell();
					break;
				case "retry":
					counts = null;
					countsKey = "";
					offlineError = null;
					if (poolMode === "anki") loadCounts();
					loadBoard();
					break;
				case "try-demo":
					if (prefs.backend === "mock") return;
					updatePrefs({ backend: "mock" });
					break;
				case "try-whole":
					if (prefs.source === "whole") return;
					updatePrefs({ source: "whole" });
			}
		}
		function onRootClick(event) {
			if (destroyed) return;
			const target = event.target?.closest("[data-action]");
			if (!target || !root.contains(target)) return;
			if (target instanceof HTMLButtonElement && target.disabled) return;
			handleAction(target.dataset.action || "", target.dataset.value || "");
			blurActive();
		}
		function handlePrefsChange(next) {
			if (destroyed) return;
			if (booting) {
				prefs = next;
				syncShell();
				return;
			}
			const prev = prefs;
			prefs = next;
			const deckChanged = effectiveDeck(prev) !== effectiveDeck(next) || prev.backend !== next.backend;
			const backendChanged = prev.backend !== next.backend;
			if (deckChanged) {
				counts = null;
				countsKey = "";
				offlineError = null;
			}
			if (prev.difficulty !== next.difficulty) board?.setDifficulty(next.difficulty);
			if (prev.mistakeThreshold !== next.mistakeThreshold) board?.setThreshold(next.mistakeThreshold);
			if (poolMode === "anki" && deckChanged) loadCounts();
			let reload = false;
			if (poolMode === "anki") reload = deckChanged || prev.source !== next.source || prev.count !== next.count || prev.cardType !== next.cardType || prev.order !== next.order;
			else reload = backendChanged || prev.order !== next.order;
			if (reload) offlineError = null;
			syncShell();
			if (reload) loadBoard();
		}
		async function boot() {
			const fromMistakeBook = pendingMistakePool;
			if (fromMistakeBook) pendingMistakePool = false;
			let bootSnapshot = null;
			try {
				bootSnapshot = await readSnapshotMeta(profileId);
			} catch {
				bootSnapshot = null;
			}
			if (destroyed) return;
			if (fromMistakeBook) poolMode = "mistakes";
			else if (bootSnapshot) poolMode = bootSnapshot.poolMode;
			else poolMode = "anki";
			mistakeKind = poolMode === "mistakes" && bootSnapshot?.poolMode === "mistakes" ? bootSnapshot.mistakeKind : "all";
			booting = false;
			syncShell();
			const beforeSeq = loadSeq;
			const queued = queuedActions.splice(0);
			for (const item of queued) handleAction(item.action, item.value);
			if (destroyed) return;
			if (poolMode === "anki" && effectiveDeck(prefs) && !counts) loadCounts();
			if (loadSeq === beforeSeq) loadBoard();
		}
		function onDocumentClick(event) {
			if (!sessionOpen) return;
			const target = event.target;
			if (!target || sessionPanelEl.contains(target) || sessionToggleEl.contains(target)) return;
			sessionOpen = false;
			syncShell();
		}
		function onDocumentKeyDown(event) {
			if (event.key !== "Escape" || !sessionOpen) return;
			sessionOpen = false;
			syncShell();
		}
		const unsubscribePrefs = onPrefsChange(handlePrefsChange);
		root.addEventListener("click", onRootClick);
		document.addEventListener("click", onDocumentClick);
		document.addEventListener("keydown", onDocumentKeyDown);
		syncShell();
		renderStage();
		boot();
		return { destroy() {
			if (destroyed) return;
			destroyed = true;
			loadSeq += 1;
			countsSeq += 1;
			controller?.abort();
			controller = null;
			unsubscribePrefs();
			root.removeEventListener("click", onRootClick);
			document.removeEventListener("click", onDocumentClick);
			document.removeEventListener("keydown", onDocumentKeyDown);
			destroyBoard();
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/fork/mistakes.ts
	const KIND_FILTERS = [
		{
			value: "all",
			label: "All"
		},
		{
			value: "word",
			label: "Words"
		},
		{
			value: "sentence",
			label: "Sentences"
		}
	];
	function relativeDay(timestamp, now) {
		if (!timestamp) return "never";
		const start = new Date(timestamp);
		start.setHours(0, 0, 0, 0);
		const today = new Date(now);
		today.setHours(0, 0, 0, 0);
		const days = Math.round((today.getTime() - start.getTime()) / 864e5);
		if (days <= 0) return "today";
		if (days === 1) return "yesterday";
		return `${days} days ago`;
	}
	function missLabel(count) {
		return `${count} miss${count === 1 ? "" : "es"}`;
	}
	function mountMistakes(root, ctx) {
		let destroyed = false;
		let stats = [];
		let mistakeRows$1 = [];
		let loading = true;
		let error = null;
		let query = "";
		let kind = "all";
		let now = Date.now();
		let threshold = loadFullPrefs().mistakeThreshold;
		function visibleRows() {
			return filterBookRows(mistakeRows$1, kind, query);
		}
		async function load() {
			loading = true;
			error = null;
			if (stats.length === 0) render();
			try {
				const rows = readStats();
				if (destroyed) return;
				stats = rows;
				threshold = loadFullPrefs().mistakeThreshold;
				now = Date.now();
				mistakeRows$1 = sortMistakeBook(mistakeRows(rows, threshold), now);
			} catch (cause) {
				if (!destroyed) error = errorMessage(cause, "Could not read local history.");
			} finally {
				if (!destroyed) {
					loading = false;
					render();
				}
			}
		}
		async function handlePlayAudio(stat) {
			stopWordAudio();
			const backend = loadFullPrefs().backend;
			try {
				await playWordAudio(backend, stat.audio, stat.reading || stat.prompt);
			} catch (cause) {
				console.error("Could not play audio", cause);
			}
		}
		function headerHTML() {
			const usableCount = filterDrillCardsForBackend(loadFullPrefs().backend, mistakeRows$1).length;
			return `<div class="kl-mistakes-header">
      <div class="kl-mistakes-heading">
        <h1 class="kl-view-title">Mistake book</h1>
        <p class="kl-mistakes-lead">Words join the Book once their cumulative misses reach <strong class="kl-strong">${threshold}</strong>. Nothing here writes to Anki — review book words in the live typing board instead.</p>
        <p class="kl-mistakes-legend">Wrong keys add misses: Normal +1 · Expert +${threshold}. Misses are cumulative, so the Book keeps what needs work. Change the threshold in Config — currently ${missLabel(threshold)}.</p>
      </div>
      <div class="kl-mistakes-summary">
        <span>${stats.length} tracked</span>
        <span class="kl-mistakes-dot" aria-hidden="true">·</span>
        <span>${mistakeRows$1.length} in the Book</span>
        <span class="kl-mistakes-dot" aria-hidden="true">·</span>
        <span>${usableCount} usable</span>
        <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-mistakes-refresh" data-action="refresh" aria-label="Refresh history" title="Refresh history">${icon("refresh", 14, loading ? "animate-spin" : "")}</button>
      </div>
    </div>`;
		}
		function controlsHTML() {
			const counts = kindCounts(mistakeRows$1);
			const kindButtons = KIND_FILTERS.map((entry) => `<button type="button" class="kl-seg-btn${kind === entry.value ? " is-active" : ""}" data-action="kind" data-value="${esc(entry.value)}" aria-pressed="${kind === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${counts[entry.value]}</span></button>`).join("");
			return `<div class="kl-mistakes-controls">
      <div class="kl-mistakes-search-wrap">
        ${icon("search", 15, "kl-mistakes-search-icon")}
        <input type="search" class="kl-search kl-mistakes-search" data-search value="${esc(query)}" placeholder="Search Mistake Book word, reading, meaning or deck" aria-label="Search Mistake Book" autocomplete="off" />
      </div>
      <div class="kl-mistakes-filters">
        <span class="kl-mistakes-filter-label">Type</span>
        <div class="kl-seg kl-mistakes-seg" role="group" aria-label="Filter Mistake Book by card type">${kindButtons}</div>
      </div>
    </div>`;
		}
		function rowHTML(stat) {
			const sentence = statKind(stat) === "sentence";
			const jisho = jishoUrl(stat.prompt);
			const lastMiss = stat.lastMissAt ? relativeDay(stat.lastMissAt, now) : "—";
			const meaning = stat.meaning ? `<p class="kl-mistake-meaning">${esc(stat.meaning)}</p>` : "";
			return `<li class="kl-mistake-row">
      <div class="kl-mistake-main">
        <div class="kl-mistake-content">
          <div class="kl-mistake-title-line">
            <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-mistake-prompt${sentence ? " is-sentence" : ""}" title="Open ${esc(stat.prompt)} on Jisho in a new tab">${esc(stat.prompt)}${icon("externalLink", 12, "kl-jisho-icon")}</a>
            <span class="font-jp-sans kl-mistake-reading">${esc(stat.reading)}</span>
            <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-audio-btn" data-action="play-audio" data-id="${stat.cardId}" aria-label="Play audio for ${esc(stat.prompt)}" title="Play word audio">${icon("play", 13)}</button>
            <span class="kl-mistake-status kl-tone-bad" title="Cumulative misses; at or above the ${threshold}-miss threshold">${esc(missLabel(stat.misses))}</span>
          </div>
          ${meaning}
          <p class="kl-mistake-meta">${esc(stat.deckName)} · last miss ${esc(lastMiss)}${stat.lastAttemptAt ? ` · last attempt ${esc(relativeDay(stat.lastAttemptAt, now))}` : ""}</p>
        </div>
        <dl class="kl-mistake-stats">
          <div class="kl-mistake-stat"><dt>Misses</dt><dd class="kl-tabular">${stat.misses}</dd></div>
          <div class="kl-mistake-stat"><dt>Attempts</dt><dd class="kl-tabular">${stat.attempts}</dd></div>
          <div class="kl-mistake-stat"><dt>Streak</dt><dd class="kl-tabular">${stat.currentCleanStreak}</dd></div>
          <div class="kl-mistake-stat"><dt>Last miss</dt><dd>${esc(lastMiss)}</dd></div>
        </dl>
      </div>
    </li>`;
		}
		function resultsHTML() {
			const backend = loadFullPrefs().backend;
			const usableCount = filterDrillCardsForBackend(backend, mistakeRows$1).length;
			const skippedDemo = mistakeRows$1.length - usableCount;
			const filtered = visibleRows();
			let reviewNote = "";
			if (usableCount === 0) reviewNote = `<p class="kl-notice kl-mistakes-review-note">${esc(backend === "anki" ? "Only demo-deck rows are in the Book right now. Switch the backend to Demo deck on the ANKI page to review them." : "No usable rows in the Book right now.")}</p>`;
			else if (skippedDemo > 0) reviewNote = `<p class="kl-mistakes-review-skip">${esc(`${skippedDemo} demo-deck row${skippedDemo === 1 ? "" : "s"} skipped while Anki is the backend. `)}</p>`;
			const reviewBar = `<div class="kl-mistakes-reviewbar">
      <button type="button" class="kl-btn kl-btn-primary" data-action="review" ${usableCount === 0 ? "disabled" : ""} title="Load the Mistake Book words into the live typing board">${icon("arrowRight", 15)} Review Mistake Book in typing board (${usableCount})</button>
      <div class="kl-mistakes-review-copy">${reviewNote || "Loads every usable Book word into the live typing board in endless cycles."}</div>
    </div>`;
			if (filtered.length === 0) return `${reviewBar}<div class="kl-mistakes-empty-filter">
        <p>${esc(query.trim() ? `No Mistake Book words match “${query.trim()}”${kind === "all" ? "" : kind === "word" ? " in Words" : " in Sentences"}.` : `No Mistake Book ${kind === "word" ? "words" : "sentences"} yet.`)}</p>
        <button type="button" class="kl-btn kl-btn-xs" data-action="clear-filters">Clear filters</button>
      </div>`;
			return `${reviewBar}
      <p class="kl-mistakes-count">Showing ${filtered.length} of ${mistakeRows$1.length} Book word${mistakeRows$1.length === 1 ? "" : "s"} · sorted by misses</p>
      <ul class="kl-panel kl-mistakes-list">${filtered.map(rowHTML).join("")}</ul>`;
		}
		function bodyHTML() {
			if (error && stats.length === 0) return `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>
        <div class="kl-mistakes-empty-actions"><button type="button" class="kl-btn kl-btn-primary" data-action="refresh">${icon("rotateCcw", 14)} Retry</button></div>`;
			if (loading && stats.length === 0) return `<p class="kl-mistakes-loading">${spinner(16)} Reading local history…</p>`;
			if (stats.length === 0) return `<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">No tracked cards yet</h2>
        <p class="kl-mistakes-empty-copy">Every attempt from the live typing board is tracked locally in this browser. Wrong keys add misses to each word; once a word reaches ${threshold} cumulative ${threshold === 1 ? "miss" : "misses"}, it joins the Mistake Book.</p>
        <div class="kl-mistakes-empty-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="start">${icon("keyboard", 15)} Go to typing board</button>
          <button type="button" class="kl-btn" data-action="open-config">${icon("sliders", 14)} Open Config</button>
        </div>
      </div>`;
			if (mistakeRows$1.length === 0) {
				const closest = [...stats].sort((a, b) => b.misses - a.misses)[0];
				const closestCopy = closest && closest.misses > 0 ? `Closest right now: <span class="font-jp">${esc(closest.prompt)}</span> at ${missLabel(closest.misses)} — ${threshold - closest.misses} more to enter the Book.` : "No wrong keys recorded yet. Miss a word a few times and it will show up here.";
				return `<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">No words at ${missLabel(threshold)} yet</h2>
        <p class="kl-mistakes-empty-copy">A word joins the Mistake Book once its cumulative misses reach ${threshold}. ${closestCopy} The threshold is set in Config.</p>
        <div class="kl-mistakes-empty-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="start">${icon("keyboard", 15)} Go to typing board</button>
          <button type="button" class="kl-btn" data-action="open-config">${icon("sliders", 14)} Open Config</button>
        </div>
      </div>`;
			}
			return `${error ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>` : ""}${controlsHTML()}<div id="mistakes-results" class="kl-mistakes-results">${resultsHTML()}</div>`;
		}
		function render() {
			if (destroyed) return;
			root.innerHTML = `<div class="kl-view kl-mistakes-view">
      <div class="kl-shell kl-view-shell">
        <div class="kl-mistakes-inner">
          ${headerHTML()}
          <div class="kl-mistakes-body">${bodyHTML()}</div>
        </div>
      </div>
    </div>`;
		}
		function renderResults() {
			if (destroyed) return;
			const container = root.querySelector("#mistakes-results");
			if (!container) {
				render();
				return;
			}
			container.innerHTML = resultsHTML();
		}
		function startReview() {
			if (filterDrillCardsForBackend(loadFullPrefs().backend, mistakeRows$1).length === 0) return;
			requestMistakePool();
			ctx.go("type");
		}
		function onClick(event) {
			if (destroyed) return;
			const actionEl = event.target?.closest("[data-action]");
			if (!actionEl || !root.contains(actionEl)) return;
			if (actionEl instanceof HTMLButtonElement && actionEl.disabled) return;
			switch (actionEl.dataset.action || "") {
				case "refresh":
					load();
					break;
				case "start":
					ctx.go("type");
					break;
				case "open-config":
					ctx.go("config");
					break;
				case "review":
					startReview();
					break;
				case "kind": {
					const next = actionEl.dataset.value;
					if (next !== "all" && next !== "word" && next !== "sentence") return;
					if (kind === next) return;
					kind = next;
					render();
					break;
				}
				case "clear-filters":
					query = "";
					kind = "all";
					render();
					break;
				case "play-audio": {
					const cardId = Number(actionEl.dataset.id);
					const stat = mistakeRows$1.find((item) => item.cardId === cardId);
					if (stat) handlePlayAudio(stat);
					break;
				}
			}
		}
		function onInput(event) {
			const target = event.target;
			if (!target || !target.matches("input[data-search]")) return;
			query = target.value;
			renderResults();
		}
		root.addEventListener("click", onClick);
		root.addEventListener("input", onInput);
		render();
		load();
		return { destroy() {
			destroyed = true;
			root.removeEventListener("click", onClick);
			root.removeEventListener("input", onInput);
			stopWordAudio();
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/fork/profile.ts
	const GIS_SRC = "https://accounts.google.com/gsi/client";
	const GOOGLE_SUB_RE = /^[A-Za-z0-9_-]{1,128}$/;
	let scriptPromise = null;
	function loadGsiScript() {
		if (window.google?.accounts?.id) return Promise.resolve();
		if (scriptPromise) return scriptPromise;
		scriptPromise = new Promise((resolve, reject) => {
			const existing = document.querySelector("script[data-google-gsi]");
			if (existing) existing.remove();
			const script = document.createElement("script");
			let settled = false;
			const finish = (error) => {
				if (settled) return;
				settled = true;
				script.removeEventListener("load", onLoad);
				script.removeEventListener("error", onError);
				if (error) {
					scriptPromise = null;
					if (script.parentNode) script.remove();
					reject(error);
					return;
				}
				script.dataset.loaded = "1";
				resolve();
			};
			const onLoad = () => {
				if (window.google?.accounts?.id) finish();
				else finish(/* @__PURE__ */ new Error("Google sign-in did not finish loading. Retry in a moment."));
			};
			const onError = () => {
				finish(/* @__PURE__ */ new Error("Could not load Google sign-in. Check your connection and retry."));
			};
			script.addEventListener("load", onLoad);
			script.addEventListener("error", onError);
			script.src = GIS_SRC;
			script.async = true;
			script.defer = true;
			script.dataset.googleGsi = "1";
			document.head.appendChild(script);
		});
		return scriptPromise;
	}
	function decodeJwtPayload(token) {
		const parts = token.split(".");
		if (parts.length !== 3) return null;
		const body = parts[1].replace(/=+$/, "");
		if (!body || !/^[A-Za-z0-9_-]+$/.test(body)) return null;
		const base64 = body.replace(/-/g, "+").replace(/_/g, "/");
		const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
		try {
			const binary = atob(padded);
			const bytes = new Uint8Array(binary.length);
			for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
			const text = new TextDecoder("utf-8").decode(bytes);
			const parsed = JSON.parse(text);
			return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
		} catch {
			return null;
		}
	}
	/** Verify the Google ID token locally before creating or switching a local profile. */
	function identityFromCredential(token, clientId) {
		const payload = decodeJwtPayload(token);
		if (!payload) throw new Error("Google sign-in returned an unreadable response.");
		const issuer = typeof payload.iss === "string" ? payload.iss : "";
		if (issuer !== "accounts.google.com" && issuer !== "https://accounts.google.com") throw new Error("Google sign-in issuer did not match.");
		if (typeof payload.aud !== "string" || payload.aud !== clientId) throw new Error("Google sign-in was meant for a different app.");
		const exp = Number(payload.exp);
		if (!Number.isFinite(exp) || exp * 1e3 <= Date.now()) throw new Error("Google sign-in expired. Try again.");
		const sub = typeof payload.sub === "string" ? payload.sub : "";
		if (!GOOGLE_SUB_RE.test(sub)) throw new Error("Google sign-in returned an invalid account id.");
		return {
			sub,
			name: typeof payload.name === "string" ? payload.name : void 0,
			email: typeof payload.email === "string" ? payload.email : void 0,
			picture: typeof payload.picture === "string" ? payload.picture : void 0
		};
	}
	function initialOf(name) {
		const trimmed = name.trim();
		return trimmed ? Array.from(trimmed)[0].toUpperCase() : "G";
	}
	function profileMeta(profile, guest) {
		if (guest) return "Default local history";
		if (profile.googleSub) return profile.email ? `Google account · ${profile.email}` : "Google account";
		return "Local profile";
	}
	function profileRowHTML(profile, active, guest) {
		const meta = profileMeta(profile, guest);
		const picture = profile.googleSub ? profile.picture : void 0;
		const avatar = picture ? `<span class="kl-profile-avatar kl-profile-avatar-photo" aria-hidden="true"><img src="${esc(picture)}" alt="" referrerpolicy="no-referrer" loading="lazy" /></span>` : `<span class="kl-profile-avatar" aria-hidden="true">${esc(initialOf(profile.name))}</span>`;
		return `<button type="button" class="kl-profile-row${active ? " is-active" : ""}" data-profile-switch="${esc(profile.id)}" aria-pressed="${active}">
    ${avatar}
    <span class="kl-profile-row-text">
      <span class="kl-profile-row-name">${esc(profile.name)}</span>
      <span class="kl-profile-row-meta">${esc(meta)}</span>
    </span>
    ${active ? "<span class=\"kl-profile-row-badge\">Active</span>" : ""}
  </button>`;
	}
	function initProfileUI() {
		const chip = document.querySelector("#profile-btn");
		const backdrop = document.createElement("div");
		backdrop.className = "kl-profile-backdrop";
		backdrop.id = "profile-modal";
		backdrop.hidden = true;
		backdrop.innerHTML = `<div class="kl-profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
    <div class="kl-profile-modal-head">
      <div>
        <p class="kl-view-eyebrow">Profiles</p>
        <h2 class="kl-profile-modal-title" id="profile-modal-title">Your progress</h2>
      </div>
      <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn" data-profile-close aria-label="Close profile dialog" title="Close">${icon("x", 16)}</button>
    </div>
    <p class="kl-profile-modal-lead">Everything stays in this browser. Sign in with a name or a Google account to keep a separate history, heatmap and mistake book for each person. Google sign-in only labels a local profile — progress is not uploaded or synced.</p>
    <div class="kl-profile-list" data-profile-list></div>
    <form class="kl-profile-form" data-profile-form novalidate>
      <label for="profile-name-input" class="kl-label">Sign in with a name</label>
      <div class="kl-profile-form-row">
        <input id="profile-name-input" class="kl-input" type="text" maxlength="32" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="e.g. Seki" />
        <button type="submit" class="kl-btn kl-btn-primary">${icon("arrowRight", 14)} Sign in</button>
      </div>
      <p class="kl-hint">A new name creates a fresh local profile. An existing name opens it right away. Guest keeps the history you already have.</p>
      <p class="kl-profile-error" role="alert" data-profile-error hidden></p>
    </form>
    <div class="kl-profile-google" data-google-block>
      <div class="kl-profile-google-head">
        <div>
          <h3 class="kl-profile-google-title">Google account</h3>
          <p class="kl-hint">Uses Google to name your local profile. No cloud sync and nothing is sent to Anki.</p>
        </div>
        <button type="button" class="kl-btn kl-btn-ghost kl-btn-sm" data-google-setup-toggle aria-expanded="false" hidden>Client ID</button>
      </div>
      <div class="kl-profile-google-setup" data-google-setup hidden>
        <label for="google-client-id" class="kl-label">Google OAuth Client ID</label>
        <div class="kl-profile-form-row">
          <input id="google-client-id" class="kl-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="…apps.googleusercontent.com" />
          <button type="button" class="kl-btn kl-btn-primary" data-google-save>Save</button>
          <button type="button" class="kl-btn kl-btn-ghost" data-google-clear>Clear</button>
        </div>
        <p class="kl-hint">In Google Cloud Console, authorize <code>http://localhost:4173</code> as a JavaScript origin for this Client ID. It is stored only in this browser.</p>
      </div>
      <div class="kl-profile-google-slot" data-google-slot></div>
      <p class="kl-profile-google-status" data-google-status role="status" aria-live="polite"></p>
    </div>
  </div>`;
		document.body.appendChild(backdrop);
		const list = backdrop.querySelector("[data-profile-list]");
		const form = backdrop.querySelector("[data-profile-form]");
		const input = backdrop.querySelector("#profile-name-input");
		const errorBox = backdrop.querySelector("[data-profile-error]");
		const googleSetup = backdrop.querySelector("[data-google-setup]");
		const googleSetupToggle = backdrop.querySelector("[data-google-setup-toggle]");
		const googleInput = backdrop.querySelector("#google-client-id");
		const googleSave = backdrop.querySelector("[data-google-save]");
		const googleClear = backdrop.querySelector("[data-google-clear]");
		const googleSlot = backdrop.querySelector("[data-google-slot]");
		const googleStatus = backdrop.querySelector("[data-google-status]");
		let opener = null;
		let googleSeq = 0;
		let setupOpen = false;
		function syncChip() {
			const active = getActiveProfile();
			document.querySelectorAll("[data-profile-name]").forEach((label) => {
				label.textContent = active.name;
			});
			document.querySelectorAll("[data-profile-initial]").forEach((label) => {
				label.textContent = initialOf(active.name);
			});
			if (chip) {
				chip.title = active.id === "guest" ? "Profile: Guest — sign in to save progress" : `Profile: ${active.name}`;
				chip.setAttribute("aria-label", `Profile: ${active.name}. Open profile menu`);
			}
		}
		function renderList() {
			const state = getProfilesState();
			list.innerHTML = state.profiles.map((profile) => profileRowHTML(profile, profile.id === state.activeId, profile.id === GUEST_ID)).join("");
		}
		function showError(message) {
			if (!message) {
				errorBox.hidden = true;
				errorBox.textContent = "";
				input.removeAttribute("aria-invalid");
				return;
			}
			errorBox.hidden = false;
			errorBox.textContent = message;
			input.setAttribute("aria-invalid", "true");
		}
		function setGoogleMessage(message, tone) {
			googleStatus.textContent = message;
			googleStatus.classList.toggle("is-error", tone === "error");
			googleStatus.classList.toggle("is-ok", tone === "ok");
		}
		function applySetupVisibility() {
			const configured = Boolean(loadGoogleClientId());
			if (!configured) setupOpen = true;
			googleSetup.hidden = !setupOpen;
			googleSetupToggle.hidden = !configured;
			googleSetupToggle.textContent = setupOpen ? "Done" : "Client ID";
			googleSetupToggle.setAttribute("aria-expanded", String(setupOpen));
		}
		function googleRetryHTML() {
			return `<button type="button" class="kl-btn kl-btn-ghost kl-btn-sm" data-google-retry>${icon("refresh", 14)} Retry Google sign-in</button>`;
		}
		function handleCredential(response, clientId) {
			const token = typeof response?.credential === "string" ? response.credential : "";
			if (!token) {
				setGoogleMessage("Google sign-in did not return a credential. Try again.", "error");
				return;
			}
			try {
				signInGoogleProfile(identityFromCredential(token, clientId));
				showError(null);
				closeModal(true);
			} catch (cause) {
				setGoogleMessage(cause instanceof Error && cause.message ? cause.message : "Could not sign in with Google.", "error");
			}
		}
		async function renderGoogle(seq) {
			if (seq !== googleSeq || backdrop.hidden) return;
			const clientId = loadGoogleClientId();
			googleSlot.innerHTML = "";
			applySetupVisibility();
			if (!clientId) {
				setGoogleMessage("Google sign-in is not set up yet. Add a Client ID below to turn it on.", "neutral");
				return;
			}
			setGoogleMessage("Loading Google sign-in…", "neutral");
			googleSlot.innerHTML = `<span class="kl-profile-google-loading">${spinner(14)} Checking Google sign-in…</span>`;
			try {
				await loadGsiScript();
			} catch (cause) {
				if (seq !== googleSeq || backdrop.hidden) return;
				setGoogleMessage(cause instanceof Error && cause.message ? cause.message : "Could not load Google sign-in. Check your connection and retry.", "error");
				googleSlot.innerHTML = googleRetryHTML();
				return;
			}
			if (seq !== googleSeq || backdrop.hidden) return;
			const googleId = window.google?.accounts?.id;
			if (!googleId) {
				setGoogleMessage("Google sign-in did not finish loading. Retry in a moment.", "error");
				googleSlot.innerHTML = googleRetryHTML();
				return;
			}
			try {
				googleSlot.innerHTML = "";
				const buttonHost = document.createElement("div");
				buttonHost.className = "kl-google-button";
				googleSlot.appendChild(buttonHost);
				googleId.initialize({
					client_id: clientId,
					callback: (response) => handleCredential(response, clientId),
					auto_select: false,
					cancel_on_tap_outside: true,
					ux_mode: "popup"
				});
				googleId.renderButton(buttonHost, {
					type: "standard",
					theme: "outline",
					size: "large",
					text: "signin_with",
					shape: "pill",
					width: 260
				});
				setGoogleMessage("Sign in with Google to open a local profile for that account.", "neutral");
			} catch {
				if (seq !== googleSeq || backdrop.hidden) return;
				setGoogleMessage("Could not start Google sign-in. Check the Client ID and retry.", "error");
				googleSlot.innerHTML = googleRetryHTML();
			}
		}
		function onKeyDown(event) {
			if (event.key === "Escape") {
				event.preventDefault();
				closeModal(true);
			}
		}
		function onBackdropClick(event) {
			if (event.target === backdrop) closeModal(true);
		}
		function openModal(trigger) {
			opener = trigger;
			showError(null);
			renderList();
			googleInput.value = loadGoogleClientId();
			googleInput.removeAttribute("aria-invalid");
			setupOpen = !loadGoogleClientId();
			googleSlot.innerHTML = "";
			setGoogleMessage("", "neutral");
			backdrop.hidden = false;
			document.addEventListener("keydown", onKeyDown);
			backdrop.addEventListener("click", onBackdropClick);
			renderGoogle(++googleSeq);
			window.setTimeout(() => input.focus({ preventScroll: true }), 0);
		}
		function closeModal(returnFocus) {
			if (backdrop.hidden) return;
			backdrop.hidden = true;
			googleSeq += 1;
			try {
				window.google?.accounts?.id?.disableAutoSelect?.();
			} catch {}
			document.removeEventListener("keydown", onKeyDown);
			backdrop.removeEventListener("click", onBackdropClick);
			if (returnFocus) opener?.focus({ preventScroll: true });
			opener = null;
		}
		chip?.addEventListener("click", () => {
			if (backdrop.hidden) openModal(chip);
			else closeModal(true);
		});
		backdrop.querySelector("[data-profile-close]")?.addEventListener("click", () => closeModal(true));
		list.addEventListener("click", (event) => {
			const row = event.target?.closest("button[data-profile-switch]");
			if (!row) return;
			if (switchProfile(row.dataset.profileSwitch || "")) closeModal(true);
		});
		form.addEventListener("submit", (event) => {
			event.preventDefault();
			const name = input.value.trim();
			if (!name) {
				showError("Enter a name to sign in.");
				input.focus();
				return;
			}
			try {
				signInProfile(name);
				input.value = "";
				showError(null);
				closeModal(true);
			} catch (cause) {
				showError(cause instanceof Error && cause.message ? cause.message : "Could not sign in.");
			}
		});
		input.addEventListener("input", () => {
			if (!errorBox.hidden) showError(null);
		});
		googleSetupToggle.addEventListener("click", () => {
			setupOpen = !setupOpen;
			applySetupVisibility();
		});
		googleSave.addEventListener("click", () => {
			try {
				const value = saveGoogleClientId(googleInput.value);
				googleInput.value = value;
				googleInput.removeAttribute("aria-invalid");
				setupOpen = false;
				renderGoogle(++googleSeq);
			} catch (cause) {
				googleInput.setAttribute("aria-invalid", "true");
				setGoogleMessage(cause instanceof Error && cause.message ? cause.message : "Enter a valid Google OAuth Client ID.", "error");
				googleInput.focus();
			}
		});
		googleClear.addEventListener("click", () => {
			clearGoogleClientId();
			googleInput.value = "";
			googleInput.removeAttribute("aria-invalid");
			setupOpen = true;
			renderGoogle(++googleSeq);
		});
		googleSlot.addEventListener("click", (event) => {
			if (!event.target?.closest("[data-google-retry]")) return;
			renderGoogle(++googleSeq);
		});
		onProfileChange(() => {
			syncChip();
			if (!backdrop.hidden) renderList();
		});
		syncChip();
	}
	function openProfileModal() {
		document.querySelector("#profile-btn")?.click();
	}
	// _fork-build/src/fork/palette.ts
	const GROUP_ORDER = [
		"Pages",
		"Theme",
		"Difficulty",
		"Card type",
		"Pool",
		"Order",
		"Count",
		"Font",
		"Sound",
		"Input box",
		"Spacing",
		"Reset",
		"Profile"
	];
	const DIFFICULTY_OPTIONS = [{
		value: "normal",
		label: "Normal"
	}, {
		value: "expert",
		label: "Expert"
	}];
	function difficultyHint(value, threshold) {
		if (value === "expert") return `Expert — one wrong key adds ${threshold} miss${threshold === 1 ? "" : "es"} (whole threshold)`;
		return "Normal — one wrong key adds 1 miss";
	}
	function flatOptions(groups) {
		return groups.flatMap((group) => group.options.map((option) => ({
			...option,
			group: group.label
		})));
	}
	function matches(command, terms) {
		if (terms.length === 0) return true;
		const haystack = `${command.label} ${command.group} ${command.hint ?? ""} ${command.keywords ?? ""}`.toLowerCase();
		return terms.every((term) => haystack.includes(term));
	}
	function initPalette(options) {
		const { go, refresh } = options;
		const overlay = document.createElement("div");
		overlay.className = "kl-palette-backdrop";
		overlay.id = "palette-overlay";
		overlay.hidden = true;
		overlay.innerHTML = `<div class="kl-palette" role="dialog" aria-modal="true" aria-label="Search settings and pages">
    <div class="kl-palette-search">
      ${icon("search", 16)}
      <input id="palette-input" class="kl-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-label="Search settings, themes and pages" placeholder="Search settings, themes, pages…" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <kbd class="kl-palette-esc">Esc</kbd>
    </div>
    <div class="kl-palette-list" id="palette-list" role="listbox" aria-label="Results"></div>
    <div class="kl-palette-foot" aria-hidden="true">
      <span><kbd class="kl-kbd">↑</kbd><kbd class="kl-kbd">↓</kbd> move</span>
      <span><kbd class="kl-kbd">Enter</kbd> select</span>
      <span><kbd class="kl-kbd">Esc</kbd> close</span>
    </div>
  </div>`;
		document.body.appendChild(overlay);
		const panel = overlay.querySelector(".kl-palette");
		const input = overlay.querySelector("#palette-input");
		const list = overlay.querySelector("#palette-list");
		const trigger = document.querySelector("#palette-trigger");
		let visible = [];
		let selectedIndex = 0;
		let opener = null;
		function open() {
			if (!overlay.hidden) return;
			opener = document.activeElement instanceof HTMLElement ? document.activeElement : trigger;
			input.value = "";
			overlay.hidden = false;
			document.body.classList.add("palette-open");
			renderList();
			window.setTimeout(() => {
				if (overlay.hidden) return;
				input.focus({ preventScroll: true });
			}, 0);
		}
		function close(returnFocus) {
			if (overlay.hidden) return;
			overlay.hidden = true;
			document.body.classList.remove("palette-open");
			if (returnFocus) opener?.focus({ preventScroll: true });
			opener = null;
		}
		function buildCommands() {
			const prefs = loadFullPrefs();
			const appearance = getAppearance();
			const profiles = getProfilesState();
			const pages = [
				{
					id: "page-type",
					group: "Pages",
					label: "Type",
					hint: "Live typing board",
					keywords: "home study start board",
					run: () => go("type")
				},
				{
					id: "page-anki",
					group: "Pages",
					label: "Anki deck & fields",
					hint: "Decks and mapping",
					keywords: "deck connect collection mapping",
					run: () => go("anki")
				},
				{
					id: "page-mistakes",
					group: "Pages",
					label: "Mistake book",
					hint: `Words at ${prefs.mistakeThreshold}+ misses`,
					keywords: "review errors wrong threshold",
					run: () => go("mistakes")
				},
				{
					id: "page-progress",
					group: "Pages",
					label: "Progress",
					hint: "Heatmap and history",
					keywords: "stats streak heatmap history",
					run: () => go("progress")
				},
				{
					id: "page-config",
					group: "Pages",
					label: "Config",
					hint: "Text, theme and threshold",
					keywords: "settings options appearance threshold",
					run: () => go("config")
				}
			];
			const themes = flatOptions(THEME_GROUPS).map((option) => ({
				id: `theme-${option.value}`,
				group: "Theme",
				label: themeName(option.value),
				hint: option.group,
				keywords: `theme color colour ${option.label}`,
				active: appearance.theme === option.value,
				run: () => {
					updateAppearance({ theme: option.value });
					refresh();
				}
			}));
			const difficulties = DIFFICULTY_OPTIONS.map((option) => ({
				id: `difficulty-${option.value}`,
				group: "Difficulty",
				label: option.label,
				hint: difficultyHint(option.value, prefs.mistakeThreshold),
				keywords: "typing strictness mode",
				active: prefs.difficulty === option.value,
				run: () => {
					updatePrefs({ difficulty: option.value });
					refresh();
				}
			}));
			const cardTypeCommands = [{
				value: "word",
				label: "Word",
				hint: "Type each vocabulary reading"
			}, {
				value: "sentence",
				label: "Sentence",
				hint: "Type the whole sentence reading"
			}].map((option) => ({
				id: `card-type-${option.value}`,
				group: "Card type",
				label: option.label,
				hint: option.hint,
				keywords: "card type kanji sentence vocab",
				active: prefs.cardType === option.value,
				run: () => {
					updatePrefs({ cardType: option.value });
					refresh();
				}
			}));
			const poolCommands = [
				{
					value: "whole",
					label: "Whole deck"
				},
				{
					value: "due-today",
					label: "Due today"
				},
				{
					value: "due-tomorrow",
					label: "Due tomorrow"
				}
			].map((option) => ({
				id: `pool-${option.value}`,
				group: "Pool",
				label: option.label,
				hint: "Card pool",
				keywords: "cards source due deck",
				active: prefs.source === option.value,
				run: () => {
					updatePrefs({ source: option.value });
					refresh();
				}
			}));
			const orderCommands = [
				{
					value: "weak-first",
					label: "Weak first"
				},
				{
					value: "shuffle",
					label: "Shuffle"
				},
				{
					value: "deck-order",
					label: "Deck order"
				}
			].map((option) => ({
				id: `order-${option.value}`,
				group: "Order",
				label: option.label,
				hint: "Card order",
				keywords: "sort order random",
				active: prefs.order === option.value,
				run: () => {
					updatePrefs({ order: option.value });
					refresh();
				}
			}));
			const countCommands = [...COUNT_CHOICES.map((value) => ({
				id: `count-${value}`,
				group: "Count",
				label: `${value} cards`,
				hint: "How many cards to load",
				keywords: "how many cards count size session",
				active: prefs.count === value,
				run: () => {
					updatePrefs({ count: value });
					refresh();
				}
			})), {
				id: "count-max",
				group: "Count",
				label: "Max (all cards)",
				hint: "Load the whole selected pool",
				keywords: "how many cards count size max all whole pool",
				active: prefs.count === 0,
				run: () => {
					updatePrefs({ count: 0 });
					refresh();
				}
			}];
			const fontCommands = flatOptions(FONT_GROUPS).map((option) => ({
				id: `font-${option.value}`,
				group: "Font",
				label: option.label,
				hint: option.group,
				keywords: `japanese font typeface ${option.value}`,
				active: appearance.font === option.value,
				run: () => {
					updateAppearance({ font: option.value });
					refresh();
				}
			}));
			const soundCommands = [
				{
					id: "sound-on",
					group: "Sound",
					label: "Sound on",
					hint: "Keystroke sound",
					keywords: "audio keystroke keys",
					active: appearance.soundOn,
					run: () => {
						updateAppearance({ soundOn: true });
						refresh();
					}
				},
				{
					id: "sound-off",
					group: "Sound",
					label: "Sound off",
					hint: "Keystroke sound",
					keywords: "mute quiet audio keystroke keys",
					active: !appearance.soundOn,
					run: () => {
						updateAppearance({ soundOn: false });
						refresh();
					}
				},
				...flatOptions(SOUND_GROUPS).map((option) => ({
					id: `sound-${option.value}`,
					group: "Sound",
					label: option.label,
					hint: option.group,
					keywords: `sound tone keystroke ${option.value}`,
					active: appearance.soundOn && appearance.sound === option.value,
					run: () => {
						updateAppearance({
							sound: option.value,
							soundOn: true
						});
						refresh();
					}
				}))
			];
			const inputCommands = [{
				id: "input-show",
				group: "Input box",
				label: "Show live input box",
				hint: "Typing card",
				keywords: "live input box show visible",
				active: !appearance.inputBoxHidden,
				run: () => {
					updateAppearance({ inputBoxHidden: false });
					refresh();
				}
			}, {
				id: "input-hide",
				group: "Input box",
				label: "Hide live input box",
				hint: "Typing card",
				keywords: "live input box hide clean",
				active: appearance.inputBoxHidden,
				run: () => {
					updateAppearance({ inputBoxHidden: true });
					refresh();
				}
			}];
			const spacingCommands = [{
				id: "spacing-normal",
				group: "Spacing",
				label: "Normal word spacing",
				hint: "Word spacing",
				keywords: "spaces gap layout",
				active: !appearance.tightSpacing,
				run: () => {
					updateAppearance({ tightSpacing: false });
					refresh();
				}
			}, {
				id: "spacing-tight",
				group: "Spacing",
				label: "No spaces between words",
				hint: "Word spacing",
				keywords: "tight spaces gap layout",
				active: appearance.tightSpacing,
				run: () => {
					updateAppearance({ tightSpacing: true });
					refresh();
				}
			}];
			const resetCommands = [
				{
					id: "reset-appearance",
					group: "Reset",
					label: "Reset appearance to defaults",
					hint: "Theme, font, sizes, spacing, sound",
					keywords: "restore default appearance config",
					run: () => {
						resetAppearance();
						refresh();
					}
				},
				{
					id: "reset-threshold",
					group: "Reset",
					label: `Reset Mistake Book threshold (${MISTAKE_THRESHOLD_LIMITS.default} misses)`,
					hint: "Mistake Book threshold",
					keywords: "restore default threshold mistakes mistake book",
					run: () => {
						updatePrefs({ mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default });
						refresh();
					}
				},
				{
					id: "reset-all",
					group: "Reset",
					label: "Reset all settings to defaults",
					hint: "Appearance and Mistake Book threshold",
					keywords: "restore default everything config",
					run: () => {
						resetAppearance();
						updatePrefs({ mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default });
						refresh();
					}
				}
			];
			const profileCommands = [{
				id: "profile-manage",
				group: "Profile",
				label: "Manage profiles…",
				hint: "Sign in or switch",
				keywords: "account user login sign in local",
				run: () => {
					openProfileModal();
				}
			}];
			for (const profile of profiles.profiles) {
				const active = profile.id === profiles.activeId;
				profileCommands.push({
					id: `profile-${profile.id}`,
					group: "Profile",
					label: active ? `${profile.name} (current)` : `Switch to ${profile.name}`,
					hint: profile.googleSub ? `Google account${profile.email ? ` · ${profile.email}` : ""}` : "Local profile",
					keywords: "account user profile switch sign in google",
					active,
					run: () => {
						if (!active) switchProfile(profile.id);
					}
				});
			}
			return [
				...pages,
				...themes,
				...difficulties,
				...cardTypeCommands,
				...poolCommands,
				...orderCommands,
				...countCommands,
				...fontCommands,
				...soundCommands,
				...inputCommands,
				...spacingCommands,
				...resetCommands,
				...profileCommands
			];
		}
		function renderList() {
			const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
			visible = buildCommands().filter((command) => matches(command, terms));
			selectedIndex = visible.length > 0 ? Math.min(Math.max(0, selectedIndex), visible.length - 1) : -1;
			if (visible.length === 0) {
				list.innerHTML = `<p class="kl-palette-empty" role="status">No settings match “${esc(input.value.trim())}”.</p>`;
				input.removeAttribute("aria-activedescendant");
				input.setAttribute("aria-expanded", "false");
				return;
			}
			input.setAttribute("aria-expanded", "true");
			const grouped = /* @__PURE__ */ new Map();
			visible.forEach((command, index) => {
				const bucket = grouped.get(command.group);
				if (bucket) bucket.push({
					command,
					index
				});
				else grouped.set(command.group, [{
					command,
					index
				}]);
			});
			const groupNames = [...grouped.keys()].sort((a, b) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
			let groupCounter = 0;
			list.innerHTML = groupNames.map((groupName) => {
				const gid = `pal-group-${groupCounter++}`;
				const items = grouped.get(groupName);
				return `<div class="kl-palette-group" role="group" aria-labelledby="${gid}">
          <div class="kl-palette-group-label" id="${gid}" role="presentation">${esc(groupName)}</div>
          ${items.map(({ command, index }) => `<div class="kl-palette-option" role="option" id="pal-opt-${index}" data-index="${index}" aria-selected="${index === selectedIndex}">
                <span class="kl-palette-option-label">${esc(command.label)}</span>
                <span class="kl-palette-option-meta">
                  ${command.hint ? `<span class="kl-palette-option-hint">${esc(command.hint)}</span>` : ""}
                  <span class="kl-palette-option-check" aria-hidden="true">${command.active ? icon("check", 14) : ""}</span>
                </span>
              </div>`).join("")}
        </div>`;
			}).join("");
			applySelection(false);
		}
		function applySelection(scroll) {
			list.querySelectorAll(".kl-palette-option").forEach((element) => {
				const selected = Number(element.dataset.index) === selectedIndex;
				element.setAttribute("aria-selected", String(selected));
				element.classList.toggle("is-selected", selected);
				if (selected) {
					input.setAttribute("aria-activedescendant", element.id);
					if (scroll) element.scrollIntoView({ block: "nearest" });
				}
			});
		}
		function move(delta) {
			if (visible.length === 0) return;
			selectedIndex = (selectedIndex + delta + visible.length) % visible.length;
			applySelection(true);
		}
		function runSelected() {
			if (visible.length === 0 || selectedIndex < 0) return;
			const command = visible[selectedIndex];
			if (!command) return;
			close(false);
			command.run();
		}
		input.addEventListener("input", () => {
			selectedIndex = 0;
			renderList();
		});
		input.addEventListener("keydown", (event) => {
			if (event.key === "ArrowDown") {
				event.preventDefault();
				move(1);
			} else if (event.key === "ArrowUp") {
				event.preventDefault();
				move(-1);
			} else if (event.key === "Enter") {
				event.preventDefault();
				runSelected();
			} else if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				close(true);
			} else if (event.key === "Tab") event.preventDefault();
		});
		overlay.addEventListener("mousedown", (event) => {
			if (event.target === overlay) {
				event.preventDefault();
				close(true);
			}
		});
		list.addEventListener("mousemove", (event) => {
			const option = event.target?.closest(".kl-palette-option");
			if (!option) return;
			const index = Number(option.dataset.index);
			if (Number.isInteger(index) && index !== selectedIndex) {
				selectedIndex = index;
				applySelection(false);
			}
		});
		list.addEventListener("click", (event) => {
			const option = event.target?.closest(".kl-palette-option");
			if (!option) return;
			const index = Number(option.dataset.index);
			if (!Number.isInteger(index)) return;
			selectedIndex = index;
			runSelected();
		});
		panel.addEventListener("mousedown", (event) => {
			const target = event.target;
			if (target && target.closest(".kl-palette-option")) event.preventDefault();
		});
		trigger?.addEventListener("click", () => {
			if (overlay.hidden) open();
			else close(true);
		});
		document.addEventListener("keydown", (event) => {
			if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey) return;
			const profileModal = document.getElementById("profile-modal");
			if (profileModal && !profileModal.hidden) return;
			event.preventDefault();
			event.stopPropagation();
			if (overlay.hidden) open();
			else close(true);
		}, true);
	}
	// _fork-build/src/fork/progress.ts
	const WEEKS = 53;
	const RECENT_LIMIT = 12;
	const MONTH_NAMES = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec"
	];
	const WEEKDAY_NAMES = [
		"Sun",
		"Mon",
		"Tue",
		"Wed",
		"Thu",
		"Fri",
		"Sat"
	];
	function startOfDay(date) {
		return new Date(date.getFullYear(), date.getMonth(), date.getDate());
	}
	function addDays(date, amount) {
		return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
	}
	function dayKey(date) {
		const month = String(date.getMonth() + 1).padStart(2, "0");
		const day = String(date.getDate()).padStart(2, "0");
		return `${date.getFullYear()}-${month}-${day}`;
	}
	function formatCount(value) {
		return value.toLocaleString("en-US");
	}
	function formatDuration$1(ms) {
		if (ms === null || !Number.isFinite(ms) || ms <= 0) return "—";
		const seconds = ms / 1e3;
		if (seconds < 10) return `${seconds.toFixed(1)}s`;
		if (seconds < 60) return `${Math.round(seconds)}s`;
		const whole = Math.round(seconds);
		return `${Math.floor(whole / 60)}m ${String(whole % 60).padStart(2, "0")}s`;
	}
	function formatLongDate(date) {
		return `${WEEKDAY_NAMES[date.getDay()]}, ${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
	}
	function formatSessionTime(at) {
		const date = new Date(at);
		const time = date.toLocaleTimeString(void 0, {
			hour: "numeric",
			minute: "2-digit"
		});
		return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} · ${time}`;
	}
	function heatLevel(total) {
		if (total <= 0) return 0;
		if (total < 10) return 1;
		if (total < 25) return 2;
		if (total < 50) return 3;
		return 4;
	}
	function tipText(date, stats) {
		const dateLabel = formatLongDate(date);
		if (!stats || stats.sessions === 0) return `No sessions · ${dateLabel}`;
		const sessionsLabel = `${stats.sessions} session${stats.sessions === 1 ? "" : "s"}`;
		return `${formatCount(stats.total)} card${stats.total === 1 ? "" : "s"} typed · ${sessionsLabel} · ${formatCount(stats.clean)} first try · ${dateLabel}`;
	}
	function mountProgress(root, ctx) {
		const rows = loadDailyLog();
		const profile = getActiveProfile();
		let desk = {
			total: 0,
			weak: 0,
			steady: 0
		};
		try {
			desk = summarizeDesk(readStats(profile.id));
		} catch {}
		const dayStats = /* @__PURE__ */ new Map();
		let totalCards = 0;
		let cleanCards = 0;
		let weightedCleanMs = 0;
		for (const entry of rows) {
			const total = Math.max(0, entry.total);
			const clean = Math.min(total, Math.max(0, entry.clean));
			totalCards += total;
			cleanCards += clean;
			weightedCleanMs += entry.avgCleanMs * clean;
			const key = dayKey(new Date(entry.at));
			const day = dayStats.get(key) ?? {
				total: 0,
				clean: 0,
				sessions: 0
			};
			day.total += total;
			day.clean += clean;
			day.sessions += 1;
			dayStats.set(key, day);
		}
		const today = startOfDay(/* @__PURE__ */ new Date());
		const yesterday = addDays(today, -1);
		const activeDays = dayStats.size;
		const firstTryPct = totalCards > 0 ? Math.round(cleanCards / totalCards * 100) : null;
		const avgCleanMs = cleanCards > 0 ? weightedCleanMs / cleanCards : null;
		let streak = 0;
		let cursor = null;
		if ((dayStats.get(dayKey(today))?.sessions ?? 0) > 0) cursor = today;
		else if ((dayStats.get(dayKey(yesterday))?.sessions ?? 0) > 0) cursor = yesterday;
		if (cursor) while ((dayStats.get(dayKey(cursor))?.sessions ?? 0) > 0) {
			streak += 1;
			cursor = addDays(cursor, -1);
		}
		const start = addDays(today, -today.getDay() - 364);
		const monthLabels = [];
		let lastLabeledMonth = -1;
		let firstChange = null;
		for (let col = 0; col < WEEKS && !firstChange; col += 1) for (let row = 0; row < 7; row += 1) {
			const date = addDays(start, col * 7 + row);
			if (date.getTime() > today.getTime()) break;
			if (date.getMonth() !== start.getMonth()) {
				firstChange = {
					col,
					month: date.getMonth()
				};
				break;
			}
		}
		let firstCol = 0;
		let firstMonth = start.getMonth();
		if (firstChange && firstChange.col <= 2) {
			firstCol = firstChange.col;
			firstMonth = firstChange.month;
		}
		monthLabels.push({
			col: firstCol,
			text: MONTH_NAMES[firstMonth]
		});
		lastLabeledMonth = firstMonth;
		for (let col = firstCol + 1; col < WEEKS; col += 1) {
			const colStart = addDays(start, col * 7);
			if (colStart.getTime() > today.getTime()) break;
			for (let row = 0; row < 7; row += 1) {
				const date = addDays(colStart, row);
				if (date.getTime() > today.getTime()) break;
				if (date.getDate() === 1 && date.getMonth() !== lastLabeledMonth) {
					monthLabels.push({
						col,
						text: MONTH_NAMES[date.getMonth()]
					});
					lastLabeledMonth = date.getMonth();
					break;
				}
			}
		}
		let cellsHTML = "";
		let activeHeatDays = 0;
		for (let col = 0; col < WEEKS; col += 1) for (let row = 0; row < 7; row += 1) {
			const date = addDays(start, col * 7 + row);
			if (date.getTime() > today.getTime()) {
				cellsHTML += "<span class=\"kl-heat-cell is-future\" aria-hidden=\"true\"></span>";
				continue;
			}
			const stats = dayStats.get(dayKey(date));
			const level = heatLevel(stats?.total ?? 0);
			if (level > 0) activeHeatDays += 1;
			const tip = tipText(date, stats);
			const levelText = stats ? `${formatCount(stats.total)} card${stats.total === 1 ? "" : "s"} typed, ${stats.sessions} session${stats.sessions === 1 ? "" : "s"}` : "No sessions";
			cellsHTML += `<span class="kl-heat-cell lvl-${level}" data-heat-cell data-tip="${esc(tip)}" aria-label="${esc(`${formatLongDate(date)}: ${levelText}`)}"></span>`;
		}
		const stats = [
			{
				label: "Tracked",
				value: formatCount(desk.total),
				note: "Cards with saved history"
			},
			{
				label: "Need work",
				value: formatCount(desk.weak),
				note: "Missed, not steady yet"
			},
			{
				label: "Steady",
				value: formatCount(desk.steady),
				note: "Three clean clears over 2 days"
			},
			{
				label: "Cards typed",
				value: sessionsValue(totalCards),
				note: "Last 12 months"
			},
			{
				label: "First-try",
				value: firstTryPct === null ? "—" : `${firstTryPct}%`,
				note: `${formatCount(cleanCards)} clean of ${formatCount(totalCards)}`
			},
			{
				label: "Sessions",
				value: formatCount(rows.length),
				note: `${activeDays} active day${activeDays === 1 ? "" : "s"}`
			},
			{
				label: "Active days",
				value: formatCount(activeDays),
				note: "In the last 53 weeks"
			},
			{
				label: "Streak",
				value: `${streak} day${streak === 1 ? "" : "s"}`,
				note: "Consecutive active days"
			},
			{
				label: "Avg clean time",
				value: formatDuration$1(avgCleanMs),
				note: "First-try answers"
			}
		];
		const recent = [...rows].sort((a, b) => b.at - a.at).slice(0, RECENT_LIMIT);
		const recentHTML = recent.length === 0 ? `<div class="kl-progress-empty">
          <span class="kl-progress-empty-icon" aria-hidden="true">${icon("bookOpen", 20)}</span>
          <p class="kl-progress-empty-title">No sessions yet</p>
          <p class="kl-hint">Finish a typing session on this profile and it will show up here, along with your streak and heatmap.</p>
          <button type="button" class="kl-btn kl-btn-primary kl-btn-sm" data-action="start-typing">${icon("keyboard", 14)} Go to Type</button>
        </div>` : `<ul class="kl-progress-sessions">${recent.map((entry) => {
			const clean = Math.min(entry.total, Math.max(0, entry.clean));
			return `<li class="kl-progress-session">
              <div class="kl-progress-session-main">
                <p class="kl-progress-session-deck">${esc(entry.deckName || "Typing session")}</p>
                <p class="kl-progress-session-time">${esc(formatSessionTime(entry.at))}</p>
              </div>
              <div class="kl-progress-session-metrics">
                <span class="kl-progress-metric"><strong class="kl-tabular">${formatCount(clean)}/${formatCount(entry.total)}</strong> first try</span>
                <span class="kl-progress-metric${entry.misses > 0 ? " is-miss" : ""}"><strong class="kl-tabular">${formatCount(entry.misses)}</strong> missed</span>
                <span class="kl-progress-metric"><strong class="kl-tabular">${esc(formatDuration$1(entry.avgCleanMs))}</strong> avg</span>
              </div>
            </li>`;
		}).join("")}</ul>`;
		root.innerHTML = `<div class="kl-view kl-progress-view">
    <div class="kl-shell kl-view-shell">
      <header class="kl-view-header kl-progress-header">
        <p class="kl-view-eyebrow">Progress</p>
        <h1 class="kl-view-title">Your progress</h1>
        <p class="kl-view-lead">Typing history for ${esc(profile.name)}, saved in this browser and kept separate for each profile.</p>
      </header>

      <div class="kl-progress-stats">
        ${stats.map((stat) => `<div class="kl-panel kl-progress-stat">
              <p class="kl-progress-stat-label">${esc(stat.label)}</p>
              <p class="kl-progress-stat-value kl-tabular">${esc(stat.value)}</p>
              <p class="kl-progress-stat-note">${esc(stat.note)}</p>
            </div>`).join("")}
      </div>

      <section class="kl-panel kl-progress-panel" aria-label="Typing activity heatmap">
        <div class="kl-progress-panel-head">
          <div>
            <h2 class="kl-progress-panel-title">Activity</h2>
            <p class="kl-hint">${activeHeatDays} active day${activeHeatDays === 1 ? "" : "s"} in the last 53 weeks · ${formatCount(totalCards)} cards typed.</p>
          </div>
        </div>
        <div class="kl-heat">
          <div class="kl-heat-days" aria-hidden="true">
            <span class="kl-heat-day"></span>
            <span class="kl-heat-day">Mon</span>
            <span class="kl-heat-day"></span>
            <span class="kl-heat-day">Wed</span>
            <span class="kl-heat-day"></span>
            <span class="kl-heat-day">Fri</span>
            <span class="kl-heat-day"></span>
          </div>
          <div class="kl-heat-scroll">
            <div class="kl-heat-inner">
              <div class="kl-heat-months" aria-hidden="true">
                ${monthLabels.map((label) => `<span style="grid-column: ${label.col + 1}">${esc(label.text)}</span>`).join("")}
              </div>
              <div class="kl-heat-grid" role="img" aria-label="Typing activity over the last 53 weeks: ${activeDays} active days and ${formatCount(totalCards)} cards typed.">
                ${cellsHTML}
              </div>
            </div>
          </div>
        </div>
        <div class="kl-heat-legend" aria-hidden="true">
          <span>Less</span>
          <span class="kl-heat-cell lvl-0"></span>
          <span class="kl-heat-cell lvl-1"></span>
          <span class="kl-heat-cell lvl-2"></span>
          <span class="kl-heat-cell lvl-3"></span>
          <span class="kl-heat-cell lvl-4"></span>
          <span>More</span>
        </div>
      </section>

      <section class="kl-panel kl-progress-panel" aria-label="Recent sessions">
        <div class="kl-progress-panel-head">
          <div>
            <h2 class="kl-progress-panel-title">Recent sessions</h2>
            <p class="kl-hint">${rows.length > RECENT_LIMIT ? `Showing the latest ${RECENT_LIMIT} of ${formatCount(rows.length)} sessions.` : "Newest first, with how many cards you typed cleanly on the first try."}</p>
          </div>
        </div>
        ${recentHTML}
      </section>
    </div>
  </div>`;
		const grid = root.querySelector(".kl-heat-grid");
		const heatScroll = root.querySelector(".kl-heat-scroll");
		if (heatScroll) heatScroll.scrollLeft = heatScroll.scrollWidth;
		const tip = document.createElement("div");
		tip.className = "kl-heat-tip";
		tip.setAttribute("role", "tooltip");
		tip.hidden = true;
		document.body.appendChild(tip);
		function showTip(cell) {
			const text = cell.dataset.tip;
			if (!text) return;
			tip.textContent = text;
			tip.hidden = false;
			const rect = cell.getBoundingClientRect();
			const tipRect = tip.getBoundingClientRect();
			const gap = 8;
			let left = rect.left + rect.width / 2 - tipRect.width / 2;
			left = Math.min(Math.max(8, left), window.innerWidth - tipRect.width - 8);
			let top = rect.top - tipRect.height - gap;
			if (top < 8) top = rect.bottom + gap;
			tip.style.left = `${Math.round(left)}px`;
			tip.style.top = `${Math.round(top)}px`;
		}
		function hideTip() {
			tip.hidden = true;
		}
		function cellFromEvent(event) {
			const target = event.target;
			return target instanceof Element ? target.closest("[data-heat-cell]") : null;
		}
		const onOver = (event) => {
			const cell = cellFromEvent(event);
			if (cell) showTip(cell);
		};
		const onOut = (event) => {
			if (cellFromEvent(event)) hideTip();
		};
		grid?.addEventListener("mouseover", onOver);
		grid?.addEventListener("mouseout", onOut);
		grid?.addEventListener("focusin", onOver);
		grid?.addEventListener("focusout", onOut);
		window.addEventListener("scroll", hideTip, true);
		window.addEventListener("resize", hideTip);
		root.querySelector("[data-action=\"start-typing\"]")?.addEventListener("click", () => ctx.go("type"));
		return { destroy() {
			grid?.removeEventListener("mouseover", onOver);
			grid?.removeEventListener("mouseout", onOut);
			grid?.removeEventListener("focusin", onOver);
			grid?.removeEventListener("focusout", onOut);
			window.removeEventListener("scroll", hideTip, true);
			window.removeEventListener("resize", hideTip);
			tip.remove();
			root.innerHTML = "";
		} };
	}
	function sessionsValue(totalCards) {
		return totalCards > 0 ? formatCount(totalCards) : "0";
	}
	// _fork-build/src/fork/summary.ts
	const POOL_LABEL = {
		whole: "Whole deck",
		"due-today": "Due today",
		"due-tomorrow": "Due tomorrow"
	};
	const ORDER_LABEL = {
		"weak-first": "Weak first",
		shuffle: "Shuffle",
		"deck-order": "Deck order"
	};
	const DIFFICULTY_LABEL = {
		normal: "Normal",
		expert: "Expert"
	};
	function formatDuration(ms) {
		const safe = Math.max(0, Math.round(ms));
		if (safe < 6e4) return `${(safe / 1e3).toFixed(1)}s`;
		const totalSeconds = Math.round(safe / 1e3);
		const minutes = Math.floor(totalSeconds / 60);
		const seconds = totalSeconds % 60;
		return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
	}
	function readingFor(outcome) {
		return outcome.card.accepted[0] ?? outcome.card.sentence?.reading ?? "—";
	}
	function summaryMeta(config) {
		const source = config.mistakeBook ? "Mistake Book" : POOL_LABEL[config.source];
		return `${config.mistakeBook ? "Mistake Book" : config.deckName} · ${source} · ${ORDER_LABEL[config.order]} · ${DIFFICULTY_LABEL[config.difficulty]}`;
	}
	function missedListHTML(missed, zeroTyped) {
		if (missed.length === 0) return `<p class="kl-summary-empty">${zeroTyped ? "No cards were missed before the test ended." : "No missed cards — every touched card was cleared cleanly on its first attempt."}</p>`;
		return `<ul class="kl-summary-list">${missed.map((outcome) => {
			const misses = Math.max(1, outcome.misses);
			return `<li class="kl-summary-item">
        <div class="kl-summary-main">
          <div class="kl-summary-title-row">
            <span class="font-jp kl-summary-prompt kl-summary-prompt-sm">${esc(outcome.card.prompt)}</span>
            <span class="font-jp-sans kl-summary-reading">${esc(readingFor(outcome))}</span>
            <span class="kl-pill kl-pill-bad">${misses} miss${misses === 1 ? "" : "es"}</span>
          </div>
          ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ""}
        </div>
        <span class="kl-summary-time">${esc(formatDuration(outcome.elapsedMs))}</span>
      </li>`;
		}).join("")}</ul>`;
	}
	function cleanListHTML(clean, zeroTyped) {
		if (clean.length === 0) return `<p class="kl-summary-empty">${zeroTyped ? "No cards were touched before the test ended." : "No clean first-try clears this session. Missed words stay in the loop until cleared."}</p>`;
		return `<ul class="kl-summary-list">${clean.map((outcome) => `<li class="kl-summary-item kl-summary-item-tight">
        <div class="kl-summary-main">
          <div class="kl-summary-title-row">
            <span class="font-jp kl-summary-prompt kl-summary-prompt-sm">${esc(outcome.card.prompt)}</span>
            <span class="font-jp-sans kl-summary-reading">${esc(readingFor(outcome))}</span>
          </div>
          ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ""}
        </div>
        <span class="kl-summary-time">${esc(formatDuration(outcome.elapsedMs))}</span>
      </li>`).join("")}</ul>`;
	}
	function mountSummary(root, props) {
		const { summary, config, onBackToTyping, onOpenMistakes } = props;
		let destroyed = false;
		const zeroTyped = summary.wordsTyped === 0 && summary.unique === 0;
		const missed = summary.outcomes.filter((outcome) => outcome.firstTry === "miss");
		const cleanList = summary.outcomes.filter((outcome) => outcome.firstTry === "correct");
		const avgCleanMs = cleanList.length > 0 ? cleanList.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanList.length : 0;
		const eyebrow = zeroTyped ? "Test ended" : "Session complete";
		const title = zeroTyped ? "Nothing typed this time" : `${summary.clean} of ${summary.unique} clean`;
		const cyclesLabel = `${summary.cycles} full cycle${summary.cycles === 1 ? "" : "s"}`;
		const lead = zeroTyped ? `${summaryMeta(config)} · ${summary.loaded} card${summary.loaded === 1 ? "" : "s"} loaded · ended before any card was cleared` : `${summaryMeta(config)} · ${summary.unique} of ${summary.loaded} card${summary.loaded === 1 ? "" : "s"} touched · ${formatDuration(summary.elapsedMs)}`;
		setHTML(root, `<div class="kl-shell kl-page">
      <div class="kl-narrow">
        <header class="kl-head">
          <p class="kl-eyebrow">${esc(eyebrow)}</p>
          <h1 class="kl-title">${esc(title)}</h1>
          <p class="kl-lede">${esc(lead)}</p>
        </header>

        <div class="kl-panel kl-summary-grid tt-summary-grid">
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${summary.wordsTyped}</p>
            <p class="kl-stat-label">Words typed</p>
            <p class="kl-stat-sub">correct clears</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular kl-text-good">${summary.clean}</p>
            <p class="kl-stat-label">Clean clears</p>
            <p class="kl-stat-sub">no wrong keys</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${summary.unique}<span class="tt-stat-of">/${summary.loaded}</span></p>
            <p class="kl-stat-label">Cards touched</p>
            <p class="kl-stat-sub">of ${summary.loaded} loaded</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular${summary.misses > 0 ? " kl-text-bad" : ""}">${summary.misses}</p>
            <p class="kl-stat-label">Wrong keys</p>
            <p class="kl-stat-sub">${summary.misses === 0 ? "none this test" : "still in the loop"}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${summary.cycles}</p>
            <p class="kl-stat-label">Full cycles</p>
            <p class="kl-stat-sub">${esc(cyclesLabel)}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${esc(formatDuration(summary.elapsedMs))}</p>
            <p class="kl-stat-label">Time</p>
            <p class="kl-stat-sub">${cleanList.length > 0 ? `${esc(formatDuration(avgCleanMs))} avg clean` : "no clean clears yet"}</p>
          </div>
        </div>

        <div class="kl-stack-lg">
          <section class="kl-panel kl-panel-pad" aria-label="Missed first">
            <div class="kl-section-head">
              <h2 class="kl-section-title">Missed first (${missed.length})</h2>
              <span class="kl-section-note">Still in the loop · Anki untouched</span>
            </div>
            ${missedListHTML(missed, zeroTyped)}
          </section>

          <section class="kl-panel kl-panel-pad" aria-label="Clean first try">
            <div class="kl-section-head">
              <h2 class="kl-section-title">Clean first try (${cleanList.length})</h2>
              <span class="kl-section-note">No wrong keys</span>
            </div>
            ${cleanListHTML(cleanList, zeroTyped)}
          </section>
        </div>

        <p class="kl-send-note tt-summary-note">Anki was not touched — this test only updates local stats and the Mistake Book. Words at ${config.mistakeThreshold} cumulative miss${config.mistakeThreshold === 1 ? "" : "es"} or more appear there.</p>

        <div class="kl-summary-actions">
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg" data-action="back-typing">${icon("arrowRight", 15)} Back to typing</button>
          <button type="button" class="kl-btn kl-btn-lg" data-action="open-mistakes">${icon("bookOpen", 15)} Open Mistake Book</button>
        </div>
      </div>
    </div>`);
		function onClick(event) {
			if (destroyed) return;
			const target = event.target?.closest("[data-action]");
			if (!target || !root.contains(target)) return;
			const action = target.dataset.action;
			if (action === "back-typing") onBackToTyping();
			else if (action === "open-mistakes") onOpenMistakes();
		}
		root.addEventListener("click", onClick);
		return { destroy() {
			destroyed = true;
			root.removeEventListener("click", onClick);
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/fork/themePicker.ts
	const TRIGGER_SELECTOR = "#footer-theme-btn";
	function initThemePicker() {
		const pop = document.createElement("div");
		pop.className = "kl-theme-pop";
		pop.id = "theme-popover";
		pop.setAttribute("role", "dialog");
		pop.setAttribute("aria-label", "Color theme");
		pop.hidden = true;
		const groupsHTML = THEME_GROUPS.map((group) => {
			const swatches = group.options.map((option) => `<button type="button" class="kl-theme-swatch" data-theme-option="${esc(option.value)}" aria-pressed="false" title="${esc(option.label)}">
          <span class="kl-swatch-preview" data-theme="${esc(option.value)}" aria-hidden="true">
            <span class="kl-swatch-bar"></span>
            <span class="kl-swatch-accent"></span>
            <span class="kl-swatch-glyph">あ</span>
            <span class="kl-swatch-text"></span>
          </span>
          <span class="kl-swatch-name">${esc(themeName(option.value))}</span>
        </button>`).join("");
			return `<div class="kl-theme-group">
      <p class="kl-theme-group-label">${esc(group.label)}</p>
      <div class="kl-theme-grid" role="group" aria-label="${esc(group.label)}">${swatches}</div>
    </div>`;
		}).join("");
		pop.innerHTML = `<div class="kl-theme-pop-head">
      <p class="kl-theme-pop-title">Color theme</p>
      <button type="button" class="kl-theme-close" data-theme-close aria-label="Close theme picker">${icon("x", 14)}</button>
    </div>
    <div class="kl-theme-pop-body">${groupsHTML}</div>`;
		document.body.appendChild(pop);
		const triggers = Array.from(document.querySelectorAll(TRIGGER_SELECTOR));
		for (const trigger of triggers) {
			trigger.setAttribute("aria-haspopup", "dialog");
			trigger.setAttribute("aria-controls", "theme-popover");
			trigger.setAttribute("aria-expanded", "false");
		}
		let lastTrigger = null;
		function sync() {
			const theme = getAppearance().theme;
			pop.querySelectorAll("button[data-theme-option]").forEach((button) => {
				const active = button.dataset.themeOption === theme;
				button.classList.toggle("is-active", active);
				button.setAttribute("aria-pressed", String(active));
			});
			const name = themeName(theme);
			document.querySelectorAll("[data-theme-name]").forEach((label) => {
				label.textContent = name;
			});
			for (const trigger of triggers) {
				trigger.title = `Color theme: ${name}`;
				trigger.setAttribute("aria-label", `Color theme: ${name}`);
			}
		}
		function position(trigger) {
			const rect = trigger.getBoundingClientRect();
			const gap = 8;
			const width = pop.offsetWidth;
			const height = pop.offsetHeight;
			const maxLeft = Math.max(gap, window.innerWidth - width - gap);
			const left = Math.min(Math.max(gap, rect.left + rect.width / 2 - width / 2), maxLeft);
			let top = rect.bottom + gap;
			if (top + height > window.innerHeight - gap) top = rect.top - gap - height;
			if (top < gap) top = Math.max(gap, Math.min(window.innerHeight - height - gap, rect.top + gap));
			pop.style.left = `${Math.round(left)}px`;
			pop.style.top = `${Math.round(top)}px`;
		}
		function onPointerDown(event) {
			const target = event.target;
			if (!target) return;
			if (pop.contains(target)) return;
			if (target instanceof Element && target.closest(TRIGGER_SELECTOR)) return;
			close(false);
		}
		function onKeyDown(event) {
			if (event.key === "Escape") {
				event.preventDefault();
				close(true);
			}
		}
		function onViewportChange() {
			if (lastTrigger && !pop.hidden) position(lastTrigger);
		}
		function open(trigger, focusSwatch = false) {
			lastTrigger = trigger;
			pop.hidden = false;
			position(trigger);
			trigger.setAttribute("aria-expanded", "true");
			document.addEventListener("pointerdown", onPointerDown, true);
			document.addEventListener("keydown", onKeyDown);
			window.addEventListener("resize", onViewportChange);
			window.addEventListener("scroll", onViewportChange, true);
			if (focusSwatch) (pop.querySelector("button[data-theme-option].is-active") ?? pop.querySelector("button[data-theme-option]"))?.focus({ preventScroll: true });
		}
		function close(returnFocus) {
			if (pop.hidden) return;
			pop.hidden = true;
			triggers.forEach((trigger) => trigger.setAttribute("aria-expanded", "false"));
			document.removeEventListener("pointerdown", onPointerDown, true);
			document.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("resize", onViewportChange);
			window.removeEventListener("scroll", onViewportChange, true);
			if (returnFocus) lastTrigger?.focus({ preventScroll: true });
			lastTrigger = null;
		}
		for (const trigger of triggers) trigger.addEventListener("click", () => {
			if (pop.hidden) open(trigger);
			else close(false);
		});
		pop.addEventListener("click", (event) => {
			const target = event.target;
			if (!target) return;
			if (target.closest("[data-theme-close]")) {
				close(true);
				return;
			}
			const swatch = target.closest("button[data-theme-option]");
			if (!swatch) return;
			const theme = swatch.dataset.themeOption || "";
			if (theme) updateAppearance({ theme });
			close(true);
		});
		onAppearanceChange(() => sync());
		sync();
	}
	// _fork-build/src/main.ts
	const TABS = [
		"type",
		"anki",
		"mistakes",
		"progress",
		"config"
	];
	let main;
	let brandButton = null;
	let navButtons = [];
	let view = "type";
	let currentHandle = null;
	let summaryRecord = null;
	const context = {
		go: (next) => go(next),
		finishSession: (summary, config) => handleSessionFinish(summary, config)
	};
	function destroyCurrentView() {
		if (currentHandle?.destroy) try {
			currentHandle.destroy();
		} catch (error) {
			console.error("View cleanup failed", error);
		}
		currentHandle = null;
		main.innerHTML = "";
	}
	function updateChrome() {
		const activeTab = view === "summary" ? "type" : view;
		for (const button of navButtons) {
			const active = button.dataset.nav === activeTab;
			button.classList.toggle("active", active);
			if (active) button.setAttribute("aria-current", "page");
			else button.removeAttribute("aria-current");
		}
	}
	function renderCurrentView() {
		currentHandle = null;
		if (view === "summary") {
			if (!summaryRecord) {
				view = "type";
				updateChrome();
			} else {
				const record = summaryRecord;
				currentHandle = mountSummary(main, {
					summary: record.summary,
					config: record.config,
					onBackToTyping: () => showView("type"),
					onOpenMistakes: () => go("mistakes")
				});
				return;
			}
		}
		if (view === "anki") currentHandle = mountAnki(main);
		else if (view === "mistakes") currentHandle = mountMistakes(main, context);
		else if (view === "progress") currentHandle = mountProgress(main, context);
		else if (view === "config") currentHandle = mountConfig(main);
		else currentHandle = mountType(main, context);
	}
	/** Re-render the current non-board view in place (keeps scroll position). */
	function refreshCurrentView() {
		if (view === "type" || view === "summary") return;
		destroyCurrentView();
		renderCurrentView();
	}
	function showView(next) {
		destroyCurrentView();
		view = next;
		window.scrollTo(0, 0);
		updateChrome();
		renderCurrentView();
	}
	function go(next) {
		if (view === "type" && next === "type") return;
		showView(next);
	}
	function isMainTab(value) {
		return value !== void 0 && TABS.includes(value);
	}
	function handleSessionFinish(summary, config) {
		if (summary.wordsTyped > 0) {
			const cleanOutcomes = summary.outcomes.filter((outcome) => outcome.firstTry === "correct");
			const avgCleanMs = cleanOutcomes.length > 0 ? cleanOutcomes.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanOutcomes.length : 0;
			appendDailyLog({
				at: Date.now(),
				deckName: config.mistakeBook ? "Mistake Book" : config.deckName,
				total: summary.unique,
				clean: summary.clean,
				misses: summary.misses,
				typos: 0,
				avgCleanMs
			});
		}
		summaryRecord = {
			config,
			summary
		};
		showView("summary");
	}
	function init() {
		applyAppearance();
		main = byId(document, "main");
		brandButton = document.querySelector("[data-brand]");
		navButtons = Array.from(document.querySelectorAll("[data-nav]"));
		document.querySelector("#palette-trigger");
		document.querySelector("#profile-btn");
		document.querySelector("#footer-theme-btn");
		initThemePicker();
		initProfileUI();
		initPalette({
			go,
			refresh: refreshCurrentView
		});
		brandButton?.addEventListener("click", () => {
			go("type");
		});
		for (const button of navButtons) button.addEventListener("click", () => {
			const target = button.dataset.nav;
			if (isMainTab(target)) go(target);
		});
		onProfileChange(() => {
			if (view === "type" || view === "summary") showView("type");
			else refreshCurrentView();
		});
		view = "type";
		updateChrome();
		renderCurrentView();
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
	else init();
})();
