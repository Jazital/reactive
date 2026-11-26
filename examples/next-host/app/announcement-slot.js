import { resolveSlot } from '@reactive/core';

function Announcement({ title }) {
  return <aside aria-label="Announcement"><h2>{title}</h2></aside>;
}

const blocks = new Map([
  ['host.announcement', {
    parse(input) {
      if (typeof input?.title !== 'string' || !input.title.trim() || input.title.length > 120) {
        throw new Error('Expected an announcement title of 1 to 120 characters');
      }
      return { title: input.title.trim() };
    },
    render: (props) => <Announcement {...props} />,
  }],
]);

export default function AnnouncementSlot({ fallback }) {
  const slot = resolveSlot({
    enabled: process.env.REACTIVE_ENABLED === '1',
    blocks,
    content: {
      type: process.env.REACTIVE_BLOCK_TYPE ?? 'host.announcement',
      props: { title: 'Summer studio hours' },
    },
  });

  return slot.status === 'ready' ? slot.render() : fallback;
}
