const directionalKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

/**
 * The focusgroup polyfill skips hidden items and does not notice when they become visible, which breaks every group that
 * starts out hidden: a menu, or tabs in a dialog. It does read its items again when the attribute is written.
 *
 * Its mutation observer runs between this listener and the ones on the group, so the key press already sees the items.
 */
export function refreshFocusgroups(event: KeyboardEvent): void {
  const path = event.composedPath() as Node[];
  const parents = path.filter((node): node is ParentNode & Node => 'querySelectorAll' in node);

  const groups =
    // WebKitGTK reports Shift+Tab as an unidentified key.
    event.key === 'Tab' || event.code === 'Tab'
      ? // Focus can move to any group. The last nodes of the path are the roots of the tree and of its shadow trees.
        parents
          .filter(node => !('localName' in node))
          .flatMap(root => Array.from(root.querySelectorAll('[focusgroup]')))
      : directionalKeys.includes(event.key)
      ? parents.filter(
          (node): node is Element => 'hasAttribute' in node && (node as Element).hasAttribute('focusgroup'),
        )
      : [];

  for (const group of groups) {
    group.setAttribute('focusgroup', group.getAttribute('focusgroup')!);
  }
}
