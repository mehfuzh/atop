#!/usr/bin/env node
import React from 'react';
import { render } from 'ink';
import { App } from './App.js';
import { parseTheme } from './lib/theme.js';
import { VERSION } from './lib/version.js';

const args = process.argv.slice(2);

if (args.includes('--version') || args.includes('-v')) {
  console.log(VERSION);
  process.exit(0);
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(`qtop v${VERSION} — btop-like tiled system monitor

Usage: qtop [--theme=color|dark|white]   (or QTOP_THEME=… )
Keys:  q quit · space pause · t theme · tab select · ←↑↓→ move
Needs a real terminal of at least 80×24.`);
  process.exit(0);
}

if (!process.stdin.isTTY) {
  console.error('qtop needs a real terminal (stdin is not a TTY) of at least 80×24.');
  console.error('Run `qtop` directly in your terminal, not through a pipe or a non-interactive shell.');
  process.exit(1);
}

render(<App initialTheme={parseTheme(args, process.env.QTOP_THEME)} />);
