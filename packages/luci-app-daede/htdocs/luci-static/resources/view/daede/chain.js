// SPDX-License-Identifier: Apache-2.0

'use strict';
'require uci';
'require ui';
'require view';
'require view.daede.backend as backend';
'require view.daede.chain-model as chainModel';
'require view.daede.daed-session as daedSession';
'require view.daede.styles as styles';

const CHAIN_CSS = [
	'.dd-chain{width:100%!important;max-width:1180px;margin:0 auto}',
	'.dd-chain-card{padding:14px 16px;margin-bottom:10px}',
	'.dd-chain-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px}',
	'.dd-chain-head .dd-card-title{margin:0}',
	'.dd-chain-form{display:grid;grid-template-columns:140px minmax(0,1fr);gap:8px 12px;align-items:center}',
	'.dd-chain-label{font-size:12px;font-weight:500;opacity:.82}',
	'.dd-chain-secret-row{display:flex;align-items:center;gap:6px}',
	'.dd-chain-input{box-sizing:border-box;width:100%;min-width:0;height:32px!important;min-height:32px!important;padding:4px 9px!important;border:1px solid rgba(128,128,128,.3)!important;border-radius:6px!important;background:transparent!important;color:inherit!important;font-size:12px!important;margin:0!important;box-shadow:none!important}',
	'.dd-chain-input:focus{border-color:rgba(74,160,101,.7)!important;outline:0;box-shadow:0 0 0 2px rgba(74,160,101,.14)!important}',
	'.dd-chain-num{width:64px!important;flex:0 0 64px;text-align:center}',
	'.dd-chain-status{margin-top:8px;font-size:11.5px;min-height:16px;line-height:1.45;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}',
	'.dd-chain-status.ok{color:#3da66a}',
	'.dd-chain-status.err{color:#d96d6d}',
	'.dd-chain-filters{display:flex;flex-direction:column;gap:7px;margin-bottom:9px}',
	'.dd-chain-filter-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px}',
	'.dd-chain-filter-label{font-size:11px;font-weight:600;opacity:.58;min-width:42px}',
	'.dd-chain-chips{display:flex;flex-wrap:wrap;gap:5px;flex:1 1 auto}',
	'.dd-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 9px!important;border-radius:999px!important;border:1px solid rgba(128,128,128,.3)!important;background:transparent!important;color:inherit!important;font-size:11px!important;line-height:1.35!important;cursor:pointer;white-space:nowrap}',
	'.dd-chip:hover{background:rgba(128,128,128,.12)!important}',
	'.dd-chip.is-active{border-color:#4aa065!important;background:rgba(74,160,101,.16)!important;color:#3da66a!important;font-weight:600}',
	'.dd-chip-cnt{opacity:.65;font-variant-numeric:tabular-nums}',
	'.dd-chain-search{flex:1 1 220px;max-width:360px}',
	'.dd-chain-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px}',
	'.dd-chain-toolbar-right{margin-left:auto;display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px}',
	'.dd-chain-scroll{border:1px solid rgba(128,128,128,.18);border-radius:7px;max-height:290px;overflow:auto}',
	'.dd-chain-table{width:100%;border-collapse:collapse;font-size:12px;margin:0}',
	'.dd-chain-table th,.dd-chain-table td{padding:6px 9px;border-bottom:1px solid rgba(128,128,128,.12);text-align:left;vertical-align:middle}',
	'.dd-chain-table thead th{position:sticky;top:0;z-index:1;font-size:11px;font-weight:600;opacity:.75;background:rgba(128,128,128,.08);backdrop-filter:blur(4px);white-space:nowrap}',
	'.dd-chain-table tbody tr:last-child td{border-bottom:0}',
	'.dd-chain-table tbody tr:hover{background:rgba(128,128,128,.06)}',
	'.dd-chain-table input[type="checkbox"]{-webkit-appearance:checkbox!important;appearance:checkbox!important;accent-color:#4aa065;width:15px;height:15px;margin:0;cursor:pointer;vertical-align:middle}',
	'.dd-chain-chk{width:28px;text-align:center!important}',
	'.dd-chain-num-col{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-variant-numeric:tabular-nums;white-space:nowrap}',
	'.dd-chain-name{word-break:break-word}',
	'.dd-chain-proto{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;opacity:.78;white-space:nowrap}',
	'.dd-pill{display:inline-block;padding:1px 7px;border-radius:999px;font-size:10.5px;line-height:1.4;white-space:nowrap;border:1px solid rgba(128,128,128,.28);opacity:.85}',
	'.dd-pill-home{border-color:rgba(61,166,106,.55);background:rgba(61,166,106,.14);color:#3da66a;font-weight:600;opacity:1}',
	'.dd-pill-done{border-color:rgba(56,134,161,.5);background:rgba(56,134,161,.12);color:#3886a1;margin-left:6px;opacity:1}',
	'.dd-pill-idle{opacity:.55}',
	'.dd-delta-good{color:#3da66a;font-weight:600}',
	'.dd-delta-mid{color:#c2772a;font-weight:600}',
	'.dd-delta-slow{color:#d96d6d;font-weight:600}',
	'.dd-delta-dead{color:#d96d6d}',
	'.dd-chain-empty{padding:16px;text-align:center;font-size:12px;opacity:.58}',
	'@media (max-width:640px){.dd-chain-form{grid-template-columns:1fr;gap:5px}.dd-chain-toolbar-right{margin-left:0;width:100%}.dd-chain-search{max-width:none}}'
].join('');

function daedEndpoint() {
	if (window.location.protocol === 'https:')
		return '/cgi-bin/daede-graphql';
	const listen = uci.get('daed', 'config', 'listen_addr') || '0.0.0.0:2023';
	const match = String(listen).match(/:(\d+)$/);
	const port = match ? match[1] : '2023';
	const host = window.location.hostname.indexOf(':') >= 0 ? '[' + window.location.hostname + ']' : window.location.hostname;
	return 'http://' + host + ':' + port + '/graphql';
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

function formatLatency(test) {
	if (!test)
		return { text: '未测速', cls: '' };
	if (test.alive && typeof test.latencyMs === 'number')
		return { text: test.latencyMs + ' ms', cls: 'dd-delta-good' };
	const msg = String(test.message || '超时').slice(0, 48);
	return { text: '不可用（' + msg + '）', cls: 'dd-delta-dead' };
}

function formatDelta(row) {
	if (row.deltaMs == null)
		return { text: '—', cls: '' };
	const label = row.deltaMs <= 0 ? '~0 ms' : ('+' + row.deltaMs + ' ms');
	const tag = row.deltaTier === 'good' ? ' 近路' : (row.deltaTier === 'mid' ? ' 一般' : ' 绕路');
	return { text: label + tag, cls: 'dd-delta-' + row.deltaTier };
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
			home: null,
			all: [],
			chain: [],
			jumps: [],
			jumpLookup: null,
			tests: {},
			selectedJumpIds: {},
			selectedChainIds: {},
			filters: {
				region: '',
				subscriptionId: '',
				protocol: '',
				keyword: ''
			},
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
			'placeholder': '例如：美西住宅（可选，仅用于链式节点命名，便于识别）',
			'value': window.localStorage.getItem('luci-app-daede.chain.label') || ''
		});
		const loginRefreshBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '登录 / 刷新');
		const homeMeta = E('span', { 'class': 'dd-meta' }, '');
		const statusEl = E('div', { 'class': 'dd-chain-status' }, '');

		const regionChipsEl = E('div', { 'class': 'dd-chain-chips' });
		const subRowEl = E('div', { 'class': 'dd-chain-filter-row' });
		const subChipsEl = E('div', { 'class': 'dd-chain-chips' });
		const protoRowEl = E('div', { 'class': 'dd-chain-filter-row' });
		const protoChipsEl = E('div', { 'class': 'dd-chain-chips' });
		const searchInput = E('input', {
			'class': 'dd-chain-input dd-chain-search',
			'type': 'text',
			'placeholder': '细筛城市 / 线路 / 节点名（如 洛杉矶、SJC、IEPL，空格取交集）'
		});
		const topNInput = E('input', {
			'class': 'dd-chain-input dd-chain-num',
			'type': 'number',
			'min': '1',
			'max': '50',
			'value': window.localStorage.getItem('luci-app-daede.chain.topn') || '10'
		});
		const selectFilteredBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '全选当前筛选');
		const selectTopNBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '选前 N 条');
		const clearJumpSelBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '清空');
		const testJumpsBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '先测所选跳板延迟');
		const buildBtn = E('button', { 'class': 'cbi-button cbi-button-positive', 'type': 'button' }, '生成链式节点并测速');
		const jumpMetaEl = E('span', { 'class': 'dd-meta' }, '');
		const jumpTableWrap = E('div', { 'class': 'dd-chain-scroll' });

		const routeSummaryEl = E('span', { 'class': 'dd-meta' }, '');
		const selectAliveBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '全选存活');
		const retestBtn = E('button', { 'class': 'cbi-button cbi-button-action', 'type': 'button' }, '重新测速（含跳板对照）');
		const addHomeBtn = E('button', { 'class': 'cbi-button cbi-button-positive', 'type': 'button' }, '加入 home 并应用');
		const delHomeBtn = E('button', { 'class': 'cbi-button', 'type': 'button' }, '移出 home 并应用');
		const pruneDeadBtn = E('button', { 'class': 'cbi-button cbi-button-remove', 'type': 'button' }, '清理不可用');
		const delSelectedBtn = E('button', { 'class': 'cbi-button cbi-button-remove', 'type': 'button' }, '删除所选');
		const removeAllBtn = E('button', { 'class': 'cbi-button cbi-button-remove', 'type': 'button' }, '移除全部');
		const routeTableWrap = E('div', { 'class': 'dd-chain-scroll' });

		function setStatus(message, kind) {
			statusEl.textContent = message || '';
			statusEl.className = 'dd-chain-status' + (kind === 'ok' ? ' ok' : (kind === 'err' ? ' err' : ''));
		}

		function setBusy(busy) {
			state.busy = busy;
			updateButtons();
		}

		function existingChainByJumpKey() {
			const base = chainModel.landingBase(landingInput.value);
			const map = {};
			state.chain.forEach(function(n) {
				if (base && chainModel.landingBase(n.link) !== base)
					return;
				const jlink = chainModel.extractJumpLink(n.link);
				if (jlink) {
					map[jlink] = n;
					map[chainModel.stripFragment(jlink)] = n;
				}
			});
			return map;
		}

		function homeNodeIdSet() {
			const set = {};
			((state.home && state.home.nodes) || []).forEach(function(n) { set[n.id] = true; });
			return set;
		}

		function selectedJumpList() {
			return state.jumps.filter(function(j) { return !!state.selectedJumpIds[j.id]; });
		}

		function selectedChainIds() {
			return state.chain.filter(function(n) { return !!state.selectedChainIds[n.id]; }).map(function(n) { return n.id; });
		}

		function updateButtons() {
			const selJumps = selectedJumpList();
			const selChains = selectedChainIds();
			const hSet = homeNodeIdSet();
			const canAddHome = selChains.some(function(id) { return !hSet[id]; });
			const canDelHome = selChains.some(function(id) { return !!hSet[id]; });
			const hasDead = state.chain.some(function(n) { return state.tests[n.id] && !state.tests[n.id].alive; });

			loginRefreshBtn.disabled = state.busy;
			selectFilteredBtn.disabled = state.busy || !state.jumps.length;
			selectTopNBtn.disabled = state.busy || !state.jumps.length;
			clearJumpSelBtn.disabled = state.busy || !selJumps.length;
			testJumpsBtn.disabled = state.busy || !selJumps.length;
			buildBtn.disabled = state.busy || !selJumps.length;
			buildBtn.textContent = selJumps.length ? ('生成 ' + selJumps.length + ' 条链式节点并测速') : '生成链式节点并测速';

			selectAliveBtn.disabled = state.busy || !state.chain.length;
			retestBtn.disabled = state.busy || !state.chain.length;
			addHomeBtn.disabled = state.busy || !canAddHome;
			delHomeBtn.disabled = state.busy || !canDelHome;
			pruneDeadBtn.disabled = state.busy || !hasDead;
			delSelectedBtn.disabled = state.busy || !selChains.length;
			removeAllBtn.disabled = state.busy || !state.chain.length;
		}

		function renderChips(container, facets, activeKey, onPick) {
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
		}

		function renderHeaderMeta() {
			if (!state.home) {
				homeMeta.textContent = token ? '未加载 home 分组' : '未登录 daed';
				return;
			}
			let subMatched = 0;
			(state.home.subscriptions || []).forEach(function(s) { subMatched += Number(s.matchedCount) || 0; });
			const hSet = homeNodeIdSet();
			const chainInHome = state.chain.filter(function(n) { return !!hSet[n.id]; }).length;
			const manualCount = (state.home.nodes || []).length;
			homeMeta.textContent = 'home（' + (state.home.policy || '-') + '）：订阅匹配 ' + subMatched + ' · 手工 ' + manualCount + '（含链式 ' + chainInHome + '）';
		}

		function renderJumpSection() {
			const regionFacets = chainModel.regionFacetCounts(state.jumps);
			const subFacets = chainModel.subscriptionFacetCounts(state.jumps);
			const protoFacets = chainModel.protocolFacetCounts(state.jumps);

			if (state.filters.region && !regionFacets.some(function(f) { return f.key === state.filters.region; }))
				state.filters.region = '';
			if (state.filters.subscriptionId && !subFacets.some(function(f) { return f.key === state.filters.subscriptionId; }))
				state.filters.subscriptionId = '';
			if (state.filters.protocol && !protoFacets.some(function(f) { return f.key === state.filters.protocol; }))
				state.filters.protocol = '';

			renderChips(regionChipsEl, regionFacets, state.filters.region, function(key) {
				state.filters.region = key;
				renderJumpSection();
			});

			subRowEl.style.display = subFacets.length > 2 ? '' : 'none';
			renderChips(subChipsEl, subFacets, state.filters.subscriptionId, function(key) {
				state.filters.subscriptionId = key;
				renderJumpSection();
			});

			protoRowEl.style.display = protoFacets.length > 2 ? '' : 'none';
			renderChips(protoChipsEl, protoFacets, state.filters.protocol, function(key) {
				state.filters.protocol = key;
				renderJumpSection();
			});

			const filtered = chainModel.filterJumps(state.jumps, state.filters);
			const selCount = selectedJumpList().length;
			jumpMetaEl.textContent = '命中 ' + filtered.length + ' / ' + state.jumps.length + ' 条可用跳板 · 已选 ' + selCount + ' 条';

			while (jumpTableWrap.firstChild) jumpTableWrap.removeChild(jumpTableWrap.firstChild);
			if (!state.jumps.length) {
				jumpTableWrap.appendChild(E('div', { 'class': 'dd-chain-empty' }, token ? '全部订阅里没有可用的跳板节点。' : '请先点击“登录 / 刷新”加载订阅跳板。'));
				updateButtons();
				return;
			}
			if (!filtered.length) {
				jumpTableWrap.appendChild(E('div', { 'class': 'dd-chain-empty' }, '当前筛选条件没有匹配到跳板节点，请切换地区标签或清空搜索词。'));
				updateButtons();
				return;
			}

			const existingMap = existingChainByJumpKey();
			const rows = filtered.map(function(j) {
				const chk = E('input', { 'type': 'checkbox' });
				chk.checked = !!state.selectedJumpIds[j.id];
				chk.addEventListener('change', function() {
					if (chk.checked)
						state.selectedJumpIds[j.id] = true;
					else
						delete state.selectedJumpIds[j.id];
					jumpMetaEl.textContent = '命中 ' + filtered.length + ' / ' + state.jumps.length + ' 条可用跳板 · 已选 ' + selectedJumpList().length + ' 条';
					updateButtons();
				});
				const already = !!(existingMap[j.link] || existingMap[chainModel.stripFragment(j.link)]);
				const lat = formatLatency(state.tests[j.id]);
				const nameCell = E('td', { 'class': 'dd-chain-name' }, [ j.name ]);
				if (already)
					nameCell.appendChild(E('span', { 'class': 'dd-pill dd-pill-done' }, '已生成'));
				return E('tr', {}, [
					E('td', { 'class': 'dd-chain-chk' }, chk),
					nameCell,
					E('td', {}, E('span', { 'class': 'dd-pill' }, j.region)),
					E('td', { 'class': 'dd-chain-proto' }, j.protocol),
					E('td', {}, j.subscriptionTag),
					E('td', { 'class': 'dd-chain-num-col ' + lat.cls }, lat.text)
				]);
			});

			jumpTableWrap.appendChild(E('table', { 'class': 'dd-chain-table' }, [
				E('thead', {}, E('tr', {}, [
					E('th', { 'class': 'dd-chain-chk' }, ''),
					E('th', {}, '跳板节点'),
					E('th', {}, '地区'),
					E('th', {}, '协议'),
					E('th', {}, '订阅'),
					E('th', {}, '跳板直连延迟 (T1)')
				])),
				E('tbody', {}, rows)
			]));
			updateButtons();
		}

		function renderRouteSection() {
			const hIds = ((state.home && state.home.nodes) || []).map(function(n) { return n.id; });
			const rows = chainModel.computeRoutingRows(state.chain, state.jumpLookup, state.tests, hIds);
			const aliveCount = rows.filter(function(r) { return r.chainTest && r.chainTest.alive; }).length;
			const homeCount = rows.filter(function(r) { return r.inHome; }).length;
			routeSummaryEl.textContent = '共 ' + rows.length + ' 条链式节点 · ' + aliveCount + ' 存活 · ' + homeCount + ' 条在 home（按端到端延迟升序，5 秒 HTTP 检查）';

			while (routeTableWrap.firstChild) routeTableWrap.removeChild(routeTableWrap.firstChild);
			if (!rows.length) {
				routeTableWrap.appendChild(E('div', { 'class': 'dd-chain-empty' }, '还没有链式节点。上方填入 SOCKS5 落地、勾选跳板后即可生成并对照真实路由。'));
				updateButtons();
				return;
			}

			const trs = rows.map(function(r) {
				const chk = E('input', { 'type': 'checkbox' });
				chk.checked = !!state.selectedChainIds[r.node.id];
				chk.addEventListener('change', function() {
					if (chk.checked)
						state.selectedChainIds[r.node.id] = true;
					else
						delete state.selectedChainIds[r.node.id];
					updateButtons();
				});
				const t1 = formatLatency(r.jumpTest);
				const tTotal = formatLatency(r.chainTest);
				const delta = formatDelta(r);
				const homeBadge = r.inHome
					? E('span', { 'class': 'dd-pill dd-pill-home' }, '已在 home')
					: E('span', { 'class': 'dd-pill dd-pill-idle' }, '未加入');
				return E('tr', {}, [
					E('td', { 'class': 'dd-chain-chk' }, chk),
					E('td', { 'class': 'dd-chain-name' }, r.node.name || r.node.tag || ''),
					E('td', { 'class': 'dd-chain-proto' }, r.node.protocol || ''),
					E('td', { 'class': 'dd-chain-num-col ' + t1.cls }, r.jump ? t1.text : '—'),
					E('td', { 'class': 'dd-chain-num-col ' + tTotal.cls }, tTotal.text),
					E('td', { 'class': 'dd-chain-num-col ' + delta.cls }, delta.text),
					E('td', {}, homeBadge)
				]);
			});

			routeTableWrap.appendChild(E('table', { 'class': 'dd-chain-table' }, [
				E('thead', {}, E('tr', {}, [
					E('th', { 'class': 'dd-chain-chk' }, ''),
					E('th', {}, '链式节点（落地->跳板）'),
					E('th', {}, '协议'),
					E('th', {}, '跳板延迟 (T1)'),
					E('th', {}, '端到端延迟 (T总)'),
					E('th', {}, '跳板→落地增量 (Δ)'),
					E('th', {}, 'home 状态')
				])),
				E('tbody', {}, trs)
			]));
			updateButtons();
		}

		function renderAll() {
			renderHeaderMeta();
			renderJumpSection();
			renderRouteSection();
		}

		function mergeLatencyResults(list) {
			(list || []).forEach(function(r) {
				if (r && r.id)
					state.tests[r.id] = r;
			});
		}

		async function refreshState() {
			const data = await Promise.all([
				api(chainModel.GQL.HOME),
				api(chainModel.GQL.SUBSCRIPTIONS),
				api(chainModel.GQL.NODES)
			]);
			state.home = data[0].group;
			state.all = (data[2].nodes && data[2].nodes.edges) || [];
			state.chain = state.all.filter(chainModel.isChainNode);
			state.jumps = chainModel.collectJumpNodes(data[1].subscriptions || []);
			state.jumpLookup = chainModel.buildJumpLookup(state.jumps);

			// Prune stale selections
			const validJump = {};
			state.jumps.forEach(function(j) { validJump[j.id] = true; });
			Object.keys(state.selectedJumpIds).forEach(function(id) {
				if (!validJump[id]) delete state.selectedJumpIds[id];
			});
			const validChain = {};
			state.chain.forEach(function(n) { validChain[n.id] = true; });
			Object.keys(state.selectedChainIds).forEach(function(id) {
				if (!validChain[id]) delete state.selectedChainIds[id];
			});

			if (!landingInput.value && state.chain.length) {
				const extracted = chainModel.extractLandingFromChain(state.chain[0]);
				if (extracted.base)
					landingInput.value = extracted.base;
				if (!labelInput.value && extracted.label)
					labelInput.value = extracted.label;
			}

			// Hydrate cached latencies from daed memory without triggering new probes
			const probeIds = dedupeIds(
				state.chain.map(function(n) { return n.id; })
					.concat(state.jumps.map(function(j) { return j.id; }))
			);
			if (probeIds.length) {
				try {
					const cached = await api(chainModel.GQL.NODE_LATENCIES, { ids: probeIds });
					mergeLatencyResults(cached.nodeLatencies);
				} catch (e) {}
			}

			renderAll();
		}

		async function runProbes(ids, label) {
			const unique = dedupeIds(ids);
			if (!unique.length)
				return [];
			setStatus('正在测速 ' + unique.length + ' 个节点（' + label + '）…');
			const res = await api(chainModel.GQL.TEST_LATENCIES, { ids: unique });
			mergeLatencyResults(res.testNodeLatencies);
			return res.testNodeLatencies || [];
		}

		async function testSelectedJumps() {
			const list = selectedJumpList();
			if (!list.length) return;
			setBusy(true);
			try {
				const results = await runProbes(list.map(function(j) { return j.id; }), '跳板直连延迟 T1');
				const alive = results.filter(function(r) { return r.alive; }).length;
				renderAll();
				setStatus('跳板测速完成：' + alive + '/' + list.length + ' 存活。', alive ? 'ok' : 'err');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function buildAndTest() {
			const check = chainModel.validateLandingLink(landingInput.value);
			if (!check.ok) {
				setStatus(check.error, 'err');
				return;
			}
			const chosen = selectedJumpList();
			if (!chosen.length) {
				setStatus('请先在下方勾选至少一条跳板节点。', 'err');
				return;
			}
			const customLabel = chainModel.sanitizeLabel(labelInput.value);
			const effectiveLabel = chainModel.resolveLandingLabel(check.normalized, customLabel);
			if (customLabel !== labelInput.value.trim())
				labelInput.value = customLabel;
			window.localStorage.setItem('luci-app-daede.chain.label', customLabel);

			setBusy(true);
			setStatus('正在同步当前节点状态…');
			try {
				await refreshState();

				// Check whether existing chain nodes use a different landing proxy
				const otherLandingNodes = state.chain.filter(function(n) {
					return chainModel.landingBase(n.link) !== check.base;
				});
				if (otherLandingNodes.length) {
					const oldIds = otherLandingNodes.map(function(n) { return n.id; });
					const guard = chainModel.canRemoveFromHome(state.home, oldIds);
					const inHomeN = guard.homeRemoveIds.length;
					if (inHomeN && !guard.ok) {
						throw new Error('旧落地的 ' + inHomeN + ' 条链式节点是 home 仅剩的成员，请先保留旧落地生成并把新节点加入 home 后再移除旧节点。');
					}
					const msg = '检测到现有 ' + otherLandingNodes.length + ' 条链式节点使用其他落地地址。点击“确定”将先删除旧落地节点再生成新候选'
						+ (inHomeN ? ('（其中 ' + inHomeN + ' 条在 home 组中，将重载 daed 造成 LAN IPv4 短暂断网数秒）') : '')
						+ '；点击“取消”将保留旧节点并追加新候选。';
					if (window.confirm(msg)) {
						if (inHomeN)
							await api(chainModel.GQL.GROUP_DEL_NODES, { id: state.home.id, nodeIDs: guard.homeRemoveIds });
						await api(chainModel.GQL.REMOVE_NODES, { ids: oldIds });
						if (inHomeN)
							await api(chainModel.GQL.RUN);
						await refreshState();
					}
				}

				const existingMap = existingChainByJumpKey();
				const toCreate = [];
				const targetChainIds = [];
				const targetJumpIds = [];
				const stamp = Date.now().toString(36);
				chosen.forEach(function(j, idx) {
					targetJumpIds.push(j.id);
					const existed = existingMap[j.link] || existingMap[chainModel.stripFragment(j.link)];
					if (existed) {
						targetChainIds.push(existed.id);
						return;
					}
					toCreate.push({
						link: chainModel.buildChainLink(check.normalized, customLabel, j.link),
						tag: chainModel.makeChainTag(effectiveLabel, stamp, idx + 1)
					});
				});

				let importErrors = [];
				let createdCount = 0;
				if (toCreate.length) {
					setStatus('正在导入 ' + toCreate.length + ' 条新链式节点…');
					const imported = await api(chainModel.GQL.IMPORT_NODES, { args: toCreate });
					(imported.importNodes || []).forEach(function(r) {
						if (r.error)
							importErrors.push(r.error);
						if (r.node && r.node.id) {
							targetChainIds.push(r.node.id);
							createdCount++;
						}
					});
				}
				if (!targetChainIds.length)
					throw new Error('链式节点导入失败：' + (importErrors.join('; ') || '没有可用节点'));

				await runProbes(targetChainIds.concat(targetJumpIds), '链式端到端 + 跳板对照');
				await refreshState();
				const alive = dedupeIds(targetChainIds).filter(function(id) {
					return state.tests[id] && state.tests[id].alive;
				}).length;
				const skipped = chosen.length - toCreate.length;
				setStatus(
					'已生成 ' + createdCount + ' 条新链式节点'
					+ (skipped ? ('（复用已有 ' + skipped + ' 条）') : '')
					+ '，端到端存活 ' + alive + '/' + dedupeIds(targetChainIds).length
					+ '；未自动改 home，请对照下方路由增量 Δ 后勾选加入。'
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

		async function retestAllRoutes() {
			if (!state.chain.length) return;
			setBusy(true);
			try {
				const chainIds = state.chain.map(function(n) { return n.id; });
				const jumpIds = state.chain.map(function(n) {
					const m = chainModel.findMatchedJump(n.link, state.jumpLookup);
					return m ? m.id : '';
				}).filter(Boolean);
				await runProbes(chainIds.concat(jumpIds), '全部链式 + 原跳板对照');
				renderAll();
				const alive = chainIds.filter(function(id) { return state.tests[id] && state.tests[id].alive; }).length;
				setStatus('对照测速完成：' + alive + '/' + chainIds.length + ' 条链式节点存活，已按端到端延迟升序排列。', alive ? 'ok' : 'err');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function addSelectedToHome() {
			if (!state.home) return;
			const hSet = homeNodeIdSet();
			const ids = selectedChainIds().filter(function(id) { return !hSet[id]; });
			if (!ids.length) return;
			const deadOrUntested = ids.filter(function(id) { return !state.tests[id] || !state.tests[id].alive; }).length;
			const warn = deadOrUntested ? ('\n注意：其中有 ' + deadOrUntested + ' 条尚未测速或不可用。') : '';
			if (!window.confirm('确定将 ' + ids.length + ' 条链式节点加入 home 并重载 daed？重载期间局域网 IPv4 会短暂断网数秒。' + warn))
				return;
			setBusy(true);
			setStatus('正在加入 home 并重载 daed…');
			try {
				await api(chainModel.GQL.GROUP_ADD_NODES, { id: state.home.id, nodeIDs: ids });
				await api(chainModel.GQL.RUN);
				await refreshState();
				setStatus('已将 ' + ids.length + ' 条链式节点加入 home 并生效。', 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function removeSelectedFromHome() {
			if (!state.home) return;
			const guard = chainModel.canRemoveFromHome(state.home, selectedChainIds());
			if (!guard.homeRemoveIds.length) return;
			if (!guard.ok) {
				setStatus('拒绝操作：移出后 home 分组将没有可用成员（剩余 0 个），请至少保留一个成员或订阅。', 'err');
				return;
			}
			if (!window.confirm('确定将 ' + guard.homeRemoveIds.length + ' 条链式节点移出 home（节点仍保留在下方列表）并重载 daed？重载期间局域网 IPv4 会短暂断网数秒。'))
				return;
			setBusy(true);
			setStatus('正在从 home 移出并重载 daed…');
			try {
				await api(chainModel.GQL.GROUP_DEL_NODES, { id: state.home.id, nodeIDs: guard.homeRemoveIds });
				await api(chainModel.GQL.RUN);
				await refreshState();
				setStatus('已从 home 移出 ' + guard.homeRemoveIds.length + ' 条链式节点并生效。', 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function deleteChainNodes(ids, desc) {
			const unique = dedupeIds(ids);
			if (!unique.length) return;
			const guard = chainModel.canRemoveFromHome(state.home, unique);
			if (!guard.ok) {
				setStatus('拒绝删除：其中包含 home 分组最后可用成员，删除后 home 将为空。', 'err');
				return;
			}
			const inHomeN = guard.homeRemoveIds.length;
			const confirmText = '确定' + desc + '（共 ' + unique.length + ' 条链式节点）？'
				+ (inHomeN ? ('其中 ' + inHomeN + ' 条已在 home 分组，将同步摘除并重载 daed（局域网 IPv4 短暂断网数秒）。') : '这些节点未在 home 中，不会重载 daed 或断网。');
			if (!window.confirm(confirmText))
				return;
			setBusy(true);
			setStatus('正在删除 ' + unique.length + ' 条链式节点…');
			try {
				if (inHomeN)
					await api(chainModel.GQL.GROUP_DEL_NODES, { id: state.home.id, nodeIDs: guard.homeRemoveIds });
				await api(chainModel.GQL.REMOVE_NODES, { ids: unique });
				if (inHomeN)
					await api(chainModel.GQL.RUN);
				unique.forEach(function(id) {
					delete state.tests[id];
					delete state.selectedChainIds[id];
				});
				await refreshState();
				setStatus(inHomeN ? ('已删除 ' + unique.length + ' 条链式节点并同步重载 daed。') : ('已删除 ' + unique.length + ' 条链式节点。'), 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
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
			renderJumpSection();
		});
		searchInput.addEventListener('input', function() {
			state.filters.keyword = searchInput.value;
			renderJumpSection();
		});
		selectFilteredBtn.addEventListener('click', function() {
			chainModel.filterJumps(state.jumps, state.filters).forEach(function(j) {
				state.selectedJumpIds[j.id] = true;
			});
			renderJumpSection();
		});
		selectTopNBtn.addEventListener('click', function() {
			const n = Math.max(1, Math.min(50, Number(topNInput.value) || 10));
			topNInput.value = String(n);
			window.localStorage.setItem('luci-app-daede.chain.topn', String(n));
			state.selectedJumpIds = {};
			chainModel.filterJumps(state.jumps, state.filters).slice(0, n).forEach(function(j) {
				state.selectedJumpIds[j.id] = true;
			});
			renderJumpSection();
		});
		clearJumpSelBtn.addEventListener('click', function() {
			state.selectedJumpIds = {};
			renderJumpSection();
		});
		testJumpsBtn.addEventListener('click', testSelectedJumps);
		buildBtn.addEventListener('click', buildAndTest);

		selectAliveBtn.addEventListener('click', function() {
			state.selectedChainIds = {};
			state.chain.forEach(function(n) {
				if (state.tests[n.id] && state.tests[n.id].alive)
					state.selectedChainIds[n.id] = true;
			});
			renderRouteSection();
		});
		retestBtn.addEventListener('click', retestAllRoutes);
		addHomeBtn.addEventListener('click', addSelectedToHome);
		delHomeBtn.addEventListener('click', removeSelectedFromHome);
		pruneDeadBtn.addEventListener('click', function() {
			const deadIds = state.chain.filter(function(n) {
				return state.tests[n.id] && !state.tests[n.id].alive;
			}).map(function(n) { return n.id; });
			deleteChainNodes(deadIds, '清理不可用节点');
		});
		delSelectedBtn.addEventListener('click', function() {
			deleteChainNodes(selectedChainIds(), '删除所选链式节点');
		});
		removeAllBtn.addEventListener('click', function() {
			deleteChainNodes(state.chain.map(function(n) { return n.id; }), '移除全部链式节点');
		});
		loginRefreshBtn.addEventListener('click', function() {
			setBusy(true);
			setStatus('正在连接 daed…');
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
					E('h4', { 'class': 'dd-card-title' }, '1. 固定落地出口（SOCKS5）'),
					E('div', { 'class': 'dd-chain-toolbar-right' }, [ homeMeta, loginRefreshBtn ])
				]),
				E('p', { 'class': 'dd-settings-descr' }, '多条跳板共用同一个固定 SOCKS5 落地：出口 IP 始终一致，通过对照“跳板直连延迟 T1”与“端到端延迟 T总”的差值 Δ，筛选近路不绕路的稳定跳板。'),
				E('div', { 'class': 'dd-chain-form' }, [
					E('label', { 'class': 'dd-chain-label' }, '固定 SOCKS5 落地链接'),
					E('div', { 'class': 'dd-chain-secret-row' }, [ landingInput, toggleSecretBtn ]),
					E('label', { 'class': 'dd-chain-label' }, '落地备注（可选）'),
					labelInput
				]),
				statusEl
			]),
			E('div', { 'class': 'dd-card dd-chain-card' }, [
				E('div', { 'class': 'dd-chain-head' }, [
					E('h4', { 'class': 'dd-card-title' }, '2. 挑选跳板节点（所见即所得）'),
					jumpMetaEl
				]),
				E('div', { 'class': 'dd-chain-filters' }, [
					E('div', { 'class': 'dd-chain-filter-row' }, [
						E('span', { 'class': 'dd-chain-filter-label' }, '地区'),
						regionChipsEl
					]),
					subRowEl,
					protoRowEl,
					E('div', { 'class': 'dd-chain-filter-row' }, [
						E('span', { 'class': 'dd-chain-filter-label' }, '细筛'),
						searchInput
					])
				]),
				E('div', { 'class': 'dd-chain-toolbar' }, [
					selectFilteredBtn,
					selectTopNBtn,
					topNInput,
					clearJumpSelBtn,
					E('div', { 'class': 'dd-chain-toolbar-right' }, [ testJumpsBtn, buildBtn ])
				]),
				jumpTableWrap
			]),
			E('div', { 'class': 'dd-card dd-chain-card' }, [
				E('div', { 'class': 'dd-chain-head' }, [
					E('h4', { 'class': 'dd-card-title' }, '3. 真实路由对照与 home 管理'),
					routeSummaryEl
				]),
				E('div', { 'class': 'dd-chain-toolbar' }, [
					selectAliveBtn,
					retestBtn,
					addHomeBtn,
					delHomeBtn,
					E('div', { 'class': 'dd-chain-toolbar-right' }, [ pruneDeadBtn, delSelectedBtn, removeAllBtn ])
				]),
				routeTableWrap
			])
		]);

		if (token) {
			refreshState().then(function() {
				setStatus('已连接 daed。', 'ok');
			}).catch(function(error) {
				setStatus(error.message || String(error), 'err');
			});
		} else {
			setStatus('尚未登录 daed；点击“登录 / 刷新”加载订阅与节点。');
		}
		renderAll();
		return page;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
