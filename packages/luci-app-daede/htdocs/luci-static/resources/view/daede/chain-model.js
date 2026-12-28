// SPDX-License-Identifier: Apache-2.0

'use strict';
'require baseclass';

const CHAIN_TAG_PREFIX = 'chain~';
const OTHER_REGION = '其他';

const GQL = {
	GROUPS: 'query{groups{id name policy nodes{id name protocol tag link address} subscriptions{subscription{id tag} nameFilterRegex matchedCount}}}',
	SUBSCRIPTIONS: 'query{subscriptions{id tag nodes(first:1000){edges{id name protocol link address}}}}',
	NODES: 'query{nodes(first:1000){edges{id name protocol tag link address}}}',
	NODE_LATENCIES: 'query($ids:[ID!],$cachedOnly:Boolean){nodeLatencies(ids:$ids,cachedOnly:$cachedOnly){id latencyMs alive testedAt message exitIp exitLoc exitColo warm}}',
	NODE_LATENCIES_LEGACY: 'query($ids:[ID!]){nodeLatencies(ids:$ids){id latencyMs alive testedAt message}}',
	IMPORT_NODES: 'mutation($args:[ImportArgument!]!){importNodes(rollbackError:false,args:$args){link error node{id name protocol tag link address}}}',
	TEST_LATENCIES: 'mutation($ids:[ID!]){testNodeLatencies(ids:$ids){id latencyMs alive testedAt message exitIp exitLoc exitColo warm}}',
	TEST_LATENCIES_LEGACY: 'mutation($ids:[ID!]){testNodeLatencies(ids:$ids){id latencyMs alive testedAt message}}',
	GROUP_ADD_NODES: 'mutation($id:ID!,$nodeIDs:[ID!]!){groupAddNodes(id:$id,nodeIDs:$nodeIDs)}',
	GROUP_DEL_NODES: 'mutation($id:ID!,$nodeIDs:[ID!]!){groupDelNodes(id:$id,nodeIDs:$nodeIDs)}',
	GROUP_ADD_SUBSCRIPTIONS: 'mutation($id:ID!,$subscriptionIDs:[ID!]!,$nameFilterRegex:String){groupAddSubscriptions(id:$id,subscriptionIDs:$subscriptionIDs,nameFilterRegex:$nameFilterRegex)}',
	GROUP_DEL_SUBSCRIPTIONS: 'mutation($id:ID!,$subscriptionIDs:[ID!]!){groupDelSubscriptions(id:$id,subscriptionIDs:$subscriptionIDs)}',
	REMOVE_NODES: 'mutation($ids:[ID!]!){removeNodes(ids:$ids)}',
	RUN: 'mutation{run(dry:false)}'
};

// Generic geography normalization rules (fallback when a node has not been
// exit-probed yet). Order matters: US precedes Canada so names like "US-CA"
// resolve to US rather than Canada. Short ASCII codes use non-letter
// boundaries so words like "Plus", "Russia", "Status" never false-match.
const REGION_RULES = [
	[ '美国', /美国|美西|美东|洛杉矶|圣何塞|硅谷|西雅图|纽约|芝加哥|达拉斯|迈阿密|凤凰城|波特兰|俄勒冈|弗吉尼亚|阿什本|旧金山|🇺🇸|United\s+States|Los\s+Angeles|San\s+Jose|Silicon\s+Valley|Seattle|New\s+York|Chicago|Dallas|Miami|Phoenix|Portland|Oregon|Virginia|Ashburn|San\s+Francisco|(?:^|[^A-Za-z])(?:USA|US|LAX|LA|SJC|SEA|NYC|JFK|EWR|ORD|DFW|MIA|PHX|IAD|SFO|PDX)(?=$|[^A-Za-z])/i ],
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

const COUNTRY_CODE_TO_REGION = {
	US: '美国',
	JP: '日本',
	SG: '新加坡',
	HK: '香港',
	TW: '台湾',
	KR: '韩国',
	GB: '英国',
	UK: '英国',
	DE: '德国',
	NL: '荷兰',
	FR: '法国',
	CA: '加拿大',
	AU: '澳大利亚',
	IN: '印度',
	RU: '俄罗斯',
	TR: '土耳其',
	MY: '马来西亚',
	TH: '泰国',
	VN: '越南',
	PH: '菲律宾',
	ID: '印度尼西亚',
	CH: '瑞士',
	SE: '瑞典',
	IT: '意大利',
	ES: '西班牙',
	PL: '波兰',
	BR: '巴西',
	AR: '阿根廷',
	AE: '阿联酋',
	ZA: '南非',
	CN: '中国'
};

const CONTINENT_BY_LOC = {
	CN: 'ASIA', HK: 'ASIA', TW: 'ASIA', MO: 'ASIA', JP: 'ASIA', KR: 'ASIA',
	SG: 'ASIA', MY: 'ASIA', TH: 'ASIA', VN: 'ASIA', PH: 'ASIA', ID: 'ASIA', IN: 'ASIA',
	US: 'NA', CA: 'NA', MX: 'NA',
	GB: 'EU', UK: 'EU', NL: 'EU', DE: 'EU', FR: 'EU', CH: 'EU', SE: 'EU',
	IT: 'EU', ES: 'EU', PL: 'EU', FI: 'EU', IE: 'EU', NO: 'EU', DK: 'EU',
	AT: 'EU', BE: 'EU', CZ: 'EU', PT: 'EU', RU: 'EU', TR: 'EU', UA: 'EU',
	AU: 'OCE', NZ: 'OCE',
	BR: 'SA', AR: 'SA', CL: 'SA', CO: 'SA',
	AE: 'ME', IL: 'ME', SA: 'ME', QA: 'ME'
};

const CANONICAL_REGION_ORDER = REGION_RULES.map(function(r) { return r[0]; });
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

function regionFromLoc(loc) {
	const code = String(loc || '').trim().toUpperCase();
	if (!/^[A-Z]{2}$/.test(code) || code === 'XX')
		return '';
	return COUNTRY_CODE_TO_REGION[code] || code;
}

function continentOfLoc(loc) {
	const code = String(loc || '').trim().toUpperCase();
	return CONTINENT_BY_LOC[code] || '';
}

// Physical backtrack check for an East-Asia origin routing via jump -> landing:
// going West to Europe to reach North America/Asia/Oceania (or crossing the
// Pacific to North America to reach Europe) always adds a huge geometric detour,
// whereas Japan/East-Asia -> North America lies on the Pacific great-circle arc.
function isCrossContinentBacktrack(jumpLoc, landingLoc) {
	const jc = continentOfLoc(jumpLoc);
	const lc = continentOfLoc(landingLoc);
	if (!jc || !lc || jc === lc)
		return false;
	if (jc === 'EU' && (lc === 'NA' || lc === 'ASIA' || lc === 'OCE'))
		return true;
	if (jc === 'SA' && (lc === 'ASIA' || lc === 'OCE' || lc === 'EU'))
		return true;
	if (jc === 'OCE' && (lc === 'EU' || lc === 'NA'))
		return true;
	if (jc === 'NA' && lc === 'EU')
		return true;
	return false;
}

function exitCacheKey(node) {
	if (!node)
		return '';
	const proto = String(node.protocol || '').toLowerCase();
	const addr = String(node.address || '').trim();
	const name = String(node.name || '').trim();
	if (!addr && !name)
		return '';
	return proto + '|' + addr + '|' + name;
}

function resolveJumpRegion(jump, probe, cachedExit) {
	const liveLoc = probe && probe.exitLoc ? String(probe.exitLoc).trim().toUpperCase() : '';
	const liveRegion = regionFromLoc(liveLoc);
	if (liveRegion) {
		return {
			region: liveRegion,
			source: 'probed',
			exitLoc: liveLoc,
			exitColo: probe.exitColo ? String(probe.exitColo).trim().toUpperCase() : '',
			exitIp: probe.exitIp ? String(probe.exitIp).trim() : ''
		};
	}

	const cachedLoc = cachedExit && cachedExit.exitLoc ? String(cachedExit.exitLoc).trim().toUpperCase() : '';
	const cachedRegion = regionFromLoc(cachedLoc);
	if (cachedRegion) {
		return {
			region: cachedRegion,
			source: 'cached',
			exitLoc: cachedLoc,
			exitColo: cachedExit.exitColo ? String(cachedExit.exitColo).trim().toUpperCase() : '',
			exitIp: cachedExit.exitIp ? String(cachedExit.exitIp).trim() : ''
		};
	}

	const byName = detectRegion(jump ? jump.name : '');
	return {
		region: byName,
		source: byName !== OTHER_REGION ? 'name' : 'unknown',
		exitLoc: '',
		exitColo: '',
		exitIp: ''
	};
}

function summarizeProbeError(message) {
	const raw = String(message || '').trim();
	if (!raw)
		return '超时';
	const lower = raw.toLowerCase();
	if (lower.indexOf('timeout') >= 0 || lower.indexOf('deadline exceeded') >= 0)
		return '超时';
	if (lower.indexOf('connection refused') >= 0)
		return '拒绝连接';
	if (lower.indexOf('connection reset') >= 0 || lower.indexOf('broken pipe') >= 0)
		return '连接重置';
	if (lower.indexOf('eof') >= 0)
		return '对端断开';
	if (lower.indexOf('no such host') >= 0 || lower.indexOf('dns') >= 0)
		return 'DNS 失败';
	if (lower.indexOf('x509') >= 0 || lower.indexOf('certificate') >= 0 || lower.indexOf('tls') >= 0 || lower.indexOf('handshake') >= 0)
		return 'TLS/握手失败';
	if (lower.indexOf('socks') >= 0 && (lower.indexOf('auth') >= 0 || lower.indexOf('username') >= 0 || lower.indexOf('password') >= 0))
		return 'SOCKS5 认证失败';
	if (lower.indexOf('no route to host') >= 0 || lower.indexOf('network is unreachable') >= 0)
		return '网络不可达';
	const statusMatch = raw.match(/bad status code:\s*(\d+)/i);
	if (statusMatch)
		return 'HTTP ' + statusMatch[1];
	const stripped = raw.replace(/^(?:Head|Get)\s+"[^"]+":\s*/i, '');
	const parts = stripped.split(/:\s*/).filter(Boolean);
	const tail = parts.length ? parts[parts.length - 1] : stripped;
	return tail.length > 28 ? (tail.slice(0, 27) + '…') : tail;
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
		return { base: '', label: '', host: '' };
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
	const parsed = validateLandingLink(base);
	return {
		base: base,
		label: label,
		host: parsed.ok ? (parsed.host + ':' + parsed.port) : ''
	};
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
				region: detectRegion(n.name),
				cacheKey: exitCacheKey(n)
			});
		});
	});
	return out;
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

function classifyT1(latencyMs, warm) {
	if (latencyMs == null || !isFinite(latencyMs))
		return 'none';
	if (!warm)
		return 'cold';
	if (latencyMs <= 190)
		return 'good';
	if (latencyMs <= 280)
		return 'mid';
	return 'slow';
}

function evaluatePhysicalRoute(row, baseline) {
	if (!row || !row.chainNode || !row.chainAlive) {
		return {
			routeTier: 'none',
			detourMs: null,
			routeLabel: '—',
			routeReason: ''
		};
	}
	if (!row.chainWarm) {
		return {
			routeTier: 'cold',
			detourMs: null,
			routeLabel: '含握手',
			routeReason: '对端未复用 keep-alive，当前延迟包含 TCP/TLS/SOCKS5 握手耗时，无法直接判别物理绕路'
		};
	}

	const landingLoc = row.chainExitLoc || (baseline && baseline.landingLoc) || '';
	const landingRegion = regionFromLoc(landingLoc) || '落地';
	const backtrack = isCrossContinentBacktrack(row.exitLoc, landingLoc);
	const hopDesc = row.hop2Ms != null
		? ('跳板 ' + row.jumpLatencyMs + ' ms + 跳→落 ' + (row.hop2Ms <= 0 ? '~0' : row.hop2Ms) + ' ms = 端到端 ' + row.chainLatencyMs + ' ms')
		: ('端到端 1-RTT ' + row.chainLatencyMs + ' ms');

	if (baseline && baseline.warmChainCount >= 2 && baseline.bestTotalMs != null) {
		const detourMs = Math.max(0, row.chainLatencyMs - baseline.bestTotalMs);
		const straightCap = Math.max(35, Math.round(baseline.bestTotalMs * 0.15));
		const mildCap = Math.max(95, Math.round(baseline.bestTotalMs * 0.40));

		let cause = '比当前最短路（' + baseline.bestTotalMs + ' ms）多 +' + detourMs + ' ms';
		if (backtrack) {
			cause = '经 ' + row.region + '→' + landingRegion + ' 跨洲折返，' + cause;
		} else if (row.hop2Ms != null && baseline.bestHop2Ms != null && (row.hop2Ms - baseline.bestHop2Ms) >= Math.max(30, detourMs * 0.55)) {
			cause = '第二跳偏远（跳→落 ' + row.hop2Ms + ' ms），' + cause;
		} else if (row.jumpWarm && baseline.bestT1Ms != null && (row.jumpLatencyMs - baseline.bestT1Ms) >= Math.max(30, detourMs * 0.55)) {
			cause = '第一跳偏慢（跳板 ' + row.jumpLatencyMs + ' ms），' + cause;
		}

		if (backtrack && row.chainLatencyMs >= 290) {
			return {
				routeTier: 'detour',
				detourMs: detourMs,
				routeLabel: detourMs > 0 ? ('跨洲绕路 +' + detourMs + 'ms') : '跨洲绕路',
				routeReason: hopDesc + '；' + cause
			};
		}
		if (detourMs <= straightCap) {
			return {
				routeTier: 'straight',
				detourMs: detourMs,
				routeLabel: detourMs === 0 ? '直顺 · 最短' : '直顺',
				routeReason: hopDesc + '（距当前最短路 +' + detourMs + ' ms，处于物理大圆直顺区间）'
			};
		}
		if (detourMs <= mildCap) {
			return {
				routeTier: 'mild',
				detourMs: detourMs,
				routeLabel: '轻绕 +' + detourMs + 'ms',
				routeReason: hopDesc + '；' + cause
			};
		}
		return {
			routeTier: 'detour',
			detourMs: detourMs,
			routeLabel: '绕路 +' + detourMs + 'ms',
			routeReason: hopDesc + '；' + cause
		};
	}

	// Single warm chain fallback (no sibling chain baseline yet)
	if (backtrack && row.chainLatencyMs >= 290) {
		return {
			routeTier: 'detour',
			detourMs: null,
			routeLabel: '跨洲绕路',
			routeReason: hopDesc + '；经 ' + row.region + '→' + landingRegion + ' 跨洲折返，建议改选顺路地区跳板'
		};
	}
	if (row.hop2Ms != null && row.hop2Ms <= 60 && row.chainLatencyMs <= 240) {
		return {
			routeTier: 'straight',
			detourMs: 0,
			routeLabel: '直顺',
			routeReason: hopDesc + '（跳板紧邻落地，物理路径直顺）'
		};
	}
	return {
		routeTier: 'single',
		detourMs: null,
		routeLabel: '单链待比对',
		routeReason: hopDesc + '；再测 1~2 条不同地区跳板即可建立同落地最短路基准'
	};
}

function groupSortRank(name) {
	const n = String(name || '').toLowerCase();
	if (n === 'us')
		return 0;
	if (n === 'nonus')
		return 1;
	if (n === 'proxy')
		return 3;
	return 2;
}

function orderTargetGroups(groups) {
	return (groups || []).filter(function(g) { return g && g.name; }).slice().sort(function(a, b) {
		const ra = groupSortRank(a.name);
		const rb = groupSortRank(b.name);
		if (ra !== rb)
			return ra - rb;
		return String(a.name).localeCompare(String(b.name));
	});
}

function pickTargetGroup(groups, preferredName) {
	const ordered = orderTargetGroups(groups);
	if (!ordered.length)
		return null;
	if (preferredName) {
		const hit = ordered.find(function(g) { return g.name === preferredName; });
		if (hit)
			return hit;
	}
	return ordered[0];
}

function buildWorkbenchRows(opts) {
	const o = opts || {};
	const jumps = o.jumps || [];
	const chainNodes = o.chainNodes || [];
	const testMap = o.tests || {};
	const cachedExits = o.cachedExits || {};
	const targetSet = {};
	(o.targetNodeIds || []).forEach(function(id) { targetSet[id] = true; });
	const otherGroupMap = o.otherGroupNamesByNodeId || {};
	const jumpLookup = o.jumpLookup || buildJumpLookup(jumps);

	let targetLanding = String(o.currentLandingBase || '').trim();
	if (!targetLanding && chainNodes.length) {
		const distinctBases = {};
		const baseList = [];
		chainNodes.forEach(function(c) {
			const b = extractLandingFromChain(c).base;
			if (b && !distinctBases[b]) {
				distinctBases[b] = true;
				baseList.push(b);
			}
		});
		if (baseList.length === 1) {
			const soleBase = baseList[0];
			const ownedOnlyElsewhere = chainNodes.some(function(c) {
				return extractLandingFromChain(c).base === soleBase && !targetSet[c.id] && (otherGroupMap[c.id] || []).length > 0;
			}) && !chainNodes.some(function(c) {
				return extractLandingFromChain(c).base === soleBase && !!targetSet[c.id];
			});
			if (!ownedOnlyElsewhere)
				targetLanding = soleBase;
		}
	}

	const currentChains = [];
	const otherByBase = {};
	const otherOrder = [];

	chainNodes.forEach(function(c) {
		const info = extractLandingFromChain(c);
		if (targetLanding && info.base === targetLanding) {
			currentChains.push(c);
			return;
		}
		if (!otherByBase[info.base]) {
			otherByBase[info.base] = {
				base: info.base,
				label: info.label,
				host: info.host,
				count: 0,
				targetCount: 0,
				otherGroups: [],
				nodeIds: []
			};
			otherOrder.push(info.base);
		}
		otherByBase[info.base].count++;
		if (targetSet[c.id])
			otherByBase[info.base].targetCount++;
		(otherGroupMap[c.id] || []).forEach(function(gn) {
			if (otherByBase[info.base].otherGroups.indexOf(gn) < 0)
				otherByBase[info.base].otherGroups.push(gn);
		});
		otherByBase[info.base].nodeIds.push(c.id);
	});

	const otherLandingGroups = otherOrder.map(function(b) { return otherByBase[b]; });

	// Map matched jumps -> primary chainNode (prefer one in target group); preserve
	// any extra duplicate chains for the same jump so none are silently hidden.
	const chainByJumpId = {};
	const extraChains = [];
	const orphanChains = [];
	currentChains.forEach(function(c) {
		const matched = findMatchedJump(c.link, jumpLookup);
		if (!matched) {
			orphanChains.push(c);
			return;
		}
		const prev = chainByJumpId[matched.id];
		if (!prev) {
			chainByJumpId[matched.id] = c;
		} else if (!targetSet[prev.id] && targetSet[c.id]) {
			extraChains.push({ jump: matched, chainNode: prev });
			chainByJumpId[matched.id] = c;
		} else {
			extraChains.push({ jump: matched, chainNode: c });
		}
	});

	const rows = [];
	const exitSamples = [];

	function makeRow(jump, chainNode, index, isDuplicate) {
		const jumpTest = jump ? (testMap[jump.id] || null) : null;
		const chainTest = chainNode ? (testMap[chainNode.id] || null) : null;
		const jumpAlive = !!(jumpTest && jumpTest.alive && typeof jumpTest.latencyMs === 'number');
		const chainAlive = !!(chainTest && chainTest.alive && typeof chainTest.latencyMs === 'number');
		const jumpWarm = !!(jumpAlive && jumpTest.warm === true);
		const chainWarm = !!(chainAlive && chainTest.warm === true);
		const warmPair = !!(jumpWarm && chainWarm);
		const hop2Ms = warmPair ? (chainTest.latencyMs - jumpTest.latencyMs) : null;
		const cacheK = jump ? (jump.cacheKey || exitCacheKey(jump)) : '';
		const cached = cacheK ? (cachedExits[cacheK] || null) : null;
		const reg = jump
			? resolveJumpRegion(jump, jumpTest, cached)
			: { region: OTHER_REGION, source: 'unknown', exitLoc: '', exitColo: '', exitIp: '' };
		const inTarget = !!(chainNode && targetSet[chainNode.id]);
		const otherGroups = (chainNode && otherGroupMap[chainNode.id]) ? otherGroupMap[chainNode.id].slice() : [];
		const chainExitIp = chainAlive && chainTest.exitIp ? String(chainTest.exitIp).trim() : '';
		const chainExitLoc = chainAlive && chainTest.exitLoc ? String(chainTest.exitLoc).trim().toUpperCase() : '';
		const chainExitColo = chainAlive && chainTest.exitColo ? String(chainTest.exitColo).trim().toUpperCase() : '';

		if (chainExitIp || chainExitLoc) {
			exitSamples.push({
				ip: chainExitIp,
				loc: chainExitLoc,
				colo: chainExitColo
			});
		}

		const exitSameAsJump = !!(chainExitIp && reg.exitIp && chainExitIp === reg.exitIp);

		return {
			rowKey: (jump && !isDuplicate) ? ('j:' + jump.id) : ('c:' + chainNode.id),
			order: index,
			jump: jump,
			chainNode: chainNode,
			isOrphan: !jump && !!chainNode,
			isDuplicate: !!isDuplicate,
			name: (jump && !isDuplicate) ? jump.name : (chainNode.name || chainNode.tag || (jump ? jump.name : '')),
			protocol: jump ? jump.protocol : (chainNode.protocol || ''),
			subscriptionId: jump ? jump.subscriptionId : '',
			subscriptionTag: jump ? jump.subscriptionTag : '已删订阅',
			region: reg.region,
			regionSource: reg.source,
			exitLoc: reg.exitLoc,
			exitColo: reg.exitColo,
			exitIp: reg.exitIp,
			jumpTest: jumpTest,
			jumpAlive: jumpAlive,
			jumpWarm: jumpWarm,
			jumpLatencyMs: jumpAlive ? jumpTest.latencyMs : null,
			t1Tier: classifyT1(jumpAlive ? jumpTest.latencyMs : null, jumpWarm),
			chainTest: chainTest,
			chainAlive: chainAlive,
			chainWarm: chainWarm,
			chainLatencyMs: chainAlive ? chainTest.latencyMs : null,
			chainExitIp: chainExitIp,
			chainExitLoc: chainExitLoc,
			chainExitColo: chainExitColo,
			exitSameAsJump: exitSameAsJump,
			warmPair: warmPair,
			hop2Ms: hop2Ms,
			routeTier: 'none',
			detourMs: null,
			routeLabel: '—',
			routeReason: '',
			inTarget: inTarget,
			otherGroups: otherGroups,
			stageRank: inTarget ? 2 : (chainNode ? 1 : 0)
		};
	}

	jumps.forEach(function(j, idx) {
		rows.push(makeRow(j, chainByJumpId[j.id] || null, idx, false));
	});
	extraChains.forEach(function(item, idx) {
		rows.push(makeRow(item.jump, item.chainNode, jumps.length + idx, true));
	});
	orphanChains.forEach(function(c, idx) {
		rows.push(makeRow(null, c, jumps.length + extraChains.length + idx, false));
	});

	// Summarize real observed landing exit across alive chains
	const uniqueIps = [];
	const ipSeen = {};
	let sampleLoc = '';
	let sampleColo = '';
	exitSamples.forEach(function(s) {
		if (s.ip && !ipSeen[s.ip]) {
			ipSeen[s.ip] = true;
			uniqueIps.push(s.ip);
		}
		if (!sampleLoc && s.loc)
			sampleLoc = s.loc;
		if (!sampleColo && s.colo)
			sampleColo = s.colo;
	});
	const landingSummary = {
		sampleCount: exitSamples.length,
		ips: uniqueIps,
		consistent: uniqueIps.length <= 1,
		exitIp: uniqueIps[0] || '',
		exitLoc: sampleLoc,
		exitRegion: regionFromLoc(sampleLoc),
		exitColo: sampleColo
	};

	// Build physical shortest-path baseline across warm alive chains
	const warmChains = rows.filter(function(r) { return r.chainWarm; });
	let bestRow = null;
	warmChains.forEach(function(r) {
		if (!bestRow || r.chainLatencyMs < bestRow.chainLatencyMs)
			bestRow = r;
	});
	const routingBaseline = {
		warmChainCount: warmChains.length,
		bestTotalMs: bestRow ? bestRow.chainLatencyMs : null,
		bestT1Ms: bestRow && bestRow.jumpWarm ? bestRow.jumpLatencyMs : null,
		bestHop2Ms: bestRow ? bestRow.hop2Ms : null,
		bestRegion: bestRow ? bestRow.region : '',
		landingLoc: landingSummary.exitLoc,
		landingRegion: landingSummary.exitRegion
	};

	rows.forEach(function(r) {
		const verdict = evaluatePhysicalRoute(r, routingBaseline);
		r.routeTier = verdict.routeTier;
		r.detourMs = verdict.detourMs;
		r.routeLabel = verdict.routeLabel;
		r.routeReason = verdict.routeReason;
	});

	return {
		rows: rows,
		otherLandingGroups: otherLandingGroups,
		landingSummary: landingSummary,
		routingBaseline: routingBaseline
	};
}

function isRowDead(row, viewMode) {
	if (viewMode === 'chained' || viewMode === 'group')
		return !!(row.chainTest && !row.chainTest.alive);
	if (row.chainNode && row.chainTest)
		return !row.chainTest.alive;
	return !!(row.jumpTest && !row.jumpTest.alive);
}

function scopeRowsByView(rows, viewMode) {
	const mode = String(viewMode || 'all');
	if (mode === 'group')
		return (rows || []).filter(function(r) { return r.inTarget; });
	if (mode === 'chained')
		return (rows || []).filter(function(r) { return !!r.chainNode; });
	return (rows || []).slice();
}

function regionFacetCounts(items) {
	const counts = {};
	(items || []).forEach(function(item) {
		const key = item.region || OTHER_REGION;
		counts[key] = (counts[key] || 0) + 1;
	});
	const facets = [ { key: '', label: '全部', count: (items || []).length } ];
	const emitted = {};
	CANONICAL_REGION_ORDER.forEach(function(key) {
		if (counts[key]) {
			facets.push({ key: key, label: key, count: counts[key] });
			emitted[key] = true;
		}
	});
	Object.keys(counts).filter(function(k) {
		return !emitted[k] && k !== OTHER_REGION;
	}).sort(function(a, b) {
		if (counts[b] !== counts[a])
			return counts[b] - counts[a];
		return a.localeCompare(b);
	}).forEach(function(k) {
		facets.push({ key: k, label: k, count: counts[k] });
	});
	if (counts[OTHER_REGION])
		facets.push({ key: OTHER_REGION, label: OTHER_REGION, count: counts[OTHER_REGION] });
	return facets;
}

function subscriptionFacetCounts(items) {
	const order = [];
	const map = {};
	(items || []).forEach(function(item) {
		if (!item.subscriptionId)
			return;
		const key = item.subscriptionId;
		if (!map[key]) {
			map[key] = { key: key, label: item.subscriptionTag || key, count: 0 };
			order.push(key);
		}
		map[key].count++;
	});
	const facets = [ { key: '', label: '全部订阅', count: (items || []).length } ];
	order.forEach(function(k) { facets.push(map[k]); });
	return facets;
}

function protocolFacetCounts(items) {
	const counts = {};
	(items || []).forEach(function(item) {
		const p = String(item.protocol || 'unknown').toLowerCase();
		counts[p] = (counts[p] || 0) + 1;
	});
	const facets = [ { key: '', label: '全部协议', count: (items || []).length } ];
	Object.keys(counts).sort(function(a, b) {
		if (counts[b] !== counts[a])
			return counts[b] - counts[a];
		return a.localeCompare(b);
	}).forEach(function(p) {
		facets.push({ key: p, label: p, count: counts[p] });
	});
	return facets;
}

function filterWorkbenchRows(rows, opts) {
	const o = opts || {};
	const viewMode = String(o.viewMode || 'all');
	const region = String(o.region || '');
	const subscriptionId = String(o.subscriptionId || '');
	const protocol = String(o.protocol || '').toLowerCase();
	const hideDead = !!o.hideDead;
	const tokens = String(o.keyword || '').trim().split(/\s+/).filter(Boolean);

	return scopeRowsByView(rows, viewMode).filter(function(r) {
		if (region && r.region !== region)
			return false;
		if (subscriptionId && r.subscriptionId !== subscriptionId)
			return false;
		if (protocol && String(r.protocol || '').toLowerCase() !== protocol)
			return false;
		if (hideDead && isRowDead(r, viewMode))
			return false;
		if (tokens.length) {
			const hay = [
				r.name,
				r.subscriptionTag,
				r.protocol,
				r.region,
				r.exitLoc,
				r.exitColo,
				r.exitIp,
				r.chainExitIp,
				r.chainExitColo,
				r.routeLabel
			].join(' ').toLowerCase();
			for (let i = 0; i < tokens.length; i++) {
				const tok = tokens[i];
				const canon = detectRegion(tok);
				const hitRegion = canon !== OTHER_REGION && r.region === canon;
				const hitText = hay.indexOf(tok.toLowerCase()) >= 0;
				if (!hitRegion && !hitText)
					return false;
			}
		}
		return true;
	});
}

function sortWorkbenchRows(rows, sortKey, sortDir) {
	const list = (rows || []).slice();
	const key = String(sortKey || 'default');
	const mult = sortDir === 'desc' ? -1 : 1;

	function cmpName(a, b) {
		return String(a.name || '').localeCompare(String(b.name || ''));
	}

	function t1Tier(r) {
		if (r.jumpAlive)
			return 0;
		if (!r.jumpTest)
			return 1;
		return 2;
	}

	function tTotalTier(r) {
		if (r.chainAlive)
			return 0;
		if (r.chainNode && !r.chainTest)
			return 1;
		if (!r.chainNode)
			return 2;
		return 3;
	}

	function hop2Tier(r) {
		if (r.hop2Ms != null && isFinite(r.hop2Ms))
			return 0;
		if (r.chainAlive)
			return 1;
		if (r.chainNode && !r.chainTest)
			return 2;
		if (!r.chainNode)
			return 3;
		return 4;
	}

	function routeRank(r) {
		if (r.routeTier === 'straight') return 0;
		if (r.routeTier === 'mild') return 1;
		if (r.routeTier === 'detour') return 2;
		if (r.routeTier === 'single') return 3;
		if (r.routeTier === 'cold') return 4;
		if (r.chainNode && !r.chainTest) return 5;
		if (!r.chainNode) return 6;
		return 7;
	}

	function regionSourceRank(s) {
		if (s === 'probed') return 0;
		if (s === 'cached') return 1;
		if (s === 'name') return 2;
		return 3;
	}

	if (key === 'default') {
		list.sort(function(a, b) { return a.order - b.order; });
		return list;
	}

	list.sort(function(a, b) {
		if (key === 'name') {
			const c = cmpName(a, b);
			return c !== 0 ? c * mult : (a.order - b.order);
		}
		if (key === 'region') {
			const aOther = a.region === OTHER_REGION ? 1 : 0;
			const bOther = b.region === OTHER_REGION ? 1 : 0;
			if (aOther !== bOther)
				return aOther - bOther;
			const rc = String(a.region || '').localeCompare(String(b.region || ''));
			if (rc !== 0)
				return rc * mult;
			const sc = regionSourceRank(a.regionSource) - regionSourceRank(b.regionSource);
			if (sc !== 0)
				return sc;
			const cc = String(a.exitColo || '').localeCompare(String(b.exitColo || ''));
			if (cc !== 0)
				return cc * mult;
			return cmpName(a, b);
		}
		if (key === 't1') {
			const ta = t1Tier(a);
			const tb = t1Tier(b);
			if (ta !== tb)
				return ta - tb;
			if (ta === 0 && a.jumpLatencyMs !== b.jumpLatencyMs)
				return (a.jumpLatencyMs - b.jumpLatencyMs) * mult;
			return cmpName(a, b);
		}
		if (key === 'ttotal') {
			const ta = tTotalTier(a);
			const tb = tTotalTier(b);
			if (ta !== tb)
				return ta - tb;
			if (ta === 0 && a.chainLatencyMs !== b.chainLatencyMs)
				return (a.chainLatencyMs - b.chainLatencyMs) * mult;
			if (ta === 0 && a.hop2Ms != null && b.hop2Ms != null && a.hop2Ms !== b.hop2Ms)
				return a.hop2Ms - b.hop2Ms;
			const t1a = t1Tier(a);
			const t1b = t1Tier(b);
			if (t1a !== t1b)
				return t1a - t1b;
			if (t1a === 0 && a.jumpLatencyMs !== b.jumpLatencyMs)
				return a.jumpLatencyMs - b.jumpLatencyMs;
			return cmpName(a, b);
		}
		if (key === 'hop2') {
			const ta = hop2Tier(a);
			const tb = hop2Tier(b);
			if (ta !== tb)
				return ta - tb;
			if (ta === 0 && a.hop2Ms !== b.hop2Ms)
				return (a.hop2Ms - b.hop2Ms) * mult;
			if (a.chainAlive && b.chainAlive && a.chainLatencyMs !== b.chainLatencyMs)
				return a.chainLatencyMs - b.chainLatencyMs;
			return cmpName(a, b);
		}
		if (key === 'route') {
			const ra = routeRank(a);
			const rb = routeRank(b);
			const aClassified = ra <= 2;
			const bClassified = rb <= 2;
			if (aClassified !== bClassified)
				return aClassified ? -1 : 1;
			if (aClassified && bClassified) {
				if (ra !== rb)
					return (ra - rb) * mult;
				const da = a.detourMs == null ? 1e9 : a.detourMs;
				const db = b.detourMs == null ? 1e9 : b.detourMs;
				if (da !== db)
					return (da - db) * mult;
				if (a.chainLatencyMs !== b.chainLatencyMs)
					return (a.chainLatencyMs - b.chainLatencyMs) * mult;
				return cmpName(a, b);
			}
			if (ra !== rb)
				return ra - rb;
			return cmpName(a, b);
		}
		if (key === 'status') {
			if (a.stageRank !== b.stageRank)
				return (a.stageRank - b.stageRank) * mult;
			const ta = tTotalTier(a);
			const tb = tTotalTier(b);
			if (ta !== tb)
				return ta - tb;
			if (ta === 0 && a.chainLatencyMs !== b.chainLatencyMs)
				return a.chainLatencyMs - b.chainLatencyMs;
			return cmpName(a, b);
		}
		return a.order - b.order;
	});

	return list;
}

function analyzeGroupLockState(group) {
	const nodes = (group && group.nodes) || [];
	const subs = (group && group.subscriptions) || [];
	let chainInGroupCount = 0;
	let nonChainManualCount = 0;
	nodes.forEach(function(n) {
		if (isChainNode(n))
			chainInGroupCount++;
		else
			nonChainManualCount++;
	});
	const boundSubs = [];
	const boundSubIds = [];
	let subMatchedCount = 0;
	subs.forEach(function(s) {
		const subObj = s && s.subscription;
		const id = subObj && subObj.id ? String(subObj.id) : '';
		const tag = (subObj && subObj.tag) ? String(subObj.tag) : (id || '未知订阅');
		const matchedCount = Number(s && s.matchedCount) || 0;
		const nameFilterRegex = s && s.nameFilterRegex ? String(s.nameFilterRegex) : '';
		subMatchedCount += matchedCount;
		if (id) {
			boundSubs.push({ id: id, tag: tag, nameFilterRegex: nameFilterRegex, matchedCount: matchedCount });
			boundSubIds.push(id);
		}
	});
	let mode = 'other';
	if (chainInGroupCount > 0) {
		mode = (boundSubs.length === 0 && nonChainManualCount === 0) ? 'pure_chain' : 'mixed';
	} else if (boundSubs.length > 0) {
		mode = 'subscription_only';
	}
	return {
		mode: mode,
		manualCount: nodes.length,
		chainInGroupCount: chainInGroupCount,
		nonChainManualCount: nonChainManualCount,
		boundSubs: boundSubs,
		boundSubIds: boundSubIds,
		subMatchedCount: subMatchedCount,
		canUnbindSubs: boundSubIds.length > 0 && nodes.length > 0
	};
}

function canRemoveFromGroup(group, removeIds) {
	if (!group)
		return { ok: true, remaining: 0, groupRemoveIds: [] };
	const removeSet = {};
	(removeIds || []).forEach(function(id) { removeSet[id] = true; });
	const nodes = group.nodes || [];
	const groupRemoveIds = nodes.filter(function(n) { return !!removeSet[n.id]; }).map(function(n) { return n.id; });
	const remainingManual = nodes.length - groupRemoveIds.length;
	let subMatched = 0;
	(group.subscriptions || []).forEach(function(s) {
		subMatched += Number(s && s.matchedCount) || 0;
	});
	const remaining = remainingManual + subMatched;
	return {
		ok: !groupRemoveIds.length || remaining > 0,
		remaining: remaining,
		groupRemoveIds: groupRemoveIds
	};
}

function canDeleteNodesAcrossGroups(groups, removeIds) {
	const blockedGroups = [];
	const affectedGroups = [];
	(groups || []).forEach(function(g) {
		if (!g)
			return;
		const guard = canRemoveFromGroup(g, removeIds);
		if (!guard.groupRemoveIds.length)
			return;
		if (!guard.ok)
			blockedGroups.push(g.name || g.id);
		else
			affectedGroups.push({ group: g, removeIds: guard.groupRemoveIds });
	});
	return {
		ok: blockedGroups.length === 0,
		blockedGroups: blockedGroups,
		affectedGroups: affectedGroups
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
	COUNTRY_CODE_TO_REGION: COUNTRY_CODE_TO_REGION,
	detectRegion: detectRegion,
	regionFromLoc: regionFromLoc,
	continentOfLoc: continentOfLoc,
	isCrossContinentBacktrack: isCrossContinentBacktrack,
	exitCacheKey: exitCacheKey,
	resolveJumpRegion: resolveJumpRegion,
	summarizeProbeError: summarizeProbeError,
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
	buildJumpLookup: buildJumpLookup,
	findMatchedJump: findMatchedJump,
	classifyT1: classifyT1,
	evaluatePhysicalRoute: evaluatePhysicalRoute,
	orderTargetGroups: orderTargetGroups,
	pickTargetGroup: pickTargetGroup,
	buildWorkbenchRows: buildWorkbenchRows,
	scopeRowsByView: scopeRowsByView,
	filterWorkbenchRows: filterWorkbenchRows,
	sortWorkbenchRows: sortWorkbenchRows,
	analyzeGroupLockState: analyzeGroupLockState,
	canRemoveFromGroup: canRemoveFromGroup,
	canDeleteNodesAcrossGroups: canDeleteNodesAcrossGroups,
	assertBalancedGraphQL: assertBalancedGraphQL
};

if (typeof module !== 'undefined' && module.exports)
	module.exports = api;

if (typeof baseclass !== 'undefined')
	return baseclass.extend(api);

return api;
