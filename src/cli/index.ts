import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintByoxFile, parseByoxFile, runByoxFile } from '../adapters/file-runner.ts';

export function runLangCli(args: string[]): number {
  const sub = args[0];
  const filePath = args[1];
  if (!sub || !filePath) {
    process.stderr.write('Usage: byox-lang <run|ast|lint> <file.byox>\n');
    return 1;
  }
  if (sub === 'run') {
    process.stdout.write(JSON.stringify(runByoxFile(filePath)) + '\n');
    return 0;
  }
  if (sub === 'ast') {
    process.stdout.write(JSON.stringify(parseByoxFile(filePath), null, 2) + '\n');
    return 0;
  }
  if (sub === 'lint') {
    const report = lintByoxFile(filePath);
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    return report.passed ? 0 : 1;
  }
  process.stderr.write(`Unknown subcommand: ${sub}\n`);
  return 1;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(currentFile)) {
  process.exitCode = runLangCli(process.argv.slice(2));
}
