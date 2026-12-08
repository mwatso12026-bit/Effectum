import { normalizeString } from "./canonical-json.mjs";

/** Parse JSON and reject duplicate object keys after NFC (canonicalization-v1 §5–§6). */

export function parseJsonStrict(text) {
  const end = parseValue(text, 0, null);
  const rest = text.slice(skipWs(text, end)).trim();
  if (rest.length > 0) {
    throw new SyntaxError("trailing characters after JSON value");
  }
  return JSON.parse(text);
}

function skipWs(text, i) {
  while (i < text.length && /\s/.test(text[i])) i += 1;
  return i;
}

function parseString(text, i) {
  if (text[i] !== '"') throw new SyntaxError("expected string");
  i += 1;
  let out = "";
  while (i < text.length) {
    const c = text[i];
    if (c === '"') return { value: out, next: i + 1 };
    if (c === "\\") {
      i += 1;
      if (i >= text.length) throw new SyntaxError("bad escape");
      const esc = text[i];
      if (esc === '"' || esc === "\\" || esc === "/") out += esc;
      else if (esc === "b") out += "\b";
      else if (esc === "f") out += "\f";
      else if (esc === "n") out += "\n";
      else if (esc === "r") out += "\r";
      else if (esc === "t") out += "\t";
      else if (esc === "u") {
        const hex = text.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new SyntaxError("bad unicode escape");
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
      } else throw new SyntaxError("bad escape");
      i += 1;
      continue;
    }
    out += c;
    i += 1;
  }
  throw new SyntaxError("unterminated string");
}

function parseLiteral(text, i, literal) {
  if (!text.startsWith(literal, i)) throw new SyntaxError(`expected ${literal}`);
  return i + literal.length;
}

function parseValue(text, i, keyCtx) {
  i = skipWs(text, i);
  const c = text[i];
  if (c === "{") return parseObject(text, i, keyCtx);
  if (c === "[") return parseArray(text, i);
  if (c === '"') {
    const { next } = parseString(text, i);
    return next;
  }
  if (c === "t") return parseLiteral(text, i, "true");
  if (c === "f") return parseLiteral(text, i, "false");
  if (c === "n") return parseLiteral(text, i, "null");
  if (c === "-" || (c >= "0" && c <= "9")) return parseNumber(text, i);
  throw new SyntaxError("unexpected token");
}

function parseNumber(text, i) {
  const start = i;
  if (text[i] === "-") i += 1;
  if (text[i] === "0") i += 1;
  else if (text[i] >= "1" && text[i] <= "9") {
    while (i < text.length && text[i] >= "0" && text[i] <= "9") i += 1;
  } else throw new SyntaxError("bad number");
  if (text[i] === ".") throw new SyntaxError("FLOAT_NOT_ALLOWED");
  if (text[i] === "e" || text[i] === "E") throw new SyntaxError("FLOAT_NOT_ALLOWED");
  return i;
}

function parseArray(text, i) {
  i += 1;
  i = skipWs(text, i);
  if (text[i] === "]") return i + 1;
  while (true) {
    i = parseValue(text, i, null);
    i = skipWs(text, i);
    if (text[i] === "]") return i + 1;
    if (text[i] !== ",") throw new SyntaxError("expected , or ]");
    i += 1;
  }
}

function parseObject(text, i, _keyCtx) {
  i += 1;
  i = skipWs(text, i);
  const keys = new Set();
  if (text[i] === "}") return i + 1;
  while (true) {
    i = skipWs(text, i);
    const { value: key, next } = parseString(text, i);
    const normalizedKey = normalizeString(key);
    if (keys.has(normalizedKey)) {
      throw new Error("DUPLICATE_KEY");
    }
    keys.add(normalizedKey);
    i = skipWs(text, next);
    if (text[i] !== ":") throw new SyntaxError("expected :");
    i = parseValue(text, i + 1, key);
    i = skipWs(text, i);
    if (text[i] === "}") return i + 1;
    if (text[i] !== ",") throw new SyntaxError("expected , or }");
    i += 1;
  }
}