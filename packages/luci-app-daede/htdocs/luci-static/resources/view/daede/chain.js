// SPDX-License-Identifier: Apache-2.0

'use strict';
'require uci';
'require ui';
'require view';
'require view.daede.backend as backend';
'require view.daede.chain-model as chainModel';
'require view.daede.daed-session as daedSession';
'require view.daede.styles as styles';

const EXIT_CACHE_KEY = 'luci-app-daede.chain.exitCache.v1';
const TARGET_GROUP_KEY = 'luci-app-daede.chain.targetGroup';
const EXIT_CACHE_TTL_MS = 30 * 24 * 3600 * 1000;
const EXIT_CACHE_LIMIT = 500;

const CHAIN_CSS = [
	':root{--dd-th-bg:#f2f4f7;--dd-th-fg:#525866;--dd-banner-bg:rgba(194,119,42,.10)}',
	'@media (prefers-color-scheme:dark){:root{--dd-th-bg:#25272b;--dd-th-fg:#adb5bd;--dd-banner-bg:rgba(194,119,42,.16)}}',
	'html[data-darkmode="true"],html[data-theme="dark"],html[data-bs-theme="dark"],body.dark,body.dark-mode{--dd-th-bg:#25272b;--dd-th-fg:#adb5bd;--dd-banner-bg:rgba(194,119,42,.16)}',
	'html[data-darkmode="false"],html[data-theme="light"],html[data-bs-theme="light"]{--dd-th-bg:#f2f4f7;--dd-th-fg:#525866;--dd-banner-bg:rgba(194,119,42,.10)}',
	'.dd-chain{width:100%!important;max-width:1240px;margin:0 auto}',
	'.dd-chain-card{padding:12px 15px;margin-bottom:9px}',
	'.dd-chain-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px}',
	'.dd-chain-head .dd-card-title{margin:0}',
	'.dd-chain-landing-grid{display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:8px 10px;align-items:center}',
	'.dd-chain-field{display:flex;flex-direction:column;gap:4px;min-width:0}',
	'.dd-chain-field-label{font-size:11px;font-weight:600;opacity:.62}',
	'.dd-chain-secret-row{display:flex;align-items:center;gap:6px}',
	'.dd-chain-input{box-sizing:border-box;width:100%;min-width:0;height:31px!important;min-height:31px!important;padding:4px 9px!important;border:1px solid rgba(128,128,128,.3)!important;border-radius:6px!important;background:transparent!important;color:inherit!important;font-size:12px!important;margin:0!important;box-shadow:none!important}',
	'.dd-chain-input:focus{border-color:rgba(74,160,101,.75)!important;outline:0;box-shadow:0 0 0 2px rgba(74,160,101,.14)!important}',
	'.dd-chain-landing-foot{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:8px;font-size:11.5px}',
	'.dd-chain-banner{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:8px;padding:7px 10px;border-radius:6px;border:1px solid rgba(194,119,42,.42);background:var(--dd-banner-bg);font-size:11.5px}',
	'.dd-chain-banner-actions{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px}',
	'.dd-chain-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:7px;background:rgba(128,128,128,.12)}',
	'.dd-chain-tab{display:inline-flex;align-items:center;gap:5px;padding:4px 10px!important;border:0!important;border-radius:5px!important;background:transparent!important;color:inherit!important;font-size:11.5px!important;font-weight:500;opacity:.72;cursor:pointer;white-space:nowrap}',
	'.dd-chain-tab:hover{opacity:1;background:rgba(128,128,128,.10)!important}',
	'.dd-chain-tab.is-active{background:#4aa065!important;color:#fff!important;opacity:1;font-weight:600}',
	'.dd-chain-tab-cnt{font-variant-numeric:tabular-nums;opacity:.85;font-size:11px}',
	'.dd-chain-filters{display:flex;flex-direction:column;gap:6px;margin-bottom:8px}',
	'.dd-chain-filter-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px}',
	'.dd-chain-filter-label{font-size:11px;font-weight:600;opacity:.58;min-width:36px}',
	'.dd-chain-chips{display:flex;flex-wrap:wrap;gap:5px;flex:1 1 auto;align-items:center}',
	'.dd-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 9px!important;border-radius:999px!important;border:1px solid rgba(128,128,128,.3)!important;background:transparent!important;color:inherit!important;font-size:11px!important;line-height:1.35!important;cursor:pointer;white-space:nowrap}',
	'.dd-chip:hover{background:rgba(128,128,128,.12)!important}',
	'.dd-chip.is-active{border-color:#4aa065!important;background:rgba(74,160,101,.16)!important;color:#3da66a!important;font-weight:600}',
	'.dd-chip-probe{border-color:rgba(56,134,161,.55)!important;color:#3886a1!important}',
	'.dd-chip-probe:hover{background:rgba(56,134,161,.12)!important}',
	'.dd-chip-cnt{opacity:.65;font-variant-numeric:tabular-nums}',
	'.dd-chain-search{flex:1 1 220px;max-width:340px}',
	'.dd-chain-toggle{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;opacity:.82;cursor:pointer;user-select:none;white-space:nowrap;margin-left:4px}',
	'.dd-chain-toggle input[type="checkbox"]{-webkit-appearance:checkbox!important;appearance:checkbox!important;accent-color:#4aa065;width:14px;height:14px;margin:0;cursor:pointer}',
	'.dd-chain-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:7px;padding-top:7px;border-top:1px solid rgba(128,128,128,.14)}',
	'.dd-chain-toolbar-right{margin-left:auto;display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px}',
	'.dd-chain-status{margin-bottom:7px;font-size:11.5px;min-height:16px;line-height:1.45;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;opacity:.88}',
	'.dd-chain-status.ok{color:#3da66a;opacity:1}',
	'.dd-chain-status.err{color:#d96d6d;opacity:1}',
	'.dd-chain-scroll{border:1px solid rgba(128,128,128,.2);border-radius:7px;max-height:54vh;min-height:220px;overflow:auto}',
	'.dd-chain-table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px;margin:0}',
	'.dd-chain-table th,.dd-chain-table td{padding:6px 9px;border-bottom:1px solid rgba(128,128,128,.12);text-align:left;vertical-align:middle}',
	'.dd-chain-table thead th{position:sticky;top:0;z-index:2;font-size:11px;font-weight:600;color:var(--dd-th-fg);background:var(--dd-th-bg)!important;white-space:nowrap;border-bottom:1px solid rgba(128,128,128,.25)}',
	'.dd-chain-table thead th.dd-sort-th{cursor:pointer;user-select:none}',
	'.dd-chain-table thead th.dd-sort-th:hover{color:inherit}',
	'.dd-sort-ind{display:inline-block;margin-left:4px;font-size:10px;opacity:.38}',
	'.dd-sort-th.is-sorted .dd-sort-ind{color:#3da66a;opacity:1}',
	'.dd-chain-table tbody tr:last-child td{border-bottom:0}',
	'.dd-chain-table tbody tr:hover{background:rgba(128,128,128,.06)}',
	'.dd-chain-table tbody tr.is-in-target{background:rgba(61,166,106,.05)}',
	'.dd-chain-table tbody tr.is-in-target:hover{background:rgba(61,166,106,.10)}',
	'.dd-chain-table input[type="checkbox"]{-webkit-appearance:checkbox!important;appearance:checkbox!important;accent-color:#4aa065;width:15px;height:15px;margin:0;cursor:pointer;vertical-align:middle}',
	'.dd-chain-chk{width:30px;text-align:center!important}',
	'.dd-chain-num-col{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-variant-numeric:tabular-nums;white-space:nowrap}',
	'.dd-chain-node-main{font-weight:500;word-break:break-word;line-height:1.35}',
	'.dd-chain-node-sub{font-size:10.5px;opacity:.6;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;margin-top:1px}',
	'.dd-pill{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;font-size:10.5px;line-height:1.4;white-space:nowrap;border:1px solid rgba(128,128,128,.3)}',
	'.dd-pill-probed{border-color:rgba(56,134,161,.55);background:rgba(56,134,161,.14);color:#4ba3c3;font-weight:600}',
	'.dd-pill-name{border-style:dashed;opacity:.75}',
	'.dd-pill-unknown{border-style:dashed;opacity:.55}',
	'.dd-pill-target{border-color:rgba(61,166,106,.6);background:rgba(61,166,106,.16);color:#3da66a;font-weight:600}',
	'.dd-pill-chained{border-color:rgba(56,134,161,.5);background:rgba(56,134,161,.12);color:#4ba3c3}',
	'.dd-pill-warn{border-color:rgba(217,109,109,.6);background:rgba(217,109,109,.14);color:#d96d6d;font-weight:600}',
	'.dd-pill-muted{opacity:.48;border-color:transparent;padding-left:0}',
	'.dd-dot{width:5px;height:5px;border-radius:50%;display:inline-block;background:currentColor}',
	'.dd-delta-good{color:#3da66a;font-weight:600}',
	'.dd-delta-mid{color:#c2772a;font-weight:600}',
	'.dd-delta-slow{color:#d96d6d;font-weight:600}',
	'.dd-delta-dead{color:#d96d6d}',
	'.dd-chain-empty{padding:22px 16px;text-align:center;font-size:12px;opacity:.6}',
	'@media (max-width:720px){.dd-chain-landing-grid{grid-template-columns:1fr}.dd-chain-toolbar-right{margin-left:0;width:100%}.dd-chain-search{max-width:none}}'
].join('');

function daedPanelUrl() {
	const listen = uci.get('daed', 'config', 'listen_addr') || '0.0.0.0:2023';
	const match = String(listen).match(/:(\d+)$/);
	const port = match ? match[1] : '2023';
	const host = window.location.hostname.indexOf(':') >= 0 ? '[' + window.location.hostname + ']' : window.location.hostname;
	return 'http://' + host + ':' + port + '/';
}

function daedEndpoint() {
	if (window.location.protocol === 'https:')
		return '/cgi-bin/daede-graphql';
	return daedPanelUrl() + 'graphql';
}

function graphQL(endpoint, query, variables, token) {
	const headers = { 'Content-Type': 'application/json' };
	if (token)
		headers.Authorization = 'Bearer ' + token;
	return fetch(endpoint, {
		method: 'POST',
		headers: headers,
		body: JSON.stringify({ query: query, variables: variables || {} })
	}).then(function(response) {
		if (!response.ok)
			throw new Error('daed 返回 HTTP ' + response.status);
		return response.json();
	}).then(function(body) {
		if (body.errors && body.errors.length)
			throw new Error(body.errors.map(function(e) { return e.message; }).join('; '));
		return body.data;
	});
}

function isLegacySchemaError(error) {
	const msg = String(error && error.message || error || '');
	return msg.indexOf('cachedOnly') >= 0
		|| msg.indexOf('exitIp') >= 0
		|| msg.indexOf('exitLoc') >= 0
		|| msg.indexOf('exitColo') >= 0
		|| msg.indexOf('warm') >= 0;
}

function dedupeIds(list) {
	const seen = {};
	const out = [];
	(list || []).forEach(function(id) {
		if (!id || seen[id])
			return;
		seen[id] = true;
		out.push(id);
	});
	return out;
}

function safeGetStorage(key) {
	try {
		return window.localStorage.getItem(key) || '';
	} catch (e) {
		return '';
	}
}

function safeSetStorage(key, value) {
	try {
		window.localStorage.setItem(key, value);
	} catch (e) {}
}

function loadExitCache() {
	try {
		const raw = window.localStorage.getItem(EXIT_CACHE_KEY);
		if (!raw)
			return {};
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object')
			return {};
		const now = Date.now();
		const cleaned = {};
		Object.keys(parsed).forEach(function(k) {
			const v = parsed[k];
			if (v && v.exitLoc && (!v.ts || (now - v.ts) <= EXIT_CACHE_TTL_MS))
				cleaned[k] = v;
		});
		return cleaned;
	} catch (e) {
		return {};
	}
}

function saveExitCache(cache) {
	try {
		const keys = Object.keys(cache || {});
		let out = cache || {};
		if (keys.length > EXIT_CACHE_LIMIT) {
			keys.sort(function(a, b) { return (cache[b].ts || 0) - (cache[a].ts || 0); });
			out = {};
			keys.slice(0, EXIT_CACHE_LIMIT).forEach(function(k) { out[k] = cache[k]; });
		}
		window.localStorage.setItem(EXIT_CACHE_KEY, JSON.stringify(out));
	} catch (e) {}
}

function tierColorClass(tier) {
	if (tier === 'good' || tier === 'straight')
		return 'dd-delta-good';
	if (tier === 'mid' || tier === 'mild')
		return 'dd-delta-mid';
	if (tier === 'slow' || tier === 'detour')
		return 'dd-delta-slow';
	return '';
}

function formatLatencyCell(test, emptyLabel, tier) {
	if (!test)
		return { text: emptyLabel || '—', cls: '', title: '' };
	if (test.alive && typeof test.latencyMs === 'number') {
		const warmNote = test.warm === true
			? '纯 1-RTT（已复用 keep-alive 连接，不含握手耗时）'
			: '冷启动建连耗时（含 TCP/TLS/代理握手，点重测可刷新）';
		return {
			text: test.latencyMs + ' ms',
			cls: tierColorClass(tier),
			title: warmNote + (test.testedAt ? ('\n实测时间: ' + test.testedAt) : '')
		};
	}
	const summary = chainModel.summarizeProbeError(test.message);
	return {
		text: '不可用 · ' + summary,
		cls: 'dd-delta-dead',
		title: test.message ? ('原始错误: ' + test.message) : '探测超时或不可达'
	};
}

function formatHop2Cell(row) {
	if (row.hop2Ms == null)
		return { text: '—', cls: '', title: row.chainAlive && !row.warmPair ? '需跳板与链式双方均复用 1-RTT 后才能剥离握手计算纯第二跳距离' : '' };
	const text = row.hop2Ms <= 0 ? '~0 ms' : ('+' + row.hop2Ms + ' ms');
	const cls = row.hop2Ms <= 60 ? 'dd-delta-good' : (row.hop2Ms <= 140 ? '' : 'dd-delta-mid');
	return {
		text: text,
		cls: cls,
		title: '纯 1-RTT 第二跳物理距离（跳板 ↔ 落地）：' + row.chainLatencyMs + ' ms - ' + row.jumpLatencyMs + ' ms'
	};
}

function formatRouteCell(row) {
	return {
		text: row.routeLabel || '—',
		cls: tierColorClass(row.routeTier),
		title: row.routeReason || ''
	};
}

function formatRegionBadge(row) {
	if (row.regionSource === 'probed' || row.regionSource === 'cached') {
		const text = row.exitColo ? (row.region + ' · ' + row.exitColo) : row.region;
		const tipParts = [ '实测出口地区: ' + row.region + (row.exitLoc ? (' (' + row.exitLoc + ')') : '') ];
		if (row.exitColo)
			tipParts.push('就近机房: ' + row.exitColo);
		if (row.exitIp)
			tipParts.push('出口 IP: ' + row.exitIp);
		tipParts.push(row.regionSource === 'probed' ? '来源: 本次实测' : '来源: 本地实测缓存');
		return E('span', { 'class': 'dd-pill dd-pill-probed', 'title': tipParts.join('\n') }, [
			E('span', { 'class': 'dd-dot' }),
			text
		]);
	}
	if (row.regionSource === 'name') {
		return E('span', {
			'class': 'dd-pill dd-pill-name',
			'title': '按节点名称推测，点击“测跳板”后将按真实出口 IP 校准'
		}, row.region + ' · 名推');
	}
	return E('span', {
		'class': 'dd-pill dd-pill-unknown',
		'title': '节点名不含地区标识，点击“探测未知地区”或“测跳板”识别真实出口'
	}, '其他 · 未测');
}

return view.extend({
	load: function() {
		return Promise.all([
			backend.detectBackend(),
			uci.load('daed').catch(function() {})
		]);
	},

	render: function() {
		let token = daedSession.load(window.localStorage) || '';
		const state = {
			groups: [],
			targetGroupName: safeGetStorage(TARGET_GROUP_KEY) || '',
			draftByGroup: {},
			subscriptions: [],
			all: [],
			chain: [],
			jumps: [],
			jumpLookup: null,
			tests: {},
			cachedExits: loadExitCache(),
			selectedRowKeys: {},
			viewMode: 'all',
			filters: {
				region: '',
				subscriptionId: '',
				protocol: '',
				keyword: '',
				hideDead: false
			},
			sort: {
				key: '',
				dir: 'asc',
				manual: false
			},
			legacyLatencyApi: false,
			busy: false
		};
		let authPromise = null;

		function requestCredentials() {
			return new Promise(function(resolve, reject) {
				const username = E('input', { 'class': 'cbi-input-text', 'autocomplete': 'username', 'placeholder': '用户名' });
				const password = E('input', { 'class': 'cbi-input-password', 'type': 'password', 'autocomplete': 'current-password', 'placeholder': '密码' });
				const cancel = E('button', { 'class': 'btn cbi-button', 'type': 'button' }, '取消');
				const submit = E('button', { 'class': 'btn cbi-button cbi-button-positive', 'type': 'button' }, '登录');
				cancel.addEventListener('click', function() {
					password.value = '';
					ui.hideModal();
					reject(new Error('已取消登录'));
				});
				submit.addEventListener('click', function() {
					if (!username.value || !password.value)
						return;
					const result = { username: username.value, password: password.value };
					password.value = '';
					ui.hideModal();
					resolve(result);
				});
				ui.showModal('登录 daed', [ E('div', { 'class': 'dd-daed-login' }, [
					E('p', {}, '密码不会存储；登录令牌只保存在当前浏览器的 localStorage 中。'),
					E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, '用户名'), E('div', { 'class': 'cbi-value-field' }, username) ]),
					E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, '密码'), E('div', { 'class': 'cbi-value-field' }, password) ]),
					E('div', { 'class': 'right dd-daed-login-actions' }, [ cancel, ' ', submit ])
				]) ]);
				username.focus();
			});
		}

		function login() {
			const endpoint = daedEndpoint();
			return graphQL(endpoint, 'query Init{numberUsers}', {}, '').then(function(initState) {
				if (!initState || initState.numberUsers === 0)
					throw new Error('daed 尚未初始化：请先打开 daed 面板(:2023)创建管理员账号');
				return requestCredentials();
			}).then(function(credentials) {
				return graphQL(endpoint,
					'query Login($username:String!,$password:String!){token(username:$username,password:$password)}',
					credentials, '').then(function(result) {
					if (!result.token)
						throw new Error('daed 登录失败：未返回 token');
					token = result.token;
					daedSession.save(window.localStorage, token);
					return token;
				}).finally(function() { credentials.password = ''; });
			});
		}

		function ensureToken() {
			if (token)
				return Promise.resolve(token);
			const cached = daedSession.load(window.localStorage);
			if (cached) {
				token = cached;
				return Promise.resolve(token);
			}
			if (!authPromise)
				authPromise = login().finally(function() { authPromise = null; });
			return authPromise;
		}

		function api(query, variables) {
			return ensureToken().then(function(tk) {
				return graphQL(daedEndpoint(), query, variables, tk);
			}).catch(function(error) {
				if (daedSession.isAccessDenied(error)) {
					token = '';
					daedSession.clear(window.localStorage);
				}
				throw error;
			});
		}

		// ---- Controls ----
		const landingInput = E('input', {
			'class': 'dd-chain-input',
			'type': 'password',
			'placeholder': 'socks5://user:pass@host:port（仅内存与 daed 使用，不写 localStorage）',
			'autocomplete': 'off',
			'spellcheck': 'false'
		});
		const toggleSecretBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '显示');
		const labelInput = E('input', {
			'class': 'dd-chain-input',
			'type': 'text',
			'placeholder': '例如：美西住宅 / 台湾住宅（可选）',
			'value': ''
		});
		const groupTabsEl = E('div', { 'class': 'dd-chain-tabs' });
		const groupMetaEl = E('span', { 'class': 'dd-meta' }, '');
		const openDaedLink = E('a', {
			'class': 'cbi-button',
			'href': daedPanelUrl(),
			'target': '_blank',
			'rel': 'noopener'
		}, 'daed 面板');
		const loginRefreshBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '刷新');
		const landingFootEl = E('div', { 'class': 'dd-chain-landing-foot' });
		const groupLockWrap = E('div', {});
		const otherLandingWrap = E('div', {});

		const viewTabsEl = E('div', { 'class': 'dd-chain-tabs' });
		const tableMetaEl = E('span', { 'class': 'dd-meta' }, '');
		const regionChipsEl = E('div', { 'class': 'dd-chain-chips' });
		const subRowEl = E('div', { 'class': 'dd-chain-filter-row' });
		const subChipsEl = E('div', { 'class': 'dd-chain-chips' });
		const protoRowEl = E('div', { 'class': 'dd-chain-filter-row' });
		const protoChipsEl = E('div', { 'class': 'dd-chain-chips' });
		const searchInput = E('input', {
			'class': 'dd-chain-input dd-chain-search',
			'type': 'text',
			'placeholder': '搜索节点名 / 机房(LAX,NRT) / 出口 IP / 线路（空格取交集）'
		});
		const hideDeadChk = E('input', { 'type': 'checkbox' });

		const selectAliveBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '仅选存活');
		const clearSelBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '清空勾选');
		const probeJumpsBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '测跳板 (地区+T1)');
		const buildChainBtn = E('button', { 'class': 'cbi-button cbi-button-positive', 'type': 'button' }, '建链并实测路由');
		const retestChainsBtn = E('button', { 'class': 'cbi-button cbi-button-action', 'type': 'button' }, '重测已建链');
		const addGroupBtn = E('button', { 'class': 'cbi-button cbi-button-positive', 'type': 'button' }, '加入分组');
		const delGroupBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '移出分组');
		const pruneDeadBtn = E('button', { 'class': 'cbi-button cbi-button-remove', 'type': 'button' }, '清理死链');
		const delChainsBtn = E('button', { 'class': 'cbi-button cbi-button-remove', 'type': 'button' }, '删除所选链');
		const statusEl = E('div', { 'class': 'dd-chain-status' }, '');
		const tableWrap = E('div', { 'class': 'dd-chain-scroll' });

		function setStatus(message, kind) {
			statusEl.textContent = message || '';
			statusEl.className = 'dd-chain-status' + (kind === 'ok' ? ' ok' : (kind === 'err' ? ' err' : ''));
		}

		function setBusy(busy) {
			state.busy = busy;
			renderWorkbench();
		}

		function currentGroup() {
			return chainModel.pickTargetGroup(state.groups, state.targetGroupName);
		}

		function currentGroupName() {
			const g = currentGroup();
			return (g && g.name) || state.targetGroupName || '目标分组';
		}

		function labelStorageKey(groupName) {
			return 'luci-app-daede.chain.label.' + String(groupName || 'default');
		}

		function subRegexStorageKey(groupName) {
			return 'luci-app-daede.chain.subRegex.' + String(groupName || 'default');
		}

		function rememberGroupSubRegex(group) {
			if (!group || !group.name)
				return;
			const firstRx = ((group.subscriptions || []).map(function(s) {
				return s && s.nameFilterRegex ? String(s.nameFilterRegex).trim() : '';
			}).filter(Boolean))[0] || '';
			if (firstRx)
				safeSetStorage(subRegexStorageKey(group.name), firstRx);
		}

		function currentLandingBase() {
			return chainModel.landingBase(landingInput.value);
		}

		function targetNodeIds() {
			const g = currentGroup();
			return ((g && g.nodes) || []).map(function(n) { return n.id; });
		}

		function otherGroupNamesByNodeId(activeGroup) {
			const map = {};
			const activeId = activeGroup ? activeGroup.id : '';
			state.groups.forEach(function(g) {
				if (!g || g.id === activeId)
					return;
				(g.nodes || []).forEach(function(n) {
					if (!n || !n.id)
						return;
					if (!map[n.id])
						map[n.id] = [];
					if (map[n.id].indexOf(g.name) < 0)
						map[n.id].push(g.name);
				});
			});
			return map;
		}

		function landingOwnedByOtherGroup(base, activeGroup) {
			if (!base)
				return false;
			const activeId = activeGroup ? activeGroup.id : '';
			return state.groups.some(function(g) {
				if (!g || g.id === activeId)
					return false;
				return (g.nodes || []).some(function(n) {
					return chainModel.isChainNode(n) && chainModel.extractLandingFromChain(n).base === base;
				});
			});
		}

		function syncLandingForGroup(group, isExplicitSwitch) {
			if (!group)
				return;
			const savedLabel = safeGetStorage(labelStorageKey(group.name));
			const groupChain = (group.nodes || []).find(chainModel.isChainNode);
			if (groupChain) {
				const extracted = chainModel.extractLandingFromChain(groupChain);
				if (isExplicitSwitch || !landingInput.value) {
					landingInput.value = extracted.base || '';
					labelInput.value = extracted.label || savedLabel || '';
				}
				return;
			}
			if (isExplicitSwitch) {
				const draft = state.draftByGroup[group.name];
				if (draft) {
					landingInput.value = draft.landing || '';
					labelInput.value = draft.label || savedLabel || '';
				} else {
					landingInput.value = '';
					labelInput.value = savedLabel || '';
				}
				return;
			}
			if (!landingInput.value && state.chain.length) {
				const firstChain = state.chain.find(function(c) {
					const b = chainModel.extractLandingFromChain(c).base;
					return b && !landingOwnedByOtherGroup(b, group);
				});
				if (firstChain) {
					const extracted = chainModel.extractLandingFromChain(firstChain);
					if (extracted.base)
						landingInput.value = extracted.base;
					if (!labelInput.value)
						labelInput.value = extracted.label || savedLabel || '';
				} else if (!labelInput.value && savedLabel) {
					labelInput.value = savedLabel;
				}
			} else if (!labelInput.value && savedLabel) {
				labelInput.value = savedLabel;
			}
		}

		function buildModelSnapshot() {
			const g = currentGroup();
			return chainModel.buildWorkbenchRows({
				jumps: state.jumps,
				chainNodes: state.chain,
				jumpLookup: state.jumpLookup,
				currentLandingBase: currentLandingBase(),
				tests: state.tests,
				cachedExits: state.cachedExits,
				targetNodeIds: targetNodeIds(),
				otherGroupNamesByNodeId: otherGroupNamesByNodeId(g)
			});
		}

		function effectiveSort(rows) {
			if (state.sort.manual && state.sort.key)
				return { key: state.sort.key, dir: state.sort.dir };
			if (state.viewMode === 'chained' || state.viewMode === 'group')
				return { key: 'ttotal', dir: 'asc' };
			const anyTested = (rows || []).some(function(r) { return !!r.jumpTest || !!r.chainTest; });
			return anyTested ? { key: 't1', dir: 'asc' } : { key: 'default', dir: 'asc' };
		}

		function toggleSort(colKey) {
			const cur = effectiveSort(buildModelSnapshot().rows);
			if (cur.key === colKey) {
				state.sort.key = colKey;
				state.sort.dir = cur.dir === 'asc' ? 'desc' : 'asc';
			} else {
				state.sort.key = colKey;
				state.sort.dir = colKey === 'status' ? 'desc' : 'asc';
			}
			state.sort.manual = true;
			renderWorkbench();
		}

		function persistExitFromTests(list) {
			if (!list || !list.length)
				return;
			const jumpById = {};
			state.jumps.forEach(function(j) { jumpById[j.id] = j; });
			let changed = false;
			const now = Date.now();
			list.forEach(function(r) {
				if (!r || !r.id || !r.exitLoc)
					return;
				const j = jumpById[r.id];
				if (!j)
					return;
				const key = j.cacheKey || chainModel.exitCacheKey(j);
				if (!key)
					return;
				state.cachedExits[key] = {
					exitLoc: String(r.exitLoc).trim().toUpperCase(),
					exitColo: r.exitColo ? String(r.exitColo).trim().toUpperCase() : '',
					exitIp: r.exitIp ? String(r.exitIp).trim() : '',
					ts: now
				};
				changed = true;
			});
			if (changed)
				saveExitCache(state.cachedExits);
		}

		function mergeLatencyResults(list) {
			(list || []).forEach(function(r) {
				if (r && r.id)
					state.tests[r.id] = r;
			});
			persistExitFromTests(list);
		}

		function renderChips(container, facets, activeKey, onPick, extraEl) {
			while (container.firstChild) container.removeChild(container.firstChild);
			facets.forEach(function(f) {
				const btn = E('button', {
					'type': 'button',
					'class': 'dd-chip' + (activeKey === f.key ? ' is-active' : '')
				}, [
					f.label,
					E('span', { 'class': 'dd-chip-cnt' }, '(' + f.count + ')')
				]);
				btn.addEventListener('click', function() { onPick(f.key); });
				container.appendChild(btn);
			});
			if (extraEl)
				container.appendChild(extraEl);
		}

		function formatSubSummary(sub) {
			return sub.nameFilterRegex
				? (sub.tag + ' [' + sub.nameFilterRegex + ']')
				: sub.tag;
		}

		function renderLandingCard(snap) {
			const grp = currentGroup();
			const gName = currentGroupName();
			const lock = chainModel.analyzeGroupLockState(grp);

			// Target exit group tabs
			while (groupTabsEl.firstChild) groupTabsEl.removeChild(groupTabsEl.firstChild);
			state.groups.forEach(function(g) {
				const gl = chainModel.analyzeGroupLockState(g);
				let suffix = '空';
				if (gl.mode === 'pure_chain')
					suffix = '链 ' + gl.chainInGroupCount;
				else if (gl.chainInGroupCount)
					suffix = '混 ' + gl.chainInGroupCount;
				else if (gl.subMatchedCount > 0)
					suffix = '订 ' + gl.subMatchedCount;
				else if (gl.manualCount > 0)
					suffix = '手 ' + gl.manualCount;
				const btn = E('button', {
					'type': 'button',
					'class': 'dd-chain-tab' + (grp && g.id === grp.id ? ' is-active' : ''),
					'title': '切换管理出口组 ' + g.name + '（' + (g.policy || '-') + '）'
				}, [
					g.name,
					E('span', { 'class': 'dd-chain-tab-cnt' }, suffix)
				]);
				btn.disabled = state.busy;
				btn.addEventListener('click', function() {
					if (grp && g.id === grp.id)
						return;
					if (grp && grp.name) {
						state.draftByGroup[grp.name] = {
							landing: landingInput.value,
							label: labelInput.value
						};
					}
					state.targetGroupName = g.name;
					safeSetStorage(TARGET_GROUP_KEY, g.name);
					state.selectedRowKeys = {};
					syncLandingForGroup(g, true);
					renderWorkbench();
				});
				groupTabsEl.appendChild(btn);
			});

			if (!grp) {
				groupMetaEl.textContent = token ? '未加载出口组' : '未登录 daed';
			} else {
				groupMetaEl.textContent = gName + '（' + (grp.policy || '-') + '）：订阅 ' + lock.subMatchedCount + ' · 手工 ' + lock.manualCount + '（链式 ' + lock.chainInGroupCount + '）';
			}

			// Landing observed exit summary strip
			while (landingFootEl.firstChild) landingFootEl.removeChild(landingFootEl.firstChild);
			if (grp && lock.mode === 'pure_chain') {
				landingFootEl.appendChild(E('span', {
					'class': 'dd-pill dd-pill-target',
					'title': gName + ' 仅含 ' + lock.chainInGroupCount + ' 条链式节点，无普通订阅干扰，出口 IP 严格锁定'
				}, [
					E('span', { 'class': 'dd-dot' }),
					gName + ' 纯链式锁定 ✓'
				]));
			}
			if (grp && (lock.mode === 'pure_chain' || (lock.subMatchedCount === 0 && state.subscriptions.length > lock.boundSubs.length))) {
				const restoreBtn = E('button', { 'class': 'cbi-button', 'type': 'button', 'title': '将普通订阅（可带名称筛选正则）绑回 ' + gName + ' 兜底' }, '恢复订阅兜底');
				restoreBtn.disabled = state.busy || !state.subscriptions.length;
				restoreBtn.addEventListener('click', openRestoreSubscriptionModal);
				landingFootEl.appendChild(restoreBtn);
			}
			const ls = snap.landingSummary;
			const rb = snap.routingBaseline;
			if (ls.sampleCount > 0) {
				const locLabel = ls.exitRegion
					? (ls.exitRegion + (ls.exitColo ? (' · ' + ls.exitColo) : ''))
					: (ls.exitLoc || '已连通');
				if (ls.consistent) {
					landingFootEl.appendChild(E('span', { 'class': 'dd-pill dd-pill-target' }, [
						E('span', { 'class': 'dd-dot' }),
						'实测落地出口：' + locLabel + (ls.exitIp ? (' · ' + ls.exitIp) : '')
					]));
					const baseText = (rb && rb.warmChainCount > 0 && rb.bestTotalMs != null)
						? (' · 当前最短 1-RTT 基准 ' + rb.bestTotalMs + ' ms' + (rb.bestRegion ? ('（经' + rb.bestRegion + '）') : ''))
						: '';
					landingFootEl.appendChild(E('span', { 'class': 'dd-meta' },
						(ls.sampleCount > 1 ? ('（' + ls.sampleCount + ' 条存活链出口一致 ✓' + baseText + '）') : ('（端到端已验证 ✓' + baseText + '）'))));
				} else {
					landingFootEl.appendChild(E('span', { 'class': 'dd-pill dd-pill-warn' },
						'出口不一致警告：测得 ' + ls.ips.join(' / ')));
				}
			} else if (lock.mode !== 'pure_chain') {
				landingFootEl.appendChild(E('span', { 'class': 'dd-meta' },
					'复用 keep-alive 纯 1-RTT 实测（剥离握手耗时）：对比跳板 T1、跳→落 T2 与整链 T总，真实判别物理是否绕路。'));
			}

			// Mixed target group warning banner (subscriptions or non-chain manual nodes competing with chains)
			while (groupLockWrap.firstChild) groupLockWrap.removeChild(groupLockWrap.firstChild);
			if (grp && lock.mode === 'mixed') {
				const parts = [];
				if (lock.boundSubs.length) {
					const names = lock.boundSubs.map(formatSubSummary).join('、');
					parts.push('普通订阅（' + names + '，匹配 ' + lock.subMatchedCount + ' 条直连节点）');
				}
				if (lock.nonChainManualCount > 0)
					parts.push(lock.nonChainManualCount + ' 条非链式手工节点');
				const msg = gName + ' 混绑了 ' + parts.join(' 及 ') + '：' + ((grp && grp.policy) || 'min_moving_avg')
					+ ' 策略下直连节点延迟更低，会抢走链式住宅流量并导致出口 IP 漂移。';
				const actions = [];
				if (lock.canUnbindSubs) {
					const unbindBtn = E('button', { 'class': 'cbi-button cbi-button-positive', 'type': 'button' }, '切为纯链式（解绑订阅）');
					unbindBtn.disabled = state.busy;
					unbindBtn.addEventListener('click', unbindGroupSubscriptions);
					actions.push(unbindBtn);
				}
				groupLockWrap.appendChild(E('div', { 'class': 'dd-chain-banner' }, [
					E('span', {}, msg),
					E('div', { 'class': 'dd-chain-banner-actions' }, actions)
				]));
			}

			// Other (historical or other-group) landings banner
			while (otherLandingWrap.firstChild) otherLandingWrap.removeChild(otherLandingWrap.firstChild);
			snap.otherLandingGroups.forEach(function(g) {
				const groupTags = [];
				if (g.targetCount)
					groupTags.push(g.targetCount + ' 条在 ' + gName);
				if (g.otherGroups && g.otherGroups.length)
					groupTags.push('供 ' + g.otherGroups.join('/') + ' 使用');
				const desc = '另有 ' + g.count + ' 条其他落地链式节点（'
					+ (g.label ? (g.label + ' · ') : '') + (g.host || '其他落地')
					+ (groupTags.length ? ('，' + groupTags.join('，')) : '') + '）';
				const switchBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '切换到此落地');
				switchBtn.disabled = state.busy;
				switchBtn.addEventListener('click', function() {
					landingInput.value = g.base;
					labelInput.value = g.label || '';
					state.selectedRowKeys = {};
					renderAll();
					setStatus('已切换到落地（' + (g.label || g.host) + '）。', 'ok');
				});
				const cleanBtn = E('button', { 'class': 'cbi-button cbi-button-remove', 'type': 'button' }, '清理此落地');
				cleanBtn.disabled = state.busy;
				cleanBtn.addEventListener('click', function() {
					deleteChainNodes(g.nodeIds, '清理落地（' + (g.label || g.host || '其他落地') + '）');
				});
				otherLandingWrap.appendChild(E('div', { 'class': 'dd-chain-banner' }, [
					E('span', {}, desc),
					E('div', { 'class': 'dd-chain-banner-actions' }, [ switchBtn, cleanBtn ])
				]));
			});
		}

		function renderWorkbench() {
			const snap = buildModelSnapshot();
			renderLandingCard(snap);

			const gName = currentGroupName();
			const allRows = snap.rows;
			const chainedCount = allRows.filter(function(r) { return !!r.chainNode; }).length;
			const inTargetCount = allRows.filter(function(r) { return r.inTarget; }).length;

			// View mode tabs
			while (viewTabsEl.firstChild) viewTabsEl.removeChild(viewTabsEl.firstChild);
			[
				{ key: 'all', label: '全部跳板', count: allRows.length },
				{ key: 'chained', label: '已建链', count: chainedCount },
				{ key: 'group', label: '已在 ' + gName, count: inTargetCount }
			].forEach(function(tab) {
				const btn = E('button', {
					'type': 'button',
					'class': 'dd-chain-tab' + (state.viewMode === tab.key ? ' is-active' : '')
				}, [
					tab.label,
					E('span', { 'class': 'dd-chain-tab-cnt' }, String(tab.count))
				]);
				btn.addEventListener('click', function() {
					if (state.viewMode !== tab.key) {
						state.viewMode = tab.key;
						state.selectedRowKeys = {};
						state.sort.manual = false;
						state.sort.key = '';
						renderWorkbench();
					}
				});
				viewTabsEl.appendChild(btn);
			});

			const scopedRows = chainModel.scopeRowsByView(allRows, state.viewMode);
			const regionFacets = chainModel.regionFacetCounts(scopedRows);
			const subFacets = chainModel.subscriptionFacetCounts(scopedRows);
			const protoFacets = chainModel.protocolFacetCounts(scopedRows);

			if (state.filters.region && !regionFacets.some(function(f) { return f.key === state.filters.region; }))
				state.filters.region = '';
			if (state.filters.subscriptionId && !subFacets.some(function(f) { return f.key === state.filters.subscriptionId; }))
				state.filters.subscriptionId = '';
			if (state.filters.protocol && !protoFacets.some(function(f) { return f.key === state.filters.protocol; }))
				state.filters.protocol = '';

			// Quick action chip to probe unknown-region (or unprobed) jumps directly
			const unknownJumps = scopedRows.filter(function(r) { return r.jump && r.regionSource === 'unknown'; });
			const unprobedJumps = scopedRows.filter(function(r) { return r.jump && r.regionSource !== 'probed' && r.regionSource !== 'cached'; });
			let regionExtraBtn = null;
			if (unknownJumps.length > 0) {
				regionExtraBtn = E('button', {
					'type': 'button',
					'class': 'dd-chip dd-chip-probe',
					'title': '通过 daed 实测这批无地名跳板的真实出口国家与机房'
				}, '探测未知地区 (' + unknownJumps.length + ')');
				regionExtraBtn.disabled = state.busy;
				regionExtraBtn.addEventListener('click', function() {
					probeJumpRows(unknownJumps, '未知地区跳板');
				});
			} else if (unprobedJumps.length > 0 && state.viewMode === 'all') {
				regionExtraBtn = E('button', {
					'type': 'button',
					'class': 'dd-chip dd-chip-probe',
					'title': '批量实测尚未验证出口地区的跳板（并发 8 路，IPv4 优先约 3-5 秒）'
				}, '实测全部未验地区 (' + unprobedJumps.length + ')');
				regionExtraBtn.disabled = state.busy;
				regionExtraBtn.addEventListener('click', function() {
					probeJumpRows(unprobedJumps, '未验地区跳板');
				});
			}

			renderChips(regionChipsEl, regionFacets, state.filters.region, function(key) {
				state.filters.region = key;
				renderWorkbench();
			}, regionExtraBtn);

			subRowEl.style.display = subFacets.length > 2 ? '' : 'none';
			renderChips(subChipsEl, subFacets, state.filters.subscriptionId, function(key) {
				state.filters.subscriptionId = key;
				renderWorkbench();
			});

			protoRowEl.style.display = protoFacets.length > 2 ? '' : 'none';
			renderChips(protoChipsEl, protoFacets, state.filters.protocol, function(key) {
				state.filters.protocol = key;
				renderWorkbench();
			});

			const filtered = chainModel.filterWorkbenchRows(allRows, {
				viewMode: state.viewMode,
				region: state.filters.region,
				subscriptionId: state.filters.subscriptionId,
				protocol: state.filters.protocol,
				keyword: state.filters.keyword,
				hideDead: state.filters.hideDead
			});
			const effSort = effectiveSort(allRows);
			const sorted = chainModel.sortWorkbenchRows(filtered, effSort.key, effSort.dir);

			// Prune selections strictly to currently visible rows (100% WYSIWYG so
			// batch or destructive actions can never hit hidden rows)
			const visibleByKey = {};
			sorted.forEach(function(r) { visibleByKey[r.rowKey] = r; });
			Object.keys(state.selectedRowKeys).forEach(function(k) {
				if (!visibleByKey[k]) delete state.selectedRowKeys[k];
			});

			const selectedRows = Object.keys(state.selectedRowKeys).map(function(k) { return visibleByKey[k]; }).filter(Boolean);
			const selectedJumpRows = selectedRows.filter(function(r) { return !!r.jump && !r.isDuplicate; });
			const selectedChainRows = selectedRows.filter(function(r) { return !!r.chainNode; });
			const canAddGroup = selectedChainRows.some(function(r) { return !r.inTarget; });
			const canDelGroup = selectedChainRows.some(function(r) { return r.inTarget; });
			const currentDeadChains = allRows.filter(function(r) { return r.chainNode && r.chainTest && !r.chainTest.alive; });
			const visibleJumpRows = sorted.filter(function(r) { return !!r.jump && !r.isDuplicate; });

			tableMetaEl.textContent = '显示 ' + sorted.length + ' / ' + scopedRows.length + ' 条 · 已勾选 ' + selectedRows.length + ' 条';

			// Update button states & labels
			loginRefreshBtn.disabled = state.busy;
			selectAliveBtn.disabled = state.busy || !sorted.length;
			clearSelBtn.disabled = state.busy || !selectedRows.length;

			const probeTargetCount = selectedJumpRows.length || visibleJumpRows.length;
			probeJumpsBtn.style.display = state.viewMode === 'all' ? '' : 'none';
			probeJumpsBtn.disabled = state.busy || !probeTargetCount;
			probeJumpsBtn.textContent = selectedJumpRows.length
				? ('测所选跳板 (' + selectedJumpRows.length + ')')
				: ('测当前列表 (' + visibleJumpRows.length + ')');

			const unbuiltSelectedCount = selectedJumpRows.filter(function(r) { return !r.chainNode; }).length;
			const builtSelectedCount = selectedJumpRows.length - unbuiltSelectedCount;
			buildChainBtn.style.display = state.viewMode === 'all' ? '' : 'none';
			buildChainBtn.disabled = state.busy || !selectedJumpRows.length;
			if (!selectedJumpRows.length) {
				buildChainBtn.textContent = '建链并实测路由';
			} else if (unbuiltSelectedCount === 0) {
				buildChainBtn.textContent = '重测所选链 (' + builtSelectedCount + ')';
			} else if (builtSelectedCount > 0) {
				buildChainBtn.textContent = '补建 ' + unbuiltSelectedCount + ' 条并实测 (' + selectedJumpRows.length + ')';
			} else {
				buildChainBtn.textContent = '建链并实测 (' + unbuiltSelectedCount + ')';
			}

			const visibleChainRows = sorted.filter(function(r) { return !!r.chainNode; });
			retestChainsBtn.style.display = (state.viewMode !== 'all' && visibleChainRows.length) ? '' : 'none';
			retestChainsBtn.disabled = state.busy || !visibleChainRows.length;
			retestChainsBtn.textContent = selectedChainRows.length
				? ('重测所选链 (' + selectedChainRows.length + ')')
				: ('重测当前链 (' + visibleChainRows.length + ')');

			addGroupBtn.textContent = '加入 ' + gName;
			addGroupBtn.style.display = (state.viewMode !== 'group' && (state.viewMode === 'chained' || canAddGroup)) ? '' : 'none';
			addGroupBtn.disabled = state.busy || !canAddGroup;
			delGroupBtn.textContent = '移出 ' + gName;
			delGroupBtn.style.display = (state.viewMode === 'group' || canDelGroup) ? '' : 'none';
			delGroupBtn.disabled = state.busy || !canDelGroup;
			pruneDeadBtn.style.display = currentDeadChains.length ? '' : 'none';
			pruneDeadBtn.disabled = state.busy || !currentDeadChains.length;
			pruneDeadBtn.textContent = '清理死链 (' + currentDeadChains.length + ')';
			delChainsBtn.style.display = selectedChainRows.length ? '' : 'none';
			delChainsBtn.disabled = state.busy || !selectedChainRows.length;
			delChainsBtn.textContent = '删除所选链 (' + selectedChainRows.length + ')';

			// Render table while preserving scroll position across checkbox toggles
			const prevScrollTop = tableWrap.scrollTop;
			const prevScrollLeft = tableWrap.scrollLeft;
			while (tableWrap.firstChild) tableWrap.removeChild(tableWrap.firstChild);
			if (!allRows.length) {
				tableWrap.appendChild(E('div', { 'class': 'dd-chain-empty' },
					token ? '全部订阅里没有可用的跳板节点。' : '请先点击右上角“刷新”登录 daed 加载订阅跳板。'));
				return;
			}
			if (!sorted.length) {
				const emptyMsg = state.viewMode === 'group'
					? ('当前落地还没有加入 ' + gName + ' 的链式节点。切换到“已建链”勾选最优节点后加入 ' + gName + '。')
					: (state.viewMode === 'chained'
						? '当前落地还没有链式节点。切换到“全部跳板”勾选跳板后点击“建链并实测路由”。'
						: '当前筛选条件没有匹配到跳板，请切换地区标签或清空搜索词。');
				tableWrap.appendChild(E('div', { 'class': 'dd-chain-empty' }, emptyMsg));
				return;
			}

			// Master checkbox
			const visibleSelected = sorted.filter(function(r) { return !!state.selectedRowKeys[r.rowKey]; }).length;
			const masterChk = E('input', { 'type': 'checkbox', 'title': '全选 / 取消当前列表' });
			masterChk.checked = visibleSelected > 0 && visibleSelected === sorted.length;
			masterChk.indeterminate = visibleSelected > 0 && visibleSelected < sorted.length;
			masterChk.addEventListener('change', function() {
				sorted.forEach(function(r) {
					if (masterChk.checked)
						state.selectedRowKeys[r.rowKey] = true;
					else
						delete state.selectedRowKeys[r.rowKey];
				});
				renderWorkbench();
			});

			function sortTh(label, colKey, tip) {
				const active = effSort.key === colKey;
				const arrow = active ? (effSort.dir === 'asc' ? '▲' : '▼') : '⇅';
				const th = E('th', {
					'class': 'dd-sort-th' + (active ? ' is-sorted' : ''),
					'title': tip || ('按“' + label + '”排序')
				}, [
					label,
					E('span', { 'class': 'dd-sort-ind' }, arrow)
				]);
				th.addEventListener('click', function() { toggleSort(colKey); });
				return th;
			}

			const trs = sorted.map(function(r) {
				const chk = E('input', { 'type': 'checkbox' });
				chk.checked = !!state.selectedRowKeys[r.rowKey];
				chk.addEventListener('change', function() {
					if (chk.checked)
						state.selectedRowKeys[r.rowKey] = true;
					else
						delete state.selectedRowKeys[r.rowKey];
					renderWorkbench();
				});

				const t1 = formatLatencyCell(r.jumpTest, r.isOrphan ? '—' : '未测', r.t1Tier);
				const tTotal = r.chainNode ? formatLatencyCell(r.chainTest, '未测', r.routeTier) : { text: '—', cls: '', title: '' };
				const hop2 = formatHop2Cell(r);
				const route = formatRouteCell(r);

				let statusElCell;
				if (r.exitSameAsJump) {
					statusElCell = E('span', {
						'class': 'dd-pill dd-pill-warn',
						'title': '链式实测出口 IP 与跳板直连出口 IP 相同（' + r.chainExitIp + '），可能未经过落地'
					}, '出口异常');
				} else if (r.inTarget) {
					const bothOther = r.otherGroups && r.otherGroups.length;
					statusElCell = E('span', {
						'class': 'dd-pill dd-pill-target',
						'title': bothOther ? ('此链式节点同时在 ' + gName + ' 及 ' + r.otherGroups.join('、') + ' 分组中') : ''
					}, bothOther ? ('已在 ' + gName + ' · 同在 ' + r.otherGroups.join('/')) : ('已在 ' + gName));
				} else if (r.chainNode && r.otherGroups && r.otherGroups.length) {
					statusElCell = E('span', {
						'class': 'dd-pill dd-pill-chained',
						'title': '此链式节点当前已加入分组：' + r.otherGroups.join('、')
					}, '在 ' + r.otherGroups.join('/'));
				} else if (r.chainNode) {
					statusElCell = E('span', { 'class': 'dd-pill dd-pill-chained' }, '已建链');
				} else {
					statusElCell = E('span', { 'class': 'dd-pill dd-pill-muted' }, '—');
				}

				const subLine = [ r.protocol, r.subscriptionTag ].filter(Boolean).join(' · ')
					+ (r.isOrphan ? ' · 原跳板已不在订阅中' : '')
					+ (r.isDuplicate ? ' · 同跳板重复链' : '');

				const chainTip = [
					tTotal.title,
					r.chainExitIp ? ('端到端出口 IP: ' + r.chainExitIp + (r.chainExitColo ? (' (' + r.chainExitLoc + '·' + r.chainExitColo + ')') : '')) : ''
				].filter(Boolean).join('\n');

				return E('tr', { 'class': r.inTarget ? 'is-in-target' : '' }, [
					E('td', { 'class': 'dd-chain-chk' }, chk),
					E('td', {}, [
						E('div', { 'class': 'dd-chain-node-main' }, r.name),
						E('div', { 'class': 'dd-chain-node-sub' }, subLine)
					]),
					E('td', {}, formatRegionBadge(r)),
					E('td', { 'class': 'dd-chain-num-col ' + t1.cls, 'title': t1.title }, t1.text),
					E('td', { 'class': 'dd-chain-num-col ' + tTotal.cls, 'title': chainTip }, tTotal.text),
					E('td', { 'class': 'dd-chain-num-col ' + hop2.cls, 'title': hop2.title }, hop2.text),
					E('td', { 'class': 'dd-chain-num-col ' + route.cls, 'title': route.title }, route.text),
					E('td', {}, statusElCell)
				]);
			});

			tableWrap.appendChild(E('table', { 'class': 'dd-chain-table' }, [
				E('thead', {}, E('tr', {}, [
					E('th', { 'class': 'dd-chain-chk' }, masterChk),
					sortTh('跳板节点（协议 · 订阅）', 'name', '按节点名排序'),
					sortTh('出口地区', 'region', '按出口地区排序（实测优先）'),
					sortTh('跳板 T1', 't1', '按跳板纯 1-RTT 延迟排序（存活优先，不可用垫底）'),
					sortTh('链式 T总', 'ttotal', '按链式端到端纯 1-RTT 排序（存活优先，不可用垫底）'),
					sortTh('跳→落 T2', 'hop2', '按第二跳物理距离（T总 - T1，纯 1-RTT）排序'),
					sortTh('物理路由', 'route', '按物理直顺 / 绕路冗余排序（直顺优先）'),
					sortTh('状态', 'status', '按分组状态 / 已建链 / 未建链排序')
				])),
				E('tbody', {}, trs)
			]));
			tableWrap.scrollTop = prevScrollTop;
			tableWrap.scrollLeft = prevScrollLeft;
		}

		function renderAll() {
			renderWorkbench();
		}

		async function fetchCachedLatencies(ids) {
			const unique = dedupeIds(ids);
			if (!unique.length)
				return;
			try {
				if (state.legacyLatencyApi) {
					const legacy = await api(chainModel.GQL.NODE_LATENCIES_LEGACY, { ids: unique });
					mergeLatencyResults(legacy.nodeLatencies);
					return;
				}
				const cached = await api(chainModel.GQL.NODE_LATENCIES, { ids: unique, cachedOnly: true });
				mergeLatencyResults(cached.nodeLatencies);
			} catch (error) {
				if (isLegacySchemaError(error)) {
					state.legacyLatencyApi = true;
					try {
						const fallback = await api(chainModel.GQL.NODE_LATENCIES_LEGACY, { ids: unique });
						mergeLatencyResults(fallback.nodeLatencies);
					} catch (e) {}
				}
			}
		}

		async function runProbes(ids, label) {
			const unique = dedupeIds(ids);
			if (!unique.length)
				return [];
			setStatus('正在实测 ' + unique.length + ' 个节点（' + label + '）…');
			try {
				if (state.legacyLatencyApi) {
					const legacy = await api(chainModel.GQL.TEST_LATENCIES_LEGACY, { ids: unique });
					mergeLatencyResults(legacy.testNodeLatencies);
					return legacy.testNodeLatencies || [];
				}
				const res = await api(chainModel.GQL.TEST_LATENCIES, { ids: unique });
				mergeLatencyResults(res.testNodeLatencies);
				return res.testNodeLatencies || [];
			} catch (error) {
				if (isLegacySchemaError(error)) {
					state.legacyLatencyApi = true;
					const fallback = await api(chainModel.GQL.TEST_LATENCIES_LEGACY, { ids: unique });
					mergeLatencyResults(fallback.testNodeLatencies);
					return fallback.testNodeLatencies || [];
				}
				throw error;
			}
		}

		async function refreshState() {
			const data = await Promise.all([
				api(chainModel.GQL.GROUPS),
				api(chainModel.GQL.SUBSCRIPTIONS),
				api(chainModel.GQL.NODES)
			]);
			state.groups = chainModel.orderTargetGroups(data[0].groups || []);
			state.groups.forEach(rememberGroupSubRegex);
			const picked = currentGroup();
			if (picked && picked.name !== state.targetGroupName) {
				state.targetGroupName = picked.name;
				safeSetStorage(TARGET_GROUP_KEY, picked.name);
			}
			const rawSubs = data[1].subscriptions || [];
			state.subscriptions = rawSubs.map(function(s) {
				return {
					id: s.id,
					tag: String(s.tag || '').trim() || ('订阅 ' + s.id),
					count: ((s.nodes && s.nodes.edges) || []).length
				};
			});
			state.all = (data[2].nodes && data[2].nodes.edges) || [];
			state.chain = state.all.filter(chainModel.isChainNode);
			state.jumps = chainModel.collectJumpNodes(rawSubs);
			state.jumpLookup = chainModel.buildJumpLookup(state.jumps);

			syncLandingForGroup(picked, false);

			// First paint immediately, then hydrate daed in-memory cache without forcing probes
			renderAll();
			const probeIds = dedupeIds(
				state.chain.map(function(n) { return n.id; })
					.concat(state.jumps.map(function(j) { return j.id; }))
			);
			await fetchCachedLatencies(probeIds);
			renderAll();
		}

		async function probeJumpRows(rows, label) {
			const jumpIds = dedupeIds((rows || []).map(function(r) { return r.jump ? r.jump.id : ''; }));
			if (!jumpIds.length)
				return;
			setBusy(true);
			try {
				const results = await runProbes(jumpIds, label || '跳板延迟与出口地区');
				const alive = results.filter(function(r) { return r.alive; }).length;
				const located = results.filter(function(r) { return r.alive && r.exitLoc; }).length;
				renderAll();
				setStatus(
					'跳板实测完成：' + alive + '/' + jumpIds.length + ' 存活'
					+ (located ? ('，已校准 ' + located + ' 条真实出口地区') : '') + '。',
					alive ? 'ok' : 'err'
				);
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function buildAndTestSelected() {
			const check = chainModel.validateLandingLink(landingInput.value);
			if (!check.ok) {
				setStatus(check.error, 'err');
				return;
			}
			const snap = buildModelSnapshot();
			const byKey = {};
			snap.rows.forEach(function(r) { byKey[r.rowKey] = r; });
			const chosenRows = Object.keys(state.selectedRowKeys)
				.map(function(k) { return byKey[k]; })
				.filter(function(r) { return r && r.jump && !r.isDuplicate; });
			if (!chosenRows.length) {
				setStatus('请先勾选至少一条跳板节点。', 'err');
				return;
			}

			// Skip already-known dead jumps automatically so we don't pollute daed with dead chains
			const usableRows = chosenRows.filter(function(r) { return !(r.jumpTest && !r.jumpTest.alive); });
			const skippedDead = chosenRows.length - usableRows.length;
			if (!usableRows.length) {
				setStatus('所选跳板均已测出不可用，请勾选存活或未测跳板后再建链。', 'err');
				return;
			}

			const customLabel = chainModel.sanitizeLabel(labelInput.value);
			const effectiveLabel = chainModel.resolveLandingLabel(check.normalized, customLabel);
			if (customLabel !== labelInput.value.trim())
				labelInput.value = customLabel;
			safeSetStorage(labelStorageKey(currentGroupName()), customLabel);

			setBusy(true);
			setStatus('正在同步节点并准备建链…');
			try {
				await refreshState();
				const freshSnap = buildModelSnapshot();
				const existingByJumpId = {};
				freshSnap.rows.forEach(function(r) {
					if (r.jump && r.chainNode)
						existingByJumpId[r.jump.id] = r.chainNode;
				});

				const toCreate = [];
				const targetChainIds = [];
				const targetJumpIds = [];
				const stamp = Date.now().toString(36);

				usableRows.forEach(function(r, idx) {
					targetJumpIds.push(r.jump.id);
					const existed = existingByJumpId[r.jump.id];
					if (existed) {
						targetChainIds.push(existed.id);
						return;
					}
					toCreate.push({
						link: chainModel.buildChainLink(check.normalized, customLabel, r.jump.link),
						tag: chainModel.makeChainTag(effectiveLabel, stamp, idx + 1)
					});
				});

				const importErrors = [];
				let createdCount = 0;
				if (toCreate.length) {
					setStatus('正在导入 ' + toCreate.length + ' 条新链式节点…');
					const imported = await api(chainModel.GQL.IMPORT_NODES, { args: toCreate });
					(imported.importNodes || []).forEach(function(item) {
						if (item.error)
							importErrors.push(item.error);
						if (item.node && item.node.id) {
							targetChainIds.push(item.node.id);
							createdCount++;
						}
					});
				}
				if (!targetChainIds.length)
					throw new Error('链式节点导入失败：' + (importErrors.join('; ') || '没有可用节点'));

				await runProbes(targetChainIds.concat(targetJumpIds), '链式端到端 + 跳板对照');
				await refreshState();

				const uniqChains = dedupeIds(targetChainIds);
				const alive = uniqChains.filter(function(id) { return state.tests[id] && state.tests[id].alive; }).length;
				const reused = usableRows.length - toCreate.length;
				setStatus(
					'已建链 ' + createdCount + ' 条'
					+ (reused ? ('（复用 ' + reused + ' 条）') : '')
					+ (skippedDead ? ('，自动跳过 ' + skippedDead + ' 条不可用跳板') : '')
					+ '；端到端存活 ' + alive + '/' + uniqChains.length
					+ '。可切到“已建链”或点“物理路由 / 链式 T总”表头挑选物理直顺的最优节点加入 ' + currentGroupName() + '。'
					+ (importErrors.length ? (' 失败：' + importErrors.join('; ')) : ''),
					alive ? 'ok' : 'err'
				);
			} catch (error) {
				setStatus(error.message || String(error), 'err');
				try { await refreshState(); } catch (e) {}
			} finally {
				setBusy(false);
			}
		}

		async function retestChains() {
			const snap = buildModelSnapshot();
			const visible = chainModel.filterWorkbenchRows(snap.rows, {
				viewMode: state.viewMode,
				region: state.filters.region,
				subscriptionId: state.filters.subscriptionId,
				protocol: state.filters.protocol,
				keyword: state.filters.keyword,
				hideDead: state.filters.hideDead
			});
			const byKey = {};
			visible.forEach(function(r) { byKey[r.rowKey] = r; });
			const selectedChainRows = Object.keys(state.selectedRowKeys)
				.map(function(k) { return byKey[k]; })
				.filter(function(r) { return r && r.chainNode; });
			const targetRows = selectedChainRows.length
				? selectedChainRows
				: visible.filter(function(r) { return !!r.chainNode; });
			if (!targetRows.length)
				return;
			setBusy(true);
			try {
				const chainIds = targetRows.map(function(r) { return r.chainNode.id; });
				const jumpIds = targetRows.map(function(r) { return r.jump ? r.jump.id : ''; }).filter(Boolean);
				await runProbes(chainIds.concat(jumpIds), '链式端到端 + 跳板对照');
				renderAll();
				const alive = chainIds.filter(function(id) { return state.tests[id] && state.tests[id].alive; }).length;
				setStatus('对照重测完成：' + alive + '/' + chainIds.length + ' 条链式节点存活。', alive ? 'ok' : 'err');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function unbindGroupSubscriptions() {
			const grp = currentGroup();
			if (!grp) return;
			const gName = grp.name;
			const lock = chainModel.analyzeGroupLockState(grp);
			if (!lock.canUnbindSubs) {
				setStatus('拒绝解绑：' + gName + ' 中没有手工/链式节点，解绑订阅会导致 ' + gName + ' 为空。', 'err');
				return;
			}
			const names = lock.boundSubs.map(formatSubSummary).join('、');
			if (!window.confirm('确定从 ' + gName + ' 解绑普通订阅（' + names + '）并重载 daed？解绑后 ' + gName + ' 将仅保留 ' + lock.chainInGroupCount + ' 条链式节点（纯链式锁定）；重载期间局域网 IPv4 短暂断网数秒。'))
				return;
			setBusy(true);
			rememberGroupSubRegex(grp);
			setStatus('正在解绑 ' + gName + ' 普通订阅并重载 daed…');
			try {
				await api(chainModel.GQL.GROUP_DEL_SUBSCRIPTIONS, { id: grp.id, subscriptionIDs: lock.boundSubIds });
				await api(chainModel.GQL.RUN);
				await refreshState();
				setStatus('已解绑 ' + gName + ' 普通订阅，进入“纯链式锁定”模式。', 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
				try { await refreshState(); } catch (e) {}
			} finally {
				setBusy(false);
			}
		}

		function openRestoreSubscriptionModal() {
			const grp = currentGroup();
			if (!grp || !state.subscriptions.length) return;
			const gName = grp.name;
			const lock = chainModel.analyzeGroupLockState(grp);
			const boundSet = {};
			lock.boundSubIds.forEach(function(id) { boundSet[id] = true; });
			const candidates = state.subscriptions.filter(function(s) { return !boundSet[s.id]; });
			if (!candidates.length) {
				setStatus('全部订阅均已绑定在 ' + gName + ' 中。');
				return;
			}
			const checks = candidates.map(function(s, idx) {
				const chk = E('input', { 'type': 'checkbox', 'style': '-webkit-appearance:checkbox;appearance:checkbox;accent-color:#4aa065;width:15px;height:15px;margin:0 8px 0 0;flex:0 0 auto;cursor:pointer' });
				chk.checked = idx === 0;
				return { sub: s, chk: chk };
			});
			const savedRegex = safeGetStorage(subRegexStorageKey(gName));
			const regexInput = E('input', {
				'class': 'cbi-input-text',
				'type': 'text',
				'style': 'width:100%;margin-top:4px',
				'placeholder': '留空匹配全部节点（如 nonus 建议填 台湾|TW|Taiwan，proxy 建议填 \\|）',
				'value': savedRegex
			});
			const cancelBtn = E('button', { 'class': 'btn cbi-button', 'type': 'button' }, '取消');
			const okBtn = E('button', { 'class': 'btn cbi-button cbi-button-positive', 'type': 'button' }, '绑定并重载 daed');
			cancelBtn.addEventListener('click', function() { ui.hideModal(); });
			okBtn.addEventListener('click', async function() {
				const subIds = checks.filter(function(c) { return c.chk.checked; }).map(function(c) { return c.sub.id; });
				if (!subIds.length)
					return;
				const rx = String(regexInput.value || '').trim();
				if (rx)
					safeSetStorage(subRegexStorageKey(gName), rx);
				ui.hideModal();
				setBusy(true);
				setStatus('正在将所选订阅绑回 ' + gName + ' 并重载 daed…');
				try {
					const vars = { id: grp.id, subscriptionIDs: subIds };
					if (rx)
						vars.nameFilterRegex = rx;
					await api(chainModel.GQL.GROUP_ADD_SUBSCRIPTIONS, vars);
					await api(chainModel.GQL.RUN);
					await refreshState();
					setStatus('已恢复 ' + gName + ' 订阅兜底并生效（现在可以安全移出或删除全部链式节点）。', 'ok');
				} catch (error) {
					setStatus(error.message || String(error), 'err');
					try { await refreshState(); } catch (e) {}
				} finally {
					setBusy(false);
				}
			});
			ui.showModal('恢复 ' + gName + ' 订阅兜底', [
				E('p', {}, '选择要绑回 ' + gName + ' 的订阅（绑定后可安全移除全部链式节点，重载 daed 期间局域网 IPv4 会短暂断网数秒）：'),
				E('div', { 'style': 'margin:10px 0;display:flex;flex-direction:column;gap:6px' }, checks.map(function(item) {
					return E('label', { 'style': 'display:flex;align-items:center;cursor:pointer' }, [
						item.chk,
						item.sub.tag + '（' + item.sub.count + ' 个节点）'
					]);
				})),
				E('div', { 'style': 'margin:10px 0' }, [
					E('label', { 'style': 'font-size:12px;font-weight:600;display:block' }, '名称筛选正则（可选，防止合规组混入非目标地区节点）'),
					regexInput
				]),
				E('div', { 'class': 'right' }, [ cancelBtn, ' ', okBtn ])
			]);
		}

		function confirmAddToGroup(gName, ids, deadOrUntested, lock) {
			if (!lock.boundSubs.length) {
				const warn = deadOrUntested ? ('\n注意：其中有 ' + deadOrUntested + ' 条尚未测速或不可用。') : '';
				return Promise.resolve(
					window.confirm('确定将 ' + ids.length + ' 条链式节点加入 ' + gName + ' 并重载 daed？重载期间局域网 IPv4 会短暂断网数秒。' + warn)
						? { ok: true, unbindSubs: false }
						: { ok: false, unbindSubs: false }
				);
			}
			return new Promise(function(resolve) {
				const names = lock.boundSubs.map(formatSubSummary).join('、');
				const unbindChk = E('input', { 'type': 'checkbox', 'style': '-webkit-appearance:checkbox;appearance:checkbox;accent-color:#4aa065;width:15px;height:15px;margin:2px 8px 0 0;flex:0 0 auto;cursor:pointer' });
				unbindChk.checked = true;
				const cancelBtn = E('button', { 'class': 'btn cbi-button', 'type': 'button' }, '取消');
				const okBtn = E('button', { 'class': 'btn cbi-button cbi-button-positive', 'type': 'button' }, '确认并应用');
				cancelBtn.addEventListener('click', function() {
					ui.hideModal();
					resolve({ ok: false, unbindSubs: false });
				});
				okBtn.addEventListener('click', function() {
					const unbind = unbindChk.checked;
					ui.hideModal();
					resolve({ ok: true, unbindSubs: unbind });
				});
				const body = [
					E('p', {}, '将把 ' + ids.length + ' 条链式节点加入 ' + gName + ' 并重载 daed（局域网 IPv4 会短暂断网数秒）。')
				];
				if (deadOrUntested) {
					body.push(E('p', { 'style': 'color:#d96d6d' }, '注意：所选节点中有 ' + deadOrUntested + ' 条尚未测速或不可用。'));
				}
				body.push(E('label', { 'style': 'display:flex;align-items:flex-start;margin:10px 0;cursor:pointer;line-height:1.45' }, [
					unbindChk,
					E('span', {}, '同步解绑 ' + gName + ' 当前普通订阅（' + names + '，' + lock.subMatchedCount + ' 条直连节点），进入“纯链式锁定”（推荐：避免 min_moving_avg 下直连节点抢流量导致出口 IP 漂移）')
				]));
				body.push(E('div', { 'class': 'right' }, [ cancelBtn, ' ', okBtn ]));
				ui.showModal('加入 ' + gName + ' 并生效', body);
			});
		}

		async function addSelectedToGroup() {
			const grp = currentGroup();
			if (!grp) return;
			const gName = grp.name;
			const snap = buildModelSnapshot();
			const ids = snap.rows
				.filter(function(r) { return state.selectedRowKeys[r.rowKey] && r.chainNode && !r.inTarget; })
				.map(function(r) { return r.chainNode.id; });
			if (!ids.length) return;
			const deadOrUntested = ids.filter(function(id) { return !state.tests[id] || !state.tests[id].alive; }).length;
			const lock = chainModel.analyzeGroupLockState(grp);
			const choice = await confirmAddToGroup(gName, ids, deadOrUntested, lock);
			if (!choice.ok)
				return;
			setBusy(true);
			if (choice.unbindSubs)
				rememberGroupSubRegex(grp);
			setStatus(choice.unbindSubs ? ('正在加入 ' + gName + '、解绑普通订阅并重载 daed…') : ('正在加入 ' + gName + ' 并重载 daed…'));
			try {
				await api(chainModel.GQL.GROUP_ADD_NODES, { id: grp.id, nodeIDs: ids });
				if (choice.unbindSubs && lock.boundSubIds.length)
					await api(chainModel.GQL.GROUP_DEL_SUBSCRIPTIONS, { id: grp.id, subscriptionIDs: lock.boundSubIds });
				await api(chainModel.GQL.RUN);
				await refreshState();
				setStatus(
					choice.unbindSubs
						? ('已将 ' + ids.length + ' 条链式节点加入 ' + gName + ' 并解绑普通订阅（纯链式锁定已生效）。')
						: ('已将 ' + ids.length + ' 条链式节点加入 ' + gName + ' 并生效。'),
					'ok'
				);
			} catch (error) {
				setStatus(error.message || String(error), 'err');
				try { await refreshState(); } catch (e) {}
			} finally {
				setBusy(false);
			}
		}

		async function removeSelectedFromGroup() {
			const grp = currentGroup();
			if (!grp) return;
			const gName = grp.name;
			const snap = buildModelSnapshot();
			const ids = snap.rows
				.filter(function(r) { return state.selectedRowKeys[r.rowKey] && r.chainNode && r.inTarget; })
				.map(function(r) { return r.chainNode.id; });
			const guard = chainModel.canRemoveFromGroup(grp, ids);
			if (!guard.groupRemoveIds.length) return;
			if (!guard.ok) {
				setStatus('拒绝操作：移出后 ' + gName + ' 分组将为空；请先为 ' + gName + ' 绑定可用订阅兜底或添加其他节点后再移出。', 'err');
				return;
			}
			if (!window.confirm('确定将 ' + guard.groupRemoveIds.length + ' 条链式节点移出 ' + gName + '（节点仍保留在列表中）并重载 daed？重载期间局域网 IPv4 会短暂断网数秒。'))
				return;
			setBusy(true);
			setStatus('正在从 ' + gName + ' 移出并重载 daed…');
			try {
				await api(chainModel.GQL.GROUP_DEL_NODES, { id: grp.id, nodeIDs: guard.groupRemoveIds });
				await api(chainModel.GQL.RUN);
				await refreshState();
				setStatus('已从 ' + gName + ' 移出 ' + guard.groupRemoveIds.length + ' 条链式节点并生效。', 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
				try { await refreshState(); } catch (e) {}
			} finally {
				setBusy(false);
			}
		}

		async function deleteChainNodes(ids, desc) {
			const unique = dedupeIds(ids);
			if (!unique.length) return;
			const guard = chainModel.canDeleteNodesAcrossGroups(state.groups, unique);
			if (!guard.ok) {
				setStatus('拒绝删除：包含分组 ' + guard.blockedGroups.join('、') + ' 的最后可用成员，删除后该分组将为空；请先为对应分组恢复订阅兜底。', 'err');
				return;
			}
			const affected = guard.affectedGroups;
			const affectedDesc = affected.map(function(a) { return a.group.name + '（' + a.removeIds.length + ' 条）'; }).join('、');
			const confirmText = '确定' + desc + '（共 ' + unique.length + ' 条链式节点）？'
				+ (affected.length ? ('其中部分节点在分组 ' + affectedDesc + ' 中，将同步摘除并重载 daed（局域网 IPv4 短暂断网数秒）。') : '这些节点未在任何分组中，不会重载 daed 或断网。');
			if (!window.confirm(confirmText))
				return;
			setBusy(true);
			setStatus('正在删除 ' + unique.length + ' 条链式节点…');
			try {
				for (let i = 0; i < affected.length; i++) {
					await api(chainModel.GQL.GROUP_DEL_NODES, { id: affected[i].group.id, nodeIDs: affected[i].removeIds });
				}
				await api(chainModel.GQL.REMOVE_NODES, { ids: unique });
				if (affected.length)
					await api(chainModel.GQL.RUN);
				unique.forEach(function(id) { delete state.tests[id]; });
				await refreshState();
				setStatus(affected.length ? ('已删除 ' + unique.length + ' 条链式节点并同步重载 daed。') : ('已删除 ' + unique.length + ' 条链式节点。'), 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
				try { await refreshState(); } catch (e) {}
			} finally {
				setBusy(false);
			}
		}

		// ---- Events ----
		toggleSecretBtn.addEventListener('click', function() {
			const masked = landingInput.type === 'password';
			landingInput.type = masked ? 'text' : 'password';
			toggleSecretBtn.textContent = masked ? '隐藏' : '显示';
		});
		landingInput.addEventListener('input', function() {
			const frag = chainModel.extractFragment(landingInput.value);
			if (frag && !labelInput.value)
				labelInput.value = chainModel.sanitizeLabel(frag);
			renderWorkbench();
		});
		searchInput.addEventListener('input', function() {
			state.filters.keyword = searchInput.value;
			renderWorkbench();
		});
		hideDeadChk.addEventListener('change', function() {
			state.filters.hideDead = hideDeadChk.checked;
			renderWorkbench();
		});

		selectAliveBtn.addEventListener('click', function() {
			const snap = buildModelSnapshot();
			const visible = chainModel.filterWorkbenchRows(snap.rows, {
				viewMode: state.viewMode,
				region: state.filters.region,
				subscriptionId: state.filters.subscriptionId,
				protocol: state.filters.protocol,
				keyword: state.filters.keyword,
				hideDead: state.filters.hideDead
			});
			state.selectedRowKeys = {};
			visible.forEach(function(r) {
				const alive = (state.viewMode === 'chained' || state.viewMode === 'group')
					? r.chainAlive
					: (r.chainNode && r.chainTest ? r.chainAlive : r.jumpAlive);
				if (alive)
					state.selectedRowKeys[r.rowKey] = true;
			});
			renderWorkbench();
		});

		clearSelBtn.addEventListener('click', function() {
			state.selectedRowKeys = {};
			renderWorkbench();
		});

		probeJumpsBtn.addEventListener('click', function() {
			const snap = buildModelSnapshot();
			const byKey = {};
			snap.rows.forEach(function(r) { byKey[r.rowKey] = r; });
			const selected = Object.keys(state.selectedRowKeys)
				.map(function(k) { return byKey[k]; })
				.filter(function(r) { return r && r.jump && !r.isDuplicate; });
			if (selected.length) {
				probeJumpRows(selected, '所选跳板延迟与出口地区');
				return;
			}
			const visible = chainModel.filterWorkbenchRows(snap.rows, {
				viewMode: state.viewMode,
				region: state.filters.region,
				subscriptionId: state.filters.subscriptionId,
				protocol: state.filters.protocol,
				keyword: state.filters.keyword,
				hideDead: state.filters.hideDead
			}).filter(function(r) { return !!r.jump; });
			probeJumpRows(visible, '当前列表跳板延迟与出口地区');
		});

		buildChainBtn.addEventListener('click', function() {
			const snap = buildModelSnapshot();
			const byKey = {};
			snap.rows.forEach(function(r) { byKey[r.rowKey] = r; });
			const chosen = Object.keys(state.selectedRowKeys)
				.map(function(k) { return byKey[k]; })
				.filter(function(r) { return r && r.jump && !r.isDuplicate; });
			if (chosen.length && chosen.every(function(r) { return !!r.chainNode; })) {
				retestChains();
				return;
			}
			buildAndTestSelected();
		});
		retestChainsBtn.addEventListener('click', retestChains);
		addGroupBtn.addEventListener('click', addSelectedToGroup);
		delGroupBtn.addEventListener('click', removeSelectedFromGroup);

		pruneDeadBtn.addEventListener('click', function() {
			const snap = buildModelSnapshot();
			const deadIds = snap.rows
				.filter(function(r) { return r.chainNode && r.chainTest && !r.chainTest.alive; })
				.map(function(r) { return r.chainNode.id; });
			deleteChainNodes(deadIds, '清理不可用链式节点');
		});

		delChainsBtn.addEventListener('click', function() {
			const snap = buildModelSnapshot();
			const ids = snap.rows
				.filter(function(r) { return state.selectedRowKeys[r.rowKey] && r.chainNode; })
				.map(function(r) { return r.chainNode.id; });
			deleteChainNodes(ids, '删除所选链式节点');
		});

		loginRefreshBtn.addEventListener('click', function() {
			setBusy(true);
			setStatus('正在同步 daed…');
			ensureToken().then(function() { return refreshState(); }).then(function() {
				setStatus('已同步 daed 订阅与节点状态。', 'ok');
			}).catch(function(error) {
				setStatus(error.message || String(error), 'err');
			}).finally(function() { setBusy(false); });
		});

		subRowEl.appendChild(E('span', { 'class': 'dd-chain-filter-label' }, '订阅'));
		subRowEl.appendChild(subChipsEl);
		protoRowEl.appendChild(E('span', { 'class': 'dd-chain-filter-label' }, '协议'));
		protoRowEl.appendChild(protoChipsEl);

		const page = E('div', { 'class': 'dd-wrap dd-chain' }, [
			E('style', {}, styles.CSS + CHAIN_CSS),
			E('div', { 'class': 'dd-card dd-chain-card' }, [
				E('div', { 'class': 'dd-chain-head' }, [
					E('div', { 'style': 'display:inline-flex;align-items:center;flex-wrap:wrap;gap:8px' }, [
						E('h4', { 'class': 'dd-card-title' }, '1. 目标出口组与固定落地'),
						groupTabsEl
					]),
					E('div', { 'class': 'dd-chain-toolbar-right' }, [ groupMetaEl, openDaedLink, loginRefreshBtn ])
				]),
				E('div', { 'class': 'dd-chain-landing-grid' }, [
					E('div', { 'class': 'dd-chain-field' }, [
						E('span', { 'class': 'dd-chain-field-label' }, '固定 SOCKS5 落地链接'),
						E('div', { 'class': 'dd-chain-secret-row' }, [ landingInput, toggleSecretBtn ])
					]),
					E('div', { 'class': 'dd-chain-field' }, [
						E('span', { 'class': 'dd-chain-field-label' }, '落地备注（可选）'),
						labelInput
					])
				]),
				landingFootEl,
				groupLockWrap,
				otherLandingWrap
			]),
			E('div', { 'class': 'dd-card dd-chain-card' }, [
				E('div', { 'class': 'dd-chain-head' }, [
					viewTabsEl,
					tableMetaEl
				]),
				E('div', { 'class': 'dd-chain-filters' }, [
					E('div', { 'class': 'dd-chain-filter-row' }, [
						E('span', { 'class': 'dd-chain-filter-label' }, '地区'),
						regionChipsEl
					]),
					subRowEl,
					protoRowEl,
					E('div', { 'class': 'dd-chain-filter-row' }, [
						E('span', { 'class': 'dd-chain-filter-label' }, '筛选'),
						searchInput,
						E('label', { 'class': 'dd-chain-toggle' }, [ hideDeadChk, '隐藏不可用' ])
					])
				]),
				E('div', { 'class': 'dd-chain-toolbar' }, [
					selectAliveBtn,
					clearSelBtn,
					E('div', { 'class': 'dd-chain-toolbar-right' }, [
						probeJumpsBtn,
						buildChainBtn,
						retestChainsBtn,
						addGroupBtn,
						delGroupBtn,
						pruneDeadBtn,
						delChainsBtn
					])
				]),
				statusEl,
				tableWrap
			])
		]);

		if (token) {
			refreshState().then(function() {
				setStatus('已连接 daed（首屏仅读内存与本地实测缓存，点“测跳板”或“探测未知地区”触发实测）。', 'ok');
			}).catch(function(error) {
				setStatus(error.message || String(error), 'err');
			});
		} else {
			setStatus('尚未登录 daed；点击右上角“刷新”加载订阅与节点。');
		}
		renderAll();
		return page;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
