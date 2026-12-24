#!/bin/sh
set -eu
cd "$(dirname "$0")"
codex plugin marketplace add "$PWD"
codex plugin add english-reader@caiyou-reading
