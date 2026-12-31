(function() {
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
		async answerCards(ratings) {
			return ratings.map(() => true);
		},
		async getMediaUrl(filename) {
			return null;
		}
	};
	// _fork-build/src/lib/anki.ts
	var AnkiUnavailableError = class extends Error {};
	const DIRECT_ENDPOINT = "http://127.0.0.1:8765";
	const PROXY_ENDPOINT = "/anki";
	const useLocalProxy = location.protocol === "http:" || location.protocol === "https:";
	async function ankiRequest(action, params = {}) {
		const body = JSON.stringify({
			action,
			version: 6,
			params
		});
		let response;
		try {
			const headers = { "Content-Type": "application/json" };
			if (useLocalProxy) headers["X-Kotoba-Client"] = "1";
			response = await fetch(useLocalProxy ? PROXY_ENDPOINT : DIRECT_ENDPOINT, {
				method: "POST",
				headers,
				body,
				signal: AbortSignal.timeout(8e3)
			});
		} catch {
			throw new AnkiUnavailableError("Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.");
		}
		if (!response.ok) {
			if (useLocalProxy && (response.status === 404 || response.status === 405)) throw new AnkiUnavailableError("This page is not being served by Kotoba Lab's local server. Start it with npm start, then retry.");
			throw new AnkiUnavailableError("Anki is not answering on localhost:8765. Is Anki open?");
		}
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
		cardIdCache = /* @__PURE__ */ new Map();
		mediaUrls = /* @__PURE__ */ new Map();
		clearCache() {
			this.cardIdCache.clear();
		}
		async listDecks() {
			await ankiRequest("version");
			return [...await ankiRequest("deckNames") ?? []].sort((a, b) => a.localeCompare(b));
		}
		async listCards(deck, source) {
			const key = `${deck}\u241F${source}`;
			const cached = this.cardIdCache.get(key);
			if (cached) return cached;
			const normalized = (await ankiRequest("findCards", { query: buildAnkiQuery(deck, source) }) ?? []).map(Number).filter(Number.isFinite);
			this.cardIdCache.set(key, normalized);
			return normalized;
		}
		async cardsInfo(cardIds) {
			if (cardIds.length === 0) return [];
			const noteByCard = /* @__PURE__ */ new Map();
			for (let start = 0; start < cardIds.length; start += 100) {
				const chunk = cardIds.slice(start, start + 100);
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
			const seen = /* @__PURE__ */ new Set();
			for (const cardId of cardIds) {
				if (seen.has(cardId)) continue;
				const noteId = noteByCard.get(cardId);
				if (noteId === void 0) continue;
				const note = noteById.get(noteId);
				if (!note) continue;
				seen.add(cardId);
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
		async answerCards(ratings) {
			if (ratings.length === 0) return [];
			const result = await ankiRequest("answerCards", { answers: ratings.map(({ card, ease }) => ({
				cardId: card,
				ease
			})) });
			this.cardIdCache.clear();
			return Array.isArray(result) ? result.map(Boolean) : ratings.map(() => false);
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
			lastResult: null,
			lastAttemptAt: null,
			lastMissAt: null,
			updatedAt: now
		};
	}
	/**
	* Fold one first-attempt result into a card's local history.
	* Typos are recorded separately and do not break or build the clean streak.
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
			next.misses = base.misses + 1;
			next.currentCleanStreak = 0;
			next.lastCleanDates = [];
			next.lastMissAt = input.now;
			next.lastResult = "fail";
		}
		return next;
	}
	/** Result of the latest graded first attempt; typos don't change it. */
	function lastAttemptVerdict(stat) {
		if (stat.lastResult === "pass" || stat.lastResult === "fail") return stat.lastResult;
		if (stat.attempts === 0 || stat.lastAttemptAt === null) return null;
		if (stat.lastMissAt !== null && stat.lastMissAt >= stat.lastAttemptAt) return "fail";
		return "pass";
	}
	/** Mistake-book shortcut: passed words become Good, failed words Again. */
	function verdictEase(verdict) {
		return verdict === "pass" ? 3 : 1;
	}
	/** Word vs sentence, falling back to punctuation/length for rows saved before `kind` existed. */
	function statKind(stat) {
		if (stat.kind === "sentence" || stat.kind === "word") return stat.kind;
		return /[。！？!?]/.test(stat.prompt) || stat.reading.length > 10 ? "sentence" : "word";
	}
	/** Steady = three clean first tries in a row, spread across at least two days. */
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
	// _fork-build/src/lib/storage.ts
	const MAPPINGS_KEY = "kotoba-lab.mappings.v1";
	const PREFS_KEY = "kotoba-lab.prefs.v1";
	const PROFILES_KEY = "kotoba-lab.profiles.v1";
	/** How long missed or hint-used words wait before coming back, in minutes. */
	const RETRY_DELAY_LIMITS = {
		min: 1,
		max: 15,
		step: 1,
		default: 5
	};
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
	const MODES$1 = ["practice", "review"];
	const CARD_TYPES$2 = ["word", "sentence"];
	const DIFFICULTIES$1 = [
		"normal",
		"expert",
		"master"
	];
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
		if (!storageAvailable()) return;
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch {}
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
		} catch {}
	}
	function loadPrefs() {
		const parsed = readJson(PREFS_KEY, {});
		if (!parsed || typeof parsed !== "object") return {};
		const prefs = {};
		if (parsed.backend === "anki" || parsed.backend === "mock") prefs.backend = parsed.backend;
		if (typeof parsed.deckName === "string") prefs.deckName = parsed.deckName;
		if (SOURCES$2.includes(parsed.source)) prefs.source = parsed.source;
		if (ORDERS$1.includes(parsed.order)) prefs.order = parsed.order;
		if (typeof parsed.count === "number" && Number.isFinite(parsed.count)) prefs.count = parsed.count;
		if (MODES$1.includes(parsed.mode)) prefs.mode = parsed.mode;
		if (CARD_TYPES$2.includes(parsed.cardType)) prefs.cardType = parsed.cardType;
		if (DIFFICULTIES$1.includes(parsed.difficulty)) prefs.difficulty = parsed.difficulty;
		const delay = Number(parsed.retryDelayMin);
		prefs.retryDelayMin = Number.isInteger(delay) && delay >= RETRY_DELAY_LIMITS.min && delay <= RETRY_DELAY_LIMITS.max ? delay : RETRY_DELAY_LIMITS.default;
		return prefs;
	}
	function savePrefs(prefs) {
		writeJson(PREFS_KEY, prefs);
	}
	const DEFAULT_PREFS = {
		backend: "anki",
		deckName: "",
		source: "due-today",
		order: "weak-first",
		count: 10,
		mode: "review",
		cardType: "word",
		difficulty: "normal",
		retryDelayMin: RETRY_DELAY_LIMITS.default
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
			mode: saved.mode ?? DEFAULT_PREFS.mode,
			cardType: saved.cardType ?? DEFAULT_PREFS.cardType,
			difficulty: saved.difficulty ?? DEFAULT_PREFS.difficulty,
			retryDelayMin: saved.retryDelayMin ?? DEFAULT_PREFS.retryDelayMin
		};
	}
	/** Merge a partial change into stored preferences and return the full result. */
	function updatePrefs(patch) {
		const next = {
			...loadFullPrefs(),
			...patch
		};
		savePrefs(next);
		return next;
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
			if (Array.isArray(record.profiles)) {
				for (const item of record.profiles) if (isProfile(item)) profiles.push({
					id: item.id,
					name: sanitizeProfileName(item.name),
					createdAt: Number(item.createdAt) || Date.now()
				});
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
		const existing = state.profiles.find((profile) => profile.id !== "guest" && profile.name.toLowerCase() === name.toLowerCase());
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
	// _fork-build/src/lib/db.ts
	function statsKey() {
		return profileStorageKey("stats");
	}
	function archivedKey() {
		return profileStorageKey("archived");
	}
	function readRows(key) {
		try {
			const raw = localStorage.getItem(key);
			if (!raw) return [];
			const parsed = JSON.parse(raw);
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			return [];
		}
	}
	function writeRows(key, rows) {
		try {
			localStorage.setItem(key, JSON.stringify(rows));
		} catch {}
	}
	async function getAllStats() {
		return readRows(statsKey()).filter((row) => row && Number.isFinite(row.cardId));
	}
	async function getAllArchived() {
		return readRows(archivedKey()).filter((row) => row && Number.isFinite(row.cardId)).sort((a, b) => b.archivedAt - a.archivedAt);
	}
	/**
	* Move sent stats out of the active mistake book into the archive.
	* Rows not present in stats are ignored, so a retry can't duplicate a successful archive.
	*/
	async function archiveAndDeleteStats(entries) {
		if (entries.length === 0) return 0;
		const stats = readRows(statsKey());
		const archived = readRows(archivedKey());
		const byId = new Map(stats.map((row) => [row.cardId, row]));
		const archivedById = new Map(archived.map((row) => [row.cardId, row]));
		const fallbackTime = Date.now();
		let archivedCount = 0;
		for (const entry of entries) {
			const stat = byId.get(entry.cardId);
			if (!stat) continue;
			const record = {
				...stat,
				verdict: entry.verdict,
				ease: entry.ease,
				archivedAt: entry.archivedAt ?? fallbackTime
			};
			archivedById.set(entry.cardId, record);
			byId.delete(entry.cardId);
			archivedCount += 1;
		}
		if (archivedCount > 0) {
			writeRows(statsKey(), [...byId.values()]);
			writeRows(archivedKey(), [...archivedById.values()]);
		}
		return archivedCount;
	}
	/** Same as recordFirstAttempt, also returning the previous row. */
	async function recordFirstAttemptWithPrevious(card, firstTry, elapsedMs, now = Date.now()) {
		const stats = readRows(statsKey());
		const index = stats.findIndex((row) => row.cardId === card.cardId);
		const previous = index >= 0 ? stats[index] : void 0;
		const next = applyAttempt(previous, card, {
			firstTry,
			elapsedMs,
			now
		});
		if (index >= 0) stats[index] = next;
		else stats.push(next);
		writeRows(statsKey(), stats);
		return {
			next,
			previous
		};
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
	function toRomaji(input = "", options = {}, map) {
		const config = mergeWithDefaultOptions(options);
		if (!map) map = createKanaToRomajiMap(config.romanization, config.customRomajiMapping);
		return splitIntoRomaji(input, config, map).map((romajiToken) => {
			const [start, end, romaji] = romajiToken;
			return config.upcaseKatakana && isKatakana$1(input.slice(start, end)) ? romaji.toUpperCase() : romaji;
		}).join("");
	}
	function splitIntoRomaji(input, options, map) {
		if (!map) map = createKanaToRomajiMap(options.romanization, options.customRomajiMapping);
		return applyMapping(katakanaToHiragana(input, toRomaji, Object.assign({}, { isDestinationRomaji: true }, options)), map, !options.IMEMode);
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
		if (config.passRomaji) return katakanaToHiragana(input, toRomaji, config);
		if (isMixed(input, { passKanji: true })) return toKana(katakanaToHiragana(input, toRomaji, config).toLowerCase(), config);
		if (isRomaji(input) || isCharEnglishPunctuation(input)) return toKana(input.toLowerCase(), config);
		return katakanaToHiragana(input, toRomaji, config);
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
	/** Romaji spelling for the "how to type" hint. */
	function sentenceHowToType(reading) {
		try {
			return toRomaji(reading);
		} catch {
			return reading;
		}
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
	// _fork-build/src/lib/session.ts
	/** The fork has no Jisho proxy; cards without a meaning stay with an empty meaning. */
	function fillMissingMeanings(cards) {
		return cards;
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
	function compareWeakFirst(a, b, now) {
		const aWeak = isWeak(a);
		const bWeak = isWeak(b);
		if (aWeak !== bWeak) return aWeak ? -1 : 1;
		if (aWeak && bWeak) return weaknessScore(b, now) - weaknessScore(a, now) || b.misses - a.misses;
		return b.updatedAt - a.updatedAt;
	}
	/** Stats sorted for the mistake book: weak or a chosen pass/fail verdict first, then most recently seen. */
	function sortStatsForBook(stats, now, sort = "weak-first") {
		if (sort === "weak-first") return [...stats].sort((a, b) => compareWeakFirst(a, b, now));
		const preferred = sort === "failed-first" ? "fail" : "pass";
		const rank = (stat) => {
			const verdict = lastAttemptVerdict(stat);
			if (verdict === preferred) return 0;
			return verdict === null ? 2 : 1;
		};
		return [...stats].sort((a, b) => rank(a) - rank(b) || compareWeakFirst(a, b, now));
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
	* Build one session's cards. Only local stats are read here; callers pass them in,
	* which keeps this unit testable and keeps deck pools honest (no outside cards pulled in).
	* When `config.drillCardIds` is set, those exact cards are built for a mistake-book drill.
	*/
	async function buildSessionCards(source, config, stats, now = Date.now(), rng = Math.random) {
		source.clearCache?.();
		const resolvedMappings = /* @__PURE__ */ new Map();
		if (config.drillCardIds && config.drillCardIds.length > 0) {
			const ids = [...new Set(config.drillCardIds)];
			const infos = await source.cardsInfo(ids);
			const byId = new Map(infos.map((info) => [info.cardId, info]));
			const seenNotes = /* @__PURE__ */ new Set();
			const drilled = [];
			for (const id of ids) {
				const info = byId.get(id);
				if (!info) continue;
				const drillKind = config.drillCardKinds?.[id] ?? config.cardType;
				const card = await buildCardFromInfo(info, infos, drillKind === config.cardType ? config : {
					...config,
					cardType: drillKind
				}, resolvedMappings, seenNotes);
				if (card) drilled.push(card);
			}
			return fillMissingMeanings(drilled);
		}
		const pool = await source.listCards(config.deckName, config.source);
		if (pool.length === 0) return [];
		const candidates = orderCandidates(pool, config.order, stats, now, rng);
		const maxExamined = Math.min(candidates.length, Math.max(config.count * 8, 80));
		const cards = [];
		const seenNotes = /* @__PURE__ */ new Set();
		let cursor = 0;
		while (cards.length < config.count && cursor < maxExamined) {
			const remaining = config.count - cards.length;
			const batchSize = Math.min(60, maxExamined - cursor, Math.max(12, remaining * 3));
			const ids = candidates.slice(cursor, cursor + batchSize);
			cursor += ids.length;
			const infos = await source.cardsInfo(ids);
			const byId = new Map(infos.map((info) => [info.cardId, info]));
			for (const id of ids) {
				if (cards.length >= config.count) break;
				const info = byId.get(id);
				if (!info) continue;
				const card = await buildCardFromInfo(info, infos, config, resolvedMappings, seenNotes);
				if (card) cards.push(card);
			}
		}
		return fillMissingMeanings(cards);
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
		sliders: "<line x1=\"21\" x2=\"14\" y1=\"4\" y2=\"4\"/><line x1=\"10\" x2=\"3\" y1=\"4\" y2=\"4\"/><line x1=\"21\" x2=\"12\" y1=\"12\" y2=\"12\"/><line x1=\"8\" x2=\"3\" y1=\"12\" y2=\"12\"/><line x1=\"21\" x2=\"16\" y1=\"20\" y2=\"20\"/><line x1=\"12\" x2=\"3\" y1=\"20\" y2=\"20\"/><line x1=\"14\" x2=\"14\" y1=\"2\" y2=\"6\"/><line x1=\"8\" x2=\"8\" y1=\"10\" y2=\"14\"/><line x1=\"16\" x2=\"16\" y1=\"18\" y2=\"22\"/>",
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
		"font-noto",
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
					label: "Modern Gothic (Default)"
				},
				{
					value: "font-noto",
					label: "Noto Sans (Ultra Clean)"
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
			default: 2.2
		},
		sub: {
			min: .6,
			max: 2,
			step: .05,
			default: 1
		},
		meaning: {
			min: .5,
			max: 2,
			step: .05,
			default: .9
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
	// _fork-build/src/lib/typingQueue.ts
	function createTypingQueue(cards) {
		return {
			fresh: [...cards],
			retries: [],
			nextSeq: 1
		};
	}
	/** Queue a card to come back at `dueAt` (ms timestamp). Re-scheduling replaces its pending retry. */
	function scheduleRetry(queue, card, dueAt) {
		return {
			fresh: queue.fresh,
			retries: [...queue.retries.filter((entry) => entry.card.cardId !== card.cardId), {
				card,
				dueAt,
				seq: queue.nextSeq
			}],
			nextSeq: queue.nextSeq + 1
		};
	}
	/**
	* Take the next card. Fresh cards are served first. Once none are left, the retry
	* that is due earliest comes next; if it is not due yet it is pulled forward early
	* so the session keeps moving instead of stalling on the clock.
	*/
	function pullNextCard(queue, now) {
		if (queue.fresh.length > 0) {
			const [card, ...rest] = queue.fresh;
			return {
				queue: {
					...queue,
					fresh: rest
				},
				next: {
					card,
					fromRetry: false,
					early: false
				}
			};
		}
		if (queue.retries.length === 0) return {
			queue,
			next: null
		};
		let bestIndex = 0;
		for (let index = 1; index < queue.retries.length; index += 1) {
			const candidate = queue.retries[index];
			const best = queue.retries[bestIndex];
			if (candidate.dueAt < best.dueAt || candidate.dueAt === best.dueAt && candidate.seq < best.seq) bestIndex = index;
		}
		const best = queue.retries[bestIndex];
		const retries = queue.retries.filter((_, index) => index !== bestIndex);
		return {
			queue: {
				...queue,
				retries
			},
			next: {
				card: best.card,
				fromRetry: true,
				early: best.dueAt > now
			}
		};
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
	// _fork-build/src/fork/typing.ts
	const DIFFICULTY_LABEL = {
		normal: "Normal",
		expert: "Expert",
		master: "Master"
	};
	/** Auto-advance delays after each answer state (ms). Enter/Space skips the wait. */
	const FEEDBACK_MS = {
		wrong: 1600,
		hinted: 900,
		correct: 320
	};
	const DEFAULT_RETRY_DELAY_MS = 3e5;
	const WORDS_ROW_GAP = 8;
	function isSentenceCard(card) {
		return card.kind === "sentence" && Boolean(card.sentence);
	}
	function formatRetryDelay(ms) {
		const minutes = ms / 6e4;
		if (minutes >= 1) return `${Number(minutes.toFixed(1))} min`;
		return `${Math.max(1, Math.round(ms / 1e3))} sec`;
	}
	function shortPrompt(card) {
		if (card.kind === "sentence" && card.sentence) {
			const target = card.target?.trim();
			if (target) return target;
			return card.sentence.text.length > 8 ? `${card.sentence.text.slice(0, 8)}…` : card.sentence.text;
		}
		return card.prompt;
	}
	function sentenceSegmentsHTML(segments) {
		return segments.map((segment) => {
			const content = segment.reading && segment.reading !== segment.text ? `<ruby>${esc(segment.text)}<rt>${esc(segment.reading)}</rt></ruby>` : esc(segment.text);
			return segment.target ? `<mark class="kl-target">${content}</mark>` : content;
		}).join("");
	}
	function isTouchPointer() {
		try {
			return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
		} catch {
			return false;
		}
	}
	function normalizeWhitespaceFree(text) {
		return text.replace(/\s+/g, "");
	}
	function mountTyping(root, ctx) {
		const { cards, config } = ctx;
		const retryDelayMs = config.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
		const retryLabel = formatRetryDelay(retryDelayMs);
		const difficulty = config.difficulty ?? "normal";
		root.innerHTML = `
    <div class="kl-shell kl-typing-shell">
      <div class="kl-typing-inner" id="typing-inner" data-feedback="typing">
        <div class="kl-session-bar">
          <div class="kl-session-meta">
            <span class="kl-session-deck">${esc(config.deckName || "Typing session")}</span>
            <span class="kl-session-dot" aria-hidden="true">·</span>
            <span class="kl-session-mode">${config.mode === "review" ? "Review" : "Practice"} · ${DIFFICULTY_LABEL[difficulty]}</span>
            <span class="kl-session-status" id="typing-status" role="status">Type the reading in romaji or kana</span>
          </div>
          <div class="kl-session-actions">
            <button type="button" class="kl-btn kl-btn-ghost kl-session-btn" id="typing-play-btn" title="Play audio (Alt+P)" aria-label="Play audio for this card">${icon("volume", 14)}</button>
            <button type="button" class="kl-btn kl-btn-ghost kl-session-btn" id="typing-exit-btn" title="Exit (Esc)">${icon("x", 14)}<span>Exit</span></button>
          </div>
        </div>

        <div class="kl-progress-row">
          <span class="kl-progress-label">
            <span id="typing-done-label">0 of ${cards.length} done</span>
            <span id="typing-review-label" class="kl-progress-review" hidden></span>
          </span>
          <span class="kl-progress-pct" id="typing-progress-pct">0%</span>
        </div>
        <div class="kl-progress" id="typing-progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="${cards.length}" aria-valuenow="0">
          <div class="kl-progress-bar" id="typing-progress-bar" style="width: 0%"></div>
        </div>

        <p class="kl-typing-eyebrow" id="typing-eyebrow" hidden></p>

        <div class="words-wrapper" id="words-wrapper">
          <div class="words-container" id="words-container" aria-label="Cards in this session"></div>
        </div>

        <div class="typing-controls-hint" id="typing-controls-hint">
          <span class="kl-kbd">Tab</span> reading · <span class="kl-kbd">Shift</span> alone meaning ·
          <span class="kl-kbd">Enter</span> / <span class="kl-kbd">Space</span> continue after an answer ·
          <span class="kl-kbd">Esc</span> exit
        </div>

        <div class="live-input-container">
          <div class="live-input-box-wrapper">
            <div class="live-input-box" id="live-input-box">
              <span class="placeholder-text" id="input-placeholder">Type the reading</span>
              <span id="live-input-text"></span>
            </div>
            <input class="mobile-typing-input" id="mobile-typing-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" tabindex="-1" aria-label="Type the answer" />
          </div>
        </div>

        <div id="typing-answer" class="kl-typing-answer" aria-live="polite"></div>
        <div id="typing-feedback" class="kl-typing-feedback" role="status" aria-live="polite"></div>
        <div id="typing-hints" class="kl-typing-hints"></div>
      </div>
    </div>`;
		const typingInner = root.querySelector("#typing-inner");
		const statusEl = root.querySelector("#typing-status");
		const playBtn = root.querySelector("#typing-play-btn");
		const exitBtn = root.querySelector("#typing-exit-btn");
		const doneLabel = root.querySelector("#typing-done-label");
		const reviewLabel = root.querySelector("#typing-review-label");
		const progressPct = root.querySelector("#typing-progress-pct");
		const progressEl = root.querySelector("#typing-progress");
		const progressBar = root.querySelector("#typing-progress-bar");
		const eyebrowEl = root.querySelector("#typing-eyebrow");
		const wordsWrapper = root.querySelector("#words-wrapper");
		const wordsContainer = root.querySelector("#words-container");
		const liveInputBox = root.querySelector("#live-input-box");
		const liveInputText = root.querySelector("#live-input-text");
		const inputPlaceholder = root.querySelector("#input-placeholder");
		const mobileInput = root.querySelector("#mobile-typing-input");
		const answerEl = root.querySelector("#typing-answer");
		const feedbackEl = root.querySelector("#typing-feedback");
		const hintsEl = root.querySelector("#typing-hints");
		const appearance = getAppearance();
		liveInputBox.classList.toggle("hidden", appearance.inputBoxHidden);
		const tileEls = /* @__PURE__ */ new Map();
		const fontClass = appearance.font;
		function buildTileHTML(card) {
			const sentence = isSentenceCard(card) ? card.sentence : null;
			const isSentence = Boolean(sentence);
			let kanjiHTML = "";
			let romajiHTML = "";
			if (isSentence && sentence) {
				const inner = sentence.segments.length ? sentenceSegmentsHTML(sentence.segments) : esc(sentence.text);
				kanjiHTML = `<div class="kanji-text ${fontClass}">${inner}</div>`;
				romajiHTML = esc(sentence.reading || "");
			} else {
				const word = wordForCard(card);
				kanjiHTML = `<div class="kanji-text ${fontClass}">${esc(displayTextFor(word))}</div>`;
				romajiHTML = [...typedRomajiFor(word)].map((ch) => `<span class="char">${esc(ch)}</span>`).join("");
			}
			return `<div class="word-item${isSentence ? " kl-sentence-tile" : ""}" data-card-id="${card.cardId}">
      <div class="kanji-wrapper">${kanjiHTML}</div>
      <div class="romaji-text hidden">${romajiHTML}</div>
      <div class="meaning-text hidden">${esc(card.meaning || "")}</div>
      <span class="kl-tile-mark" aria-hidden="true"></span>
    </div>`;
		}
		wordsContainer.innerHTML = cards.map(buildTileHTML).join("");
		Array.from(wordsContainer.children).forEach((node) => {
			const el = node;
			const id = Number(el.dataset.cardId);
			if (Number.isFinite(id)) tileEls.set(id, el);
		});
		function measureRowMetrics() {
			const items = wordsContainer.querySelectorAll(".word-item");
			if (!items.length) return null;
			const heightByTop = /* @__PURE__ */ new Map();
			items.forEach((el) => {
				const top = el.offsetTop;
				heightByTop.set(top, Math.max(heightByTop.get(top) || 0, el.offsetHeight));
			});
			const tops = [...heightByTop.keys()].sort((a, b) => a - b);
			if (!heightByTop.get(tops[0])) return null;
			return {
				tops,
				heightAt: (top) => heightByTop.get(top) || 0
			};
		}
		function applyRowCount() {
			const rows = getAppearance().rowCount;
			const metrics = measureRowMetrics();
			let height;
			if (metrics && metrics.tops.length >= rows) {
				const top = metrics.tops[rows - 1];
				height = top + metrics.heightAt(top);
			} else if (metrics) {
				const lastTop = metrics.tops[metrics.tops.length - 1];
				const pitch = metrics.tops.length > 1 ? lastTop / (metrics.tops.length - 1) : metrics.heightAt(lastTop) + WORDS_ROW_GAP;
				height = lastTop + metrics.heightAt(lastTop) + (rows - metrics.tops.length) * pitch;
			} else height = 90 * (parseFloat(String(getAppearance().mainFontSize)) / 2.8) * rows;
			wordsWrapper.style.height = `${Math.ceil(height)}px`;
		}
		function naturalWordsPerRow() {
			const items = wordsContainer.querySelectorAll(".word-item");
			if (!items.length) return 1;
			const hadFixed = wordsContainer.classList.contains("fixed-columns");
			if (hadFixed) wordsContainer.classList.remove("fixed-columns");
			const perRow = /* @__PURE__ */ new Map();
			items.forEach((el) => perRow.set(el.offsetTop, (perRow.get(el.offsetTop) || 0) + 1));
			if (hadFixed) wordsContainer.classList.add("fixed-columns");
			return Math.max(1, ...perRow.values());
		}
		function applyWordsPerRow() {
			const natural = naturalWordsPerRow();
			const setting = getAppearance().wordsPerRow || "auto";
			const count = setting === "auto" ? natural : Math.min(Math.max(parseInt(setting, 10) || 1, 1), natural);
			const atTop = count >= natural;
			const hasSentence = Boolean(wordsContainer.querySelector(".kl-sentence-tile"));
			wordsContainer.classList.toggle("fixed-columns", !atTop && !hasSentence);
			wordsContainer.style.setProperty("--words-per-row", String(count));
			applyRowCount();
		}
		function relayout() {
			applyWordsPerRow();
			updateDisplay();
		}
		let queue = createTypingQueue(cards);
		let seqRef = 1;
		let attempt = null;
		let feedback = null;
		let phase = "typing";
		let hints = {
			reading: false,
			meaning: false
		};
		let tileReview = /* @__PURE__ */ new Set();
		let resolvedIds = /* @__PURE__ */ new Set();
		const outcomes = /* @__PURE__ */ new Map();
		const logged = /* @__PURE__ */ new Set();
		let hintUsed = false;
		let startTime = performance.now();
		let advanceTimer = null;
		let shift = {
			down: false,
			used: false
		};
		let finished = false;
		let destroyed = false;
		let sentenceRaw = "";
		let sentenceWrong = "";
		let attemptMissed = false;
		let mobileInputLast = "";
		let session = null;
		function clearAdvanceTimer() {
			if (advanceTimer !== null) {
				window.clearTimeout(advanceTimer);
				advanceTimer = null;
			}
		}
		function markTileReview(cardId) {
			if (tileReview.has(cardId)) return;
			const next = new Set(tileReview);
			next.add(cardId);
			tileReview = next;
		}
		function markTileResolved(cardId) {
			if (resolvedIds.has(cardId)) return;
			const next = new Set(resolvedIds);
			next.add(cardId);
			resolvedIds = next;
		}
		async function playCardAudio(card) {
			if (!ctx.playAudio) return;
			stopWordAudio();
			try {
				const fallback = isSentenceCard(card) ? card.sentence?.text ?? card.prompt : card.accepted[0] ?? card.prompt;
				await ctx.playAudio(card.audio, fallback);
			} catch (error) {
				console.error("Could not play audio", error);
			}
		}
		function playCurrentAudio() {
			if (attempt) playCardAudio(attempt.card);
		}
		function finish() {
			if (finished) return;
			finished = true;
			clearAdvanceTimer();
			const ordered = cards.map((card) => outcomes.get(card.cardId)).filter((outcome) => Boolean(outcome));
			ctx.onComplete(ordered);
		}
		function rescheduleCard(card) {
			queue = scheduleRetry(queue, card, Date.now() + retryDelayMs);
		}
		function ensureFirstAttemptMiss(active, hinted, typed, elapsedMs) {
			if (active.fromRetry) return;
			if (outcomes.has(active.card.cardId)) return;
			const outcome = {
				card: active.card,
				firstTry: "miss",
				typed,
				elapsedMs,
				...hinted ? { hinted: true } : {}
			};
			outcomes.set(active.card.cardId, outcome);
			if (logged.has(active.card.cardId)) return;
			logged.add(active.card.cardId);
			recordFirstAttemptWithPrevious(active.card, "miss", elapsedMs).catch((error) => {
				console.error("Could not save attempt", error);
			});
		}
		function tileState(cardId, activeId) {
			const active = activeId === cardId;
			const inReview = tileReview.has(cardId);
			const resolved = resolvedIds.has(cardId);
			if (active) return inReview ? "active-review" : "active";
			if (inReview) return resolved ? "review-cleared" : "review";
			if (resolved) return "correct";
			return "pending";
		}
		function tileMark(state) {
			if (state === "correct" || state === "review-cleared") return "✓";
			if (state === "review" || state === "active-review") return "↻";
			return "";
		}
		function syncChrome() {
			const feedbackKind = feedback?.kind ?? null;
			statusEl.textContent = phase === "typing" ? "Type the reading in romaji or kana" : "Answer shown";
			typingInner.dataset.feedback = feedbackKind ?? "typing";
			const total = cards.length;
			const resolvedCount = resolvedIds.size;
			const reviewCount = tileReview.size;
			const pct = total > 0 ? Math.round(resolvedCount / total * 100) : 0;
			doneLabel.textContent = `${resolvedCount} of ${total} done`;
			if (reviewCount > 0) {
				reviewLabel.textContent = ` · ${reviewCount} need review`;
				reviewLabel.hidden = false;
				reviewLabel.classList.remove("hidden");
			} else {
				reviewLabel.textContent = "";
				reviewLabel.hidden = true;
				reviewLabel.classList.add("hidden");
			}
			progressPct.textContent = `${pct}%`;
			progressEl.setAttribute("aria-valuemax", String(total));
			progressEl.setAttribute("aria-valuenow", String(resolvedCount));
			progressBar.style.width = `${pct}%`;
			if (attempt && (attempt.fromRetry || attempt.early)) {
				eyebrowEl.textContent = attempt.early ? "Review · no new cards left" : "Review";
				eyebrowEl.hidden = false;
				eyebrowEl.classList.remove("hidden");
			} else {
				eyebrowEl.textContent = "";
				eyebrowEl.hidden = true;
				eyebrowEl.classList.add("hidden");
			}
		}
		function syncTiles() {
			const activeId = attempt?.card.cardId ?? null;
			const feedbackKind = feedback?.kind ?? null;
			const revealReading = hints.reading || feedbackKind !== null;
			const revealMeaning = hints.meaning || feedbackKind !== null;
			for (const card of cards) {
				const tile = tileEls.get(card.cardId);
				if (!tile) continue;
				const active = activeId === card.cardId;
				const inReview = tileReview.has(card.cardId);
				const resolved = resolvedIds.has(card.cardId);
				const state = tileState(card.cardId, activeId);
				tile.classList.toggle("active", active);
				tile.classList.toggle("completed", resolved);
				tile.classList.toggle("kl-review", inReview);
				tile.dataset.state = state;
				const text = shortPrompt(card);
				const label = state === "correct" ? `${text} — first-try correct` : state === "pending" ? `${text} — waiting` : state === "active" ? `${text} — typing now` : `${text} — need to review`;
				tile.setAttribute("aria-label", label);
				tile.title = label;
				if (active) tile.setAttribute("aria-current", "true");
				else tile.removeAttribute("aria-current");
				const mark = tile.querySelector(".kl-tile-mark");
				if (mark) mark.textContent = tileMark(state);
				const romajiNode = tile.querySelector(".romaji-text");
				const meaningNode = tile.querySelector(".meaning-text");
				romajiNode?.classList.toggle("hidden", !(active && revealReading));
				meaningNode?.classList.toggle("hidden", !(active && revealMeaning));
			}
		}
		function renderAnswer() {
			const active = attempt;
			if (!active) {
				answerEl.innerHTML = "";
				return;
			}
			const feedbackKind = feedback?.kind ?? null;
			const showReading = hints.reading || feedbackKind !== null;
			const showMeaning = hints.meaning || feedbackKind !== null;
			if (!showReading && !showMeaning) {
				answerEl.innerHTML = "";
				return;
			}
			const card = active.card;
			const isSentence = isSentenceCard(card);
			const readingKey = card.accepted[0] ?? "";
			const readingText = isSentence ? card.sentence?.reading || "Reading not available" : readingKey || "—";
			const meaningText = card.meaning || "No definition saved for this card.";
			const howToType = readingKey ? sentenceHowToType(readingKey) : "";
			let html = "";
			if (showReading) html += `<p class="kl-typing-reading font-jp-sans ${feedbackKind === "wrong" ? "is-bad" : "is-good"}">${esc(readingText)}</p>`;
			if (showMeaning) html += `<p class="kl-meaning">${esc(meaningText)}</p>`;
			if (showReading && howToType) html += `<p class="kl-howto-line">How to type <span class="kl-howto">${esc(howToType)}</span></p>`;
			answerEl.innerHTML = html;
		}
		function renderFeedback() {
			if (!feedback) {
				feedbackEl.innerHTML = "";
				return;
			}
			if (feedback.kind === "wrong") {
				const typedHTML = feedback.typed ? `You typed <span class="kl-feedback-typed font-jp-sans">${esc(feedback.typed)}</span>. ` : "";
				feedbackEl.innerHTML = `
        <div class="kl-feedback-box kl-feedback-wrong animate-in">
          <p class="kl-feedback-title">Not quite — marked “Need to review”</p>
          <p class="kl-feedback-body">${typedHTML}Comes back in ${esc(retryLabel)} (sooner when no new cards are left). Skipping…</p>
        </div>`;
				return;
			}
			if (feedback.kind === "hinted") {
				const title = feedback.reason === "miss" ? "Correct after a mistake — marked “Need to review”" : "Correct with a hint — marked “Need to review”";
				feedbackEl.innerHTML = `
        <div class="kl-feedback-box kl-feedback-hinted animate-in">
          <p class="kl-feedback-title">${title}</p>
          <p class="kl-feedback-body">Back in ${esc(retryLabel)} (sooner when no new cards are left). Next word in a moment…</p>
        </div>`;
				return;
			}
			const text = attempt?.fromRetry ? "Correct — review cleared" : "Correct — first try";
			feedbackEl.innerHTML = `<p class="kl-feedback-correct animate-in">${esc(text)}</p>`;
		}
		function renderHints() {
			if (phase !== "typing") {
				hintsEl.innerHTML = "";
				return;
			}
			hintsEl.innerHTML = `
      <div class="kl-typing-hint-row">
        <span class="kl-typing-hint"><span class="kl-kbd">Tab</span> reading</span>
        <span class="kl-typing-hint"><span class="kl-kbd">Shift</span> meaning</span>
        <span class="kl-typing-hint kl-typing-hint-note">Either hint marks “Need to review”</span>
      </div>`;
		}
		function renderLiveInput() {
			liveInputText.innerHTML = "";
			let chunks = [];
			let wrong = 0;
			if (phase === "typing" && attempt) {
				if (isSentenceCard(attempt.card)) {
					chunks = [...normalizeSentenceAnswer(sentenceRaw), ...sentenceWrong.split("")];
					wrong = sentenceWrong.length;
				} else if (session) {
					const state = session.getState();
					chunks = state.typed;
					wrong = state.wrong;
				}
			} else if (feedback && feedback.typed) chunks = [...feedback.typed];
			if (chunks.length === 0) {
				inputPlaceholder.style.display = "inline";
				return;
			}
			inputPlaceholder.style.display = "none";
			const validCount = Math.max(0, chunks.length - wrong);
			chunks.forEach((char, index) => {
				const span = document.createElement("span");
				span.textContent = char;
				span.className = index >= validCount ? "typed-char-wrong" : "typed-char-neutral";
				liveInputText.appendChild(span);
			});
		}
		function clearAllCharStates() {
			wordsContainer.querySelectorAll(".char").forEach((span) => {
				span.classList.remove("current", "neutral-typed");
			});
		}
		function updateDisplay() {
			const active = attempt;
			if (!active) return;
			const activeTile = tileEls.get(active.card.cardId);
			if (!activeTile) return;
			if (phase === "typing") {
				let typed = [];
				let wrong = 0;
				if (isSentenceCard(active.card)) {
					typed = [...normalizeSentenceAnswer(sentenceRaw), ...sentenceWrong.split("")];
					wrong = sentenceWrong.length;
				} else if (session) {
					const state = session.getState();
					typed = state.typed;
					wrong = state.wrong;
				}
				const validCount = Math.max(0, typed.length - wrong);
				const spans = activeTile.querySelectorAll(".romaji-text .char");
				const started = typed.length > 0;
				spans.forEach((span, idx) => {
					span.classList.remove("current", "neutral-typed");
					if (idx < validCount) span.classList.add("neutral-typed");
					else if (started && wrong === 0 && idx === validCount) span.classList.add("current");
				});
			} else wordsContainer.querySelectorAll(".char.current, .char.neutral-typed").forEach((span) => {
				span.classList.remove("current", "neutral-typed");
			});
			renderLiveInput();
			const firstTile = wordsContainer.children[0];
			const firstTop = firstTile ? firstTile.offsetTop : 0;
			const offset = activeTile.offsetTop - firstTop;
			wordsContainer.style.transform = offset > 0 ? `translateY(-${offset}px)` : "translateY(0px)";
		}
		function renderAll() {
			syncChrome();
			syncTiles();
			renderAnswer();
			renderFeedback();
			renderHints();
			relayout();
		}
		function startAttempt(next) {
			clearAdvanceTimer();
			attempt = next;
			phase = "typing";
			feedback = null;
			hintUsed = false;
			hints = {
				reading: false,
				meaning: false
			};
			sentenceRaw = "";
			sentenceWrong = "";
			attemptMissed = false;
			shift = {
				down: false,
				used: false
			};
			startTime = performance.now();
			mobileInputLast = "";
			mobileInput.value = "";
			stopWordAudio();
			const card = next.card;
			if (isSentenceCard(card)) {
				session = null;
				inputPlaceholder.textContent = "Type the sentence reading";
			} else {
				session = new WordTypingSession(wordForCard(card), {
					keepMistakes: difficulty === "normal",
					onKeySound: () => playKeySound(),
					onUserActive: () => void 0,
					onDisplayChange: () => {
						if (phase === "typing" && attempt === next) updateDisplay();
					},
					onMistake: (typed) => {
						if (phase !== "typing" || attempt !== next) return;
						handleWrongKey(next, typed);
					},
					onComplete: (canonical) => {
						if (phase !== "typing" || attempt !== next) return;
						handleCorrect(next, canonical);
					}
				});
				inputPlaceholder.textContent = "Type the reading";
			}
			clearAllCharStates();
			renderAll();
		}
		function beginNextCard() {
			if (destroyed || finished) return;
			clearAdvanceTimer();
			const pulled = pullNextCard(queue, Date.now());
			queue = pulled.queue;
			if (!pulled.next) {
				finish();
				return;
			}
			const nextInfo = pulled.next;
			const next = {
				card: nextInfo.card,
				fromRetry: nextInfo.fromRetry,
				early: nextInfo.early,
				seq: seqRef
			};
			seqRef += 1;
			startAttempt(next);
		}
		function advance() {
			if (phase === "typing") return;
			beginNextCard();
		}
		function showFeedback(kind, data) {
			clearAdvanceTimer();
			phase = kind;
			feedback = data;
			mobileInputLast = "";
			mobileInput.value = "";
			renderAll();
			advanceTimer = window.setTimeout(() => {
				advanceTimer = null;
				beginNextCard();
			}, FEEDBACK_MS[kind]);
		}
		function revealHint(kind) {
			const active = attempt;
			if (!active || phase !== "typing") return;
			const alreadyShown = hints[kind];
			markTileReview(active.card.cardId);
			if (hintUsed) {
				if (!alreadyShown) {
					hints = {
						...hints,
						[kind]: true
					};
					renderAll();
				}
				return;
			}
			hintUsed = true;
			if (!alreadyShown) hints = {
				...hints,
				[kind]: true
			};
			if (!active.fromRetry) ensureFirstAttemptMiss(active, true, "", Math.max(0, Math.round(performance.now() - startTime)));
			renderAll();
		}
		function handleCorrect(active, normalized) {
			const card = active.card;
			const elapsedMs = Math.max(0, Math.round(performance.now() - startTime));
			const usedHint = hintUsed;
			const missed = attemptMissed;
			const reason = missed ? "miss" : "hint";
			if (active.fromRetry) {
				if (usedHint || missed) {
					rescheduleCard(card);
					showFeedback("hinted", {
						kind: "hinted",
						typed: normalized,
						elapsedMs,
						reason
					});
					return;
				}
				const existing = outcomes.get(card.cardId);
				if (existing) outcomes.set(card.cardId, {
					...existing,
					retry: "correct"
				});
				markTileResolved(card.cardId);
				showFeedback("correct", {
					kind: "correct",
					typed: normalized,
					elapsedMs
				});
				return;
			}
			if (usedHint || missed) {
				ensureFirstAttemptMiss(active, usedHint, normalized, elapsedMs);
				rescheduleCard(card);
				showFeedback("hinted", {
					kind: "hinted",
					typed: normalized,
					elapsedMs,
					reason
				});
				return;
			}
			const outcome = {
				card,
				firstTry: "correct",
				typed: normalized,
				elapsedMs
			};
			outcomes.set(card.cardId, outcome);
			if (!logged.has(card.cardId)) {
				logged.add(card.cardId);
				recordFirstAttemptWithPrevious(card, "correct", elapsedMs).catch((error) => {
					console.error("Could not save attempt", error);
				});
			}
			markTileResolved(card.cardId);
			showFeedback("correct", {
				kind: "correct",
				typed: normalized,
				elapsedMs
			});
		}
		function handleWrongKey(active, normalized) {
			const card = active.card;
			const elapsedMs = Math.max(0, Math.round(performance.now() - startTime));
			ensureFirstAttemptMiss(active, hintUsed, normalized, elapsedMs);
			markTileReview(card.cardId);
			rescheduleCard(card);
			if (difficulty === "master") {
				showFeedback("wrong", {
					kind: "wrong",
					typed: normalized,
					elapsedMs
				});
				return;
			}
			attemptMissed = true;
			syncChrome();
			syncTiles();
			updateDisplay();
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
		function processSentenceRaw() {
			const active = attempt;
			if (!active || phase !== "typing") return;
			const raw = sentenceRaw;
			const normalized = normalizeSentenceAnswer(raw);
			if (!normalized) {
				updateDisplay();
				return;
			}
			const accepted = active.card.accepted;
			if (accepted.includes(normalized)) {
				handleCorrect(active, normalized);
				return;
			}
			if (sentenceIsPending(raw, normalized, accepted)) {
				updateDisplay();
				return;
			}
			if (difficulty === "master") {
				sentenceRaw = "";
				sentenceWrong = "";
				handleWrongKey(active, normalized);
				return;
			}
			const chars = [...raw];
			const offending = chars.pop() ?? "";
			if (difficulty === "normal") {
				sentenceRaw = chars.join("");
				sentenceWrong += offending.normalize("NFKC").toLowerCase();
			} else {
				sentenceRaw = "";
				sentenceWrong = "";
			}
			handleWrongKey(active, normalized);
		}
		function handleAnswerKey(key) {
			const active = attempt;
			if (!active || phase !== "typing") return;
			if (isSentenceCard(active.card)) {
				if (key === "Backspace") {
					playKeySound();
					if (sentenceWrong) {
						sentenceWrong = [...sentenceWrong].slice(0, -1).join("");
						updateDisplay();
						return;
					}
					if (!sentenceRaw) return;
					sentenceRaw = [...sentenceRaw].slice(0, -1).join("");
					updateDisplay();
					return;
				}
				if (key.length !== 1) return;
				playKeySound();
				if (sentenceWrong) {
					sentenceWrong += key.normalize("NFKC").toLowerCase();
					handleWrongKey(active, normalizeSentenceAnswer(sentenceRaw + sentenceWrong));
					return;
				}
				sentenceRaw += key;
				processSentenceRaw();
				return;
			}
			if (key !== "Backspace" && key.length !== 1) return;
			session?.handleKey(key);
		}
		function readMobileInput() {
			const now = mobileInput.value;
			const before = mobileInputLast;
			mobileInputLast = now;
			if (phase !== "typing") return;
			let shared = 0;
			while (shared < now.length && shared < before.length && now[shared] === before[shared]) shared += 1;
			for (let i = before.length - shared; i > 0; i -= 1) handleAnswerKey("Backspace");
			for (const ch of now.slice(shared)) handleAnswerKey(ch);
			if (now.length > 64) {
				mobileInput.value = "";
				mobileInputLast = "";
			}
		}
		function handleExit() {
			if (window.confirm("Leave this session? Attempts already logged stay in your local history.")) {
				stopWordAudio();
				ctx.onExit();
			}
		}
		function resetShift() {
			shift = {
				down: false,
				used: false
			};
		}
		function onKeyDown(event) {
			const target = event.target;
			if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) return;
			if (finished || destroyed) return;
			if (event.key === "Escape") {
				event.preventDefault();
				handleExit();
				return;
			}
			if (event.key === "Tab") {
				event.preventDefault();
				shift.used = true;
				if (phase === "typing") revealHint("reading");
				return;
			}
			if (event.key === "Shift") {
				if (!shift.down) shift = {
					down: true,
					used: false
				};
				return;
			}
			if (shift.down) shift.used = true;
			if (event.altKey && event.code === "KeyP") {
				event.preventDefault();
				playCurrentAudio();
				return;
			}
			if (phase !== "typing" && (event.key === "Enter" || event.key === " ")) {
				event.preventDefault();
				advance();
				return;
			}
			if (phase !== "typing") return;
			if (event.ctrlKey || event.metaKey || event.altKey) return;
			if (event.key === "Backspace") {
				event.preventDefault();
				handleAnswerKey("Backspace");
				return;
			}
			if (event.key.length !== 1) return;
			event.preventDefault();
			handleAnswerKey(event.key);
		}
		function onKeyUp(event) {
			if (event.key !== "Shift") return;
			const state = shift;
			shift = {
				down: false,
				used: state.used
			};
			if (state.down && !state.used && phase === "typing") {
				event.preventDefault();
				revealHint("meaning");
			}
		}
		function onRootClick(event) {
			if (event.target?.closest("button, a, input, select, textarea")) return;
			if (isTouchPointer()) {
				if (phase === "typing") mobileInput.focus({ preventScroll: true });
				return;
			}
			if (document.activeElement instanceof HTMLElement && document.activeElement !== mobileInput) document.activeElement.blur();
		}
		function onResize() {
			if (!destroyed) relayout();
		}
		function onPlayClick() {
			playCurrentAudio();
			playBtn.blur();
		}
		function onExitClick() {
			handleExit();
			exitBtn.blur();
		}
		playBtn.addEventListener("click", onPlayClick);
		exitBtn.addEventListener("click", onExitClick);
		mobileInput.addEventListener("input", readMobileInput);
		root.addEventListener("click", onRootClick);
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);
		window.addEventListener("blur", resetShift);
		window.addEventListener("mousedown", resetShift);
		window.addEventListener("touchstart", resetShift);
		window.addEventListener("resize", onResize);
		loadKanjiYomi();
		const pulled = pullNextCard(queue, Date.now());
		queue = pulled.queue;
		if (pulled.next) startAttempt({
			card: pulled.next.card,
			fromRetry: pulled.next.fromRetry,
			early: pulled.next.early,
			seq: 0
		});
		else queueMicrotask(() => {
			if (!destroyed) finish();
		});
		if (document.fonts && typeof document.fonts.ready?.then === "function") document.fonts.ready.then(() => {
			if (!destroyed) relayout();
		}).catch(() => void 0);
		return { destroy() {
			destroyed = true;
			clearAdvanceTimer();
			stopWordAudio();
			playBtn.removeEventListener("click", onPlayClick);
			exitBtn.removeEventListener("click", onExitClick);
			root.removeEventListener("click", onRootClick);
			mobileInput.removeEventListener("input", readMobileInput);
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("keyup", onKeyUp);
			window.removeEventListener("blur", resetShift);
			window.removeEventListener("mousedown", resetShift);
			window.removeEventListener("touchstart", resetShift);
			window.removeEventListener("resize", onResize);
		} };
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
	const CARD_TYPE_HINTS$1 = {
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
	function mountAnki(root, ctx) {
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
		let desk = cached?.desk ? { ...cached.desk } : null;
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
		async function loadDesk() {
			try {
				const rows = await getAllStats();
				if (destroyed) return;
				desk = {
					total: rows.length,
					weak: rows.filter(isWeak).length,
					steady: rows.filter(isSteady).length
				};
			} catch {
				if (destroyed) return;
				if (!desk) desk = {
					total: 0,
					weak: 0,
					steady: 0
				};
			}
			render();
		}
		function saveSnapshot() {
			snapshots[backend] = {
				connection,
				connectionError,
				decks: [...decks],
				deckName,
				counts: counts ? { ...counts } : null,
				models,
				sampleError,
				desk: desk ? { ...desk } : null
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
			desk = snap.desk ? { ...snap.desk } : null;
			return true;
		}
		async function loadConnection() {
			if (destroyed) return;
			const seq = ++connectionSeq;
			++poolSeq;
			poolLoading = false;
			sampleLoading = false;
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
			src.clearCache?.();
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
				desk = null;
			}
			render();
			loadConnection();
			loadDesk();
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
        <p class="kl-anki-offline-body">Open the Anki desktop app with AnkiConnect installed, then retry. Kotoba Lab reaches it at 127.0.0.1:8765 directly.</p>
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
          <p class="kl-hint">${esc(CARD_TYPE_HINTS$1[cardType])}</p>
        </div>`;
			}
			const emptyPool = !ankiOffline && ready && counts && counts[source] === 0 ? "<p class=\"kl-type-empty kl-anki-empty\">Nothing in this pool right now. Pick another pool or deck.</p>" : "";
			const mappingDescription = (cardType === "sentence" ? "Sentence mode maps the sentence, its furigana or reading, a translation, and the target word to highlight. If a card has no furigana, it is derived automatically." : "Kotoba Lab guesses the prompt, reading and meaning fields for each note type.") + " Check the previews; edits are saved in this browser.";
			const deskTotal = desk ? String(desk.total) : "—";
			const deskWeak = desk ? String(desk.weak) : "—";
			const deskSteady = desk ? String(desk.steady) : "—";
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
            <section class="kl-panel kl-config-panel" aria-label="Your local progress">
              <h2 class="kl-config-panel-title">Your desk</h2>
              <div class="kl-desk-stats">
                <div class="kl-desk-stat">
                  <p class="kl-desk-value kl-tabular">${deskTotal}</p>
                  <p class="kl-desk-label">Tracked</p>
                </div>
                <div class="kl-desk-stat">
                  <p class="kl-desk-value kl-tabular">${deskWeak}</p>
                  <p class="kl-desk-label">Need work</p>
                </div>
                <div class="kl-desk-stat">
                  <p class="kl-desk-value kl-tabular">${deskSteady}</p>
                  <p class="kl-desk-label">Steady</p>
                </div>
              </div>
              <p class="kl-hint kl-desk-note">History stays in this browser, keyed by Anki card ID.</p>
              <button type="button" class="kl-btn kl-btn-block kl-desk-btn" data-action="open-mistakes">Open mistake book</button>
            </section>

            <section class="kl-panel kl-config-panel" aria-label="Typing settings">
              <h2 class="kl-config-panel-title">Next step</h2>
              <p class="kl-hint kl-desk-note">Card text sizes, retry delay, font, theme and sounds live in the CONFIG tab. Pick your session pool, order and card count in the TYPE tab.</p>
            </section>
          </aside>
        </div>

        <section class="kl-panel kl-config-panel kl-anki-mapping" aria-label="Field mapping">
          <h2 class="kl-config-panel-title">Field mapping</h2>
          <p class="kl-anki-mapping-lead">${esc(mappingDescription)}</p>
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
						case "reload":
							loadConnection();
							break;
						case "try-demo":
							changeBackend("mock");
							break;
						case "reset-mapping":
							resetMapping(element.dataset.model || "");
							break;
						case "open-mistakes": ctx.go("mistakes");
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
		loadDesk();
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
			hint: "The revealed reading, the typing input, and the sentence reading line.",
			limits: SIZE_LIMITS.sub
		},
		{
			key: "meaning",
			id: "size-meaning",
			label: "Definition",
			hint: "The meaning line shown after a hint, miss, or correct answer.",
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
			const retry = prefs.retryDelayMin;
			const retryText = `${retry} min`;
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
          <p class="kl-view-lead">Saved in this browser and applied to every session.</p>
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
                  <label for="retry-delay" class="kl-row-label">Retry delay</label>
                  <div class="kl-row-body">
                    <div class="kl-slider-line">
                      <input id="retry-delay" type="range" class="kl-slider kl-config-slider" data-slider="retry" min="${RETRY_DELAY_LIMITS.min}" max="${RETRY_DELAY_LIMITS.max}" step="${RETRY_DELAY_LIMITS.step}" value="${retry}" style="--pct: ${percent(retry, RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max)}" aria-valuetext="${esc(retryText)}" />
                      <output for="retry-delay" class="kl-slider-value kl-tabular" data-slider-output="retry" aria-live="polite">${esc(retryText)}</output>
                    </div>
                    <p class="kl-hint">Words you miss or use a hint on come back after this delay and repeat until typed correctly. Once new cards run out, pending retries return early so the session never stalls.</p>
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
					prefs = updatePrefs({ retryDelayMin: RETRY_DELAY_LIMITS.default });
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
			} else if (kind === "retry") {
				const next = clamp(Math.round(value), RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max);
				prefs = updatePrefs({ retryDelayMin: next });
				updateSliderUI(slider, `${next} min`, next, RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max, `${next} minutes`);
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
	// _fork-build/src/lib/jisho.ts
	/** Jisho search URL for a word or sentence, opened in a new tab. */
	function jishoUrl(text) {
		return `https://jisho.org/search/${encodeURIComponent(text)}`;
	}
	// _fork-build/src/fork/mistakes.ts
	const SORTS = [
		{
			value: "weak-first",
			label: "Needs work first"
		},
		{
			value: "failed-first",
			label: "Failed first"
		},
		{
			value: "passed-first",
			label: "Passed first"
		}
	];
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
	function verdictLabel(verdict) {
		if (verdict === "pass") return "Passed";
		if (verdict === "fail") return "Failed";
		return "Not rated";
	}
	function easeMetaLabel(ease) {
		return ease === 3 ? "Good" : ease === 1 ? "Again" : ease === 2 ? "Hard" : "Easy";
	}
	function archivedVerdictLabel(row) {
		const verdict = row.verdict === "pass" ? "Good" : "Again";
		const ease = easeMetaLabel(row.ease);
		return ease === verdict ? verdict : `${verdict} (${ease})`;
	}
	function mountMistakes(root, ctx) {
		let destroyed = false;
		let stats = [];
		let archived = [];
		let showArchive = false;
		let loading = true;
		let error = null;
		let notice = null;
		let drillError = null;
		let drilling = false;
		let query = "";
		let sort = "weak-first";
		let kind = "all";
		let now = Date.now();
		const checked = /* @__PURE__ */ new Set();
		let rating = {
			enabled: false,
			sending: false,
			verdicts: {},
			error: null
		};
		let modalActive = false;
		let modalWasOpen = false;
		let previousOverflow = "";
		function sortedStats() {
			return sortStatsForBook(stats, now, sort);
		}
		function kindCounts() {
			let word = 0;
			let sentence = 0;
			for (const stat of stats) if (statKind(stat) === "sentence") sentence += 1;
			else word += 1;
			return {
				all: stats.length,
				word,
				sentence
			};
		}
		function filteredStats(list = sortedStats()) {
			const needle = query.trim().toLowerCase();
			return list.filter((stat) => {
				if (kind !== "all" && statKind(stat) !== kind) return false;
				if (!needle) return true;
				return [
					stat.prompt,
					stat.reading,
					stat.meaning,
					stat.deckName
				].some((value) => String(value ?? "").toLowerCase().includes(needle));
			});
		}
		function defaultVerdict(stat) {
			return lastAttemptVerdict(stat) ?? (isWeak(stat) ? "fail" : "pass");
		}
		function selectedEntries() {
			return Object.entries(rating.verdicts);
		}
		function onWindowKeyDown(event) {
			if (event.key !== "Escape" || rating.sending) return;
			event.preventDefault();
			closeModal();
		}
		function syncModal() {
			if (rating.enabled) {
				if (!modalActive) {
					modalActive = true;
					previousOverflow = document.body.style.overflow;
					document.body.style.overflow = "hidden";
					window.addEventListener("keydown", onWindowKeyDown);
				}
				if (!modalWasOpen) {
					const closeButton = root.querySelector("#mistakes-close-btn");
					if (closeButton) closeButton.focus();
				}
				modalWasOpen = true;
			} else {
				if (modalActive) {
					modalActive = false;
					document.body.style.overflow = previousOverflow;
					window.removeEventListener("keydown", onWindowKeyDown);
				}
				modalWasOpen = false;
			}
		}
		async function load() {
			loading = true;
			error = null;
			render();
			try {
				const [rows, archivedRows] = await Promise.all([getAllStats(), getAllArchived()]);
				if (destroyed) return;
				stats = rows;
				archived = archivedRows;
				now = Date.now();
				const liveIds = new Set(rows.map((row) => row.cardId));
				for (const id of [...checked]) if (!liveIds.has(id)) checked.delete(id);
			} catch (cause) {
				if (!destroyed) error = errorMessage(cause, "Could not read local history.");
			} finally {
				if (!destroyed) {
					loading = false;
					render();
				}
			}
		}
		function toggleCheck(cardId) {
			if (checked.has(cardId)) checked.delete(cardId);
			else checked.add(cardId);
		}
		function toggleAllFiltered() {
			const filtered = filteredStats();
			const checkedFiltered = filtered.filter((stat) => checked.has(stat.cardId));
			if (filtered.length > 0 && checkedFiltered.length === filtered.length) for (const stat of filtered) checked.delete(stat.cardId);
			else for (const stat of filtered) checked.add(stat.cardId);
		}
		function toggleRating(cardId, verdict) {
			const removing = rating.verdicts[cardId] === verdict;
			if (removing) delete rating.verdicts[cardId];
			else rating.verdicts[cardId] = verdict;
			if (!removing) rating.enabled = true;
			rating.error = null;
			render();
		}
		function selectByVerdict(verdict) {
			const filtered = filteredStats();
			const next = { ...rating.verdicts };
			for (const stat of filtered) if (defaultVerdict(stat) === verdict) next[stat.cardId] = verdict;
			rating = {
				...rating,
				verdicts: next
			};
			render();
		}
		function checkedFilteredStats() {
			return filteredStats().filter((stat) => checked.has(stat.cardId));
		}
		function bulkSetVerdict(verdict) {
			const list = checkedFilteredStats();
			if (list.length === 0) return;
			notice = null;
			const next = { ...rating.verdicts };
			for (const stat of list) next[stat.cardId] = verdict;
			rating = {
				...rating,
				verdicts: next,
				enabled: true,
				error: null
			};
			render();
		}
		function bulkReview() {
			const list = checkedFilteredStats();
			if (list.length === 0) return;
			notice = null;
			const next = { ...rating.verdicts };
			for (const stat of list) if (!next[stat.cardId]) next[stat.cardId] = defaultVerdict(stat);
			rating = {
				...rating,
				verdicts: next,
				enabled: true,
				error: null
			};
			render();
		}
		function clearChecked() {
			checked.clear();
			renderResults();
		}
		async function gradeFiltered() {
			const filtered = filteredStats();
			if (filtered.length === 0 || drilling) return;
			drilling = true;
			drillError = null;
			render();
			try {
				const result = await ctx.startDrill(filtered.map((stat) => ({
					cardId: stat.cardId,
					kind: statKind(stat)
				})));
				if (destroyed) return;
				if (result) {
					drillError = result;
					render();
				}
			} catch (cause) {
				if (destroyed) return;
				drillError = errorMessage(cause, "Could not start the review session.");
				render();
			} finally {
				if (!destroyed) {
					drilling = false;
					render();
				}
			}
		}
		function closeModal() {
			if (rating.sending) return;
			stopWordAudio();
			rating = {
				...rating,
				enabled: false,
				error: null
			};
			render();
		}
		async function handlePlayAudio(stat) {
			stopWordAudio();
			const backend = loadPrefs().backend ?? "anki";
			try {
				await playWordAudio(backend, stat.audio, stat.reading || stat.prompt);
			} catch (cause) {
				console.error("Could not play audio", cause);
			}
		}
		async function sendMistakeRatings(entries) {
			const backend = loadPrefs().backend ?? "anki";
			rating = {
				...rating,
				sending: true,
				error: null
			};
			notice = null;
			render();
			const usableEntries = backend === "anki" ? entries.filter((entry) => Number.isSafeInteger(entry.card) && entry.card > 0) : entries;
			const skippedEntries = entries.filter((entry) => !usableEntries.includes(entry));
			if (usableEntries.length === 0) {
				rating = {
					...rating,
					sending: false,
					error: "These cards are from the demo deck, so Anki cannot rate them. Switch the backend to Demo deck to send them."
				};
				render();
				return;
			}
			try {
				const results = await getDeckSource(backend).answerCards(usableEntries.map(({ card, ease }) => ({
					card,
					ease
				})));
				if (destroyed) return;
				const succeeded = usableEntries.filter((_, index) => results[index] === true);
				const failed = [...usableEntries.filter((_, index) => results[index] !== true), ...skippedEntries];
				if (succeeded.length > 0) await archiveAndDeleteStats(succeeded.map((entry) => ({
					cardId: entry.card,
					verdict: entry.verdict,
					ease: entry.ease
				})));
				if (destroyed) return;
				const succeededIds = new Set(succeeded.map((entry) => entry.card));
				if (succeededIds.size > 0) for (const id of succeededIds) checked.delete(id);
				if (succeeded.length > 0) {
					const count = succeeded.length;
					const ratings = `rating${count === 1 ? "" : "s"}`;
					const cards = `card${count === 1 ? "" : "s"}`;
					notice = backend === "mock" ? `Saved ${count} ${ratings} to the demo deck and archived ${count} ${cards} out of the mistake book.` : `Sent ${count} ${ratings} to Anki and archived ${count} ${cards} out of the mistake book.`;
				}
				if (failed.length === 0) rating = {
					enabled: false,
					sending: false,
					verdicts: {},
					error: null
				};
				else {
					const failedVerdicts = {};
					for (const entry of failed) failedVerdicts[entry.card] = entry.verdict;
					const skippedNote = skippedEntries.length > 0 ? ` ${skippedEntries.length} demo-deck card${skippedEntries.length === 1 ? "" : "s"} stayed (Anki can't rate demo cards).` : ` ${failed.length} stayed in the mistake book — retry when Anki is ready.`;
					rating = {
						enabled: true,
						sending: false,
						verdicts: failedVerdicts,
						error: `Sent ${succeeded.length} of ${entries.length} ratings.${skippedNote}`
					};
				}
				await load();
			} catch (cause) {
				if (destroyed) return;
				rating = {
					...rating,
					sending: false,
					error: errorMessage(cause, backend === "mock" ? "Could not save ratings to the demo deck." : "Could not send ratings to Anki.")
				};
				render();
			}
		}
		function rowHTML(stat, currentNow) {
			const steady = isSteady(stat);
			const weak = isWeak(stat);
			const accuracy = stat.attempts > 0 ? Math.round((stat.attempts - stat.misses) / stat.attempts * 100) : 0;
			const score = weak ? Math.round(weaknessScore(stat, currentNow)) : 0;
			const lastVerdict = lastAttemptVerdict(stat);
			const selected = rating.verdicts[stat.cardId];
			const isChecked = checked.has(stat.cardId);
			const rowClass = selected ? " kl-mistake-selected" : isChecked ? " kl-mistake-checked" : "";
			const statusClass = weak ? " kl-tone-bad" : steady ? " kl-tone-good" : " kl-tone-faint";
			const statusLabel = weak ? "Needs work" : steady ? "Steady" : "Watching";
			const statusTitle = weak ? "Missed at least once and not yet steady: 3 clean first tries across 2 days clears it." : steady ? "Steady: 3+ clean first tries in a row across at least 2 different days." : "No misses yet; not enough clean history to call it steady.";
			const meaning = stat.meaning ? `<p class="kl-mistake-meaning">${esc(stat.meaning)}</p>` : "";
			const last = lastVerdict ? `<span class="kl-mistake-verdict ${lastVerdict === "pass" ? "kl-tone-good" : "kl-tone-bad"}" title="Result of the most recent first attempt">Last: ${esc(verdictLabel(lastVerdict))}</span>` : "";
			const typoNote = stat.typoCount > 0 ? ` · ${stat.typoCount} typo${stat.typoCount === 1 ? "" : "s"}` : "";
			const jisho = jishoUrl(stat.prompt);
			return `<li class="kl-mistake-row${rowClass}">
      <div class="kl-mistake-main">
        <label class="kl-mistake-check-wrap">
          <input type="checkbox" class="kl-check" data-check="row" data-id="${stat.cardId}" data-focus-key="check-${stat.cardId}" ${isChecked ? "checked" : ""} aria-label="Select ${esc(stat.prompt)}" />
        </label>
        <div class="kl-mistake-content">
          <div class="kl-mistake-title-line">
            <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-mistake-prompt" title="Open ${esc(stat.prompt)} on Jisho in a new tab">${esc(stat.prompt)}${icon("externalLink", 12, "kl-jisho-icon")}</a>
            <span class="font-jp-sans kl-mistake-reading">${esc(stat.reading)}</span>
            <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-audio-btn" data-action="play-audio" data-id="${stat.cardId}" aria-label="Play audio for ${esc(stat.prompt)}" title="Play word audio">${icon("play", 13)}</button>
            <span class="kl-mistake-status${statusClass}" title="${esc(statusTitle)}">${statusLabel}</span>
            ${last}
          </div>
          ${meaning}
          <p class="kl-mistake-meta">${esc(stat.deckName)} · last attempt ${esc(relativeDay(stat.lastAttemptAt, currentNow))}${esc(typoNote)}</p>
        </div>
        <dl class="kl-mistake-stats">
          <div class="kl-mistake-stat"><dt>Misses</dt><dd class="kl-tabular">${stat.misses}</dd></div>
          <div class="kl-mistake-stat"><dt>Hits</dt><dd class="kl-tabular">${accuracy}%</dd></div>
          <div class="kl-mistake-stat"><dt>Streak</dt><dd class="kl-tabular">${stat.currentCleanStreak}</dd></div>
          <div class="kl-mistake-stat"><dt>Weight</dt><dd class="kl-tabular">${weak ? score : "—"}</dd></div>
        </dl>
      </div>
      <div class="kl-mistake-actions">
        <button type="button" class="kl-btn kl-btn-good kl-btn-xs" data-action="rate" data-id="${stat.cardId}" data-verdict="pass" aria-pressed="${selected === "pass"}" title="Mark this card passed → Good when sent to Anki">${icon("check", 14)} ${selected === "pass" ? "Good ✓" : "Good"}</button>
        <button type="button" class="kl-btn kl-btn-again kl-btn-xs" data-action="rate" data-id="${stat.cardId}" data-verdict="fail" aria-pressed="${selected === "fail"}" title="Mark this card failed → Again when sent to Anki">${icon("x", 14)} ${selected === "fail" ? "Again ✓" : "Again"}</button>
      </div>
    </li>`;
		}
		function resultsHTML() {
			const filtered = filteredStats(sortedStats());
			const checkedFiltered = filtered.filter((stat) => checked.has(stat.cardId));
			const allFilteredChecked = filtered.length > 0 && checkedFiltered.length === filtered.length;
			const someFilteredChecked = checkedFiltered.length > 0 && !allFilteredChecked;
			const passCount = filtered.filter((stat) => defaultVerdict(stat) === "pass").length;
			const failCount = filtered.length - passCount;
			const entries = selectedEntries();
			const gradeBar = `<div class="kl-mistakes-gradebar">
      <button type="button" class="kl-btn kl-btn-primary" data-action="grade-filtered" ${filtered.length === 0 || drilling ? "disabled" : ""} title="Start a review session for the cards in the current filter and search">${icon("play", 15)} ${drilling ? "Building review…" : `Grade cards (${filtered.length})`}</button>
      <span class="kl-mistakes-grade-note">Starts a review session for the current filtered section.</span>
    </div>`;
			if (filtered.length === 0) return `${gradeBar}<p class="kl-mistakes-empty-filter">${esc(query.trim() ? `No tracked ${kind === "all" ? "cards" : kind === "word" ? "words" : "sentences"} match “${query.trim()}”.` : `No tracked ${kind === "word" ? "words" : "sentences"} yet.`)}</p>`;
			const bulkBar = checkedFiltered.length > 0 ? `<div class="kl-bulk-bar kl-mistakes-bulk">
            <span class="kl-bulk-count">${checkedFiltered.length} checked</span>
            <button type="button" class="kl-btn kl-btn-good kl-btn-xs" data-action="bulk-good" title="Mark checked cards passed → Good in the review panel">${icon("check", 14)} Mark Good</button>
            <button type="button" class="kl-btn kl-btn-again kl-btn-xs" data-action="bulk-again" title="Mark checked cards failed → Again in the review panel">${icon("x", 14)} Mark Again</button>
            <button type="button" class="kl-btn kl-btn-xs" data-action="bulk-review" title="Open the review panel for checked cards using their default verdicts">Review checked (${checkedFiltered.length})</button>
            <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="clear-checked">Clear checked</button>
          </div>` : "";
			const rows = filtered.map((stat) => rowHTML(stat, now)).join("");
			return `${gradeBar}
      <div class="kl-mistakes-selectbar">
        <label class="kl-mistakes-selectall">
          <input id="mistakes-select-all" type="checkbox" class="kl-check" data-check="all" data-focus-key="select-all" ${allFilteredChecked ? "checked" : ""} aria-label="Select all filtered cards" />
          Select all filtered (${filtered.length})
        </label>
        ${bulkBar}
      </div>
      <ul class="kl-panel kl-mistakes-list">${rows}</ul>
      <div class="kl-mistakes-bottom">
        <button type="button" class="kl-btn" data-action="review-selected" ${rating.sending || entries.length === 0 ? "disabled" : ""}>Review ${entries.length} selected</button>
        <button type="button" class="kl-btn kl-btn-again" data-action="select-fail" ${failCount === 0 ? "disabled" : ""}>Select Again (${failCount})</button>
        <button type="button" class="kl-btn kl-btn-good" data-action="select-pass" ${passCount === 0 ? "disabled" : ""}>Select Good (${passCount})</button>
        ${entries.length > 0 ? `<button type="button" class="kl-btn kl-btn-ghost" data-action="clear-verdicts">Clear</button>` : ""}
        <span class="kl-mistakes-bottom-count">${entries.length} selected</span>
        <button type="button" class="kl-btn kl-btn-primary" data-action="start">Start a session</button>
      </div>
      <span class="hidden" data-some-checked="${someFilteredChecked}"></span>`;
		}
		function updateSelectAll() {
			const selectAll = root.querySelector("#mistakes-select-all");
			if (!selectAll) return;
			const filtered = filteredStats();
			const checkedFiltered = filtered.filter((stat) => checked.has(stat.cardId));
			const allChecked = filtered.length > 0 && checkedFiltered.length === filtered.length;
			selectAll.indeterminate = checkedFiltered.length > 0 && !allChecked;
		}
		/** Partial refresh used by search typing and checkbox changes so the search box keeps focus. */
		function renderResults() {
			if (destroyed) return;
			const container = root.querySelector("#mistakes-results");
			if (!container) {
				render();
				return;
			}
			const active = document.activeElement;
			const focusKey = active && root.contains(active) ? active.dataset.focusKey : void 0;
			container.innerHTML = resultsHTML();
			updateSelectAll();
			if (focusKey) {
				const target = [...root.querySelectorAll("[data-focus-key]")].find((element) => element.dataset.focusKey === focusKey);
				if (target) target.focus();
			}
		}
		function controlsHTML() {
			const counts = kindCounts();
			const kindButtons = KIND_FILTERS.map((entry) => `<button type="button" class="kl-seg-btn${kind === entry.value ? " is-active" : ""}" data-action="kind" data-value="${esc(entry.value)}" aria-pressed="${kind === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${counts[entry.value]}</span></button>`).join("");
			const sortButtons = SORTS.map((entry) => `<button type="button" class="kl-seg-btn${sort === entry.value ? " is-active" : ""}" data-action="sort" data-value="${esc(entry.value)}" aria-pressed="${sort === entry.value}">${esc(entry.label)}</button>`).join("");
			return `<div class="kl-mistakes-search-wrap">
        ${icon("search", 15, "kl-mistakes-search-icon")}
        <input type="search" class="kl-search kl-mistakes-search" data-search value="${esc(query)}" placeholder="Search word, reading, meaning or deck" aria-label="Search tracked cards" autocomplete="off" />
      </div>
      <div class="kl-mistakes-filters">
        <span class="kl-mistakes-filter-label">Show</span>
        <div class="kl-seg kl-mistakes-seg" role="group" aria-label="Filter by card type">${kindButtons}</div>
        <span class="kl-mistakes-filter-label kl-mistakes-filter-gap">Sort by</span>
        <div class="kl-seg kl-mistakes-seg" role="group" aria-label="Sort mistake book">${sortButtons}</div>
      </div>`;
		}
		function bodyHTML() {
			if (loading && stats.length === 0) return "<p class=\"kl-mistakes-loading\">Reading local history…</p>";
			if (stats.length === 0) return `<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">No tracked cards yet</h2>
        <p class="kl-mistakes-empty-copy">Every first attempt from a typing session lands here. Words you miss will show up first in weak-first sessions.</p>
        <button type="button" class="kl-btn kl-btn-primary kl-mistakes-empty-btn" data-action="start">Start a session</button>
      </div>`;
			return `${controlsHTML()}<div id="mistakes-results" class="kl-mistakes-results">${resultsHTML()}</div>`;
		}
		function archiveHTML() {
			if (archived.length === 0) return "";
			const rows = showArchive ? `<ul class="kl-panel kl-archive-list">${archived.map((row) => {
				const jisho = jishoUrl(row.prompt);
				const verdictText = archivedVerdictLabel(row);
				return `<li class="kl-archive-row">
              <div class="kl-archive-main">
                <div class="kl-archive-title-line">
                  <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-archive-prompt" title="Open ${esc(row.prompt)} on Jisho in a new tab">${esc(row.prompt)}${icon("externalLink", 11, "kl-jisho-icon")}</a>
                  <span class="font-jp-sans kl-archive-reading">${esc(row.reading)}</span>
                </div>
                <p class="kl-archive-meta">${esc(row.deckName)} · archived ${esc(relativeDay(row.archivedAt, now))}</p>
              </div>
              <div class="kl-archive-side">
                <span class="kl-archive-verdict ${row.verdict === "pass" ? "kl-tone-good" : "kl-tone-bad"}">${esc(verdictText)}</span>
                <span class="kl-archive-counts">${row.attempts} attempt${row.attempts === 1 ? "" : "s"} · ${row.misses} miss${row.misses === 1 ? "" : "es"}</span>
              </div>
            </li>`;
			}).join("")}</ul>` : "";
			return `<section class="kl-archive-section" aria-label="Archived cards">
      <button type="button" class="kl-btn kl-btn-ghost kl-archive-toggle" data-action="archive-toggle" aria-expanded="${showArchive}">${icon("archive", 15)} Archived cards (${archived.length}) ${icon("chevronDown", 15, `kl-archive-chevron${showArchive ? " rotated" : ""}`)}</button>
      ${rows}
    </section>`;
		}
		function modalHTML() {
			if (!rating.enabled) return "";
			const isDemo = (loadPrefs().backend ?? "anki") === "mock";
			const entries = selectedEntries();
			const listHTML = entries.length === 0 ? "<p class=\"kl-modal-empty\">No cards selected. Close this window and pick Good or Again.</p>" : `<ul class="kl-rate-list">${entries.map(([cardIdStr, verdict]) => {
				const cardId = Number(cardIdStr);
				const stat = stats.find((item) => item.cardId === cardId);
				if (!stat) return "";
				return `<li class="kl-rate-item">
                <div class="kl-rate-item-main">
                  <a href="${esc(jishoUrl(stat.prompt))}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-rate-prompt" title="Open ${esc(stat.prompt)} on Jisho in a new tab"><span class="kl-rate-prompt-text">${esc(stat.prompt)}</span>${icon("externalLink", 11, "kl-jisho-icon")}</a>
                  <p class="kl-rate-verdict">${verdict === "pass" ? "Good" : "Again"}</p>
                </div>
                <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="switch-verdict" data-card="${cardId}" data-current="${verdict ?? ""}" ${rating.sending ? "disabled" : ""}>Switch to ${verdict === "pass" ? "Again" : "Good"}</button>
              </li>`;
			}).join("")}</ul>`;
			return `<div class="kl-modal-backdrop" data-modal-backdrop role="presentation">
      <div class="kl-modal kl-rate-modal" role="dialog" aria-modal="true" aria-labelledby="mistake-rating-title">
        <div class="kl-modal-head">
          <div class="kl-modal-head-copy">
            <h2 id="mistake-rating-title" class="kl-modal-title">Rate selected cards</h2>
            <p class="kl-modal-lead">Good for passed cards, Again for failed cards. Sent cards leave the mistake book and move to the archive. ${isDemo ? "This is the demo deck, so nothing leaves your browser." : "Nothing changes in Anki until you confirm."}</p>
          </div>
          <button type="button" id="mistakes-close-btn" class="kl-btn kl-btn-ghost kl-icon-btn kl-modal-close" data-action="close-modal" ${rating.sending ? "disabled" : ""} aria-label="Close rating window" title="Close (Esc)">${icon("x", 16)}</button>
        </div>
        <div class="kl-modal-body">${listHTML}</div>
        ${rating.error ? `<p class="kl-alert kl-modal-error" role="alert">${esc(rating.error)}</p>` : ""}
        <div class="kl-modal-footer">
          <button type="button" class="kl-btn kl-btn-ghost" data-action="close-modal" ${rating.sending ? "disabled" : ""}>Cancel</button>
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg" data-action="send-ratings" ${rating.sending || entries.length === 0 ? "disabled" : ""}>${rating.sending ? "Sending…" : `<span class="kl-inline-status">${icon("send", 15)} ${isDemo ? "Save to demo deck" : "Send to Anki"}</span>`}</button>
        </div>
      </div>
    </div>`;
		}
		function render() {
			if (destroyed) return;
			const weakCount = sortedStats().filter((stat) => isWeak(stat)).length;
			const selectedCount = selectedEntries().length;
			const summary = `<div class="kl-mistakes-summary">
      <span>${stats.length} tracked</span>
      <span class="kl-mistakes-dot" aria-hidden="true">·</span>
      <span>${weakCount} need work</span>
      ${selectedCount > 0 ? `<span class="kl-mistakes-dot" aria-hidden="true">·</span><span class="kl-mistakes-selected-count">${selectedCount} selected</span>` : ""}
      <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-mistakes-refresh" data-action="refresh" aria-label="Refresh history" title="Refresh history">${icon("refresh", 14, loading ? "animate-spin" : "")}</button>
    </div>`;
			const messages = `${error ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>` : ""}${notice ? `<p class="kl-notice kl-mistakes-message" role="status">${esc(notice)}</p>` : ""}${drillError ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(drillError)}</p>` : ""}`;
			root.innerHTML = `<div class="kl-view kl-mistakes-view">
      <div class="kl-shell kl-view-shell">
        <div class="kl-mistakes-inner">
          <div class="kl-mistakes-header">
            <div class="kl-mistakes-heading">
              <h1 class="kl-view-title">Mistake book</h1>
              <p class="kl-mistakes-lead">Sort by pass or fail, then mark each word <span class="kl-tone-good kl-strong">Good</span> (passed) or <span class="kl-tone-bad kl-strong">Again</span> (failed) to send back to Anki.</p>
              <p class="kl-mistakes-legend"><span class="kl-tone-bad kl-weight-medium">Needs work</span>: missed at least once and not yet steady (steady = 3 clean first tries in a row across 2 days). <span class="kl-tone-good kl-weight-medium">Steady</span>: recovered and holding.</p>
            </div>
            ${summary}
          </div>
          ${messages ? `<div class="kl-mistakes-messages">${messages}</div>` : ""}
          <div class="kl-mistakes-body">${bodyHTML()}</div>
          ${archiveHTML()}
        </div>
      </div>
      <div id="mistakes-modal-root">${modalHTML()}</div>
    </div>`;
			updateSelectAll();
			syncModal();
		}
		function onClick(event) {
			const target = event.target;
			if (!target) return;
			const actionEl = target.closest("[data-action]");
			if (!actionEl || !root.contains(actionEl)) return;
			switch (actionEl.dataset.action || "") {
				case "refresh":
					load();
					break;
				case "start":
					ctx.go("type");
					break;
				case "kind":
					kind = actionEl.dataset.value || "all";
					checked.clear();
					render();
					break;
				case "sort":
					sort = actionEl.dataset.value || "weak-first";
					render();
					break;
				case "grade-filtered":
					gradeFiltered();
					break;
				case "bulk-good":
					bulkSetVerdict("pass");
					break;
				case "bulk-again":
					bulkSetVerdict("fail");
					break;
				case "bulk-review":
					bulkReview();
					break;
				case "clear-checked":
					clearChecked();
					break;
				case "rate": {
					const cardId = Number(actionEl.dataset.id);
					const verdict = actionEl.dataset.verdict;
					if (Number.isFinite(cardId) && (verdict === "pass" || verdict === "fail")) toggleRating(cardId, verdict);
					break;
				}
				case "play-audio": {
					const cardId = Number(actionEl.dataset.id);
					const stat = stats.find((item) => item.cardId === cardId);
					if (stat) handlePlayAudio(stat);
					break;
				}
				case "review-selected":
					if (!rating.sending) {
						rating = {
							...rating,
							enabled: !rating.enabled,
							error: null
						};
						render();
					}
					break;
				case "select-fail":
					selectByVerdict("fail");
					break;
				case "select-pass":
					selectByVerdict("pass");
					break;
				case "clear-verdicts":
					rating = {
						...rating,
						verdicts: {}
					};
					render();
					break;
				case "archive-toggle":
					showArchive = !showArchive;
					render();
					break;
				case "close-modal":
					closeModal();
					break;
				case "switch-verdict": {
					const cardId = Number(actionEl.dataset.card);
					toggleRating(cardId, (rating.verdicts[cardId] ?? "pass") === "pass" ? "fail" : "pass");
					break;
				}
				case "send-ratings": sendMistakeRatings(selectedEntries().map(([cardIdStr, verdict]) => {
					const resolved = verdict ?? "pass";
					return {
						card: Number(cardIdStr),
						ease: verdictEase(resolved),
						verdict: resolved
					};
				}));
			}
		}
		function onInput(event) {
			const target = event.target;
			if (!target || !target.matches("input[data-search]")) return;
			query = target.value;
			checked.clear();
			renderResults();
		}
		function onChange(event) {
			const target = event.target;
			if (!target || !target.matches("input[data-check]")) return;
			if (target.dataset.check === "all") toggleAllFiltered();
			else toggleCheck(Number(target.dataset.id));
			renderResults();
		}
		function onMouseDown(event) {
			const target = event.target;
			if (target && target.matches("[data-modal-backdrop]")) closeModal();
		}
		root.addEventListener("click", onClick);
		root.addEventListener("input", onInput);
		root.addEventListener("change", onChange);
		root.addEventListener("mousedown", onMouseDown);
		render();
		load();
		return { destroy() {
			destroyed = true;
			root.removeEventListener("click", onClick);
			root.removeEventListener("input", onInput);
			root.removeEventListener("change", onChange);
			root.removeEventListener("mousedown", onMouseDown);
			window.removeEventListener("keydown", onWindowKeyDown);
			if (modalActive) {
				document.body.style.overflow = previousOverflow;
				modalActive = false;
			}
			stopWordAudio();
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/fork/profile.ts
	function initialOf(name) {
		const trimmed = name.trim();
		return trimmed ? Array.from(trimmed)[0].toUpperCase() : "G";
	}
	function profileRowHTML(profile, active, guest) {
		const meta = guest ? "Default local history" : "Local profile";
		return `<button type="button" class="kl-profile-row${active ? " is-active" : ""}" data-profile-switch="${esc(profile.id)}" aria-pressed="${active}">
    <span class="kl-profile-avatar" aria-hidden="true">${esc(initialOf(profile.name))}</span>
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
        <p class="kl-view-eyebrow">Local profile</p>
        <h2 class="kl-profile-modal-title" id="profile-modal-title">Your progress</h2>
      </div>
      <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn" data-profile-close aria-label="Close profile dialog" title="Close">${icon("x", 16)}</button>
    </div>
    <p class="kl-profile-modal-lead">Everything stays in this browser. Sign in with a name to keep a separate history, heatmap and mistake book for each person.</p>
    <div class="kl-profile-list" data-profile-list></div>
    <form class="kl-profile-form" data-profile-form novalidate>
      <label for="profile-name-input" class="kl-label">Sign in with a name</label>
      <div class="kl-profile-form-row">
        <input id="profile-name-input" class="kl-input" type="text" maxlength="32" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="e.g. Seki" />
        <button type="submit" class="kl-btn kl-btn-primary">${icon("arrowRight", 14)} Sign in</button>
      </div>
      <p class="kl-hint">A new name creates a fresh profile. An existing name opens it right away. Guest keeps the history you already have.</p>
      <p class="kl-profile-error" role="alert" data-profile-error hidden></p>
    </form>
  </div>`;
		document.body.appendChild(backdrop);
		const list = backdrop.querySelector("[data-profile-list]");
		const form = backdrop.querySelector("[data-profile-form]");
		const input = backdrop.querySelector("#profile-name-input");
		const errorBox = backdrop.querySelector("[data-profile-error]");
		let opener = null;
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
			backdrop.hidden = false;
			document.addEventListener("keydown", onKeyDown);
			backdrop.addEventListener("click", onBackdropClick);
			window.setTimeout(() => input.focus({ preventScroll: true }), 0);
		}
		function closeModal(returnFocus) {
			if (backdrop.hidden) return;
			backdrop.hidden = true;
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
		"Mode",
		"Count",
		"Font",
		"Sound",
		"Input box",
		"Spacing",
		"Reset",
		"Profile"
	];
	const DIFFICULTY_OPTIONS = [
		{
			value: "normal",
			label: "Normal",
			hint: "Wrong keys stay red and editable"
		},
		{
			value: "expert",
			label: "Expert",
			hint: "A wrong key clears what you typed"
		},
		{
			value: "master",
			label: "Master",
			hint: "One wrong key fails the card"
		}
	];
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
					hint: "Start a session",
					keywords: "home study start",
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
					hint: "Words to revisit",
					keywords: "review errors wrong",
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
					hint: "Text and timing",
					keywords: "settings options appearance",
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
				hint: option.hint,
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
			const modeCommands = [{
				value: "practice",
				label: "Practice",
				hint: "Nothing is sent to Anki"
			}, {
				value: "review",
				label: "Review",
				hint: "Confirm once to send Good to Anki"
			}].map((option) => ({
				id: `mode-${option.value}`,
				group: "Mode",
				label: option.label,
				hint: option.hint,
				keywords: "study mode practice review anki",
				active: prefs.mode === option.value,
				run: () => {
					updatePrefs({ mode: option.value });
					refresh();
				}
			}));
			const countCommands = [
				10,
				25,
				50,
				100
			].map((value) => ({
				id: `count-${value}`,
				group: "Count",
				label: `${value} cards`,
				hint: "Session size",
				keywords: "how many cards count size",
				active: prefs.count === value,
				run: () => {
					updatePrefs({ count: value });
					refresh();
				}
			}));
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
					id: "reset-retry",
					group: "Reset",
					label: `Reset retry delay (${RETRY_DELAY_LIMITS.default} min)`,
					hint: "Timing",
					keywords: "restore default retry delay timing",
					run: () => {
						updatePrefs({ retryDelayMin: RETRY_DELAY_LIMITS.default });
						refresh();
					}
				},
				{
					id: "reset-all",
					group: "Reset",
					label: "Reset all settings to defaults",
					hint: "Appearance and timing",
					keywords: "restore default everything config",
					run: () => {
						resetAppearance();
						updatePrefs({ retryDelayMin: RETRY_DELAY_LIMITS.default });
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
					hint: "Local profile",
					keywords: "account user profile switch sign in",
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
				...modeCommands,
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
			if (document.body.classList.contains("typing-focus")) return;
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
	function formatDuration(ms) {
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
				value: formatDuration(avgCleanMs),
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
                <span class="kl-progress-metric"><strong class="kl-tabular">${esc(formatDuration(entry.avgCleanMs))}</strong> avg</span>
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
	function formatSeconds(ms) {
		return `${(ms / 1e3).toFixed(1)}s`;
	}
	function mountSummary(root, props) {
		const { config, outcomes, onNewSession, onOpenMistakes } = props;
		let destroyed = false;
		const firstTry = outcomes.filter((outcome) => outcome.firstTry === "correct");
		const needReview = outcomes.filter((outcome) => outcome.firstTry !== "correct");
		const total = outcomes.length;
		const accuracy = total > 0 ? Math.round(firstTry.length / total * 100) : 0;
		const averageMs = firstTry.length > 0 ? firstTry.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / firstTry.length : 0;
		const canSend = config.mode === "review" && firstTry.length > 0;
		let send = { status: "idle" };
		async function confirmSend() {
			if (send.status === "sending" || firstTry.length === 0) return;
			const ratings = firstTry.map((outcome) => ({
				card: outcome.card.cardId,
				ease: 3
			}));
			if (config.backend === "mock") {
				send = {
					status: "done",
					text: `Demo session — simulated sending Good for ${ratings.length} first-try correct card${ratings.length === 1 ? "" : "s"}. Nothing was sent to Anki.`,
					bad: false
				};
				renderSendArea();
				return;
			}
			send = { status: "sending" };
			renderSendArea();
			try {
				const succeeded = (await getDeckSource("anki").answerCards(ratings)).filter(Boolean).length;
				const failed = ratings.length - succeeded;
				if (failed > 0) send = {
					status: "done",
					text: `Sent Good for ${succeeded} of ${ratings.length} cards. ${failed} failed — check Anki before trying again.`,
					bad: true
				};
				else send = {
					status: "done",
					text: `Sent Good to Anki for ${ratings.length} first-try correct card${ratings.length === 1 ? "" : "s"}.`,
					bad: false
				};
			} catch (cause) {
				send = {
					status: "done",
					text: `Could not send Good ratings to Anki: ${cause instanceof Error ? cause.message : "unknown error"}. Check Anki before trying again.`,
					bad: true
				};
			}
			renderSendArea();
		}
		function reviewListHTML() {
			if (needReview.length === 0) return `<p class="kl-summary-empty">Nothing here — every card was typed correctly on the first try with no hints.</p>`;
			return `<ul class="kl-summary-list">${needReview.map((outcome) => {
				const pill = outcome.hinted ? "<span class=\"kl-pill kl-pill-warn\">Hint used</span>" : "<span class=\"kl-pill kl-pill-bad\">Missed</span>";
				const typed = outcome.typed ? `<p class="kl-text-bad">You typed <span class="font-jp-sans kl-strong">${esc(outcome.typed)}</span></p>` : "";
				const retry = outcome.retry === "correct" ? "<p class=\"kl-text-good\">Cleared on retry</p>" : !outcome.retry ? "<p class=\"kl-text-faint\">Review later</p>" : "";
				return `<li class="kl-summary-item">
          <div class="kl-summary-main">
            <div class="kl-summary-title-row">
              <span class="font-jp kl-summary-prompt">${esc(outcome.card.prompt)}</span>
              <span class="font-jp-sans kl-summary-reading">${esc(outcome.card.accepted[0] ?? "—")}</span>
              ${pill}
            </div>
            ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ""}
          </div>
          <div class="kl-summary-side">${typed}${retry}</div>
        </li>`;
			}).join("")}</ul>`;
		}
		function firstTryListHTML() {
			if (firstTry.length === 0) return `<p class="kl-summary-empty">No first-try correct cards this session.</p>`;
			return `<ul class="kl-summary-list">${firstTry.map((outcome) => `<li class="kl-summary-item kl-summary-item-tight">
          <div class="kl-summary-main">
            <div class="kl-summary-title-row">
              <span class="font-jp kl-summary-prompt kl-summary-prompt-sm">${esc(outcome.card.prompt)}</span>
              <span class="font-jp-sans kl-summary-reading">${esc(outcome.card.accepted[0] ?? "—")}</span>
            </div>
            ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ""}
          </div>
          <span class="kl-summary-time">${esc(formatSeconds(outcome.elapsedMs))}</span>
        </li>`).join("")}</ul>`;
		}
		function sendAreaHTML() {
			if (!canSend) return `<p class="kl-send-note">${config.mode === "practice" ? "Practice session complete — Anki was not touched." : "Nothing to send — no first-try correct cards. Anki was not touched."}</p>`;
			if (send.status === "idle") return `<div class="kl-send-row">
        <p class="kl-send-note">Only these first-try correct cards get Good. Cards under Need to review stay untouched.</p>
        <button type="button" class="kl-btn kl-btn-primary kl-shrink-0" data-action="send-request">${icon("send", 14)} Send Good to Anki (${firstTry.length})</button>
      </div>`;
			if (send.status === "confirm") return `<div class="kl-confirm-box">
        <p class="kl-confirm-title">Send Good to Anki for ${firstTry.length} first-try correct card${firstTry.length === 1 ? "" : "s"}?</p>
        <p class="kl-confirm-text">Cards under Need to review will not be changed. This updates the Anki schedule for the first-try list only.${config.backend === "mock" ? " Demo deck: this only simulates the send." : ""}</p>
        <div class="kl-confirm-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="send-confirm">${icon("send", 14)} Confirm — send Good</button>
          <button type="button" class="kl-btn" data-action="send-cancel">Cancel</button>
        </div>
      </div>`;
			if (send.status === "sending") return `<p class="kl-send-status" role="status">${spinner(14)} Sending Good to Anki…</p>`;
			return `<p class="kl-send-status ${send.bad ? "kl-text-bad" : "kl-text-good"}" role="status">${esc(send.text)}</p>`;
		}
		setHTML(root, `<div class="kl-shell kl-page">
      <div class="kl-narrow">
        <header class="kl-head">
          <p class="kl-eyebrow">Session complete</p>
          <h1 class="kl-title">${firstTry.length} of ${total} first try</h1>
          <p class="kl-lede">${esc(config.deckName)} · ${POOL_LABEL[config.source]} · ${ORDER_LABEL[config.order]} · ${config.mode === "review" ? "Review" : "Practice"} · ${total} card${total === 1 ? "" : "s"}</p>
        </header>

        <div class="kl-panel kl-summary-grid">
          <div class="kl-summary-stat">
            <p class="kl-stat-num">${accuracy}%</p>
            <p class="kl-stat-label">First-try accuracy</p>
            <p class="kl-stat-sub">${firstTry.length} of ${total}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-text-good">${firstTry.length}</p>
            <p class="kl-stat-label">First-try correct</p>
            <p class="kl-stat-sub">${firstTry.length > 0 ? `${esc(formatSeconds(averageMs))} avg` : "none this session"}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-text-warn">${needReview.length}</p>
            <p class="kl-stat-label">Need to review</p>
            <p class="kl-stat-sub">missed or hinted</p>
          </div>
        </div>

        <div class="kl-stack-lg">
          <section class="kl-panel kl-panel-pad" aria-label="Need to review">
            <div class="kl-section-head">
              <h2 class="kl-section-title">Need to review (${needReview.length})</h2>
              <span class="kl-section-note">Left untouched in Anki</span>
            </div>
            ${reviewListHTML()}
          </section>

          <section class="kl-panel kl-panel-pad" aria-label="First-try correct">
            <div class="kl-section-head">
              <h2 class="kl-section-title">First-try correct (${firstTry.length})</h2>
              <span class="kl-section-note">Typed with no hints</span>
            </div>
            ${firstTryListHTML()}
            <div class="kl-send-area" id="summary-send-area">${sendAreaHTML()}</div>
          </section>
        </div>

        <div class="kl-summary-actions">
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg" data-action="new-session">Start another session</button>
          <button type="button" class="kl-btn kl-btn-lg" data-action="open-mistakes">Open mistake book</button>
        </div>
      </div>
    </div>`);
		const sendArea = root.querySelector("#summary-send-area");
		function renderSendArea() {
			if (!destroyed && sendArea) sendArea.innerHTML = sendAreaHTML();
		}
		function onClick(event) {
			if (destroyed) return;
			const target = event.target?.closest("[data-action]");
			if (!target) return;
			const action = target.dataset.action;
			if (action === "new-session") onNewSession();
			else if (action === "open-mistakes") onOpenMistakes();
			else if (action === "send-request") {
				send = { status: "confirm" };
				renderSendArea();
			} else if (action === "send-cancel") {
				send = { status: "idle" };
				renderSendArea();
			} else if (action === "send-confirm") confirmSend();
		}
		root.addEventListener("click", onClick);
		return { destroy() {
			destroyed = true;
			root.removeEventListener("click", onClick);
			root.innerHTML = "";
		} };
	}
	// _fork-build/src/fork/themePicker.ts
	const TRIGGER_SELECTOR = "#theme-btn, #footer-theme-btn";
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
	const COUNTS = [
		10,
		25,
		50,
		100
	];
	const MODES = [{
		value: "practice",
		label: "Practice"
	}, {
		value: "review",
		label: "Review"
	}];
	const DIFFICULTIES = [
		{
			value: "normal",
			label: "Normal"
		},
		{
			value: "expert",
			label: "Expert"
		},
		{
			value: "master",
			label: "Master"
		}
	];
	const DIFFICULTY_HINTS = {
		normal: "Wrong keys stay red and editable. Backspace removes them; the card stays open.",
		expert: "A wrong key clears what you typed on this card so you start it again.",
		master: "One wrong key ends the card. It comes back for review later in the session."
	};
	const CARD_TYPES = [{
		value: "word",
		label: "Word"
	}, {
		value: "sentence",
		label: "Sentence"
	}];
	const CARD_TYPE_HINTS = {
		word: "Type the reading of each vocabulary word on its own.",
		sentence: "Type the reading of the whole sentence. The target word stays highlighted; furigana comes from the deck or is derived automatically."
	};
	/** Last known pool counts per backend + deck so tabs paint instantly when reopened. */
	const countsCache = /* @__PURE__ */ new Map();
	function countsKey(backend, deck) {
		return `${backend}|${deck}`;
	}
	let typeBuilding = false;
	const buildingListeners = /* @__PURE__ */ new Set();
	/** Shared building flag so the TYPE view shows its spinner while cards are being built. */
	function setTypeBuilding(value) {
		const next = Boolean(value);
		if (next === typeBuilding) return;
		typeBuilding = next;
		buildingListeners.forEach((listener) => {
			try {
				listener(next);
			} catch (error) {
				console.error("Building listener failed", error);
			}
		});
	}
	function normalizeCount(count) {
		return COUNTS.includes(count) ? count : COUNTS[0];
	}
	function cloneCounts(value) {
		return value ? { ...value } : null;
	}
	function mountType(root, ctx) {
		let destroyed = false;
		let loadSeq = 0;
		let prefs = (() => {
			const loaded = loadFullPrefs();
			return {
				...loaded,
				count: normalizeCount(loaded.count)
			};
		})();
		const effectiveDeck = () => prefs.backend === "mock" ? MOCK_DECK_NAME : prefs.deckName;
		let counts = cloneCounts(countsCache.get(countsKey(prefs.backend, effectiveDeck())));
		let loading = false;
		let loadError = null;
		let startError = null;
		function orderHint() {
			if (prefs.order === "weak-first") return "Weak-first puts cards you keep missing at the front of this pool; the rest follow in random order.";
			if (prefs.order === "shuffle") return "Shuffle ignores your local history and mixes the chosen pool.";
			return "Deck order follows the order Anki returns for this search.";
		}
		function render() {
			if (destroyed) return;
			const deck = effectiveDeck();
			const poolCount = counts ? counts[prefs.source] : void 0;
			const effectiveCount = poolCount === void 0 ? prefs.count : Math.min(prefs.count, poolCount);
			const ankiNeedsDeck = prefs.backend === "anki" && !deck;
			const offline = Boolean(loadError);
			const blocked = ankiNeedsDeck || offline;
			const readyToStart = Boolean(deck) && counts !== null && !offline && !typeBuilding && effectiveCount > 0;
			let status = "";
			if (prefs.backend === "mock") status = "Demo deck — nothing leaves this browser.";
			else if (ankiNeedsDeck) status = "Pick a deck in the ANKI tab to start.";
			else if (loading && counts === null) status = `<span class="kl-inline-status">${spinner(12)} Checking Anki…</span>`;
			else if (offline) status = "Not connected to Anki.";
			else if (counts !== null) status = "Connected to AnkiConnect.";
			const sourceButtons = SOURCES.map((entry) => {
				const value = counts ? counts[entry.value] : void 0;
				const countLabel = value === void 0 ? "…" : String(value);
				return `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.source === entry.value ? " is-active" : ""}" data-action="source" data-value="${esc(entry.value)}" aria-pressed="${prefs.source === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${esc(countLabel)}</span></button>`;
			}).join("");
			const orderButtons = ORDERS.map((entry) => `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.order === entry.value ? " is-active" : ""}" data-action="order" data-value="${esc(entry.value)}" aria-pressed="${prefs.order === entry.value}">${esc(entry.label)}</button>`).join("");
			const countButtons = COUNTS.map((value) => `<button type="button" class="kl-seg-btn kl-type-seg-btn kl-tabular${prefs.count === value ? " is-active" : ""}" data-action="count" data-value="${value}" aria-pressed="${prefs.count === value}">${value}</button>`).join("");
			const modeButtons = MODES.map((entry) => `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.mode === entry.value ? " is-active" : ""}" data-action="mode" data-value="${esc(entry.value)}" aria-pressed="${prefs.mode === entry.value}">${esc(entry.label)}</button>`).join("");
			const difficultyButtons = DIFFICULTIES.map((entry) => `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.difficulty === entry.value ? " is-active" : ""}" data-action="difficulty" data-value="${esc(entry.value)}" aria-pressed="${prefs.difficulty === entry.value}">${esc(entry.label)}</button>`).join("");
			const cardTypeButtons = CARD_TYPES.map((entry) => `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.cardType === entry.value ? " is-active" : ""}" data-action="cardType" data-value="${esc(entry.value)}" aria-pressed="${prefs.cardType === entry.value}">${esc(entry.label)}</button>`).join("");
			const modeHint = prefs.mode === "review" ? "At the end, confirm once to send Good to Anki for the first-try correct cards. Cards you missed or hinted at stay untouched." : "Type only. Nothing is sent to Anki, even if you finish the session.";
			const blockedHTML = blocked ? `<div class="kl-type-alert" role="alert">
          <p class="kl-type-alert-title">${ankiNeedsDeck ? "No Anki deck chosen yet" : "Anki is not answering"}</p>
          <p class="kl-type-alert-body">${ankiNeedsDeck ? "Open the ANKI tab, connect to AnkiConnect, and choose the deck you want to type." : "Open the Anki desktop app with AnkiConnect installed, then retry. You can also try the demo deck."}</p>
          ${loadError ? `<p class="kl-type-alert-detail">${esc(loadError)}</p>` : ""}
          <div class="kl-type-alert-actions">
            ${!ankiNeedsDeck ? `<button type="button" class="kl-btn kl-btn-primary" data-action="retry">${icon("refresh", 14)} Retry connection</button>
                   <button type="button" class="kl-btn" data-action="try-demo">Try the demo deck</button>` : ""}
            <button type="button" class="kl-btn" data-action="open-anki">Open ANKI tab</button>
          </div>
        </div>` : `<div class="kl-type-form">
          <div class="kl-row">
            <span id="pool-label" class="kl-row-label">Card pool</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="pool-label">${sourceButtons}</div>
              <p class="kl-hint">Counts are unsuspended cards in the deck.</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="difficulty-label" class="kl-row-label">Difficulty</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="difficulty-label">${difficultyButtons}</div>
              <p class="kl-hint">${esc(DIFFICULTY_HINTS[prefs.difficulty])}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="mode-label" class="kl-row-label">Mode</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="mode-label">${modeButtons}</div>
              <p class="kl-hint">${esc(modeHint)}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="card-type-label" class="kl-row-label">Card type</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="card-type-label">${cardTypeButtons}</div>
              <p class="kl-hint">${esc(CARD_TYPE_HINTS[prefs.cardType])}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="order-label" class="kl-row-label">Order</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="order-label">${orderButtons}</div>
              <p class="kl-hint">${esc(orderHint())}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="count-label" class="kl-row-label">How many</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="count-label">${countButtons}</div>
            </div>
          </div>
        </div>

        ${poolCount === 0 ? `<p class="kl-type-empty">Nothing in this pool right now. Pick another pool in TYPE or another deck in ANKI.</p>` : ""}

        ${startError ? `<p class="kl-alert kl-type-error" role="alert">${esc(startError)}</p>` : ""}

        <div class="kl-type-footer">
          <p class="kl-type-footer-hint">
            <span class="kl-kbd">Tab</span> reading · <span class="kl-kbd">Shift</span> meaning · either
            hint marks “Need to review”. Missed or hinted words return after ${prefs.retryDelayMin} min.
          </p>
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg kl-type-start" data-action="start" ${readyToStart ? "" : "disabled"}>
            ${typeBuilding ? `${spinner(16)} Building session…` : `Start ${esc(prefs.mode)} · ${effectiveCount} card${effectiveCount === 1 ? "" : "s"}${icon("arrowRight", 16)}`}
          </button>
        </div>`;
			root.innerHTML = `<div class="kl-view kl-type-view">
      <div class="kl-shell kl-view-shell">
        <div class="kl-type-inner">
          <header class="kl-desk-head">
            <div class="kl-type-deck">
              <p class="kl-type-deck-kind">${prefs.backend === "mock" ? "Demo deck" : "Anki deck"}</p>
              <h1 class="kl-type-deck-name">${esc(deck || "No deck selected")}</h1>
              <p class="kl-type-status" role="status">${status}</p>
            </div>
            <button type="button" class="kl-btn kl-btn-sm kl-type-deck-btn" data-action="open-anki">${prefs.backend === "mock" ? "Change deck" : "Deck &amp; mapping"}</button>
          </header>
          ${blockedHTML}

          <div class="kl-type-under">
            <p class="kl-type-under-note">Sessions log every attempt to your local history and mistake book.</p>
            <div class="kl-type-under-links">
              <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="open-config">${icon("sliders", 13)} Text &amp; timing</button>
              <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="open-mistakes">${icon("bookOpen", 13)} Mistake book</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
			bind();
		}
		function bind() {
			const on = (selector, event, handler) => {
				root.querySelectorAll(selector).forEach((element) => {
					element.addEventListener(event, () => handler(element));
				});
			};
			on("[data-action=\"source\"]", "click", (el) => applyPrefs({ source: el.dataset.value }));
			on("[data-action=\"order\"]", "click", (el) => applyPrefs({ order: el.dataset.value }));
			on("[data-action=\"count\"]", "click", (el) => applyPrefs({ count: Number(el.dataset.value) }));
			on("[data-action=\"mode\"]", "click", (el) => applyPrefs({ mode: el.dataset.value }));
			on("[data-action=\"difficulty\"]", "click", (el) => applyPrefs({ difficulty: el.dataset.value }));
			on("[data-action=\"cardType\"]", "click", (el) => applyPrefs({ cardType: el.dataset.value }));
			on("[data-action=\"retry\"]", "click", () => {
				loadCounts();
			});
			on("[data-action=\"try-demo\"]", "click", () => applyPrefs({ backend: "mock" }));
			on("[data-action=\"open-anki\"]", "click", () => ctx.go("anki"));
			on("[data-action=\"open-config\"]", "click", () => ctx.go("config"));
			on("[data-action=\"open-mistakes\"]", "click", () => ctx.go("mistakes"));
			on("[data-action=\"start\"]", "click", () => void handleStart());
		}
		function applyPrefs(patch) {
			const previousBackend = prefs.backend;
			prefs = updatePrefs(patch);
			startError = null;
			if (prefs.backend !== previousBackend) {
				counts = cloneCounts(countsCache.get(countsKey(prefs.backend, effectiveDeck())));
				loadError = null;
				loadCounts();
			}
			render();
		}
		async function loadCounts() {
			if (destroyed) return;
			const seq = ++loadSeq;
			const deck = effectiveDeck();
			const backend = prefs.backend;
			const key = countsKey(backend, deck);
			loadError = null;
			if (!deck) {
				counts = null;
				loading = false;
				render();
				return;
			}
			counts = cloneCounts(countsCache.get(key));
			loading = true;
			render();
			const src = getDeckSource(backend);
			if (backend === "anki") src.clearCache?.();
			try {
				const lists = await Promise.all(SOURCES.map((entry) => src.listCards(deck, entry.value)));
				if (destroyed || seq !== loadSeq) return;
				const fresh = {
					whole: lists[0].length,
					"due-today": lists[1].length,
					"due-tomorrow": lists[2].length
				};
				counts = fresh;
				countsCache.set(key, { ...fresh });
			} catch (cause) {
				if (destroyed || seq !== loadSeq) return;
				loadError = errorMessage(cause, "Anki is not answering.");
			} finally {
				if (!destroyed && seq === loadSeq) {
					loading = false;
					render();
				}
			}
		}
		async function handleStart() {
			if (destroyed || typeBuilding) return;
			const deck = effectiveDeck();
			const poolCount = counts ? counts[prefs.source] : void 0;
			const effectiveCount = poolCount === void 0 ? prefs.count : Math.min(prefs.count, poolCount);
			const ankiNeedsDeck = prefs.backend === "anki" && !deck;
			if (!(Boolean(deck) && counts !== null && !Boolean(loadError) && !typeBuilding && effectiveCount > 0) || ankiNeedsDeck) return;
			startError = null;
			const config = {
				backend: prefs.backend,
				deckName: deck,
				source: prefs.source,
				order: prefs.order,
				count: prefs.count,
				mode: prefs.mode,
				difficulty: prefs.difficulty,
				cardType: prefs.cardType,
				soundEnabled: false,
				soundProfile: "auto",
				autoRevealAfter: 0,
				autoNextDelayMs: 0,
				retryDelayMs: prefs.retryDelayMin * 6e4,
				mappings: loadSavedMappings()
			};
			const error = await ctx.startSession(config);
			if (destroyed) return;
			if (error) {
				startError = error;
				render();
			}
		}
		const onBuilding = () => {
			if (!destroyed) render();
		};
		buildingListeners.add(onBuilding);
		render();
		loadCounts();
		return { destroy() {
			destroyed = true;
			loadSeq += 1;
			buildingListeners.delete(onBuilding);
			root.innerHTML = "";
		} };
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
	let paletteTrigger = null;
	let themeButton = null;
	let profileButton = null;
	let footerThemeButton = null;
	let view = "type";
	let currentHandle = null;
	let currentConfig = null;
	let currentCards = [];
	let currentOutcomes = [];
	const context = {
		go: (next) => go(next),
		startSession: (config) => startSession(config),
		startDrill: (cards) => startDrill(cards),
		playAudio: (files, fallbackText) => playAudio(files, fallbackText)
	};
	function playAudio(files, fallbackText) {
		if (!currentConfig) return Promise.resolve();
		return playWordAudio(currentConfig.backend, files, fallbackText);
	}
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
		const inSession = view === "typing";
		document.body.classList.toggle("typing-focus", inSession);
		const activeTab = view === "summary" ? "type" : view === "typing" ? "type" : view;
		for (const button of navButtons) {
			const active = button.dataset.nav === activeTab && !inSession;
			button.classList.toggle("active", active);
			if (active) button.setAttribute("aria-current", "page");
			else button.removeAttribute("aria-current");
			button.disabled = inSession;
		}
		if (brandButton) brandButton.disabled = inSession;
		if (paletteTrigger) paletteTrigger.disabled = inSession;
		if (themeButton) themeButton.disabled = inSession;
		if (profileButton) profileButton.disabled = inSession;
		if (footerThemeButton) footerThemeButton.disabled = inSession;
	}
	function renderCurrentView() {
		currentHandle = null;
		if (view === "typing") {
			if (!currentConfig) {
				view = "type";
				updateChrome();
				currentHandle = mountType(main, context);
				return;
			}
			currentHandle = mountTyping(main, {
				cards: currentCards,
				config: currentConfig,
				playAudio,
				onComplete: handleTypingComplete,
				onExit: goDesk
			});
			return;
		}
		if (view === "summary") {
			if (!currentConfig) {
				view = "type";
				updateChrome();
				currentHandle = mountType(main, context);
				return;
			}
			currentHandle = mountSummary(main, {
				config: currentConfig,
				outcomes: currentOutcomes,
				onNewSession: goDesk,
				onOpenMistakes: () => go("mistakes")
			});
			return;
		}
		if (view === "anki") currentHandle = mountAnki(main, context);
		else if (view === "mistakes") currentHandle = mountMistakes(main, context);
		else if (view === "progress") currentHandle = mountProgress(main, context);
		else if (view === "config") currentHandle = mountConfig(main);
		else currentHandle = mountType(main, context);
	}
	/** Re-render the current non-session view in place (keeps scroll position). */
	function refreshCurrentView() {
		if (view === "typing" || view === "summary") return;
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
		if (view === "typing") return;
		showView(next);
	}
	function goDesk() {
		currentOutcomes = [];
		showView("type");
	}
	function isMainTab(value) {
		return value !== void 0 && TABS.includes(value);
	}
	async function startSession(nextConfig) {
		setTypeBuilding(true);
		try {
			const stats = await getAllStats().catch(() => []);
			const built = await buildSessionCards(getDeckSource(nextConfig.backend), nextConfig, stats);
			if (built.length === 0) return nextConfig.cardType === "sentence" ? "No typable sentences in this pool. Check the sentence field in Field mapping, try another pool, or pick the whole deck." : "No typable kanji cards in this pool. A card needs a kanji prompt and a reading or furigana field that parses as kana. Try another pool, check the field mapping, or pick the whole deck.";
			currentConfig = nextConfig;
			currentCards = built;
			currentOutcomes = [];
			showView("typing");
			return null;
		} catch (cause) {
			return errorMessage(cause, "Could not build a session. Check Anki and try again.");
		} finally {
			setTypeBuilding(false);
		}
	}
	async function startDrill(drillCards) {
		if (drillCards.length === 0) return "No cards in the current filter.";
		const prefs = loadFullPrefs();
		const backend = prefs.backend;
		const usableCards = filterDrillCardsForBackend(backend, drillCards);
		if (usableCards.length === 0) return backend === "anki" ? "No real Anki cards in this filter. Demo-deck rows stay in the book — switch the backend to Demo deck to drill them." : "No cards in the current filter.";
		const drillCardKinds = {};
		for (const entry of usableCards) drillCardKinds[entry.cardId] = entry.kind;
		const firstKind = usableCards[0]?.kind ?? "word";
		return startSession({
			backend,
			deckName: backend === "mock" ? MOCK_DECK_NAME : prefs.deckName,
			source: prefs.source,
			order: prefs.order,
			count: usableCards.length,
			mode: "review",
			difficulty: prefs.difficulty,
			cardType: firstKind,
			soundEnabled: false,
			soundProfile: "auto",
			autoRevealAfter: 0,
			autoNextDelayMs: 0,
			retryDelayMs: prefs.retryDelayMin * 6e4,
			drillCardIds: usableCards.map((entry) => entry.cardId),
			drillCardKinds,
			mappings: loadSavedMappings()
		});
	}
	function handleTypingComplete(nextOutcomes) {
		if (!currentConfig) return;
		const cleanOutcomes = nextOutcomes.filter((outcome) => outcome.firstTry === "correct");
		const avgCleanMs = cleanOutcomes.length > 0 ? cleanOutcomes.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanOutcomes.length : 0;
		appendDailyLog({
			at: Date.now(),
			deckName: currentConfig.deckName,
			total: nextOutcomes.length,
			clean: cleanOutcomes.length,
			misses: nextOutcomes.filter((outcome) => outcome.firstTry === "miss").length,
			typos: 0,
			avgCleanMs
		});
		currentOutcomes = nextOutcomes;
		showView("summary");
	}
	function init() {
		applyAppearance();
		main = byId(document, "main");
		brandButton = document.querySelector("[data-brand]");
		navButtons = Array.from(document.querySelectorAll("[data-nav]"));
		paletteTrigger = document.querySelector("#palette-trigger");
		themeButton = document.querySelector("#theme-btn");
		profileButton = document.querySelector("#profile-btn");
		footerThemeButton = document.querySelector("#footer-theme-btn");
		initThemePicker();
		initProfileUI();
		initPalette({
			go,
			refresh: refreshCurrentView
		});
		brandButton?.addEventListener("click", () => {
			if (view === "typing") return;
			go("type");
		});
		for (const button of navButtons) button.addEventListener("click", () => {
			if (view === "typing") return;
			const target = button.dataset.nav;
			if (isMainTab(target)) go(target);
		});
		onProfileChange(() => {
			if (view === "type" || view === "anki" || view === "mistakes" || view === "progress") refreshCurrentView();
		});
		view = "type";
		updateChrome();
		renderCurrentView();
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
	else init();
})();
