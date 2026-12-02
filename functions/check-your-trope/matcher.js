/* Premise matcher for "Check your trope". Keywords only: no AI call, no network, no logging of the text.
   matchPremise(text, candidates) -> { slug, how } or { slug: null, how: 'none'|'tie' }.
   candidates = [{ slug, name }]: the tropes published for the chosen lane, so a match can never name a trope we have no number for.
   Order of trust: (1) the typed text IS a trope (name or slug), (2) every content word of exactly one longest trope name is in the text,
   (3) a hand-written phrase list (SYNONYMS) points at a trope; the highest total phrase weight wins and a tie is not guessed. */

const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'in', 'on', 'at', 'for', 'with', 'who', 'that', 'is', 'are', 'was', 'be', 'by', 'as', 'it', 'his', 'her', 'their', 'they', 'she', 'he', 'them', 'my', 'our', 'into', 'from', 'but', 'or', 'when', 'where', 'while', 'then', 'has', 'have', 'had', 'must', 'both', 'each', 'one']);

export function stem(w) {
	if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
	if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
	if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
	if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
	if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
	return w;
}
export function tokens(text) {
	return String(text == null ? '' : text)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.split(' ')
		.filter(Boolean)
		.map(stem);
}
const content = (toks) => toks.filter((t) => !STOP.has(t));

/* phrase (as the reader might type it) -> trope slug. Only used when the slug is in the lane's list. Weight = number of content words. */
export const SYNONYMS = [
	['share a cabin', 'forced-proximity'], ['snowed in', 'forced-proximity'], ['stuck together', 'forced-proximity'], ['only one bed', 'forced-proximity'],
	['one bed', 'forced-proximity'], ['share a room', 'forced-proximity'], ['trapped together', 'forced-proximity'], ['roommates', 'forced-proximity'], ['stranded together', 'forced-proximity'],
	['rivals', 'enemies-to-lovers'], ['enemies', 'enemies-to-lovers'], ['hate each other', 'enemies-to-lovers'], ['hate to love', 'enemies-to-lovers'], ['love hate', 'enemies-to-lovers'], ['nemesis', 'enemies-to-lovers'],
	['fake relationship', 'fake-dating'], ['pretend to date', 'fake-dating'], ['pretend relationship', 'fake-dating'], ['pretend boyfriend', 'fake-dating'], ['pretend girlfriend', 'fake-dating'], ['fake boyfriend', 'fake-dating'], ['fake girlfriend', 'fake-dating'], ['fake engagement', 'fake-dating'],
	['grumpy and sunshine', 'grumpy-sunshine'], ['grumpy sunshine', 'grumpy-sunshine'], ['grump', 'grumpy-sunshine'], ['sunshine', 'grumpy-sunshine'],
	['exes', 'second-chance'], ['ex boyfriend', 'second-chance'], ['ex girlfriend', 'second-chance'], ['ex husband', 'second-chance'], ['ex wife', 'second-chance'], ['reunited', 'second-chance'], ['get back together', 'second-chance'], ['old flame', 'second-chance'], ['another chance', 'second-chance'],
	['best friends', 'friends-to-lovers'], ['best friend', 'friends-to-lovers'], ['friends who fall', 'friends-to-lovers'],
	["brother's best friend", 'brothers-best-friend'], ['brothers best friend', 'brothers-best-friend'], ['best friends brother', 'brothers-best-friend'], ['best friends older brother', 'brothers-best-friend'],
	['marriage of convenience', 'marriage-of-convenience'], ['marry for', 'marriage-of-convenience'], ['arranged marriage', 'marriage-of-convenience'], ['marry a stranger', 'marriage-of-convenience'], ['contract marriage', 'marriage-of-convenience'],
	['slow burn', 'slow-burn'], ['takes forever', 'slow-burn'], ['pining', 'pining'], ['mutual pining', 'mutual-pining'], ['longing', 'yearning'],
	['boss', 'boss-employee'], ['assistant', 'boss-employee'], ['secretary', 'boss-employee'], ['workplace', 'boss-employee'], ['coworkers', 'boss-employee'],
	['age difference', 'age-gap'], ['older man', 'age-gap'], ['older woman', 'age-gap'], ['much older', 'age-gap'], ['much younger', 'age-gap'],
	['soulmates', 'fated-mates'], ['destined', 'fated-mates'], ['fated', 'fated-mates'], ['mate bond', 'fated-mates'],
	['one night', 'one-night-stand'], ['hookup', 'one-night-stand'],
	['secret baby', 'secret-baby'], ['hidden baby', 'secret-baby'], ['pregnant', 'secret-baby'],
	['single dad', 'single-parent'], ['single mom', 'single-parent'], ['single mother', 'single-parent'], ['single father', 'single-parent'], ['widower', 'single-parent'],
	['small town', 'small-town'], ['hometown', 'homecoming'], ['return home', 'homecoming'], ['go home', 'homecoming'], ['coming home', 'homecoming'],
	['bodyguard', 'bodyguard-romance'], ['protect her', 'protective-hero'], ['protective', 'protective-hero'], ['mafia', 'mafia-romance'], ['mob boss', 'mafia-romance'], ['billionaire', 'billionaire-mmc'],
	['cowboy', 'cowboy-romance'], ['rancher', 'cowboy-romance'], ['firefighter', 'firefighter-romance'], ['vampire', 'vampire-romance'], ['werewolf', 'wolf-shifter'], ['shifter', 'wolf-shifter'], ['dragon', 'dragon-shifter'],
	['christmas', 'christmas-setting'], ['holiday', 'holiday-romance'], ['summer', 'summer-romance'],
	['mistaken for', 'mistaken-identity'], ['wrong person', 'mistaken-identity'], ['pretend to be', 'secret-identity'], ['undercover', 'secret-identity'],
	['love triangle', 'love-triangle'], ['two men', 'love-triangle'], ['torn between', 'love-triangle'],
	['forbidden', 'forbidden-romance'], ["can't be together", 'forbidden-romance'], ['off limits', 'forbidden-romance'],
	['opposites', 'opposites-attract'], ['complete opposites', 'opposites-attract'],
	['meet cute', 'meet-cute'], ['first meeting', 'meet-cute'], ['redemption', 'redemption-arc'], ['redeemed', 'redemption-arc'], ['reformed', 'reformed-rake'], ['rake', 'reformed-rake'],
	['road trip', 'road-trip'], ['treasure', 'treasure-hunt'], ['heist', 'heist'], ['time travel', 'time-travel'], ['amnesia', 'amnesia'], ['lost memory', 'amnesia'], ['revenge', 'revenge'], ['betrayed', 'betrayal'],
	['grand gesture', 'grand-gesture'], ['grovel', 'groveling'], ['he falls first', 'he-falls-first'], ['falls first', 'he-falls-first'], ['found family', 'found-family'], ['chosen family', 'found-family'],
	['hurt comfort', 'hurt-comfort'], ['healing', 'healing-journey'], ['miscommunication', 'miscommunication'], ['misunderstanding', 'miscommunication'],
	['hated rival', 'enemies-to-lovers']
];

export function matchPremise(text, candidates) {
	const list = Array.isArray(candidates) ? candidates : [];
	const bySlug = new Map(list.map((c) => [c.slug, c]));
	const t = tokens(text);
	const ct = content(t);
	if (!ct.length) return { slug: null, how: 'none' };
	const joined = t.join(' ');

	/* (1) the text is a trope: slug or exact name */
	const exact = String(text).trim().toLowerCase();
	for (const c of list) {
		if (c.slug === exact || String(c.name).toLowerCase() === exact) return { slug: c.slug, how: 'exact' };
	}
	const tj = ct.join(' ');
	for (const c of list) {
		if (content(tokens(c.name)).join(' ') === tj) return { slug: c.slug, how: 'exact' };
	}

	/* (2) every content word of a trope name is present; the most specific (most words) wins, a tie is not guessed */
	const textSet = new Set(ct);
	let best = null, bestN = 0, tie = false;
	for (const c of list) {
		const nt = content(tokens(c.name));
		if (nt.length < 1 || !nt.every((w) => textSet.has(w))) continue;
		if (nt.length > bestN) { best = c; bestN = nt.length; tie = false; }
		else if (nt.length === bestN) tie = true;
	}
	/* a single short generic word ("romance", "adventure") is not a premise match when other words are typed */
	if (best && !tie && !(bestN === 1 && ct.length > 2)) return { slug: best.slug, how: 'name' };
	if (best && tie && bestN >= 2) return { slug: null, how: 'tie' };

	/* (3) phrase list: highest total weight wins */
	const score = new Map();
	const padded = ' ' + joined + ' ';
	for (const [phrase, slug] of SYNONYMS) {
		if (!bySlug.has(slug)) continue;
		const pt = tokens(phrase);
		const needle = ' ' + pt.join(' ') + ' ';
		if (padded.indexOf(needle) >= 0) score.set(slug, (score.get(slug) || 0) + Math.max(1, content(pt).length));
	}
	if (score.size) {
		const ranked = [...score.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
		if (ranked.length === 1 || ranked[0][1] > ranked[1][1]) return { slug: ranked[0][0], how: 'phrase' };
		return { slug: null, how: 'tie' };
	}
	return { slug: null, how: 'none' };
}
