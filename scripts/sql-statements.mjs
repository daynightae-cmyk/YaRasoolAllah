/**
 * Split a reviewed repository migration into executable statements.
 *
 * The migrations avoid semicolons inside quoted literals. This splitter is
 * still quote-aware so a dollar-quoted `DO $$ ... $$;` block stays a single
 * statement and a semicolon inside a comment or string never splits a
 * statement.
 *
 * Line endings are normalized first: the checked-out files use CRLF on
 * Windows, and a CRLF line ending previously prevented the line-comment regex
 * from matching, which caused semicolons inside comments to split statements.
 */
export function splitSqlStatements(body) {
  const text = String(body).replace(/\r\n?/g, "\n");
  const statements = [];
  let current = "";
  let index = 0;

  while (index < text.length) {
    const char = text[index];
    const next = text[index + 1];

    // Line comment: skip to the end of the line, keep the newline.
    if (char === "-" && next === "-") {
      const end = text.indexOf("\n", index);
      if (end === -1) break;
      index = end + 1;
      current += "\n";
      continue;
    }

    // Block comment: skip to the closing marker.
    if (char === "/" && next === "*") {
      const end = text.indexOf("*/", index + 2);
      index = end === -1 ? text.length : end + 2;
      current += " ";
      continue;
    }

    // Single-quoted literal, with doubled-quote escaping.
    if (char === "'") {
      let cursor = index + 1;
      let literal = "'";
      while (cursor < text.length) {
        const inner = text[cursor];
        if (inner === "'" && text[cursor + 1] === "'") {
          literal += "''";
          cursor += 2;
          continue;
        }
        literal += inner;
        cursor += 1;
        if (inner === "'") break;
      }
      current += literal;
      index = cursor;
      continue;
    }

    // Double-quoted identifier, with doubled-quote escaping.
    if (char === '"') {
      let cursor = index + 1;
      let identifier = '"';
      while (cursor < text.length) {
        const inner = text[cursor];
        if (inner === '"' && text[cursor + 1] === '"') {
          identifier += '""';
          cursor += 2;
          continue;
        }
        identifier += inner;
        cursor += 1;
        if (inner === '"') break;
      }
      current += identifier;
      index = cursor;
      continue;
    }

    // Dollar-quoted block: $$ ... $$ or $tag$ ... $tag$.
    if (char === "$") {
      const match = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(index));
      if (match) {
        const tag = match[0];
        const end = text.indexOf(tag, index + tag.length);
        if (end !== -1) {
          current += text.slice(index, end + tag.length);
          index = end + tag.length;
          continue;
        }
      }
    }

    if (char === ";") {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = "";
      index += 1;
      continue;
    }

    current += char;
    index += 1;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}
