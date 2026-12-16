/** Public name in the community. Simulated members are always labelled as such. */
export function displayName(user: { firstName: string | null; lastName: string | null; isDemo: boolean }): string {
  const name = [user.firstName, user.lastName && `${user.lastName.charAt(0)}.`].filter(Boolean).join(' ') || 'ONE member';
  return user.isDemo ? `${name} (Demo)` : name;
}
