import AnnouncementSlot from './announcement-slot';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  return (
    <>
      <h1>Studio home</h1>
      <AnnouncementSlot fallback={<p>Contact the studio for opening hours.</p>} />
    </>
  );
}
