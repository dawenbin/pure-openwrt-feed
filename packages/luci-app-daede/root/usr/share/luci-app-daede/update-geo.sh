#!/bin/sh
# update-geo.sh <geoip|geosite>
# Fork-and-detach so the LuCI RPC call returns immediately. The diagnostics
# card polls the .dat file's mtime/size to detect completion. A lock file
# in /tmp prevents concurrent runs.
#
# daed 掉线等于全屋断网，所以新文件必须验明才替换：结构完整、含路由规则用到的全部分类、
# 派生数据的 hook 不反对；内容没变就什么都不做；重启后 daed 没有完成绑定，就换回旧文件再重启一次。
# 用 restart 而不是 reload：daed.init 没有 reload_service，reload 不会让 daed 重读数据。
#
# geoip 默认源是 Loyalsoldier 的 geoip-only-cn-private：cn 取自 ipip.net 与运营商 BGP 数据，
# 是"走不走国内线路"的口径；v2fly geoip 的 cn 是 MaxMind 地理定位，会把国内机房网段标成海外。
# geosite 默认源是 v2fly，与官方 v2ray-geosite 同源。可用 daede.config.geoip_url / geosite_url 覆盖。

TYPE="$1"
case "$TYPE" in
	geoip)
		DEF_URL="https://github.com/Loyalsoldier/geoip/releases/latest/download/geoip-only-cn-private.dat"
		URL="$(uci -q get daede.config.geoip_url)"
		DEST="/usr/share/daed/geoip.dat"
		TAGS="CN,PRIVATE"
		;;
	geosite)
		DEF_URL="https://github.com/v2fly/domain-list-community/releases/latest/download/dlc.dat"
		URL="$(uci -q get daede.config.geosite_url)"
		DEST="/usr/share/v2ray/geosite.dat"
		TAGS="CN,GEOLOCATION-!CN,CATEGORY-AI-!CN,CATEGORY-AI-CN,ANTHROPIC,OPENAI"
		;;
	*)
		echo "usage: $0 <geoip|geosite>" >&2
		exit 64
		;;
esac
[ -n "$URL" ] || URL="$DEF_URL"

LOCK="/tmp/luci-app-daede.${TYPE}.lock"
LOG="/tmp/luci-app-daede.${TYPE}.log"
RLOCK="/tmp/luci-app-daede.geo-reload.lock"
DAED_LOG="/var/log/daed/daed.log"
DB_BAK="/tmp/luci-app-daede.wing.db"
# daed 读取的全部 geodata（geosite.dat 经 /usr/share/daed 的链接指向这里），回滚时一起换回。
GEO_FILES="/usr/share/daed/geoip.dat /usr/share/v2ray/geosite.dat"
# 派生数据的扩展点：每个 hook 用 sh 执行。
#   <hook> check <geoip|geosite> <新文件>  替换前调用，返回非零就不替换
#   <hook> apply                            daed 重启结束（成功或回滚）后调用，按当前生效的文件重建
HOOK_DIR="/etc/daede/geo.d"

run_hooks() { # run_hooks check <新文件> | run_hooks apply
	for h in "$HOOK_DIR"/*.sh; do
		[ -f "$h" ] || continue
		if [ "$1" = check ]; then
			sh "$h" check "$TYPE" "$2" || { echo "$(date '+%F %T') hook $(basename "$h") rejected the new file"; return 1; }
		else
			sh "$h" apply || echo "$(date '+%F %T') hook $(basename "$h") apply failed"
		fi
	done
	return 0
}

drop_baks() {
	for f in $GEO_FILES; do rm -f "$f.bak"; done
}

# 顶层是一串 GeoIP/GeoSite 条目（field 1，LEN），每条的第一个字段是分类名。
# 走完全部条目能发现截断，再确认规则引用的分类都在。
valid_dat() { # valid_dat <文件> <逗号分隔的分类>
	ucode -e '
		let fs = require("fs"), d = fs.readfile(ARGV[0]), n = length(d), i = 0, tags = {};
		function uv() {
			let v = 0, s = 0;
			while (i < n) {
				let c = ord(d, i++);
				v += (c & 127) * (1 << s);
				s += 7;
				if (c < 128) return v;
				if (s > 35) exit(1);
			}
			exit(1);
		}
		while (i < n) {
			if (ord(d, i++) != 10) exit(1);
			let e = uv() + i;
			if (e > n || ord(d, i++) != 10) exit(1);
			let l = uv();
			tags[uc(substr(d, i, l))] = true;
			i = e;
		}
		for (let t in split(ARGV[1], ","))
			if (!tags[t]) exit(2);
	' -- "$1" "$2"
}

daed_bound() {
	i=0
	while [ "$i" -lt 90 ]; do
		/bin/pidof daed >/dev/null 2>&1 && grep -q "Bind to LAN" "$DAED_LOG" 2>/dev/null && return 0
		sleep 3
		i=$((i + 3))
	done
	return 1
}

daed_stop() {
	/etc/init.d/daed stop >/dev/null 2>&1
	i=0
	while [ "$i" -lt 30 ] && /bin/pidof daed >/dev/null 2>&1; do
		sleep 1
		i=$((i + 1))
	done
}

schedule_backend_reload() {
	if [ -d "$RLOCK" ]; then
		rmt=$(date -r "$RLOCK" +%s 2>/dev/null || echo 0)
		[ $(( $(date +%s) - rmt )) -gt 300 ] && rmdir "$RLOCK" 2>/dev/null
	fi
	mkdir "$RLOCK" 2>/dev/null || return 0
	(
		sleep 25
		if /bin/pidof daed >/dev/null 2>&1; then
			# 数据加载失败时 dae-wing 会把"运行中"状态清掉，之后重启只有空配置，
			# 所以数据库也要留一份，回滚时一起换回。
			( umask 077; cp -f /etc/daed/wing.db "$DB_BAK" )
			/etc/init.d/daed restart >/dev/null 2>&1
			if daed_bound; then
				drop_baks
				rm -f "$DB_BAK"
				echo "$(date '+%F %T') reloaded daed"
			else
				daed_stop
				for f in $GEO_FILES; do
					[ -f "$f.bak" ] && mv "$f.bak" "$f"
				done
				mv -f "$DB_BAK" /etc/daed/wing.db
				/etc/init.d/daed start >/dev/null 2>&1
				if daed_bound; then
					echo "$(date '+%F %T') new data broke daed, rolled back"
				else
					echo "$(date '+%F %T') daed failed after rollback"
				fi
			fi
		else
			drop_baks
			echo "$(date '+%F %T') daed not running; skip reload"
		fi
		run_hooks apply
		rmdir "$RLOCK" 2>/dev/null
	) </dev/null >>"$LOG" 2>&1 &
}

if [ -f "$LOCK" ]; then
	# Lock is fresh (< 5 min)? Refuse. Stale? Remove and proceed.
	mtime=$(date -r "$LOCK" +%s 2>/dev/null || echo 0)
	age=$(( $(date +%s) - mtime ))
	if [ "$age" -lt 300 ]; then
		echo "${TYPE} update already in progress (PID $(cat "$LOCK" 2>/dev/null), age ${age}s)" >&2
		exit 75
	fi
	rm -f "$LOCK"
fi

if ! ( set -C; echo "$$" >"$LOCK" ) 2>/dev/null; then
	echo "${TYPE} update already in progress" >&2
	exit 75
fi

# Spawn detached worker — parent returns immediately to LuCI.
(
	exec >"$LOG" 2>&1
	trap 'rm -f "$LOCK"' EXIT INT TERM

	rc=0
	TMP="${DEST}.new"
	mkdir -p "$(dirname "$DEST")"
	echo "$(date '+%F %T') begin: $URL"

	if ! curl -fsSL --connect-timeout 15 --max-time 240 -o "$TMP" "$URL"; then
		echo "$(date '+%F %T') download failed"
		rm -f "$TMP"
		rc=1
	elif ! valid_dat "$TMP" "$TAGS"; then
		echo "$(date '+%F %T') invalid geodata, keeping the current file"
		rm -f "$TMP"
		rc=2
	elif cmp -s "$TMP" "$DEST"; then
		echo "$(date '+%F %T') already up to date"
		rm -f "$TMP"
	elif ! run_hooks check "$TMP"; then
		echo "$(date '+%F %T') keeping the current file"
		rm -f "$TMP"
		rc=3
	else
		cp -f "$DEST" "$DEST.bak"
		mv "$TMP" "$DEST"
		echo "$(date '+%F %T') updated $DEST ($(wc -c < "$DEST") bytes)"
		schedule_backend_reload
	fi
	if [ "$rc" = 0 ]; then echo "$(date '+%F %T') ✓ 完成"; else echo "$(date '+%F %T') ✗ 失败 (rc=$rc)"; fi
) </dev/null >/dev/null 2>&1 &

echo "started in background, see $LOG"
exit 0
