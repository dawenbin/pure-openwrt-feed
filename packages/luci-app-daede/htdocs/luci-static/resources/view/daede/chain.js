// SPDX-License-Identifier: Apache-2.0

'use strict';
'require uci';
'require ui';
'require view';
'require view.daede.backend as backend';
'require view.daede.daed-session as daedSession';
'require view.daede.styles as styles';

const CHAIN_TAG_PREFIX = 'chain~';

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

const REGION_HINTS = [
	['美国', /美国|洛杉矶|圣何塞|西雅图|纽约|芝加哥|达拉斯|迈阿密|🇺🇸|\bUS\b|United States/i],
	['日本', /日本|东京|大阪|🇯🇵|\bJP\b|Japan/i],
	['新加坡', /新加坡|🇸🇬|\bSG\b|Singapore/i],
	['香港', /香港|🇭🇰|\bHK\b|Hong Kong/i],
	['台湾', /台湾|🇹🇼|\bTW\b|Taiwan/i],
	['韩国', /韩国|首尔|🇰🇷|\bKR\b|Korea/i],
	['英国', /英国|伦敦|🇬🇧|\bUK\b|United Kingdom/i],
	['德国', /德国|法兰克福|🇩🇪|\bDE\b|Germany/i],
	['荷兰', /荷兰|阿姆斯特丹|🇳🇱|\bNL\b|Netherlands/i],
	['加拿大', /加拿大|🇨🇦|\bCA\b|Canada/i],
	['澳大利亚', /澳大利亚|澳洲|悉尼|🇦🇺|\bAU\b|Australia/i]
];

function detectRegion(text) {
	const value = String(text || '');
	for (let i = 0; i < REGION_HINTS.length; i++) {
		if (REGION_HINTS[i][1].test(value))
			return REGION_HINTS[i][0];
	}
	return '';
}

function stripFragment(link) {
	const index = String(link || '').indexOf('#');
	return index >= 0 ? String(link).slice(0, index) : String(link || '');
}

function landingFromLink(link) {
	return stripFragment(String(link || '').split('->')[0]).trim();
}

function regionFromChainNodes(nodes) {
	if (!nodes.length)
		return '';
	const parts = String(nodes[0].tag || '').split('~');
	try {
		return decodeURIComponent(parts[1] || '');
	} catch (e) {
		return '';
	}
}

function chainNodesFrom(allNodes) {
	return (allNodes || []).filter(function(n) {
		return (n.tag || '').indexOf(CHAIN_TAG_PREFIX) === 0;
	});
}

function uniqueNodes(list) {
	const seen = {};
	const out = [];
	(list || []).forEach(function(n) {
		if (!n || !n.id || seen[n.id])
			return;
		seen[n.id] = true;
		out.push(n);
	});
	return out;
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
			all: [],
			chain: [],
			jumps: [],
			home: null,
			tests: {},
			busy: false
		};
		let authPromise = null;

		function requestCredentials() {
			return new Promise(function(resolve, reject) {
				const username = E('input', { 'class': 'cbi-input-text', 'autocomplete': 'username', 'placeholder': '用户名' });
				const password = E('input', { 'class': 'cbi-input-password', 'type': 'password', 'autocomplete': 'current-password', 'placeholder': '密码' });
				const cancel = E('button', { 'class': 'btn cbi-button' }, '取消');
				const submit = E('button', { 'class': 'btn cbi-button cbi-button-positive' }, '登录');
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
					E('p', {}, '密码不会存储；登录凭据只保存在当前浏览器的 localStorage 中。'),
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
			if (!authPromise) {
				authPromise = login().finally(function() { authPromise = null; });
			}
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

		const landingInput = E('input', {
			'class': 'cbi-input-text',
			'type': 'text',
			'placeholder': 'socks5://user:pass@host:port',
			'autocomplete': 'off',
			'spellcheck': 'false'
		});
		const regionInput = E('input', {
			'class': 'cbi-input-text',
			'type': 'text',
			'placeholder': '例如：美国（可从落地链接名称自动识别）'
		});
		const countInput = E('input', {
			'class': 'cbi-input-text',
			'type': 'number',
			'min': '1',
			'max': '20',
			'value': window.localStorage.getItem('luci-app-daede.chain.count') || '5'
		});
		regionInput.value = window.localStorage.getItem('luci-app-daede.chain.region') || '';
		const rebuildButton = E('button', { 'class': 'cbi-button cbi-button-positive', 'type': 'button' }, '生成候选并测速');
		const retestButton = E('button', { 'class': 'cbi-button cbi-button-action', 'type': 'button' }, '重新测速');
		const removeButton = E('button', { 'class': 'cbi-button cbi-button-negative', 'type': 'button' }, '移除全部链式节点');
		const loginButton = E('button', { 'class': 'cbi-button', 'type': 'button' }, '登录 daed');
		const status = E('div', { 'class': 'dd-meta' });
		const stateLine = E('div', { 'class': 'dd-settings-descr' });
		const chainBody = E('div', {});
		const testBody = E('div', {});
		const actionButtons = [ rebuildButton, retestButton, removeButton, loginButton ];

		function setStatus(message, kind) {
			status.textContent = message || '';
			status.style.color = kind === 'err' ? '#b33' : (kind === 'ok' ? '#2a7' : '');
		}

		function setBusy(busy) {
			state.busy = busy;
			actionButtons.forEach(function(button) { button.disabled = busy; });
		}

		function renderList() {
			while (chainBody.firstChild) chainBody.removeChild(chainBody.firstChild);
			while (testBody.firstChild) testBody.removeChild(testBody.firstChild);
			stateLine.textContent = 'node 组 VLESS 节点 ' + state.jumps.length + ' 个；链式节点 ' + state.chain.length + ' 个。';
			if (!state.chain.length) {
				chainBody.appendChild(E('p', { 'class': 'dd-meta' }, '还没有链式节点。填入固定 SOCKS5 落地和地区后生成候选。'));
			} else {
				const rows = state.chain.map(function(node, index) {
					const test = state.tests[node.id];
					let result = '未测速';
					if (test)
						result = test.alive ? (test.latencyMs + ' ms') : ('不可用：' + (test.message || ''));
					return E('tr', {}, [
						E('td', {}, String(index + 1)),
						E('td', {}, node.name || ''),
						E('td', {}, node.protocol || ''),
						E('td', {}, result)
					]);
				});
				chainBody.appendChild(E('table', { 'class': 'table' }, [
					E('thead', {}, E('tr', {}, [ E('th', {}, '#'), E('th', {}, '节点'), E('th', {}, '协议'), E('th', {}, '端到端测速') ])),
					E('tbody', {}, rows)
				]));
			}
			if (Object.keys(state.tests).length) {
				let ok = 0;
				Object.keys(state.tests).forEach(function(id) { if (state.tests[id].alive) ok++; });
				testBody.appendChild(E('p', { 'class': 'dd-meta' }, '最近测速：' + ok + '/' + state.chain.length + ' 个存活（1.5 秒 HTTP 端到端检查）。'));
			}
			retestButton.disabled = state.busy || !state.chain.length;
			removeButton.disabled = state.busy || !state.chain.length;
			rebuildButton.disabled = state.busy;
		}

		async function refreshState() {
			const data = await Promise.all([
				api('query{group(name:"home"){id policy nodes{id name protocol tag link} subscriptions{matchedCount}}}'),
				api('query{group(name:"node"){id nodes{id name protocol link} subscriptions{matchedNodes{id name protocol link}}}}'),
				api('query{nodes(first:1000){edges{id name protocol tag link}}}')
			]);
			state.home = data[0].group;
			const nodeGroup = data[1].group;
			state.all = data[2].nodes.edges;
			state.chain = chainNodesFrom(state.all);
			const jumps = [];
			(nodeGroup.nodes || []).forEach(function(n) { jumps.push(n); });
			(nodeGroup.subscriptions || []).forEach(function(s) { (s.matchedNodes || []).forEach(function(n) { jumps.push(n); }); });
			state.jumps = uniqueNodes(jumps).filter(function(n) {
				return n.link && n.protocol === 'vless';
			});
			if (!landingInput.value && state.chain.length)
				landingInput.value = landingFromLink(state.chain[0].link);
			if (!regionInput.value)
				regionInput.value = regionFromChainNodes(state.chain);
			renderList();
		}

		function candidateJumps(region, count) {
			const keyword = String(region || '').trim().toLowerCase();
			const same = [];
			const rest = [];
			state.jumps.forEach(function(n) {
				if (keyword && String(n.name || '').toLowerCase().indexOf(keyword) >= 0)
					same.push(n);
				else
					rest.push(n);
			});
			return same.concat(rest).slice(0, count);
		}

		async function removeChain() {
			if (!state.chain.length) return;
			if (!window.confirm('确定删除全部 ' + state.chain.length + ' 个链式节点？home 组会暂时回退到 justmysocks 订阅。'))
				return;
			setBusy(true);
			setStatus('正在移除链式节点并应用…');
			try {
				const ids = state.chain.map(function(n) { return n.id; });
				await api('mutation($id:ID!,$nodeIDs:[ID!]!){groupDelNodes(id:$id,nodeIDs:$nodeIDs)}', { id: state.home.id, nodeIDs: ids });
				await api('mutation($ids:[ID!]!){removeNodes(ids:$ids)}', { ids: ids });
				await api('mutation{run(dry:false)}');
				state.tests = {};
				await refreshState();
				setStatus('已移除链式节点并应用。', 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function retest() {
			if (!state.chain.length) return;
			setBusy(true);
			setStatus('正在通过每条链做端到端测速…');
			try {
				const ids = state.chain.map(function(n) { return n.id; });
				const results = await api('mutation($ids:[ID!]!){testNodeLatencies(ids:$ids){id latencyMs alive testedAt message}}', { ids: ids });
				state.tests = {};
				results.testNodeLatencies.forEach(function(r) { state.tests[r.id] = r; });
				const alive = results.testNodeLatencies.filter(function(r) { return r.alive; }).map(function(r) { return r.id; });
				const homeIds = (state.home.nodes || []).map(function(n) { return n.id; });
				const missing = alive.filter(function(id) { return homeIds.indexOf(id) < 0; });
				if (missing.length) {
					await api('mutation($id:ID!,$nodeIDs:[ID!]!){groupAddNodes(id:$id,nodeIDs:$nodeIDs)}', { id: state.home.id, nodeIDs: missing });
					await api('mutation{run(dry:false)}');
					await refreshState();
				} else {
					renderList();
				}
				setStatus('测速完成：' + alive.length + '/' + state.chain.length + ' 存活' + (missing.length ? '，已把新存活节点加入 home。' : '。'), 'ok');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
			} finally {
				setBusy(false);
			}
		}

		async function rebuild() {
			const landing = landingInput.value.trim();
			if (!/^socks5:\/\/\S+$/i.test(landing)) {
				setStatus('请输入一条 socks5:// 开头的固定落地链接。', 'err');
				return;
			}
			if (landing.indexOf('->') >= 0) {
				setStatus('落地链接不能已经包含 -> 链式跳板。', 'err');
				return;
			}
			let region = regionInput.value.trim();
			if (!region)
				region = detectRegion(landing);
			if (region && regionInput.value.trim() !== region)
				regionInput.value = region;
			const count = Math.max(1, Math.min(20, Number(countInput.value) || 5));
			countInput.value = String(count);
			window.localStorage.setItem('luci-app-daede.chain.region', region);
			window.localStorage.setItem('luci-app-daede.chain.count', String(count));

			setBusy(true);
			setStatus('正在读取 node 组候选…');
			try {
				await refreshState();
				const candidates = candidateJumps(region, count);
				if (!candidates.length)
					throw new Error('node 组里没有可用的 VLESS 跳板候选。');
				if (state.chain.length && !window.confirm('将删除现有 ' + state.chain.length + ' 个链式节点，再导入 ' + candidates.length + ' 个新候选。继续？')) {
					setStatus('已取消。');
					return;
				}
				if (state.chain.length) {
					const oldIds = state.chain.map(function(n) { return n.id; });
					await api('mutation($id:ID!,$nodeIDs:[ID!]!){groupDelNodes(id:$id,nodeIDs:$nodeIDs)}', { id: state.home.id, nodeIDs: oldIds });
					await api('mutation($ids:[ID!]!){removeNodes(ids:$ids)}', { ids: oldIds });
				}
				const stamp = Date.now().toString(36);
				const args = candidates.map(function(node, index) {
					const tag = CHAIN_TAG_PREFIX + encodeURIComponent(region || 'all') + '~' + stamp + '~' + (index + 1);
					return { link: stripFragment(landing) + '->' + node.link, tag: tag };
				});
				setStatus('正在导入 ' + args.length + ' 个链式候选…');
				const imported = await api('mutation($args:[ImportArgument!]!){importNodes(rollbackError:false,args:$args){link error node{id name protocol tag}}}', { args: args });
				const errors = imported.importNodes.filter(function(r) { return r.error; }).map(function(r) { return r.error; });
				const ids = imported.importNodes.filter(function(r) { return r.node; }).map(function(r) { return r.node.id; });
				if (!ids.length)
					throw new Error('链式候选导入失败：' + (errors.join('; ') || '没有返回节点'));
				setStatus('正在通过每条链做端到端测速…');
				const testResult = await api('mutation($ids:[ID!]!){testNodeLatencies(ids:$ids){id latencyMs alive testedAt message}}', { ids: ids });
				state.tests = {};
				testResult.testNodeLatencies.forEach(function(r) { state.tests[r.id] = r; });
				const alive = testResult.testNodeLatencies.filter(function(r) { return r.alive; }).map(function(r) { return r.id; });
				if (alive.length)
					await api('mutation($id:ID!,$nodeIDs:[ID!]!){groupAddNodes(id:$id,nodeIDs:$nodeIDs)}', { id: state.home.id, nodeIDs: alive });
				await api('mutation{run(dry:false)}');
				await refreshState();
				setStatus('已导入 ' + ids.length + ' 个候选，测速存活 ' + alive.length + ' 个并加入 home。' + (errors.length ? ' 失败：' + errors.join('; ') : ''), alive.length ? 'ok' : 'err');
			} catch (error) {
				setStatus(error.message || String(error), 'err');
				try { await refreshState(); } catch (e) {}
			} finally {
				setBusy(false);
			}
		}

		rebuildButton.addEventListener('click', rebuild);
		retestButton.addEventListener('click', retest);
		removeButton.addEventListener('click', removeChain);
		loginButton.addEventListener('click', function() {
			setBusy(true);
			setStatus('正在登录 daed…');
			ensureToken().then(function() { return refreshState(); }).then(function() {
				setStatus('已连接 daed。', 'ok');
			}).catch(function(error) {
				setStatus(error.message || String(error), 'err');
			}).finally(function() { setBusy(false); });
		});

		const card = E('div', { 'class': 'dd-wrap dd-chain' }, [
			E('style', {}, styles.CSS),
			E('div', { 'class': 'dd-card' }, [
				E('h4', { 'class': 'dd-card-title' }, '链式节点'),
				E('p', { 'class': 'dd-settings-descr' }, '固定一个 SOCKS5 落地，自动从 node 组挑选 VLESS 跳板并拼接成“落地->跳板”链，给 home 组提供多条同落地的候选链路。'),
				E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, '固定 SOCKS5 落地链接'), E('div', { 'class': 'cbi-value-field' }, landingInput) ]),
				E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, '落地地区关键词'), E('div', { 'class': 'cbi-value-field' }, regionInput) ]),
				E('div', { 'class': 'cbi-value' }, [ E('label', { 'class': 'cbi-value-title' }, '候选跳板数量'), E('div', { 'class': 'cbi-value-field' }, countInput) ]),
				E('div', { 'class': 'dd-actions' }, actionButtons),
				status,
				stateLine
			]),
			E('div', { 'class': 'dd-card' }, [ E('h4', { 'class': 'dd-card-title' }, '当前链式节点'), chainBody, testBody ])
		]);

		if (token) {
			refreshState().then(function() { setStatus('已连接 daed。', 'ok'); }).catch(function(error) {
				setStatus(error.message || String(error), 'err');
			});
		} else {
			setStatus('尚未登录 daed；点击“登录 daed”后加载。');
		}
		renderList();
		return card;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
