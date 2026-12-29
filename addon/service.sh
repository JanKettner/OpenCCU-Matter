#!/bin/sh
# Experimental OpenCCU rc.d service. User fabric and token are outside APP.
APP=/usr/local/addons/openccu-matter
CONF=/usr/local/etc/config/openccu-matter
PID=/var/run/openccu-matter.pid
LOG=/var/log/openccu-matter.log
NODE="$APP/bin/node"
MAIN="$APP/runtime/dist/src/main.js"
umask 077
is_running() {
  [ -f "$PID" ] || return 1
  p=$(cat "$PID") || return 1
  case "$p" in ''|*[!0-9]*) return 1;; esac
  [ "$p" -gt 1 ] || return 1
  kill -0 "$p" 2>/dev/null || return 1
  [ -r "/proc/$p/cmdline" ] || return 1
  tr '\000' '\n' < "/proc/$p/cmdline" | grep -Fx "$MAIN" >/dev/null
}
start_service() {
  is_running && return 0
  [ -r "$CONF/settings.env" ] || return 1
  set -a
  . "$CONF/settings.env"
  set +a
  [ "${OPENCCU_MATTER_ENABLED:-0}" = 1 ] || { echo "OpenCCU-Matter deaktiviert (settings.env)"; return 0; }
  [ -x "$NODE" ] || return 1
  export OPENCCU_MATTER_DATA="$CONF/data"
  mkdir -p "$OPENCCU_MATTER_DATA" || return 1
  chmod 700 "$CONF" "$OPENCCU_MATTER_DATA" || return 1
  "$NODE" "$APP/runtime/dist/src/check-runtime.js" || return 1
  cd "$APP/runtime" || return 1
  if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 1048576 ]; then mv -f "$LOG" "$LOG.old"; fi
  nohup "$NODE" "$MAIN" >>"$LOG" 2>&1 </dev/null &
  echo "$!" > "$PID"
  sleep 2
  is_running
}
stop_service() {
  if is_running; then
    kill "$p" || return 1
    i=0
    while is_running && [ "$i" -lt 20 ]; do sleep 1; i=$((i+1)); done
    is_running && { echo "Dienst stoppt nicht; Upgrade abgebrochen"; return 1; }
  fi
  rm -f "$PID"
}
case "${1:-}" in
  start) start_service;;
  stop) stop_service;;
  restart) stop_service && start_service;;
  status) is_running;;
  uninstall)
    stop_service || exit 1
    rm -f /usr/local/etc/config/rc.d/openccu-matter
    rm -rf "$APP"
    # Preserve credentials and fabric for recovery/reinstall. Manual deletion only after decommissioning.
    echo "Konfiguration verbleibt unter $CONF"
    ;;
  *) echo "Usage: $0 {start|stop|restart|status|uninstall}"; exit 2;;
esac
