/**
 * Parse a token list (from argv or a REPL line) into a structured command.
 *
 * Supports: positional args, `--flag value`, `--flag=value`, and boolean
 * `--flag`. Quoted segments are handled by the caller (argv) or by
 * `tokenize()` for REPL lines.
 *
 * @param {string[]} tokens
 * @returns {{ command: string|null, args: string[], flags: Record<string, string|boolean> }}
 */
export function parseArgs(tokens) {
  const args = [];
  const flags = {};
  let command = null;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.startsWith("--")) {
      const body = tok.slice(2);
      const eq = body.indexOf("=");
      if (eq >= 0) {
        flags[body.slice(0, eq)] = body.slice(eq + 1);
      } else if (i + 1 < tokens.length && !tokens[i + 1].startsWith("--")) {
        flags[body] = tokens[++i];
      } else {
        flags[body] = true;
      }
    } else if (command === null) {
      command = tok;
    } else {
      args.push(tok);
    }
  }
  return { command, args, flags };
}

/** Split a REPL line into tokens, honouring single/double quotes. */
export function tokenize(line) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(line)) !== null) {
    out.push(m[1] ?? m[2] ?? m[3]);
  }
  return out;
}
