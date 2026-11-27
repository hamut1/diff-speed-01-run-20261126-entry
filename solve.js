const UNREACHABLE = 0x7fffffff;
const CONTEXT = 3;

function splitLines(text) {
  const lines = text.split('\n');
  const last = lines.length - 1;
  for (let i = 0; i < last; i++) lines[i] += '\n';
  if (lines[last] === '') lines.pop();
  return lines;
}

function intern(lines, ids) {
  const tokens = new Int32Array(lines.length);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let id = ids.get(line);
    if (id === undefined) {
      id = ids.size + 1;
      ids.set(line, id);
    }
    tokens[i] = id;
  }
  return tokens;
}

function backtrack(rows, depth, diagonalIndex, prefix) {
  const changes = [];
  let change;
  for (let d = depth; d > 0; d--) {
    const point = rows[d][diagonalIndex + 1];
    const deletion = point < 0;
    const endX = deletion ? ~point : point;
    if (deletion) diagonalIndex--;
    const previous = rows[d - 1][diagonalIndex + 1];
    const x = previous < 0 ? ~previous : previous;
    const y = x - (2 * diagonalIndex - (d - 1));

    // A snake after this edit separates it from the later change.
    if (change === undefined || endX !== x + Number(deletion)) {
      change = { oldStart: 0, newStart: 0, deleted: 0, inserted: 0 };
      changes.push(change);
    }
    change.oldStart = x + prefix;
    change.newStart = y + prefix;
    if (deletion) change.deleted++;
    else change.inserted++;
  }
  return changes.reverse();
}

function findChanges(oldIds, newIds, prefix) {
  const oldLength = oldIds.length - 1;
  const newLength = newIds.length - 1;
  if (oldLength === 0 || newLength === 0) {
    if (oldLength + newLength === 0) return [];
    return [{ oldStart: prefix, newStart: prefix, deleted: oldLength, inserted: newLength }];
  }

  // Row d holds diagonals -d, -d + 2, ..., d, with one guard at each end.
  // Store the old coordinate after the snake. Its complement marks a deletion.
  const rows = [Int32Array.of(UNREACHABLE, 0, UNREACHABLE)];
  for (let d = 1; d <= oldLength + newLength; d++) {
    const previous = rows[d - 1];
    const row = new Int32Array(d + 3);
    rows.push(row);
    row[0] = row[d + 2] = UNREACHABLE;

    for (let j = 0, k = -d; j <= d; j++, k += 2) {
      const remove = previous[j];
      const add = previous[j + 1];
      // Decode both coordinates, leaving the positive sentinel unchanged.
      const removeX = remove ^ (remove >> 31);
      const addX = add ^ (add >> 31);
      const byDeletion = removeX < oldLength ? removeX + 1 : -1;
      const byInsertion = addX - k <= newLength ? addX : -1;
      let x = byDeletion >= byInsertion ? byDeletion : byInsertion;
      if (x < 0) {
        row[j + 1] = UNREACHABLE;
        continue;
      }

      // Distinct end markers stop the snake at either boundary.
      let y = x - k;
      while (oldIds[x] === newIds[y]) {
        x++;
        y++;
      }
      row[j + 1] = byDeletion >= byInsertion ? ~x : x;
      if (x === oldLength && y === newLength) return backtrack(rows, d, j, prefix);
    }
  }
  throw new Error('makefun-diff: the search ended without reaching both ends');
}

function writeLine(op, line) {
  return line.endsWith('\n') ? op + line : op + line + '\n%\n';
}

function writePatch(oldLines, newLines, changes) {
  const out = [''];
  let deleted = 0;
  let inserted = 0;
  let hunks = 0;
  for (let i = 0; i < changes.length; hunks++) {
    const first = changes[i];
    let last = first;
    let end = i + 1;
    while (end < changes.length &&
           changes[end].oldStart - (last.oldStart + last.deleted) <= 2 * CONTEXT) {
      last = changes[end++];
    }

    const before = Math.min(CONTEXT, first.oldStart);
    const oldStart = first.oldStart - before;
    const newStart = first.newStart - before;
    const after = Math.min(CONTEXT, oldLines.length - (last.oldStart + last.deleted));
    const oldEnd = last.oldStart + last.deleted + after;
    const newEnd = last.newStart + last.inserted + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);

    let oldAt = oldStart;
    for (; i < end; i++) {
      const change = changes[i];
      for (; oldAt < change.oldStart; oldAt++) out.push(writeLine('=', oldLines[oldAt]));
      for (let j = 0; j < change.deleted; j++) out.push(writeLine('-', oldLines[oldAt++]));
      for (let j = 0; j < change.inserted; j++) out.push(writeLine('+', newLines[change.newStart + j]));
      deleted += change.deleted;
      inserted += change.inserted;
    }
    for (; oldAt < oldEnd; oldAt++) out.push(writeLine('=', oldLines[oldAt]));
  }
  out[0] = `makefun-diff/1 old=${oldLines.length} new=${newLines.length} hunks=${hunks} deleted=${deleted} inserted=${inserted}\n`;
  return out.join('');
}

export function run(input) {
  if (input === null || typeof input !== 'object' ||
      typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const oldLines = splitLines(input.old);
  const newLines = splitLines(input.new);
  const ids = new Map();
  const oldIds = intern(oldLines, ids);
  const newIds = intern(newLines, ids);

  let prefix = 0;
  let oldEnd = oldIds.length;
  let newEnd = newIds.length;
  while (prefix < oldEnd && prefix < newEnd && oldIds[prefix] === newIds[prefix]) prefix++;
  while (oldEnd > prefix && newEnd > prefix && oldIds[oldEnd - 1] === newIds[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  const oldMiddle = new Int32Array(oldEnd - prefix + 1);
  const newMiddle = new Int32Array(newEnd - prefix + 1);
  oldMiddle.set(oldIds.subarray(prefix, oldEnd));
  newMiddle.set(newIds.subarray(prefix, newEnd));
  newMiddle[newMiddle.length - 1] = -1;
  return writePatch(oldLines, newLines, findChanges(oldMiddle, newMiddle, prefix));
}
