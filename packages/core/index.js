/**
 * @template Result
 * @typedef {{ parse: (input: unknown) => unknown, render: (props: any) => Result }} Block
 */

/**
 * Resolve a block registered by the host. The caller owns rendering and its fallback.
 *
 * @template Result
 * @param {{ enabled: boolean, blocks: ReadonlyMap<string, Block<Result>>, content?: { type: string, props: unknown } }} slot
 * @returns {{ status: 'ready', render: () => Result } | { status: 'disabled' | 'missing' | 'unknown' | 'invalid' }}
 */
export function resolveSlot({ enabled, blocks, content }) {
  if (!enabled) return { status: 'disabled' };
  if (!content) return { status: 'missing' };

  const block = blocks.get(content.type);
  if (!block) return { status: 'unknown' };

  let props;
  try {
    props = block.parse(content.props);
  } catch {
    return { status: 'invalid' };
  }

  return { status: 'ready', render: () => block.render(props) };
}
