# Installs one of Playwright's browsers on a CI runner, and the system libraries
# it needs, from frontend/:
#
#   bash scripts/install-browser.sh webkit
#
# Half a minute as a rule. But the first of the runner's Ubuntu mirrors sends
# the libraries very slowly now and then, longer than the tests take, so each
# half has a limit and one more attempt.
set -euo pipefail

engine=$1
playwright=node_modules/@playwright/test/cli.js

# timeout runs as root because apt does: without that right it could not stop
# apt, which would keep the lock that the second attempt needs.
libraries() {
  sudo timeout --kill-after=10s "$1" "$(command -v node)" "$playwright" install-deps "$engine"
}

browser() {
  timeout --kill-after=10s 2m node "$playwright" install "$engine"
}

if ! libraries 2m; then
  echo "::warning::The system libraries for $engine did not arrive. Trying again without the first mirror."
  # The runner's image lists its mirrors here by priority. apt leaves a mirror
  # that answers with an error, but not one that is only slow.
  sudo sed --in-place '/priority:1$/d' /etc/apt/apt-mirrors.txt || true
  sudo dpkg --configure -a
  libraries 5m
fi

browser || browser
