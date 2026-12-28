// SPDX-License-Identifier: Apache-2.0

'use strict';
'require baseclass';

const CHAIN_TAG_PREFIX = 'chain~';
const OTHER_REGION = '其他';

const GQL = {
	HOME: 'query{group(name:"home"){id policy nodes{id name protocol tag link address} subscriptions{subscription{id tag} matchedCount}}}',
	SUBSCRIPTIONS: 'query{subscriptions{id tag nodes(first:1000){edges{id name protocol link address}}}}',
	NODES: 'query{nodes(first:1000){edges{id name protocol tag link address}}}',
	NODE_LATENCIES: 'query($ids:[ID!]){nodeLatencies(ids:$ids){id latencyMs alive testedAt message}}',
	IMPORT_NODES: 'mutation($args:[ImportArgument!]!){importNodes(rollbackError:false,args:$args){link error node{id name protocol tag link address}}}',
	TEST_LATENCIES: 'mutation($ids:[ID!]){testNodeLatencies(ids:$ids){id latencyMs alive testedAt message}}',
	GROUP_ADD_NODES: 'mutation($id:ID!,$nodeIDs:[ID!]!){groupAddNodes(id:$id,nodeIDs:$nodeIDs)}',
	GROUP_DEL_NODES: 'mutation($id:ID!,$nodeIDs:[ID!]!){groupDelNodes(id:$id,nodeIDs:$nodeIDs)}',
	REMOVE_NODES: 'mutation($ids:[ID!]!){removeNodes(ids:$ids)}',
	RUN: 'mutation{run(dry:false)}'
};

// Generic geography normalization rules. Order matters: US precedes Canada so
// names like "US-CA" or "US-CA-SJC" resolve to US rather than Canada.
// Short ASCII codes use non-letter boundaries so "US01", "US_2", "[US]" match
// while words like "Plus", "Russia", "Status", "Focus" never false-match.
const REGION_RULES = [
	[ '美国', /美国|美西|美东|洛杉矶|圣何塞|硅谷|西雅图|纽约|芝加哥|达拉斯|迈阿密|凤凰城|波特兰|俄勒冈|弗吉尼亚|阿什本|旧金山|🇺🇸|United\s+States|Los\s+Angeles|San\s+Jose|Silicon\s+Valley|Seattle|New\s+York|Chicago|Dallas|Miami|Phoenix|Portland|Oregon|Virginia|Ashburn|San\s+Francisco|(?:^|[^A-Za-z])(?:USA|US|LAX|LA|SJC|SEA|NYC|JFK|EWR|ORD|DFW|MIA|PHX|IAD|SFO)(?=$|[^A-Za-z])/i ],
	[ '日本', /日本|东京|大阪|埼玉|🇯🇵|Japan|Tokyo|Osaka|(?:^|[^A-Za-z])(?:JP|JPN|NRT|HND|TYO|KIX|OSA)(?=$|[^A-Za-z])/i ],
	[ '新加坡', /新加坡|狮城|🇸🇬|Singapore|(?:^|[^A-Za-z])(?:SG|SGP|SIN)(?=$|[^A-Za-z])/i ],
	[ '香港', /香港|🇭🇰|Hong\s*Kong|(?:^|[^A-Za-z])(?:HK|HKG)(?=$|[^A-Za-z])/i ],
	[ '台湾', /台湾|臺灣|台北|新北|高雄|彰化|🇹🇼|Taiwan|Taipei|(?:^|[^A-Za-z])(?:TW|TWN|TPE|KHH)(?=$|[^A-Za-z])/i ],
	[ '韩国', /韩国|首尔|春川|🇰🇷|Korea|Seoul|(?:^|[^A-Za-z])(?:KR|KOR|ICN|SEL)(?=$|[^A-Za-z])/i ],
	[ '英国', /英国|伦敦|🇬🇧|United\s+Kingdom|Britain|London|(?:^|[^A-Za-z])(?:UK|GB|GBR|LHR|LON)(?=$|[^A-Za-z])/i ],
	[ '德国', /德国|法兰克福|🇩🇪|Germany|Frankfurt|(?:^|[^A-Za-z])(?:DE|DEU|FRA)(?=$|[^A-Za-z])/i ],
	[ '荷兰', /荷兰|阿姆斯特丹|🇳🇱|Netherlands|Amsterdam|(?:^|[^A-Za-z])(?:NL|NLD|AMS)(?=$|[^A-Za-z])/i ],
	[ '法国', /法国|巴黎|🇫🇷|France|Paris|(?:^|[^A-Za-z])(?:FR|FRA|CDG|PAR)(?=$|[^A-Za-z])/i ],
	[ '加拿大', /加拿大|多伦多|温哥华|蒙特利尔|🇨🇦|Canada|Toronto|Vancouver|Montreal|(?:^|[^A-Za-z])(?:CA|CAN|YYZ|YVR|YUL)(?=$|[^A-Za-z])/i ],
	[ '澳大利亚', /澳大利亚|澳洲|悉尼|墨尔本|🇦🇺|Australia|Sydney|Melbourne|(?:^|[^A-Za-z])(?:AU|AUS|SYD|MEL)(?=$|[^A-Za-z])/i ]
];

const PSEUDO_NODE_RE = /套餐到期|距离下次重置|剩余流量|官网|到期时间|重置时间/;
const DISALLOWED_JUMP_PROTOCOLS = { direct: true, block: true };

function detectRegion(text) {
	const value = String(text || '');
	for (let i = 0; i < REGION_RULES.length; i++) {
		if (REGION_RULES[i][1].test(value))
			return REGION_RULES[i][0];
	}
	return OTHER_REGION;
}

function stripFragment(link) {
	const text = String(link || '');
	const index = text.indexOf('#');
	return index >= 0 ? text.slice(0, index) : text;
}

function extractFragment(link) {
	const text = String(link || '');
	const index = text.indexOf('#');
	if (index < 0)
		return '';
	const raw = text.slice(index + 1).trim();
	if (!raw)
		return '';
	try {
		return decodeURIComponent(raw);
	} catch (e) {
		return raw;
	}
}

function sanitizeLabel(label) {
	return String(label || '')
		.replace(/->/g, ' ')
		.replace(/[#:'\x00-\x1f\x7f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 40);
}

function parseAuthorityHostPort(afterScheme) {
	const withoutPath = String(afterScheme || '').split(/[/?#]/)[0];
	const atIndex = withoutPath.lastIndexOf('@');
	const hostPort = atIndex >= 0 ? withoutPath.slice(atIndex + 1) : withoutPath;
	if (!hostPort)
		return null;
	let host = '';
	let portStr = '';
	if (hostPort[0] === '[') {
		const close = hostPort.indexOf(']:');
		if (close < 0)
			return null;
		host = hostPort.slice(1, close);
		portStr = hostPort.slice(close + 2);
	} else {
		const colon = hostPort.lastIndexOf(':');
		if (colon <= 0)
			return null;
		host = hostPort.slice(0, colon);
		portStr = hostPort.slice(colon + 1);
	}
	if (!host || !/^\d+$/.test(portStr))
		return null;
	const port = Number(portStr);
	if (port < 1 || port > 65535)
		return null;
	return { host: host, port: port };
}

function validateLandingLink(raw) {
	const value = String(raw || '').trim();
	if (!value)
		return { ok: false, error: '请输入固定 SOCKS5 落地链接。' };
	if (/\s/.test(value))
		return { ok: false, error: '落地链接不能包含空白字符。' };
	if (value.indexOf('->') >= 0)
		return { ok: false, error: '落地链接不能已经包含 -> 链式跳板。' };
	const schemeMatch = value.match(/^(socks5|socks):\/\/(.+)$/i);
	if (!schemeMatch)
		return { ok: false, error: '落地链接必须以 socks5:// 或 socks:// 开头。' };
	const hp = parseAuthorityHostPort(schemeMatch[2]);
	if (!hp)
		return { ok: false, error: '落地链接缺少有效的主机或端口（如 socks5://user:pass@host:1080）。' };
	return {
		ok: true,
		error: '',
		normalized: value,
		base: stripFragment(value),
		fragment: extractFragment(value),
		host: hp.host,
		port: hp.port
	};
}

function resolveLandingLabel(landingLink, customLabel) {
	const parsed = validateLandingLink(landingLink);
	return sanitizeLabel(customLabel)
		|| sanitizeLabel(parsed.ok ? parsed.fragment : extractFragment(landingLink))
		|| sanitizeLabel(parsed.ok ? parsed.host : '')
		|| 'landing';
}

function buildChainLink(landingLink, customLabel, jumpLink) {
	const parsed = validateLandingLink(landingLink);
	if (!parsed.ok)
		throw new Error(parsed.error);
	const jump = String(jumpLink || '').trim();
	if (!jump)
		throw new Error('跳板链接为空。');
	const label = resolveLandingLabel(landingLink, customLabel);
	return parsed.base + '#' + encodeURIComponent(label) + '->' + jump;
}

function makeChainTag(label, stamp, index) {
	const safe = encodeURIComponent(sanitizeLabel(label) || 'default').replace(/[:']/g, '');
	const safeStamp = String(stamp || '0').replace(/[^A-Za-z0-9_-]/g, '');
	return CHAIN_TAG_PREFIX + (safe || 'default') + '~' + (safeStamp || '0') + '~' + String(index || 1);
}

function landingBase(link) {
	const text = String(link || '');
	const idx = text.indexOf('->');
	const first = idx >= 0 ? text.slice(0, idx) : text;
	return stripFragment(first).trim();
}

function extractJumpLink(chainLink) {
	const text = String(chainLink || '');
	const idx = text.indexOf('->');
	return idx >= 0 ? text.slice(idx + 2).trim() : '';
}

function isChainNode(node) {
	if (!node)
		return false;
	return String(node.tag || '').indexOf(CHAIN_TAG_PREFIX) === 0
		|| String(node.link || '').indexOf('->') >= 0;
}

function extractLandingFromChain(node) {
	if (!node)
		return { base: '', label: '' };
	const text = String(node.link || '');
	const idx = text.indexOf('->');
	const first = (idx >= 0 ? text.slice(0, idx) : text).trim();
	const base = stripFragment(first);
	let label = sanitizeLabel(extractFragment(first));
	if (!label && String(node.tag || '').indexOf(CHAIN_TAG_PREFIX) === 0) {
		const parts = String(node.tag).split('~');
		try {
			const decoded = decodeURIComponent(parts[1] || '');
			if (decoded && decoded !== 'all' && decoded !== 'default')
				label = sanitizeLabel(decoded);
		} catch (e) {}
	}
	return { base: base, label: label };
}

function isPseudoNodeName(name) {
	return PSEUDO_NODE_RE.test(String(name || ''));
}

function collectJumpNodes(subscriptions) {
	const seen = {};
	const out = [];
	(subscriptions || []).forEach(function(sub) {
		if (!sub)
			return;
		const subId = String(sub.id || '');
		const subTag = String(sub.tag || '').trim() || ('订阅 ' + subId);
		const edges = (sub.nodes && sub.nodes.edges) || [];
		edges.forEach(function(n) {
			if (!n || !n.id || !n.link || seen[n.id])
				return;
			const proto = String(n.protocol || '').toLowerCase();
			if (DISALLOWED_JUMP_PROTOCOLS[proto])
				return;
			if (isPseudoNodeName(n.name))
				return;
			seen[n.id] = true;
			out.push({
				id: n.id,
				name: String(n.name || ''),
				protocol: proto || 'unknown',
				link: String(n.link),
				address: String(n.address || ''),
				subscriptionId: subId,
				subscriptionTag: subTag,
				region: detectRegion(n.name)
			});
		});
	});
	return out;
}

function regionFacetCounts(jumps) {
	const counts = {};
	(jumps || []).forEach(function(j) {
		const key = j.region || OTHER_REGION;
		counts[key] = (counts[key] || 0) + 1;
	});
	const facets = [ { key: '', label: '全部', count: (jumps || []).length } ];
	REGION_RULES.forEach(function(rule) {
		const key = rule[0];
		if (counts[key])
			facets.push({ key: key, label: key, count: counts[key] });
	});
	if (counts[OTHER_REGION])
		facets.push({ key: OTHER_REGION, label: OTHER_REGION, count: counts[OTHER_REGION] });
	return facets;
}

function subscriptionFacetCounts(jumps) {
	const order = [];
	const map = {};
	(jumps || []).forEach(function(j) {
		const key = j.subscriptionId || '';
		if (!map[key]) {
			map[key] = { key: key, label: j.subscriptionTag || key, count: 0 };
			order.push(key);
		}
		map[key].count++;
	});
	const facets = [ { key: '', label: '全部订阅', count: (jumps || []).length } ];
	order.forEach(function(k) { facets.push(map[k]); });
	return facets;
}

function protocolFacetCounts(jumps) {
	const counts = {};
	(jumps || []).forEach(function(j) {
		const p = String(j.protocol || 'unknown').toLowerCase();
		counts[p] = (counts[p] || 0) + 1;
	});
	const facets = [ { key: '', label: '全部协议', count: (jumps || []).length } ];
	Object.keys(counts).sort(function(a, b) {
		if (counts[b] !== counts[a])
			return counts[b] - counts[a];
		return a.localeCompare(b);
	}).forEach(function(p) {
		facets.push({ key: p, label: p, count: counts[p] });
	});
	return facets;
}

function filterJumps(jumps, opts) {
	const o = opts || {};
	const region = String(o.region || '');
	const subscriptionId = String(o.subscriptionId || '');
	const protocol = String(o.protocol || '').toLowerCase();
	const tokens = String(o.keyword || '').trim().split(/\s+/).filter(Boolean);

	return (jumps || []).filter(function(j) {
		if (region && j.region !== region)
			return false;
		if (subscriptionId && j.subscriptionId !== subscriptionId)
			return false;
		if (protocol && String(j.protocol || '').toLowerCase() !== protocol)
			return false;
		if (tokens.length) {
			const hay = (String(j.name || '') + ' ' + String(j.subscriptionTag || '') + ' ' + String(j.protocol || '') + ' ' + String(j.region || '')).toLowerCase();
			for (let i = 0; i < tokens.length; i++) {
				const tok = tokens[i];
				const canon = detectRegion(tok);
				const hitRegion = canon !== OTHER_REGION && j.region === canon;
				const hitText = hay.indexOf(tok.toLowerCase()) >= 0;
				if (!hitRegion && !hitText)
					return false;
			}
		}
		return true;
	});
}

function buildJumpLookup(jumps) {
	const byExact = {};
	const byBase = {};
	(jumps || []).forEach(function(j) {
		if (!j || !j.link)
			return;
		byExact[j.link] = j;
		const base = stripFragment(j.link);
		if (!byBase[base])
			byBase[base] = j;
	});
	return { byExact: byExact, byBase: byBase };
}

function findMatchedJump(chainLink, jumpLookup) {
	if (!jumpLookup)
		return null;
	const jlink = extractJumpLink(chainLink);
	if (!jlink)
		return null;
	return jumpLookup.byExact[jlink] || jumpLookup.byBase[stripFragment(jlink)] || null;
}

function classifyDelta(deltaMs) {
	if (deltaMs == null || !isFinite(deltaMs))
		return 'none';
	if (deltaMs <= 120)
		return 'good';
	if (deltaMs <= 260)
		return 'mid';
	return 'slow';
}

function computeRoutingRows(chainNodes, jumpLookup, tests, homeNodeIds) {
	const testMap = tests || {};
	const homeSet = {};
	(homeNodeIds || []).forEach(function(id) { homeSet[id] = true; });

	const rows = (chainNodes || []).map(function(node) {
		const jump = findMatchedJump(node.link, jumpLookup);
		const chainTest = testMap[node.id] || null;
		const jumpTest = jump ? (testMap[jump.id] || null) : null;
		const chainAlive = !!(chainTest && chainTest.alive && typeof chainTest.latencyMs === 'number');
		const jumpAlive = !!(jumpTest && jumpTest.alive && typeof jumpTest.latencyMs === 'number');
		const deltaMs = (chainAlive && jumpAlive) ? (chainTest.latencyMs - jumpTest.latencyMs) : null;
		return {
			node: node,
			jump: jump,
			landing: extractLandingFromChain(node),
			inHome: !!homeSet[node.id],
			chainTest: chainTest,
			jumpTest: jumpTest,
			chainLatencyMs: chainAlive ? chainTest.latencyMs : null,
			jumpLatencyMs: jumpAlive ? jumpTest.latencyMs : null,
			deltaMs: deltaMs,
			deltaTier: classifyDelta(deltaMs)
		};
	});

	function rank(r) {
		if (r.chainTest && r.chainTest.alive)
			return 0;
		if (!r.chainTest)
			return 1;
		return 2;
	}

	rows.sort(function(a, b) {
		const ra = rank(a);
		const rb = rank(b);
		if (ra !== rb)
			return ra - rb;
		if (ra === 0) {
			if (a.chainLatencyMs !== b.chainLatencyMs)
				return a.chainLatencyMs - b.chainLatencyMs;
			const da = a.deltaMs == null ? 1e9 : a.deltaMs;
			const db = b.deltaMs == null ? 1e9 : b.deltaMs;
			if (da !== db)
				return da - db;
		}
		return String(a.node.name || '').localeCompare(String(b.node.name || ''));
	});

	return rows;
}

function canRemoveFromHome(homeGroup, removeIds) {
	if (!homeGroup)
		return { ok: true, remaining: 0, homeRemoveIds: [] };
	const removeSet = {};
	(removeIds || []).forEach(function(id) { removeSet[id] = true; });
	const nodes = homeGroup.nodes || [];
	const homeRemoveIds = nodes.filter(function(n) { return !!removeSet[n.id]; }).map(function(n) { return n.id; });
	const remainingManual = nodes.length - homeRemoveIds.length;
	let subMatched = 0;
	(homeGroup.subscriptions || []).forEach(function(s) {
		subMatched += Number(s && s.matchedCount) || 0;
	});
	const remaining = remainingManual + subMatched;
	return {
		ok: !homeRemoveIds.length || remaining > 0,
		remaining: remaining,
		homeRemoveIds: homeRemoveIds
	};
}

function assertBalancedGraphQL(query) {
	const text = String(query || '');
	const stack = [];
	const pairs = { '{': '}', '(': ')', '[': ']' };
	const closing = { '}': '{', ')': '(', ']': '[' };
	let inString = false;
	let inComment = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (inComment) {
			if (ch === '\n')
				inComment = false;
			continue;
		}
		if (inString) {
			if (ch === '\\') {
				i++;
				continue;
			}
			if (ch === '"')
				inString = false;
			continue;
		}
		if (ch === '#') {
			inComment = true;
		} else if (ch === '"') {
			inString = true;
		} else if (pairs[ch]) {
			stack.push(ch);
		} else if (closing[ch]) {
			if (!stack.length || stack[stack.length - 1] !== closing[ch])
				return { ok: false, error: 'unexpected "' + ch + '" at offset ' + i };
			stack.pop();
		}
	}
	if (inString)
		return { ok: false, error: 'unterminated string literal' };
	if (stack.length)
		return { ok: false, error: 'unclosed "' + stack[stack.length - 1] + '"' };
	if (text.indexOf('{') < 0)
		return { ok: false, error: 'missing selection set' };
	return { ok: true, error: '' };
}

const api = {
	CHAIN_TAG_PREFIX: CHAIN_TAG_PREFIX,
	OTHER_REGION: OTHER_REGION,
	GQL: GQL,
	REGION_RULES: REGION_RULES,
	detectRegion: detectRegion,
	stripFragment: stripFragment,
	extractFragment: extractFragment,
	sanitizeLabel: sanitizeLabel,
	validateLandingLink: validateLandingLink,
	resolveLandingLabel: resolveLandingLabel,
	buildChainLink: buildChainLink,
	makeChainTag: makeChainTag,
	landingBase: landingBase,
	extractJumpLink: extractJumpLink,
	isChainNode: isChainNode,
	extractLandingFromChain: extractLandingFromChain,
	isPseudoNodeName: isPseudoNodeName,
	collectJumpNodes: collectJumpNodes,
	regionFacetCounts: regionFacetCounts,
	subscriptionFacetCounts: subscriptionFacetCounts,
	protocolFacetCounts: protocolFacetCounts,
	filterJumps: filterJumps,
	buildJumpLookup: buildJumpLookup,
	findMatchedJump: findMatchedJump,
	classifyDelta: classifyDelta,
	computeRoutingRows: computeRoutingRows,
	canRemoveFromHome: canRemoveFromHome,
	assertBalancedGraphQL: assertBalancedGraphQL
};

if (typeof module !== 'undefined' && module.exports)
	module.exports = api;

if (typeof baseclass !== 'undefined')
	return baseclass.extend(api);

return api;
