import { cookies } from 'next/headers';

export default async function AccountPage() {
  const session = (await cookies()).get('studio_session')?.value;
  const fixtureSession = process.env.STUDIO_FIXTURE_SESSION;
  return <h1>{fixtureSession && session === fixtureSession ? 'Studio account' : 'Sign-in required'}</h1>;
}
