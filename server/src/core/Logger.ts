import chalk from 'chalk';

export class Logger {
  private static time(): string {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return chalk.dim(`${h}:${m}:${s}`);
  }

  public static server(msg: string): void {
    console.log(`${this.time()} ${chalk.cyan.bold('[SERVER]')} ${msg}`);
  }

  public static ws(msg: string): void {
    console.log(`${this.time()} ${chalk.blue('[WS]')} ${chalk.gray(msg)}`);
  }

  public static room(code: string, msg: string): void {
    console.log(`${this.time()} ${chalk.yellow.bold(`[ROOM:${code}]`)} ${msg}`);
  }

  public static round(code: string, msg: string): void {
    console.log(`${this.time()} ${chalk.green.bold(`[ROUND:${code}]`)} ${chalk.white(msg)}`);
  }

  public static event(code: string, msg: string): void {
    console.log(`${this.time()} ${chalk.magenta(`[EVENT:${code}]`)} ${msg}`);
  }

  public static warn(msg: string): void {
    console.log(`${this.time()} ${chalk.hex('#ff9d2e').bold('[WARN]')} ${msg}`);
  }

  public static error(msg: string): void {
    console.error(`${this.time()} ${chalk.red.bold('[ERROR]')} ${chalk.red(msg)}`);
  }
}
