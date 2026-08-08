/** Tiny ANSI helper. Honours NO_COLOR and non-TTY output; no dependency needed. */
const ESC = "\u001b[";

const enabled =
  process.env.NO_COLOR === undefined &&
  process.env.TERM !== 'dumb' &&
  Boolean(process.stdout.isTTY);

function wrap(open: number, close: number) {
  return (value: string): string =>
    enabled ? `${ESC}${open}m${value}${ESC}${close}m` : value;
}

export const color = {
  bold: wrap(1, 22),
  dim: wrap(2, 22),
  red: wrap(31, 39),
  green: wrap(32, 39),
  yellow: wrap(33, 39),
  blue: wrap(34, 39),
  cyan: wrap(36, 39),
};

export function line(message = ''): void {
  process.stdout.write(`${message}\n`);
}

export function error(message: string): void {
  process.stderr.write(`${color.red('error')} ${message}\n`);
}

export function warn(message: string): void {
  process.stderr.write(`${color.yellow('warning')} ${message}\n`);
}
