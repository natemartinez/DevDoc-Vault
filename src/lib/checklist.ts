export interface ChecklistItem {
  id: string;
  completed: boolean;
  text: string;
  indent: number;
}

export function createItemId(): string {
  return `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function parseChecklist(raw: string): ChecklistItem[] {
  const lines = raw.split('\n').filter((line) => line.trim());
  return lines.map((line, index) => {
    const match = line.match(/^(\s*)[-*+]\s+\[([ xX])\]\s*(.*)$/);
    if (match) {
      return {
        id: `item_${index}`,
        completed: match[2].toLowerCase() === 'x',
        text: match[3],
        indent: match[1].replace(/\t/g, '  ').length,
      };
    }
    return {
      id: `item_${index}`,
      completed: false,
      text: line.replace(/^\s*[-*+]\s*/, ''),
      indent: 0,
    };
  });
}

export function serializeChecklist(items: ChecklistItem[]): string {
  return items
    .map(
      (item) =>
        `${' '.repeat(Math.max(0, item.indent))}- [${item.completed ? 'x' : ' '}] ${item.text.replace(/\r?\n/g, ' ')}`
    )
    .join('\n');
}

export function getSubtreeEnd(items: ChecklistItem[], index: number): number {
  const baseIndent = items[index]?.indent ?? 0;
  let end = index;
  while (end + 1 < items.length && items[end + 1].indent > baseIndent) {
    end++;
  }
  return end;
}

export function removeChecklistItem(
  items: ChecklistItem[],
  index: number
): ChecklistItem[] {
  const end = getSubtreeEnd(items, index);
  const childCount = end - index;
  const remaining = [
    ...items.slice(0, index),
    ...items.slice(index + 1),
  ];

  if (childCount > 0) {
    for (let i = index; i < index + childCount; i++) {
      remaining[i] = {
        ...remaining[i],
        indent: Math.max(0, remaining[i].indent - 2),
      };
    }
  }

  return remaining;
}

export function shiftSubtree(
  items: ChecklistItem[],
  index: number,
  delta: number
): ChecklistItem[] {
  const end = getSubtreeEnd(items, index);
  return items.map((item, i) => {
    if (i < index || i > end) return item;
    return { ...item, indent: Math.max(0, item.indent + delta) };
  });
}

export function moveSubtree(
  items: ChecklistItem[],
  fromIndex: number,
  toIndex: number,
  position: 'before' | 'after'
): ChecklistItem[] {
  const fromEnd = getSubtreeEnd(items, fromIndex);
  if (toIndex >= fromIndex && toIndex <= fromEnd) return items;

  const target = items[toIndex];
  if (!target) return items;

  const subtree = items.slice(fromIndex, fromEnd + 1);
  const rootIndent = items[fromIndex].indent;
  const targetIndent = target.indent;
  const delta = targetIndent - rootIndent;

  let insertionIndex =
    position === 'before' ? toIndex : getSubtreeEnd(items, toIndex) + 1;

  const remaining = [
    ...items.slice(0, fromIndex),
    ...items.slice(fromEnd + 1),
  ];

  if (insertionIndex > fromEnd) {
    insertionIndex -= fromEnd - fromIndex + 1;
  }

  const shiftedSubtree = subtree.map((item) => ({
    ...item,
    indent: Math.max(0, item.indent + delta),
  }));

  const clampedIndex = Math.max(0, Math.min(insertionIndex, remaining.length));
  return [
    ...remaining.slice(0, clampedIndex),
    ...shiftedSubtree,
    ...remaining.slice(clampedIndex),
  ];
}
